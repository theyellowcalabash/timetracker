"use strict";

/* Reports page: tracked time by project, subcategory, or task. */

const REPORT_GROUPS = {
  project: "By project",
  subcategory: "By subcategory",
  task: "By task"
};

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

    if (!groups.has(key)) groups.set(key, { name, color, ms: 0 });
    groups.get(key).ms += entry.end - entry.start;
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
      ? reportBreakdown(groups, totalTime(entries))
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

  let from = firstOfMonth();
  let to = new Date();

  if (entries.length) {
    from = entries.reduce((min, entry) => Math.min(min, entry.start), Infinity);
    /* Ends are exclusive: finishing at midnight belongs to the day before. */
    to = entries.reduce((max, entry) => Math.max(max, entry.end), -Infinity) - 1;
  }

  Object.assign(state, {
    page: "reports",
    filter: projectId,
    group: "task",
    from: dayKey(from),
    to: dayKey(to)
  });
  render();
}
