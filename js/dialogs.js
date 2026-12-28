"use strict";

/* Create and edit forms, all shown in the one <dialog>. */

const closeDialog = () => $("#dialog").close();

/*
 * onSubmit(values) validates and applies the form. It returns
 * { error } to keep the dialog open, or { message } once applied.
 */
function openFormDialog({ title, fields, submitLabel, onSubmit }) {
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
        Object.assign(project, details);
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

/* Pass a task to edit it, or a projectId to preselect for a new one. */
function openTaskForm({ task, projectId = state.projectId } = {}) {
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
        label: "Name", name: "name", value: task?.name,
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
        Object.assign(task, details);
        return { message: "Task updated." };
      }

      const created = {
        id: createId(),
        projectId: String(values.get("projectId")),
        ...details
      };
      db.tasks.push(created);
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
 * Pass an entry to edit it. Otherwise adds past time, defaulting to
 * the last hour.
 *
 * New time can only go to active tasks, or a task created on the spot.
 * Edits may also use archived ones, so history can be corrected.
 */
function openEntryForm({ entry, start, end } = {}) {
  const projects = entry ? db.projects : activeProjects();
  if (!projects.length) {
    return notice("Create or restore a project before adding time.");
  }

  const original = entry ? { ...entry } : defaultEntryTimes(start, end);
  const selectedTaskId = entry ? entry.taskId : state.taskId;
  const selectedProjectId = entry ? getTask(entry.taskId).projectId : state.projectId;

  const seconds = Boolean(entry);

  const form = openFormDialog({
    title: entry ? "Edit time entry" : "Add past time",
    submitLabel: entry ? "Save changes" : "Add time",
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
      ${noteField(entry?.note)}
      <output class="form-duration"></output>`,

    onSubmit(values) {
      const times = readTimes();
      if (!isValidEntry(times)) return { error: "The end time must be after the start time." };
      if (times.end > Date.now()) return { error: "Tracked time cannot end in the future." };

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
        Object.assign(entry, details);
        return { message: "Time entry updated." };
      }

      db.entries.push({ id: createId(), ...details });
      if (!db.running) selectTask(projectId, taskId);
      return { message: "Past time added." };
    }
  });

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

  projectSelect.addEventListener("change", updateTasks);
  taskSelect.addEventListener("change", updateNewTask);
  form.elements.start.addEventListener("input", updateDuration);
  form.elements.end.addEventListener("input", updateDuration);

  updateTasks();
  updateDuration();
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
