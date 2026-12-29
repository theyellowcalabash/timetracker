"use strict";

/*
 * Task picker: the task name in the timer bar, which opens a search box.
 * Focus stays in the box, and the arrow keys move through the list below.
 */

function taskPicker() {
  const task = getTask(state.taskId);
  const project = getProject(state.projectId);
  const name = task?.name ?? "No tasks yet";
  const label = [name, project?.name].filter(Boolean).join(", ");

  return `
    <details class="menu picker">
      <summary aria-label="Task: ${escapeHtml(label)}" title="Find a task (/)">
        <strong>${escapeHtml(name)}</strong>
        ${project ? pickerProject(project) : ""}
      </summary>
      <div class="picker-panel">
        <input id="picker-search" role="combobox" aria-label="Find a task"
          aria-expanded="true" aria-controls="picker-list" aria-autocomplete="list"
          placeholder="${db.running ? "Switch to another task" : "Find a task"}"
          maxlength="120" autocomplete="off" spellcheck="false">
        <div id="picker-list" role="listbox" aria-label="Tasks"></div>
      </div>
    </details>`;
}

const pickerProject = project =>
  `<span class="picker-project">${dot(project.color)}<span>${escapeHtml(project.name)}</span></span>`;

/* Opening it runs showPicker(), through the menu behavior in components.js. */
const openPicker = () => ($(".picker").open = true);

function showPicker() {
  $("#picker-search").value = "";
  renderPickerList();
  $("#picker-search").focus();
}

/* ---------- Results ---------- */

/*
 * Every word must match. Tasks matched by name come before the rest. The
 * running task is left out, because the list is then for switching.
 */
function findTasks(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (...texts) => {
    const text = texts.join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  };

  const tasks = db.tasks
    .filter(task => canTrack(task.id) && task.id !== db.running?.taskId)
    .sort(byLastTracked(entry => entry.taskId));

  const named = tasks.filter(task => matches(task.name));
  const related = tasks.filter(task => {
    const project = getProject(task.projectId);
    return !named.includes(task) &&
      matches(task.name, task.subcategory, project.name, project.category);
  });
  return [...named, ...related];
}

function renderPickerList() {
  const query = $("#picker-search").value.trim();
  const tasks = findTasks(query);
  const exists = db.tasks.some(task =>
    canTrack(task.id) && task.name.toLowerCase() === query.toLowerCase());

  const options = tasks.map(task => pickerOption("pick-task", { id: task.id }, `
    <span>${escapeHtml(task.name)} <small>${escapeHtml(task.subcategory)}</small></span>
    ${pickerProject(getProject(task.projectId))}`));

  if (query && !exists) {
    options.push(pickerOption("create-task", { name: query },
      `${icon("plus")}<span>Create “${escapeHtml(query)}”</span>`));
  }

  $("#picker-list").innerHTML = options.join("") ||
    emptyState(`${db.running ? "No other tasks" : "No tasks yet"}. Type a name to create one.`);
  highlightOption(0);
}

const pickerOption = (action, data, content) => `
  <button type="button" role="option" tabindex="-1" class="menu-item"
    ${actionAttributes(action, data)}>${content}</button>`;

/* ---------- Choosing ---------- */

/* Past either end, it wraps around. */
function highlightOption(index) {
  const options = $$("#picker-list [role=option]");
  const active = options.at(index % options.length);

  options.forEach((option, position) => {
    option.id = `picker-option-${position}`;
    option.setAttribute("aria-selected", option === active);
  });
  $("#picker-search").setAttribute("aria-activedescendant", active?.id ?? "");
  active?.scrollIntoView({ block: "nearest" });
}

/* While a timer runs, picking another task switches to it. */
function pickTask(taskId) {
  if (!db.running) {
    selectTask(getTask(taskId).projectId, taskId);
    renderTimerBar();
  } else {
    startTimer(taskId);
  }
  $(".picker summary").focus();
}

const PICKER_KEYS = {
  ArrowDown: (options, index) => highlightOption(index + 1),
  ArrowUp: (options, index) => highlightOption(index - 1),
  Enter: (options, index) => options[index]?.click()
};

document.addEventListener("keydown", event => {
  const run = PICKER_KEYS[event.key];
  if (!run || event.target.id !== "picker-search" || event.isComposing) return;

  event.preventDefault();
  const options = $$("#picker-list [role=option]");
  if (options.length) {
    run(options, options.findIndex(option => option.getAttribute("aria-selected") === "true"));
  }
});

document.addEventListener("input", event => {
  if (event.target.id === "picker-search") renderPickerList();
});

/* Tabbing away closes it. */
document.addEventListener("focusout", event => {
  const picker = event.target.closest?.(".picker[open]");
  if (picker && event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
});
