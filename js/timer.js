"use strict";

/* The timer bar at the top of every page. */

/* How long a timer runs before asking whether it was forgotten. */
const LONG_TIMER = 4 * HOUR;

function startTimer(taskId = state.taskId) {
  if (!getTask(taskId)) return notice("Create or select a task first.");
  if (!canTrack(taskId)) {
    return notice("Restore this task and its project before starting a timer.");
  }
  if (db.running) {
    return notice("Stop the current timer before starting another task.");
  }

  selectTask(getTask(taskId).projectId, taskId);
  db.running = { taskId, start: Date.now(), note: state.note.trim() };
  state.note = "";
  save();
  render();
}

/* Turns the running timer into an entry. The caller saves it. */
function finishTimer(end) {
  const { taskId, start, note = "" } = db.running;
  db.entries.push({ id: createId(), taskId, start, end, note: note.trim() });
  db.running = null;
}

function stopTimer() {
  if (!db.running) return;

  finishTimer(Date.now());
  const saved = save();
  render();
  if (saved) notice("Time entry saved.");
}

function discardTimer() {
  if (!db.running) return;

  const elapsed = formatDuration(Date.now() - db.running.start);
  if (!confirm(`Discard this timer? Its ${elapsed} will not be saved.`)) return;

  db.running = null;
  const saved = save();
  render();
  if (saved) notice("Timer discarded.");
}

/* Before starting, the note is only kept on screen. */
function setTimerNote(note) {
  if (!db.running) {
    state.note = note;
    return;
  }
  db.running.note = note;
  save();
  $$("[data-live-note]").forEach(element => (element.textContent = note));
}

/* ---------- Forgotten timers ---------- */

/* "Keep running" restarts the wait, so a forgotten timer asks again. */
function isLongTimer() {
  if (!db.running) return false;
  const { start, checkedAt = 0 } = db.running;
  return Date.now() - Math.max(start, checkedAt) >= LONG_TIMER;
}

function updateTimerWarning() {
  $("#timer-warning").hidden = !isLongTimer();
}

function keepRunning() {
  if (!db.running) return;
  db.running.checkedAt = Date.now();
  save();
  updateTimerWarning();
}

/* ---------- Timer bar ---------- */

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

  const menu = running
    ? moreMenu("Running timer actions", [
        { label: "Edit start time", action: "edit-running" },
        { label: "Stop at an earlier time", action: "stop-earlier" },
        { label: "Discard timer", action: "discard-timer" }
      ])
    : "";

  /* Keep the cursor in the note if it is being typed. */
  const typing = document.activeElement?.id === "timer-note" ? document.activeElement : null;
  const cursor = typing && [typing.selectionStart, typing.selectionEnd];

  const bar = $("#timer");
  bar.classList.toggle("running", running);
  bar.innerHTML = `
    <select id="task-select" class="task-select" aria-label="Task" ${locked}>
      ${optionList(tasks, state.taskId) || '<option value="">No tasks yet</option>'}
    </select>
    <input id="timer-note" class="timer-note" aria-label="Note" placeholder="Add a note"
      maxlength="${NOTE_LENGTH}" autocomplete="off"
      value="${escapeHtml(running ? db.running.note : state.note)}">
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
    ${menu}
    <div class="clock" id="clock" role="timer">${elapsedClock()}</div>
    ${button}`;

  if (cursor) {
    $("#timer-note").focus();
    $("#timer-note").setSelectionRange(...cursor);
  }
  updateTimerWarning();
}

/* Updates in place, so focus and open menus are left alone. */
function tickTimerBar() {
  if (!db.running) return;
  $("#clock").textContent = elapsedClock();
  updateTimerWarning();
}
