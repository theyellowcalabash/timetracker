"use strict";

/* The timer bar at the top of every page. */

/* How long a timer runs before asking whether it was forgotten. */
const LONG_TIMER = 4 * HOUR;

function startTimer(taskId = state.taskId, note = "") {
  if (!getTask(taskId)) return notice("Create or select a task first.");
  if (!canTrack(taskId)) {
    return notice("Restore this task and its project before starting a timer.");
  }
  if (db.running?.taskId === taskId) return notice("This task is already running.");

  if (preferences.focus.on) prepareChime();

  if (db.running) {
    changeWithUndo(`Switched to ${getTask(taskId).name}.`, () => beginTimer(taskId, note));
    return;
  }
  beginTimer(taskId, note);
  save();
  render();
}

/* Starts a saved entry's task and note again, from now. */
function startEntry(entryId) {
  const entry = getEntry(entryId);
  if (!entry) return notice("This saved entry could not be found.");
  closeDialog();   /* May be opened from the entry's own form */
  startTimer(entry.taskId, entry.note);
}

/*
 * Starts timing a task, and saves the one that was running up to now.
 * A focus session carries over. A note typed in the timer bar replaces
 * the one given. The caller saves the workspace.
 */
function beginTimer(taskId, note = "") {
  const now = Date.now();
  const session = db.running?.focusEnd;
  const focusEnd = session > now ? session : newFocusEnd(now);
  if (db.running) finishTimer(runningEnd(now));

  selectTask(getTask(taskId).projectId, taskId);
  db.running = { taskId, start: now, note: state.note.trim() || note, focusEnd };
  state.note = "";
  state.breakEnd = null;
}

/* Turns the running timer into an entry. The caller saves it. */
function finishTimer(end) {
  const { taskId, start, note = "" } = db.running;
  db.entries.push({ id: createId(), taskId, start, end, note: note.trim() });
  db.running = null;
}

function stopTimer() {
  if (!db.running) return;

  finishTimer(runningEnd());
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

/*
 * "Keep running" restarts the wait, so a forgotten timer asks again.
 * Focus sessions stop by themselves.
 */
function isLongTimer() {
  if (!db.running || db.running.focusEnd) return false;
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

/* Time left in a focus session or break; otherwise time so far. */
function clockText() {
  if (countdownEnd() != null) return formatCountdown(countdownEnd() - Date.now());
  if (db.running) return formatClock(Date.now() - db.running.start);
  return preferences.focus.on ? formatCountdown(preferences.focus.work * MINUTE) : formatClock(0);
}

function renderTimerBar() {
  normalizeSelection();

  const running = Boolean(db.running);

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
    : state.breakEnd
      ? '<button type="button" class="ghost" data-action="end-break">Skip break</button>'
      : "";

  /* Keep the cursor in the note if it is being typed. */
  const typing = document.activeElement?.id === "timer-note" ? document.activeElement : null;
  const cursor = typing && [typing.selectionStart, typing.selectionEnd];

  const bar = $("#timer");
  bar.classList.toggle("running", running);
  bar.innerHTML = `
    ${taskPicker()}
    <input id="timer-note" class="timer-note" aria-label="Note" placeholder="Add a note"
      maxlength="${NOTE_LENGTH}" autocomplete="off"
      value="${escapeHtml(running ? db.running.note : state.note)}">
    <button type="button" class="ghost" data-action="new-task">
      ${icon("plus")}Task
    </button>
    <button type="button" class="ghost" data-action="add-entry" title="Add past time (+)">
      ${icon("plus")}Past time
    </button>
    ${menu}
    <div class="clock" id="clock" role="timer">${clockText()}</div>
    ${button}`;

  if (cursor) {
    $("#timer-note").focus();
    $("#timer-note").setSelectionRange(...cursor);
  }
  updateTimerWarning();
  updatePageTitle();
}

/* Updates in place, so focus and open menus are left alone. */
function tickTimerBar() {
  tickFocus();
  if (!db.running && !state.breakEnd) return;
  $("#clock").textContent = clockText();
  updateTimerWarning();
  updatePageTitle();
}
