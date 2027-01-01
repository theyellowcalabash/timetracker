"use strict";

/* Create and edit forms, all shown in the one <dialog>. */

const closeDialog = () => $("#dialog").close();

/*
 * onSubmit(values) validates and applies the form. It returns
 * { error } to keep the dialog open, or { message } once applied.
 */
function openFormDialog({ title, fields, submitLabel, extraButtons = "", onSubmit }) {
  const dialog = $("#dialog");
  dialog.innerHTML = `
    <form class="form" aria-labelledby="dialog-title">
      <header>
        <h2 id="dialog-title">${escapeHtml(title)}</h2>
        ${iconButton("close", "Close", "close-dialog")}
      </header>
      ${fields}
      <p class="form-error" role="alert"></p>
      <footer>
        ${extraButtons}
        <button type="button" data-action="close-dialog">Cancel</button>
        <button type="submit" class="primary">${escapeHtml(submitLabel)}</button>
      </footer>
    </form>`;

  const form = $("form", dialog);
  form.addEventListener("submit", event => {
    event.preventDefault();

    const { error, message } = onSubmit(new FormData(form));
    if (error) {
      $(".form-error", form).textContent = error;
      return;
    }

    const saved = save();
    closeDialog();
    render();
    if (saved) notice(message);
  });

  dialog.showModal();
  return form;
}

/* Items are looked up again when saving, in case another tab changed them. */
const MISSING_ITEM = "This item no longer exists. It was removed in another tab.";
const TIMER_ENDED = "This timer has already stopped.";

const formText = (values, name) => String(values.get(name) ?? "").trim();

function textField({ label, name, value = "", maxlength = 120, placeholder = "", attributes = "" }) {
  return `
    <label>${escapeHtml(label)}
      <input name="${name}" value="${escapeHtml(value)}" maxlength="${maxlength}"
        placeholder="${escapeHtml(placeholder)}" ${attributes}>
    </label>`;
}

/* Text field suggesting values that are already in use. */
function suggestField({ suggestions, name, ...field }) {
  const listId = `${name}-suggestions`;
  const unique = [...new Set(suggestions)].filter(Boolean);
  return `
    ${textField({ ...field, name, maxlength: 100, attributes: `list="${listId}"` })}
    <datalist id="${listId}">
      ${unique.map(value => `<option value="${escapeHtml(value)}"></option>`).join("")}
    </datalist>`;
}

const noteField = value => textField({
  label: "Note", name: "note", value, maxlength: NOTE_LENGTH, placeholder: "Optional"
});

/* Seconds are only shown for saved times; new ones use whole minutes. */
const timeField = ({ label, name, value, seconds = false, attributes = "" }) => `
  <label>${escapeHtml(label)}
    <input type="datetime-local" name="${name}" required ${seconds ? 'step="1"' : ""}
      value="${dateTimeInput(value, seconds)}" ${attributes}>
  </label>`;

/*
 * Returns a function that reads a time field. An untouched field keeps
 * its original timestamp, because the input can't express milliseconds,
 * or which side of a clock change it is on.
 */
function timeReader(input, original) {
  const untouched = input.value;
  return () => input.value === untouched ? original : new Date(input.value).getTime();
}

/* ---------- Projects ---------- */

/* Pass a project to edit it, or nothing to create one. */
function openProjectForm(project) {
  openFormDialog({
    title: project ? "Edit project" : "New project",
    submitLabel: project ? "Save changes" : "Create project",
    fields: `
      ${textField({
        label: "Name", name: "name", value: project?.name,
        placeholder: "e.g. Biology 101", attributes: "required autofocus"
      })}
      ${suggestField({
        label: "Category", name: "category", value: project?.category,
        placeholder: "e.g. Classes",
        suggestions: db.projects.map(p => p.category)
      })}
      <div class="form-columns">
        <label>Color
          <input type="color" name="color"
            value="${safeColor(project ? project.color : COLORS[db.projects.length % COLORS.length])}">
        </label>
        ${textField({
          label: "Weekly goal (hours)", name: "weeklyGoal", value: project?.weeklyGoal,
          placeholder: "Optional, e.g. 6",
          attributes: `type="number" min="0" max="${HOURS_PER_WEEK}" step="any"`
        })}
      </div>
      ${project ? `<p class="hint">Changes also apply to this project's past reports.</p>` : ""}`,

    onSubmit(values) {
      const details = {
        name: formText(values, "name"),
        category: formText(values, "category"),
        color: safeColor(values.get("color")),
        /* Empty or 0 means no goal, which leaves nothing to save. */
        weeklyGoal: Number(formText(values, "weeklyGoal")) || undefined
      };
      if (!details.name) return { error: "Please enter a project name." };

      if (project) {
        const current = getProject(project.id);
        if (!current) return { error: MISSING_ITEM };
        Object.assign(current, details);
        return { message: "Project updated." };
      }

      const created = { id: createId(), ...details };
      db.projects.push(created);
      if (!db.running) selectTask(created.id);
      return { message: "Project created." };
    }
  });
}

