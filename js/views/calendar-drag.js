"use strict";

/*
 * Dragging in the calendar:
 *
 *   on a day           adds time
 *   on an entry        moves it, or copies it while Ctrl or Option is held
 *   on its copy icon   copies it
 *   on its edge        changes when it started or ended
 *
 * The listeners are on the document, so they work after every render.
 */

const SNAP_MINUTES = 15;
const DRAG_THRESHOLD = 4;   /* Pixels that separate a drag from a click */
const SCROLL_EDGE = 40;     /* Pixels from the edge where dragging scrolls */

/*
 * The drag in progress, or null:
 *   mode       "add", "move", "start", or "end"
 *   entry      The saved entry, unless adding
 *   copyIcon   Whether it began on the copy icon
 *   from, at   Where the pointer was, and is: { x, y, day, minute }
 *   copying    Whether dropping would copy it
 *   moved      Whether it has gone far enough to be a drag, not a click
 *   active     Whether dropping does anything; adding needs no movement
 *   canceled   Whether Escape was pressed
 */
let drag = null;

/* ---------- Where and when ---------- */

const snap = minute => Math.round(minute / SNAP_MINUTES) * SNAP_MINUTES;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/* The nearest day column, and the exact minute down it. */
function calendarPoint({ clientX: x, clientY: y }) {
  const columns = $$(".calendar-day");
  const day = columns.findIndex(column => x < column.getBoundingClientRect().right);
  const { top } = columns[0].getBoundingClientRect();
  return {
    x, y,
    day: day === -1 ? columns.length - 1 : day,
    minute: clamp(y - top, 0, MINUTES_PER_DAY)
  };
}

/* setMinutes follows the local clock and rolls 1440 to midnight. */
const timeAt = (day, minute) => addDays(state.week, day).setMinutes(minute);

/* Quarter hours just before or after a time. */
const SNAP = SNAP_MINUTES * MINUTE;
const stepBefore = time => Math.ceil(time / SNAP) * SNAP - SNAP;
const stepAfter = time => Math.floor(time / SNAP) * SNAP + SNAP;

/* The times that dropping now would give. */
const DRAG_TIMES = {
  /* A plain click selects a single step. */
  add({ from, at }) {
    const start = Math.min(snap(from.minute), snap(at.minute), MINUTES_PER_DAY - SNAP_MINUTES);
    const end = Math.max(snap(from.minute), snap(at.minute), start + SNAP_MINUTES);
    return { start: timeAt(from.day, start), end: timeAt(from.day, end) };
  },

  /* Moves in steps, so sideways drags keep the exact time of day. */
  move({ entry, from, at }) {
    const length = entry.end - entry.start;
    const first = minuteOfDay(entry.start);
    const room = MINUTES_PER_DAY - first - length / MINUTE;   /* Before midnight */
    const minutes = clamp(snap(at.minute - from.minute), -first, Math.max(0, room));

    const start = shiftTime(entry.start, at.day - from.day, minutes);
    return { start, end: start + length };
  },

  start: ({ entry, from, at }) => ({
    start: Math.min(timeAt(from.day, snap(at.minute)), stepBefore(entry.end)),
    end: entry.end
  }),

  end: ({ entry, from, at }) => ({
    start: entry.start,
    end: Math.max(timeAt(from.day, snap(at.minute)), stepAfter(entry.start))
  })
};

const isCopying = event =>
  drag.mode === "move" && (drag.copyIcon || event.ctrlKey || event.altKey);

/* ---------- Preview ---------- */

function paintDrag() {
  clearPreview();
  const { mode, entry, copying } = drag;
  const times = DRAG_TIMES[mode](drag);
  const task = entry && getTask(entry.taskId);
  const future = entry && times.end > Date.now();

  $$(".calendar-day").forEach(column => {
    const span = spanOnDay(times, dayDate(column.dataset.day));
    if (span.bottom <= span.top) return;

    const preview = document.createElement("div");
    preview.className = `calendar-selection ${future ? "future" : ""}`;
    preview.style.top = `${span.top}px`;
    preview.style.height = `${span.bottom - span.top}px`;
    if (task) preview.style.setProperty("--color", safeColor(getProject(task.projectId).color));
    preview.innerHTML = `
      ${task ? `<strong>${escapeHtml(task.name)}</strong>` : ""}
      <span>${future ? "Can't end in the future" : timeRange(times)}</span>`;
    column.append(preview);
  });

  $(".calendar").dataset.dragging = copying ? "copy" : mode;
  if (entry && !copying) {
    $$(".calendar-event").forEach(event =>
      event.classList.toggle("dragging", event.dataset.entry === entry.id));
  }
}

