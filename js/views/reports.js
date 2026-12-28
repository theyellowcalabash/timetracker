"use strict";

/* Reports page: tracked time by project, subcategory, or task, and over time. */

const REPORT_GROUPS = {
  project: "By project",
  subcategory: "By subcategory",
  task: "By task"
};

/* Quick date ranges. Each returns its first and last day. */
const weekRange = offset => {
  const start = addDays(monday(new Date()), offset * 7);
  return { from: dayKey(start), to: dayKey(addDays(start, 6)) };
};

const REPORT_RANGES = {
  "this-week": { label: "This week", days: () => weekRange(0) },
  "last-week": { label: "Last week", days: () => weekRange(-1) },
  "this-month": { label: "This month", days: () => monthRange(0) },
  "last-month": { label: "Last month", days: () => monthRange(-1) }
};

/* The quick range matching the chosen dates, if any. */
const currentRange = () => Object.keys(REPORT_RANGES).find(name => {
  const { from, to } = REPORT_RANGES[name].days();
  return from === state.from && to === state.to;
});

const inReportFilter = task => !state.filter || task.projectId === state.filter;

function reportData() {
  const entries = entriesBetween(dayDate(state.from), addDays(dayDate(state.to), 1))
    .filter(entry => inReportFilter(getTask(entry.taskId)));

  /* Based on every task, so colors don't shift with the date range. */
  const taskColors = new Map(
    db.tasks.filter(inReportFilter)
      .map((task, index) => [task.id, COLORS[index % COLORS.length]])
  );

  const groups = new Map();

  const describe = {
    project: (task, project) =>
      ({ key: project.id, name: project.name, color: project.color }),
    task: (task, project) => ({
      key: task.id,
      name: state.filter ? task.name : `${task.name} · ${project.name}`,
      color: taskColors.get(task.id)
    }),
    subcategory: task => ({
      key: subcategoryName(task),
      name: subcategoryName(task),
      color: COLORS[groups.size % COLORS.length]
    })
  }[state.group];

  entries.forEach(entry => {
    const task = getTask(entry.taskId);
    const { key, name, color } = describe(task, getProject(task.projectId));

    if (!groups.has(key)) groups.set(key, { name, color, ms: 0, entries: [] });
    const group = groups.get(key);
    group.ms += entry.end - entry.start;
    group.entries.push(entry);
  });

  return {
    entries,
    groups: [...groups.values()].sort((a, b) => b.ms - a.ms)
  };
}

function renderReportsPage() {
  const { entries, groups } = reportData();
  const taskIds = new Set(entries.map(entry => entry.taskId));
  const projectIds = new Set([...taskIds].map(taskId => getTask(taskId).projectId));

  $("#content").innerHTML = `
    <div class="toolbar">
      <h1>Reports</h1>
      ${tabs("Quick date ranges", "report-range", REPORT_RANGES, currentRange())}
      <div class="toolbar-end">
        <div class="date-range">
          <input type="date" id="report-from" aria-label="From" value="${state.from}">
          <span>–</span>
          <input type="date" id="report-to" aria-label="To" value="${state.to}">
        </div>
        <select id="report-project" aria-label="Filter by project">
          <option value="">All projects</option>
          ${optionList(db.projects, state.filter)}
        </select>
        <select id="report-group" aria-label="Group by">
          ${choiceList(REPORT_GROUPS, state.group)}
        </select>
      </div>
    </div>

    <div class="card stats">
      ${stat("Total tracked", formatDuration(totalTime(entries)))}
      ${stat("Projects", projectIds.size)}
      ${stat("Tasks", taskIds.size)}
    </div>

    ${groups.length
      ? timeChart(groups) + reportBreakdown(groups, totalTime(entries))
      : `<div class="card">
          ${emptyState("No tracked time in this date range. Start a timer or choose another range.")}
        </div>`}
    <p class="hint">
      Includes the running timer. Entries that cross the edge of the
      date range only count the part inside it.
    </p>`;
}

const stat = (label, value) =>
  `<div class="stat"><span>${label}</span><strong>${value}</strong></div>`;

/* ---------- Time chart ---------- */

/*
 * The longest range each bar size is used for, to keep bars readable.
 * next(start) is where the following bar begins, so a range that starts
 * or ends partway through a week, month, or year gets a shorter period.
 */