/* ---------- Tasks ---------- */

/*
 * Pass a task to edit it. Otherwise creates one, with projectId and name
 * filled in. startNow switches the running timer to it.
 */
function openTaskForm({ task, projectId = state.projectId, name = "", startNow = false } = {}) {
  const projects = activeProjects();
  if (!task && !projects.length) {
    return notice("Create or restore a project before adding tasks.");
  }

  const project = task
    ? getProject(task.projectId)
    : projects.find(p => p.id === projectId) || projects[0];

  openFormDialog({
    title: task ? "Edit task" : "New task",
    submitLabel: task ? "Save changes" : "Create task",
    fields: `
      ${task
        ? `<p class="hint">${dot(project?.color)}${escapeHtml(project?.name)}</p>`
        : `<label>Project
            <select name="projectId">${optionList(projects, project.id)}</select>
          </label>`}
      ${textField({
        label: "Name", name: "name", value: task?.name ?? name,
        placeholder: "e.g. Review lecture notes", attributes: "required autofocus"
      })}
      ${suggestField({
        label: "Subcategory", name: "subcategory", value: task?.subcategory,
        placeholder: "Optional, e.g. Studying",
        suggestions: tasksIn(project?.id).map(t => t.subcategory)
      })}
      ${task ? `<p class="hint">Changes also apply to this task's past entries and reports.</p>` : ""}`,

    onSubmit(values) {
      const details = {
        name: formText(values, "name"),
        subcategory: formText(values, "subcategory")
      };
      if (!details.name) return { error: "Please enter a task name." };

      if (task) {
        const current = getTask(task.id);
        if (!current) return { error: MISSING_ITEM };
        Object.assign(current, details);
        return { message: "Task updated." };
      }

      const created = {
        id: createId(),
        projectId: String(values.get("projectId")),
        ...details
      };
      db.tasks.push(created);

      if (startNow && db.running) {
        beginTimer(created.id);
        return { message: `Switched to ${created.name}.` };
      }
      if (!db.running) selectTask(created.projectId, created.id);
      return { message: "Task created." };
    }
  });
}

/* ---------- Time entries ---------- */

const NEW_TASK = "__new__";
const NOTE_LENGTH = 500;

const nameWithStatus = item => item.name + (item.archived ? " (archived)" : "");

/*
 * Pass an entry to edit it, or copyOf to add a copy of one. Otherwise
 * adds past time, defaulting to the last hour.
 *
 * New time can only go to active tasks, or a task created on the spot.
 * Edits may also use archived ones, so history can be corrected.
 */