function clearPreview() {
  $$(".calendar-selection").forEach(preview => preview.remove());
  $$(".calendar-event.dragging").forEach(event => event.classList.remove("dragging"));
  delete $(".calendar")?.dataset.dragging;
}

/* Shows an end at midnight as 24:00. */
const timeRange = ({ start, end }) =>
  `${formatTime(start)} – ${formatMinute(minuteOfDay(end) || MINUTES_PER_DAY)}`;

/* ---------- Dropping ---------- */

function dropEntry({ mode, entry, copying }, times) {
  if (times.start === entry.start && times.end === entry.end) return;
  if (times.end > Date.now()) return notice("Tracked time cannot end in the future.");

  if (copying) {
    if (!canTrack(entry.taskId)) return notice(CANNOT_DUPLICATE);
    changeWithUndo("Time entry duplicated.", () =>
      db.entries.push({ ...entry, id: createId(), ...times }));
    return;
  }
  changeWithUndo(mode === "move" ? "Time entry moved." : "Time entry updated.", () =>
    Object.assign(getEntry(entry.id), times));
}

/* Releasing the button after a drag also clicks whatever is under it. */
function ignoreNextClick() {
  const ignore = event => event.stopPropagation();
  window.addEventListener("click", ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", ignore, { capture: true }));
}

/* ---------- Pointer and keys ---------- */

document.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || !event.target.closest(".calendar-day")) return;
  if (event.target.closest(".event-start, .event-delete")) return;   /* Only clicked, so a slip can't move the entry */

  const block = event.target.closest(".calendar-event");
  const entry = block && getEntry(block.dataset.entry);
  if (block && !entry) return;   /* The running timer can only be clicked */

  const from = calendarPoint(event);
  drag = {
    pointerId: event.pointerId,
    mode: entry ? event.target.dataset.edge ?? "move" : "add",
    entry,
    copyIcon: Boolean(event.target.closest(".event-copy")),
    from,
    at: from,
    active: !entry
  };
  if (drag.active) {
    event.preventDefault();
    paintDrag();
  }
});

document.addEventListener("pointermove", event => {
  if (drag?.pointerId !== event.pointerId) return;
  if (!event.buttons || !$(".calendar")) return stopDrag();   /* Released elsewhere */
  if (drag.canceled) return;

  drag.at = calendarPoint(event);
  drag.copying = isCopying(event);

  if (!drag.moved) {
    const { from, at } = drag;
    if (Math.hypot(at.x - from.x, at.y - from.y) < DRAG_THRESHOLD) return;
    drag.moved = true;
    drag.active = true;
    requestAnimationFrame(scrollWhileDragging);
  }
  paintDrag();
});

document.addEventListener("pointerup", event => {
  if (drag?.pointerId !== event.pointerId) return;
  const finished = drag;
  stopDrag();

  if (!finished.active || !$(".calendar")) return;   /* A click */
  ignoreNextClick();
  if (finished.canceled) return;

  const times = DRAG_TIMES[finished.mode](finished);
  if (finished.mode === "add") openEntryForm(times);
  else dropEntry(finished, times);
});

document.addEventListener("pointercancel", event => {
  if (drag?.pointerId === event.pointerId) stopDrag();
});

function stopDrag() {
  clearPreview();
  drag = null;
}

/* Escape cancels, and Ctrl or Option can be pressed partway. */
function updateDragKeys(event) {
  if (!drag?.active || drag.canceled || !$(".calendar")) return;

  if (event.key === "Escape") {
    drag.canceled = true;
    clearPreview();
  } else if (["Control", "Alt"].includes(event.key)) {
    event.preventDefault();   /* Alt opens a browser menu on Windows */
    drag.copying = isCopying(event);
    paintDrag();
  }
}

document.addEventListener("keydown", updateDragKeys);
document.addEventListener("keyup", updateDragKeys);

/* Runs every frame, so holding still near an edge keeps scrolling. */
function scrollWhileDragging() {
  const calendar = $(".calendar");
  if (!drag || drag.canceled || !calendar) return;

  const box = calendar.getBoundingClientRect();
  const top = box.top + $(".calendar-header").offsetHeight;
  const left = box.left + $(".hour-labels").offsetWidth;

  /* Speeds up toward the edge. */
  const speed = (position, start, end) =>
    (Math.max(0, position - end + SCROLL_EDGE) - Math.max(0, start + SCROLL_EDGE - position)) / 4;

  const before = [calendar.scrollLeft, calendar.scrollTop];
  calendar.scrollBy(speed(drag.at.x, left, box.right), speed(drag.at.y, top, box.bottom));

  if (before[0] !== calendar.scrollLeft || before[1] !== calendar.scrollTop) {
    drag.at = calendarPoint({ clientX: drag.at.x, clientY: drag.at.y });
    paintDrag();
  }
  requestAnimationFrame(scrollWhileDragging);
}
