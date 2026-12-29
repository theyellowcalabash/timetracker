"use strict";

/* Timer page: one week of entries as a list, calendar, or timesheet. */

const TIMER_VIEWS = {
  list: { label: "List", icon: "list", render: listView },
  calendar: { label: "Calendar", icon: "calendar", render: calendarView, mount: mountCalendar },
  timesheet: { label: "Timesheet", icon: "table", render: timesheetView }
};

function renderTimerPage() {
  const week = weekDays(state.week);
  const view = TIMER_VIEWS[state.view];

  /* Kept across renders, so the calendar doesn't jump after a change. */
  const calendar = $(".calendar");
  const scroll = calendar
    ? { left: calendar.scrollLeft, top: calendar.scrollTop }
    : undefined;

  $("#content").innerHTML = `
    <h1 class="visually-hidden">Timer</h1>
    <div class="toolbar">
      <div class="week-picker">
        ${iconButton("left", "Previous week", "week", { value: -1 })}
        <strong>${shortDate(week[0])} – ${shortDate(week[6])}, ${week[6].getFullYear()}</strong>
        ${iconButton("right", "Next week", "week", { value: 1 })}
        <button type="button" class="ghost" data-action="this-week">Today</button>
      </div>
      <div class="week-total">
        <span>Week total</span>
        <strong id="week-total">${weekTotal()}</strong>
      </div>
      <div class="toolbar-end">${tabs("Timer view", "view", TIMER_VIEWS, state.view)}</div>
    </div>
    ${view.render(week)}`;

  view.mount?.(scroll);
}

const weekTotal = () =>
  formatDuration(totalTime(entriesBetween(state.week, addDays(state.week, 7))));

/* Keeps totals current while the timer runs, without a full render. */
function tickTimerPage() {
  $("#week-total").textContent = weekTotal();
  if (state.view === "calendar") tickCalendar();
}

const entryTimes = entry =>
  `${formatTime(entry.start)} – ${entry.live ? "now" : formatTime(entry.end)}`;

/* The timer bar keeps a running entry's note current while you type. */
const noteAttributes = entry => entry.live ? "data-live-note" : "";

/* ---------- List ---------- */

function listView(week) {
  const days = [...week].reverse()
    .map(day => ({ day, entries: entriesOn(day).sort((a, b) => b.start - a.start) }))
    .filter(({ entries }) => entries.length);

  if (!days.length) {
    return `<div class="card">
      ${emptyState("No time tracked this week. Pick a task above and press play.")}
    </div>`;
  }

  return days.map(({ day, entries }) => `
    <section class="card day-card">
      <header>
        <h2>${dayTitle(day)}</h2>
        <strong>${formatDuration(totalTime(entries))}</strong>
      </header>
      ${entries.map(entryRow).join("")}
    </section>`).join("");
}

function dayTitle(day) {
  const names = {
    [dayKey(new Date())]: "Today",
    [dayKey(addDays(new Date(), -1))]: "Yesterday"
  };
  const fullDate = formatDate(day, { weekday: "long", month: "short", day: "numeric" });
  const name = names[dayKey(day)];
  return name ? `${name} <small>${fullDate}</small>` : fullDate;
}

function entryRow(entry) {
  const task = getTask(entry.taskId);
  const project = getProject(task.projectId);

  const actions = entry.live ? iconButton("edit", "Edit running timer", "edit-running") : `
    ${iconButton("play", `Start ${task.name}`, "start", { id: task.id })}
    ${iconButton("edit", "Edit time entry", "edit-entry", { id: entry.id })}
    ${iconButton("trash", "Delete time entry", "delete-entry", { id: entry.id })}`;

  return `
    <div class="entry">
      <div class="entry-name">
        <strong>${escapeHtml(task.name)}</strong>
        ${entry.live ? badge("Running") : ""}
        <span class="entry-project">
          ${dot(project.color)}${escapeHtml(project.name)}
          <small>${escapeHtml(subcategoryName(task))}</small>
        </span>
        <div class="entry-note" ${noteAttributes(entry)}>${escapeHtml(entry.note)}</div>
      </div>
      <span class="entry-times">${entryTimes(entry)}</span>
      <strong class="entry-duration">${formatDuration(entry.end - entry.start)}</strong>
      <div class="entry-actions">${actions}</div>
    </div>`;
}

/* ---------- Timesheet ---------- */

function timesheetView(week) {
  const entries = entriesBetween(state.week, addDays(state.week, 7));
  const tasks = db.tasks.filter(task => entries.some(entry => entry.taskId === task.id));

  if (!tasks.length) {
    return `<div class="card">
      ${emptyState("Track some time to fill in your timesheet.")}
    </div>`;
  }

  const byDay = week.map(entriesOn);
  const cell = list => {
    const ms = totalTime(list);
    return `<td class="num">${ms ? formatDuration(ms) : '<span class="muted">–</span>'}</td>`;
  };
  const totalCell = list =>
    `<td class="num"><strong>${formatDuration(totalTime(list))}</strong></td>`;

  const rows = tasks.map(task => {
    const project = getProject(task.projectId);
    const own = list => list.filter(entry => entry.taskId === task.id);
    return `
      <tr>
        <th scope="row">
          ${escapeHtml(task.name)}
          <small>${dot(project.color)}${escapeHtml(project.name)}</small>
        </th>
        ${byDay.map(list => cell(own(list))).join("")}
        ${totalCell(own(entries))}
      </tr>`;
  });

  return `
    <div class="card scroll">
      <table class="timesheet">
        <thead>
          <tr>
            <th scope="col">Task</th>
            ${week.map(day => `
              <th scope="col" class="num">
                ${formatDate(day, { weekday: "short" })} <span>${shortDate(day)}</span>
              </th>`).join("")}
            <th scope="col" class="num">Total</th>
          </tr>
        </thead>
        <tbody>${rows.join("")}</tbody>
        <tfoot>
          <tr>
            <th scope="row">Total</th>
            ${byDay.map(cell).join("")}
            ${totalCell(entries)}
          </tr>
        </tfoot>
      </table>
    </div>`;
}