function openEntryForm({ entry, copyOf, start, end } = {}) {
  const projects = entry ? db.projects : activeProjects();
  if (!projects.length) {
    return notice("Create or restore a project before adding time.");
  }

  const original = entry ? { ...entry } : defaultEntryTimes(start, end);
  const source = entry ?? copyOf;
  const selectedTaskId = source ? source.taskId : state.taskId;
  const selectedProjectId = source ? getTask(source.taskId).projectId : state.projectId;

  const seconds = Boolean(source);

  const form = openFormDialog({
    title: entry ? "Edit time entry" : copyOf ? "Duplicate time entry" : "Add past time",
    submitLabel: entry ? "Save changes" : "Add time",
    extraButtons: entry ? `
      <button type="button" class="ghost" title="Start again now"
        ${actionAttributes("start-entry", { id: entry.id })}>
        ${icon("play")}Start
      </button>
      <button type="button" class="ghost" ${actionAttributes("duplicate-entry", { id: entry.id })}>
        ${icon("copy")}Duplicate
      </button>
      <button type="button" class="ghost danger" ${actionAttributes("delete-entry", { id: entry.id })}>
        ${icon("trash")}Delete
      </button>` : "",
    fields: `
      <div class="form-columns">
        <label>Project
          <select name="projectId" autofocus>
            ${optionList(projects, selectedProjectId, nameWithStatus)}
          </select>
        </label>
        <label>Task<select name="taskId"></select></label>
      </div>
      <div class="form-columns" data-new-task hidden>
        ${textField({ label: "New task name", name: "newTaskName", placeholder: "What did you work on?" })}
        ${textField({ label: "Subcategory", name: "subcategory", maxlength: 100, placeholder: "Optional" })}
      </div>
      <div class="form-columns">
        ${timeField({ label: "Start", name: "start", value: original.start, seconds })}
        ${timeField({ label: "End", name: "end", value: original.end, seconds })}
      </div>
      ${noteField(source?.note)}
      <output class="form-duration"></output>`,

    onSubmit(values) {
      const times = readTimes();
      if (!isValidEntry(times)) return { error: "The end time must be after the start time." };
      if (times.end > Date.now()) return { error: "Tracked time cannot end in the future." };
      if (entry && !getEntry(entry.id)) return { error: MISSING_ITEM };

      const projectId = String(values.get("projectId"));
      let taskId = String(values.get("taskId"));

      if (taskId === NEW_TASK) {
        const name = formText(values, "newTaskName");
        if (!name) return { error: "Enter a name for the new task." };

        taskId = createId();
        db.tasks.push({ id: taskId, projectId, name, subcategory: formText(values, "subcategory") });
      } else if (getTask(taskId)?.projectId !== projectId) {
        return { error: "Choose a task in the selected project." };
      }

      /* Show the week the entry landed in. */
      state.week = monday(times.start);

      const details = { taskId, ...times, note: formText(values, "note") };
      if (entry) {
        Object.assign(getEntry(entry.id), details);
        return { message: "Time entry updated." };
      }

      db.entries.push({ id: createId(), ...details });
      if (!db.running) selectTask(projectId, taskId);
      return { message: copyOf ? "Time entry duplicated." : "Past time added." };
    }
  });

  form.dataset.enterSaves = "";

  const { projectId: projectSelect, taskId: taskSelect, newTaskName } = form.elements;

  const readStart = timeReader(form.elements.start, original.start);
  const readEnd = timeReader(form.elements.end, original.end);
  const readTimes = () => ({ start: readStart(), end: readEnd() });

  function updateTasks() {
    const tasks = (entry ? tasksIn : activeTasksIn)(projectSelect.value);
    const selected = tasks.find(task => task.id === selectedTaskId) || tasks[0];

    taskSelect.innerHTML = optionList(tasks, selected?.id, nameWithStatus) + (entry
      ? (tasks.length ? "" : '<option value="">No tasks in this project</option>')
      : `<option value="${NEW_TASK}">+ Create a new task</option>`);

    $("[type=submit]", form).disabled = Boolean(entry) && !tasks.length;
    updateNewTask();
  }

  function updateNewTask() {
    const creating = taskSelect.value === NEW_TASK;
    $("[data-new-task]", form).hidden = !creating;
    newTaskName.required = creating;
  }

  function updateDuration() {
    const times = readTimes();
    $(".form-duration", form).textContent = isValidEntry(times)
      ? formatDuration(times.end - times.start)
      : "Choose an end time after the start time.";
  }

  if (copyOf) keepLength(form, () => readStart() + original.end - original.start);

  /* These use the saved entry, so they would lose unsaved edits. */
  form.addEventListener("input", () =>
    $$("[data-action=start-entry], [data-action=duplicate-entry]", form)
      .forEach(button => (button.disabled = true)));

  projectSelect.addEventListener("change", updateTasks);
  taskSelect.addEventListener("change", updateNewTask);
  form.elements.start.addEventListener("input", updateDuration);
  form.elements.end.addEventListener("input", updateDuration);

  updateTasks();
  updateDuration();
}

/*
 * In the time entry form, Enter saves even when no field is focused, or
 * when a closed menu is. Text and date fields already do this by
 * themselves, buttons use Enter to click, and open menus to choose.
 */
document.addEventListener("keydown", event => {
  const form = $("#dialog[open] [data-enter-saves]");
  if (!form || event.key !== "Enter" || event.isComposing) return;
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target.closest("button, input, option") || isOpenMenu(event.target)) return;

  event.preventDefault();
  /* Holding Enter to open the form must not also save it. */
  if (!event.repeat) $("[type=submit]", form).click();
});

