"use strict";

/* Wires everything together: rendering, events, shortcuts, startup. */

const PAGES = {
  timer: renderTimerPage,
  reports: renderReportsPage,
  projects: renderProjectsPage
};

const renderPage = () => PAGES[state.page]();

function render() {
  $$("nav button").forEach(button => {
    if (button.dataset.value === state.page) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  renderTimerBar();
  renderPage();
}

/* ---------- Actions ---------- */

/* Run by clicking [data-action]; each receives that element's dataset. */
const ACTIONS = {
  /* Navigation */
  "page": ({ value }) => { state.page = value; render(); },
  "view": ({ value }) => { state.view = value; renderPage(); },
  "week": ({ value }) => { state.week = addDays(state.week, Number(value) * 7); renderPage(); },
  "this-week": () => { state.week = monday(new Date()); renderPage(); },

  /* Timer and entries */
  "start": ({ id }) => startTimer(id),
  "stop": stopTimer,
  "pick-task": ({ id }) => pickTask(id),
  "create-task": ({ name }) => openTaskForm({ name, startNow: Boolean(db.running) }),
  "end-break": endBreak,
  "edit-running": openRunningForm,
  "stop-earlier": openStopForm,
  "discard-timer": discardTimer,
  "keep-running": keepRunning,
  "add-entry": () => openEntryForm(),
  "edit-entry": ({ id }) => editEntry(id),
  "start-entry": ({ id }) => startEntry(id),
  "duplicate-entry": ({ id }) => duplicateEntry(id),
  "delete-entry": ({ id }) => deleteEntry(id),

  /* Projects and tasks */
  "new-project": () => openProjectForm(),
  "edit-project": ({ id }) => openProjectForm(getProject(id)),
  "new-task": ({ id }) => openTaskForm({ projectId: id }),
  "edit-task": ({ id }) => openTaskForm({ task: getTask(id) }),
  "set-archived": ({ kind, id, value }) => setArchived(kind, id, value === "true"),
  "project-report": ({ id }) => openProjectReport(id),
  "project-status": ({ value }) => { state.projectStatus = value; renderPage(); },
  "projects-view": ({ value }) => updateProjectView({ view: value }),

  /* Reports */
  "report-range": ({ value }) => setReportRange(REPORT_RANGES[value].days()),

  /* Settings */
  "toggle-theme": toggleTheme,
  "palette": ({ value }) => setPalette(value),
  "time-display": ({ value }) => setTimeDisplay(value),
  "toggle-focus": toggleFocus,
  "back-up": downloadBackup,
  "restore-backup": () => $("#backup-file").click(),
  "import-csv": () => $("#csv-file").click(),
  "export-csv": exportCsv,

  "close-dialog": closeDialog
};

function deleteEntry(entryId) {
  if (!confirm("Delete this time entry? This cannot be undone.")) return;
  closeDialog();   /* May be opened from the entry's own form */
  db.entries = db.entries.filter(entry => entry.id !== entryId);
  save();
  renderPage();
}

document.addEventListener("click", event => {
  const element = event.target.closest("[data-action]");
  if (element) ACTIONS[element.dataset.action](element.dataset);
});

/* ---------- Form controls ---------- */

/* Run when the control with that id changes. */
const CHANGES = {
  "report-from": ({ value }) => setReportRange({ from: value }),
  "report-to": ({ value }) => setReportRange({ to: value }),
  "report-group": ({ value }) => { state.group = value; renderPage(); },
  "report-project": ({ value }) => {
    state.filter = value;
    state.group = value ? "task" : "project";
    renderPage();
  },

  "projects-sort": ({ value }) => updateProjectView({ sort: value }),
  "projects-direction": ({ value }) => updateProjectView({ direction: value }),
  "show-archived-tasks": ({ checked }) => { state.showArchivedTasks = checked; renderPage(); },

  "focus-work": ({ valueAsNumber }) => setFocusMinutes("work", valueAsNumber),
  "focus-rest": ({ valueAsNumber }) => setFocusMinutes("rest", valueAsNumber),

  "csv-file": input => readChosenFile(input, importCsv),
  "backup-file": input => readChosenFile(input, restoreBackup)
};

/* Cleared afterwards, so choosing the same file again still works. */
async function readChosenFile(input, read) {
  const [file] = input.files;
  if (file) await read(file);
  input.value = "";
}

document.addEventListener("change", event => CHANGES[event.target.id]?.(event.target));

document.addEventListener("input", event => {
  if (event.target.id === "timer-note") setTimerNote(event.target.value);
});

/* Enter in the note starts the timer. Leaving the field frees the shortcuts. */
document.addEventListener("keydown", event => {
  if (event.target.id !== "timer-note" || event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  event.target.blur();
  if (!db.running) startTimer();
});

/* Double-clicking a project opens its report, except on its controls. */
document.addEventListener("dblclick", event => {
  if (event.target.closest("button, a, input, select, .menu")) return;
  const project = event.target.closest("[data-project-id]");
  if (project) openProjectReport(project.dataset.projectId);
});

/* ---------- Keyboard shortcuts ---------- */

const SHORTCUTS = {
  "n": () => startTimer(),
  "s": () => stopTimer(),
  "/": openPicker,
  "+": () => openEntryForm()
};

document.addEventListener("keydown", event => {
  const shortcut = SHORTCUTS[event.key.toLowerCase()];
  if (!shortcut || $("#dialog").open) return;
  if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || event.isComposing) return;
  if (event.target.closest("input, select, textarea")) return;

  event.preventDefault();
  shortcut();
});

/* ---------- Settings ---------- */

const paletteSwatches = () => Object.entries(PALETTES).map(([value, name]) => `
  <button type="button" class="swatch" data-palette="${value}"
    aria-label="${name}" title="${name}"
    ${actionAttributes("palette", { value })}></button>`).join("");

function renderSettings() {
  $("[data-action=toggle-theme]").setAttribute("aria-checked", currentTheme() === "dark");
  $$("[data-action=time-display]").forEach(button =>
    button.setAttribute("aria-pressed", button.dataset.value === preferences.timeDisplay));
  $$("[data-action=palette]").forEach(button =>
    button.setAttribute("aria-pressed", button.dataset.value === preferences.palette));
  $("#palette-name").textContent = PALETTES[preferences.palette];

  const { on, work, rest } = preferences.focus;
  $("[data-action=toggle-focus]").setAttribute("aria-checked", on);
  $("#focus-lengths").hidden = !on;
  $("#focus-work").value = work;
  $("#focus-rest").value = rest;
}

function toggleTheme() {
  preferences.theme = currentTheme() === "dark" ? "light" : "dark";
  applyTheme();
  renderSettings();
  if (!writePreference(STORAGE_KEYS.theme, preferences.theme)) {
    notice("Theme changed, but your browser could not save the preference.");
  }
}

function setPalette(value) {
  preferences.palette = value;
  applyTheme();
  renderSettings();
  if (!writePreference(STORAGE_KEYS.palette, value)) {
    notice("Theme changed, but your browser could not save the preference.");
  }
}

function setTimeDisplay(value) {
  preferences.timeDisplay = value;
  renderSettings();
  render();
  if (!writePreference(STORAGE_KEYS.timeDisplay, value)) {
    notice("Time display changed, but the preference could not be saved.");
  }
}

/* Follows the device until a theme is chosen here. */
deviceTheme.addEventListener("change", () => {
  applyTheme();
  renderSettings();
});

/* ---------- Clock ---------- */

setInterval(() => {
  tickTimerBar();
  if (document.hidden || state.page !== "timer") return;
  if (db.running) tickTimerPage();
  if (state.view === "calendar") moveNowLine();
}, 1000);

/* Refresh totals after returning to the tab. */
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && !$("#dialog").open) render();
});

$("#palettes").innerHTML = paletteSwatches();
renderSettings();
render();
