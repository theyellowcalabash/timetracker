"use strict";

/* Hourly week calendar. One pixel is one minute. */

const SNAP_MINUTES = 15;
const FIRST_VISIBLE_HOUR = 7;

const isToday = day => dayKey(day) === dayKey(new Date());
const dayTotal = day => formatDuration(totalTime(entriesOn(day)));

function calendarView(week) {
  const hours = Array.from({ length: 24 }, (_, hour) => hour);

  return `
    <div class="card calendar">
      <div class="calendar-grid">
        <div class="calendar-header">
          <div></div>
          ${week.map(day => `
            <div class="${isToday(day) ? "is-today" : ""}">
              <span class="day-number">${day.getDate()}</span>
              <span class="day-name">${formatDate(day, { weekday: "short" })}</span>
              <small data-total-day="${dayKey(day)}">${dayTotal(day)}</small>
            </div>`).join("")}
        </div>
        <div class="calendar-body">
          <div class="hour-labels">
            ${hours.map(hour => `<div>${formatMinute(hour * 60)}</div>`).join("")}
          </div>
          ${week.map(day => `
            <div class="calendar-day" data-day="${dayKey(day)}"
              aria-label="${escapeHtml(formatDate(day))}: drag to add time">
              ${calendarEvents(day)}
              ${isToday(day) ? '<div class="now-line"></div>' : ""}
            </div>`).join("")}
        </div>
      </div>
    </div>
    <p class="hint">
      Drag on a day to add time, or click an entry to edit it.
      For time that crosses midnight, use “Past time”.
    </p>`;
}

function mountCalendar() {
  $$(".calendar-day").forEach(enableDragToAdd);
  $(".calendar").scrollTop = FIRST_VISIBLE_HOUR * 60;
  moveNowLine();
}

function tickCalendar() {
  $$("[data-total-day]").forEach(label => {
    label.textContent = dayTotal(dayDate(label.dataset.totalDay));
  });
}

function moveNowLine() {
  const line = $(".now-line");
  if (line) line.style.top = `${minuteOfDay(Date.now())}px`;
}

/* ---------- Events ---------- */

function calendarEvents(day) {
  const entries = entriesOn(day)
    .sort((a, b) => a.start - b.start || a.end - b.end);

  return overlapGroups(entries)
    .flatMap(assignLanes)
    .map(placed => calendarEvent(placed, day))
    .join("");
}

/* Splits sorted entries into runs that overlap each other. */
function overlapGroups(entries) {
  const groups = [];
  let groupEnd = -Infinity;

  entries.forEach(entry => {
    if (entry.start >= groupEnd) {
      groups.push([]);
      groupEnd = -Infinity;
    }
    groups.at(-1).push(entry);
    groupEnd = Math.max(groupEnd, entry.end);
  });
  return groups;
}

/* Puts overlapping entries side by side, reusing lanes as they free up. */
function assignLanes(group) {
  const laneEnds = [];

  const placed = group.map(entry => {
    let lane = laneEnds.findIndex(end => end <= entry.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = entry.end;
    return { entry, lane };
  });
  return placed.map(item => ({ ...item, laneCount: laneEnds.length }));
}

function calendarEvent({ entry, lane, laneCount }, day) {
  const task = getTask(entry.taskId);
  const project = getProject(task.projectId);

  const top = entry.start <= +day ? 0 : minuteOfDay(entry.start);
  const bottom = entry.end >= +addDays(day, 1) ? MINUTES_PER_DAY : minuteOfDay(entry.end);
  const height = Math.max(6, bottom - top);

  const length = formatDuration(entry.end - entry.start);
  const title = [task.name, entry.note, project.name, entryTimes(entry), length]
    .filter(Boolean).join(" · ");

  return `
    <button type="button"
      class="calendar-event ${entry.live ? "live" : ""}"
      aria-label="${escapeHtml(`${entry.live ? "Edit running timer" : "Edit entry"}: ${title}`)}"
      title="${escapeHtml(title)}"
      ${actionAttributes(entry.live ? "edit-running" : "edit-entry", { id: entry.id })}
      style="--color:${safeColor(project.color)};
        top:${top}px; height:${height}px;
        left:calc(${lane / laneCount * 100}% + 2px);
        width:calc(${100 / laneCount}% - 4px)">
      <strong>${escapeHtml(task.name)}</strong>
      <span class="event-note" ${noteAttributes(entry)}>${escapeHtml(entry.note)}</span>
      <span>${escapeHtml(project.name)}</span>
      <span>${entryTimes(entry)}</span>
      <span>${entry.live ? "Running" : length}</span>
    </button>`;
}

/* ---------- Drag to add ---------- */

function enableDragToAdd(column) {
  let drag = null;

  function minuteAt(event) {
    const offset = event.clientY - column.getBoundingClientRect().top;
    const minute = Math.round(offset / SNAP_MINUTES) * SNAP_MINUTES;
    return Math.max(0, Math.min(MINUTES_PER_DAY, minute));
  }

  /* A plain click selects a single step. */
  function selection() {
    const start = Math.min(drag.anchor, drag.current, MINUTES_PER_DAY - SNAP_MINUTES);
    const end = Math.max(drag.anchor, drag.current, start + SNAP_MINUTES);
    return { start, end };
  }

  function paint() {
    const { start, end } = selection();
    drag.preview.style.top = `${start}px`;
    drag.preview.style.height = `${end - start}px`;
    drag.preview.textContent = `${formatMinute(start)} – ${formatMinute(end)}`;
  }

  function finish() {
    drag?.preview.remove();
    drag = null;
  }

  const isDragging = event => drag?.pointerId === event.pointerId;

  column.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    if (event.target.closest(".calendar-event")) return;
    event.preventDefault();

    const preview = document.createElement("div");
    preview.className = "calendar-selection";
    column.append(preview);

    const minute = minuteAt(event);
    drag = { pointerId: event.pointerId, anchor: minute, current: minute, preview };
    column.setPointerCapture(event.pointerId);
    paint();
  });

  column.addEventListener("pointermove", event => {
    if (!isDragging(event)) return;
    drag.current = minuteAt(event);
    paint();
  });

  column.addEventListener("pointerup", event => {
    if (!isDragging(event)) return;
    const { start, end } = selection();
    finish();

    /* setMinutes follows the local clock and rolls 1440 to midnight. */
    const at = minute => dayDate(column.dataset.day).setMinutes(minute);
    openEntryForm({ start: at(start), end: at(end) });
  });

  column.addEventListener("pointercancel", finish);
  column.addEventListener("lostpointercapture", finish);
}