const CHART_UNITS = [
  {
    name: "day",
    maxDays: 31,
    next: day => addDays(day, 1),
    label: day => `${formatDate(day, { weekday: "short" })} ${day.getDate()}`,
    title: day => formatDate(day, { weekday: "short", month: "short", day: "numeric" })
  },
  {
    name: "week",
    maxDays: 182,
    next: day => addDays(monday(day), 7),
    label: shortDate,
    title: (start, end) => `${shortDate(start)} – ${shortDate(end - 1)}`
  },
  {
    name: "month",
    maxDays: 1830,
    next: day => new Date(day.getFullYear(), day.getMonth() + 1, 1),
    label: day => formatDate(day, { month: "short", year: "numeric" }),
    title: day => formatDate(day, { month: "long", year: "numeric" })
  },
  {
    name: "year",
    maxDays: Infinity,
    next: day => new Date(day.getFullYear() + 1, 0, 1),
    label: day => String(day.getFullYear()),
    title: day => String(day.getFullYear())
  }
];

/* With this many bars or fewer, each one shows its total. */
const MAX_LABELED_BARS = 7;
const MAX_AXIS_LABELS = 8;
const MAX_CHART_NAMES = 8;

/* Splits the report's range into bars, each with its time per group. */
function chartPeriods(groups) {
  const from = dayDate(state.from);
  const to = addDays(dayDate(state.to), 1);
  const days = Math.round((to - from) / (24 * HOUR));
  const unit = CHART_UNITS.find(({ maxDays }) => days <= maxDays);

  const periods = [];
  for (let start = from; start < to; start = periods.at(-1).end) {
    const end = new Date(Math.min(unit.next(start), to));
    periods.push({ start, end, total: 0, parts: groups.map(() => 0) });
  }

  groups.forEach((group, index) => group.entries.forEach(entry => {
    let i = periods.findIndex(period => entry.start < period.end);
    for (; i < periods.length && periods[i].start < entry.end; i++) {
      const { start, end } = periods[i];
      const ms = Math.min(entry.end, end) - Math.max(entry.start, start);
      periods[i].parts[index] += ms;
      periods[i].total += ms;
    }
  }));
  return { unit, periods };
}

