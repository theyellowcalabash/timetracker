"use strict";

/* Hourly week calendar. One pixel is one minute. */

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
      Drag on a day to add time. Drag an entry to move it, its edge to resize it,
      or its copy icon to duplicate it. Click it to edit.
    </p>`;
}

/* scroll is where the calendar was, if it was already open. */
function mountCalendar(scroll = { left: 0, top: FIRST_VISIBLE_HOUR * 60 }) {
  $(".calendar").scrollTo({ ...scroll, behavior: "instant" });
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

/* The minutes of a day that a time range covers. */
function spanOnDay({ start, end }, day) {
  const nextDay = addDays(day, 1);
  if (end <= +day || start >= +nextDay) return { top: 0, bottom: 0 };
  return {
    top: start <= +day ? 0 : minuteOfDay(start),
    bottom: end >= +nextDay ? MINUTES_PER_DAY : minuteOfDay(end)
  };
}

function calendarEvent({ entry, lane, laneCount }, day) {
  const task = getTask(entry.taskId);
  const project = getProject(task.projectId);

  const { top, bottom } = spanOnDay(entry, day);
  const height = Math.max(6, bottom - top);

  const length = formatDuration(entry.end - entry.start);
  const title = [task.name, entry.note, project.name, entryTimes(entry), length]
    .filter(Boolean).join(" · ");

  return `
    <div class="calendar-event ${entry.live ? "live" : ""}" data-entry="${escapeHtml(entry.id)}"
      style="--color:${safeColor(project.color)};
        top:${top}px; height:${height}px;
        left:calc(${lane / laneCount * 100}% + 2px);
        width:calc(${100 / laneCount}% - 4px)">
      <button type="button" class="event-main"
        aria-label="${escapeHtml(`${entry.live ? "Edit running timer" : "Edit entry"}: ${title}`)}"
        title="${escapeHtml(title)}"
        ${actionAttributes(entry.live ? "edit-running" : "edit-entry", { id: entry.id })}>
        <strong>${escapeHtml(task.name)}</strong>
        <span class="event-note" ${noteAttributes(entry)}>${escapeHtml(entry.note)}</span>
        <span>${escapeHtml(project.name)}</span>
        <span>${entryTimes(entry)}</span>
        <span>${entry.live ? "Running" : length}</span>
      </button>
      ${entry.live ? "" : eventHandles(entry)}
    </div>`;
}

/*
 * What calendar-drag.js drags. An entry crossing midnight only has an edge
 * where it really starts or ends. The buttons are skipped by Tab, because
 * the entry's form has the same ones.
 */
function eventHandles(entry) {
  const saved = getEntry(entry.id);
  return `
    ${saved.start === entry.start ? '<div class="event-edge" data-edge="start"></div>' : ""}
    ${saved.end === entry.end ? '<div class="event-edge" data-edge="end"></div>' : ""}
    <div class="event-actions">
      <button type="button" class="event-start" tabindex="-1" aria-label="Start again now" title="Start again now"
        ${actionAttributes("start-entry", { id: entry.id })}>${icon("play")}</button>
      <button type="button" class="event-copy" tabindex="-1"
        aria-label="Duplicate" title="Drag to another day to duplicate"
        ${actionAttributes("duplicate-entry", { id: entry.id })}>${icon("copy")}</button>
      <button type="button" class="event-delete" tabindex="-1" aria-label="Delete" title="Delete"
        ${actionAttributes("delete-entry", { id: entry.id })}>${icon("trash")}</button>
    </div>`;
}