/* Without :open support, menus count as open, so choosing can't save by accident. */
const isOpenMenu = element =>
  element.matches("select") && (!CSS.supports("selector(:open)") || element.matches(":open"));

/* Until the end is edited, it moves with the start: one change picks a new day. */
function keepLength(form, endFor) {
  const { start, end } = form.elements;
  let linked = true;
  end.addEventListener("input", () => (linked = false));
  start.addEventListener("input", () => {
    if (linked && start.value) end.value = dateTimeInput(endFor(), true);
  });
}

/* ---------- Running timer ---------- */

const runningTask = () => {
  const task = getTask(db.running.taskId);
  const project = getProject(task.projectId);
  return `<p>${dot(project.color)}${escapeHtml(`${task.name} · ${project.name}`)}</p>`;
};

function openRunningForm() {
  if (!db.running) return;
  const { start, note } = db.running;

  const form = openFormDialog({
    title: "Edit running timer",
    submitLabel: "Save changes",
    fields: `
      ${runningTask()}
      ${timeField({ label: "Start", name: "start", value: start, seconds: true, attributes: "autofocus" })}
      ${noteField(note)}
      <output class="form-duration"></output>`,

    onSubmit(values) {
      const newStart = readStart();
      if (!db.running) return { error: TIMER_ENDED };
      if (newStart > Date.now()) return { error: "The start time cannot be in the future." };

      Object.assign(db.running, { start: newStart, note: formText(values, "note") });
      return { message: "Timer updated." };
    }
  });

  const readStart = timeReader(form.elements.start, start);

  function updateDuration() {
    const elapsed = Date.now() - readStart();
    $(".form-duration", form).textContent = elapsed >= 0
      ? `${formatDuration(elapsed)} so far`
      : "Choose a start time in the past.";
  }

  form.elements.start.addEventListener("input", updateDuration);
  updateDuration();
}

/* For a timer that was left running after the work ended. */
function openStopForm() {
  if (!db.running) return;
  const { start } = db.running;
  const now = Date.now();

  const form = openFormDialog({
    title: "Stop at an earlier time",
    submitLabel: "Stop timer",
    fields: `
      ${runningTask()}
      <p class="hint">Started ${shortDate(start)} at ${formatTime(start)}</p>
      ${timeField({ label: "End", name: "end", value: now, seconds: true, attributes: "autofocus" })}
      <output class="form-duration"></output>`,

    onSubmit() {
      const end = readEnd();
      if (!db.running) return { error: TIMER_ENDED };
      if (!isValidEntry({ start, end })) return { error: "The end time must be after the timer started." };
      if (end > Date.now()) return { error: "Tracked time cannot end in the future." };

      finishTimer(end);
      /* Show the week the entry landed in. */
      state.week = monday(start);
      return { message: "Time entry saved." };
    }
  });

  const readEnd = timeReader(form.elements.end, now);

  function updateDuration() {
    const end = readEnd();
    $(".form-duration", form).textContent = isValidEntry({ start, end })
      ? formatDuration(end - start)
      : "Choose an end time after the timer started.";
  }

  form.elements.end.addEventListener("input", updateDuration);
  updateDuration();
}

/* ---------- Saved entries ---------- */

/* Whole minutes, because the form's inputs have no seconds. */
function defaultEntryTimes(start, end) {
  const now = new Date().setSeconds(0, 0);
  return {
    start: start == null ? now - HOUR : +start,
    end: end == null ? now : +end
  };
}

function editEntry(entryId) {
  const entry = getEntry(entryId);
  if (!entry) return notice("This saved entry could not be found.");
  if (!getTask(entry.taskId)) return notice("The entry's task could not be found.");
  openEntryForm({ entry });
}

const CANNOT_DUPLICATE = "Restore this task and its project before duplicating its time.";

/* Opens a copy at the same time today, or yesterday if that is still to come. */
function duplicateEntry(entryId) {
  const entry = getEntry(entryId);
  if (!entry) return notice("This saved entry could not be found.");

  closeDialog();   /* May be opened from the entry's own form */
  if (!canTrack(entry.taskId)) return notice(CANNOT_DUPLICATE);

  const today = dayDate(dayKey(new Date()));
  const daysAgo = Math.round((today - dayDate(dayKey(entry.start))) / (24 * HOUR));
  const length = entry.end - entry.start;

  let start = shiftTime(entry.start, daysAgo);
  if (start + length > Date.now()) start = shiftTime(start, -1);
  openEntryForm({ copyOf: entry, start, end: start + length });
}
