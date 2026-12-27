"use strict";

/* The timer bar at the top of every page. */

function startTimer(taskId = state.taskId) {
  if (!getTask(taskId)) return notice("Create or select a task first.");
  if (!canTrack(taskId)) {
    return notice("Restore this task and its project before starting a timer.");
  }
  if (db.running) {
    return notice("Stop the current timer before starting another task.");
  }

  selectTask(getTask(taskId).projectId, taskId);
  db.running = { taskId, start: Date.now() };
  save();
  render();
}

function stopTimer() {
  if (!db.running) return;

  db.entries.push({ id: createId(), ...db.running, end: Date.now() });
  db.running = null;
  const saved = save();
  render();
  if (saved) notice("Time entry saved.");
}

const elapsedClock = () =>
  formatClock(db.running ? Date.now() - db.running.start : 0);

function renderTimerBar() {
  normalizeSelection();

  const running = Boolean(db.running);
  const locked = running ? "disabled" : "";
  const projects = activeProjects();
  const tasks = activeTasksIn(state.projectId);
  const project = getProject(state.projectId);

  const button = running
    ? `<button type="button" class="play stop" data-action="stop"
        aria-label="Stop timer" title="Stop timer (S)">${icon("stop")}</button>`
    : `<button type="button" class="play" data-action="start"
        aria-label="Start timer" title="Start timer (N)"
        ${canTrack(state.taskId) ? "" : "disabled"}>${icon("play")}</button>`;

  const bar = $("#timer");
  bar.classList.toggle("running", running);
  bar.innerHTML = `
    <select id="task-select" class="task-select" aria-label="Task" ${locked}>
      ${optionList(tasks, state.taskId) || '<option value="">No tasks yet</option>'}
    </select>
    <label class="project-select">
      ${project ? dot(project.color) : ""}
      <select id="project-select" aria-label="Project" ${locked}>
        ${optionList(projects, state.projectId) || '<option value="">No active projects</option>'}
      </select>
    </label>
    <button type="button" class="ghost" data-action="new-task" ${locked}>
      ${icon("plus")}Task
    </button>
    <button type="button" class="ghost" data-action="add-entry" title="Add past time (+)">
      ${icon("plus")}Past time
    </button>
    <div class="clock" id="clock" role="timer">${elapsedClock()}</div>
    ${button}`;
}

/* Updates in place, so focus and open menus are left alone. */
function tickTimerBar() {
  if (db.running) $("#clock").textContent = elapsedClock();
}