const AXIS_STEPS = [.25, .5, 1, 2, 3, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

/* Up to five evenly spaced round values, from 0 to at least max. */
function axisTicks(max) {
  const step = AXIS_STEPS.map(hours => hours * HOUR).find(ms => max / ms <= 4) ?? max / 4;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}

/* Dots with names; the breakdown table lists any that don't fit. */
function chartNames(groups, value = () => "") {
  const hidden = groups.length - MAX_CHART_NAMES;
  return groups.slice(0, MAX_CHART_NAMES).map(group => `
    <span>${dot(group.color)}<span>${escapeHtml(group.name)}</span>${value(group)}</span>`).join("") +
    (hidden > 0 ? `<span class="muted">+${hidden} more</span>` : "");
}

/* Stacked bars, in the same colors as the breakdown below them. */
function timeChart(groups) {
  const { unit, periods } = chartPeriods(groups);
  if (periods.length < 2) return "";

  const ticks = axisTicks(Math.max(...periods.map(period => period.total)));
  const top = ticks.at(-1);
  const labelEvery = Math.ceil(periods.length / MAX_AXIS_LABELS);
  const showTotals = periods.length <= MAX_LABELED_BARS;

  /* Small screens leave out every second label of a longer range. */
  const axisLabel = ({ start }, index) => {
    if (index % labelEvery) return "";
    const extra = !showTotals && index / labelEvery % 2;
    return `<span class="chart-label ${extra ? "extra" : ""}">${unit.label(start)}</span>`;
  };

  const bar = ({ start, end, total, parts }) => {
    const title = unit.title(start, end);
    /* Biggest first, so the tooltip starts with what mattered that day. */
    const tracked = groups
      .map((group, index) => ({ ...group, ms: parts[index] }))
      .filter(group => group.ms > 0);
    const ranked = [...tracked].sort((a, b) => b.ms - a.ms);
    const summary = ranked.map(group => `${group.name} ${shortDuration(group.ms)}`).join(", ");

    return `
      <div class="chart-hit" tabindex="0" role="img"
        aria-label="${escapeHtml(`${title}: ${shortDuration(total)}. ${summary}`)}">
        <div class="chart-stack" style="height:${total / top * 100}%">
          ${tracked.map(group =>
            `<div style="flex-grow:${group.ms};background:${safeColor(group.color)}"></div>`).join("")}
        </div>
        ${showTotals
          ? `<span class="chart-total" style="bottom:${total / top * 100}%">${shortDuration(total)}</span>`
          : ""}
        <div class="chart-tip">
          <small>${escapeHtml(title)}</small>
          <strong>${formatDuration(total)}</strong>
          ${groups.length > 1
            ? chartNames(ranked, group => `<b>${shortDuration(group.ms)}</b>`)
            : ""}
        </div>
      </div>`;
  };

  return `
    <div class="card chart">
      <header>
        <h2>Time per ${unit.name}</h2>
        ${groups.length > 1 ? `<div class="chart-legend">${chartNames(groups)}</div>` : ""}
      </header>
      <div class="chart-plot">
        ${ticks.map(tick => `
          <div class="chart-tick" style="bottom:${tick / top * 100}%"><span>${shortDuration(tick)}</span></div>`).join("")}
        <div class="chart-columns">
          ${periods.map((period, index) => `
            <div class="chart-column ${index < periods.length / 2 ? "" : "late"}">
              ${period.total ? bar(period) : ""}
              ${axisLabel(period, index)}
            </div>`).join("")}
        </div>
      </div>
    </div>`;
}

/* ---------- Breakdown ---------- */

function reportBreakdown(groups, total) {
  const longest = groups[0].ms;
  const percent = ms => `${(ms / total * 100).toFixed(1)}%`;

  return `
    <div class="card breakdown">
      <div class="donut" role="img" aria-label="Share of tracked time, listed in the table"
        style="background:conic-gradient(${donutSlices(groups, total)})">
        <div><strong>${formatDuration(total)}</strong><small>Total</small></div>
      </div>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col" class="bar-column"><span class="visually-hidden">Relative time</span></th>
              <th scope="col" class="num">Time</th>
              <th scope="col" class="num">Hours</th>
              <th scope="col" class="num">Share</th>
            </tr>
          </thead>
          <tbody>
            ${groups.map(group => `
              <tr>
                <th scope="row">${dot(group.color)}${escapeHtml(group.name)}</th>
                <td class="bar-column">
                  <div class="bar" style="width:${group.ms / longest * 100}%;background:${safeColor(group.color)}"></div>
                </td>
                <td class="num"><strong>${formatDuration(group.ms)}</strong></td>
                <td class="num">${(group.ms / HOUR).toFixed(2)}</td>
                <td class="num">${percent(group.ms)}</td>
              </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

/* Conic-gradient stops, with a sliver of background between slices. */
function donutSlices(groups, total) {
  let start = 0;
  return groups.map(({ ms, color }) => {
    const end = start + ms / total * 360;
    const gap = groups.length > 1 ? Math.min(1.5, (end - start) / 2) : 0;
    const stops = `${safeColor(color)} ${start}deg ${end - gap}deg, ` +
      `var(--surface) ${end - gap}deg ${end}deg`;
    start = end;
    return stops;
  }).join(", ");
}

function setReportRange(range) {
  const { from, to } = { from: state.from, to: state.to, ...range };

  /* A cleared field reverts to the last valid date. */
  if (from && to) {
    if (from > to) notice("The start date must be on or before the end date.");
    else Object.assign(state, { from, to });
  }
  renderReportsPage();
}

/* Opens a project's report over everything ever tracked for it. */
function openProjectReport(projectId) {
  if (!getProject(projectId)) return;

  const entries = allEntries().filter(entry =>
    isValidEntry(entry) && getTask(entry.taskId)?.projectId === projectId);

  let days = monthRange(0);
  if (entries.length) {
    days = {
      from: dayKey(entries.reduce((min, entry) => Math.min(min, entry.start), Infinity)),
      /* Ends are exclusive: finishing at midnight belongs to the day before. */
      to: dayKey(entries.reduce((max, entry) => Math.max(max, entry.end), -Infinity) - 1)
    };
  }

  Object.assign(state, {
    page: "reports",
    filter: projectId,
    group: "task",
    ...days
  });
  render();
}
