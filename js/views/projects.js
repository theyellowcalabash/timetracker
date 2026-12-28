"use strict";

/* Projects page: grid or list, with goals, sorting, and archiving. */

const PROJECT_VIEWS = {
  grid: { label: "Grid", icon: "grid" },
  list: { label: "List", icon: "list" }
};

const PROJECT_SORTS = {
  name: "Name",
  category: "Category",
  recent: "Recently tracked"
};

const SORT_DIRECTIONS = { asc: "A → Z", desc: "Z → A" };

function renderProjectsPage() {
  const { view, sort, direction } = preferences.projectView;
  const showingArchived = state.projectStatus === "archived";

  const archivedCount = db.projects.filter(project => project.archived).length;
  const statuses = {
    active: `Active (${db.projects.length - archivedCount})`,
    archived: `Archived (${archivedCount})`
  };

  const projects = sortProjects(db.projects)
    .filter(project => Boolean(project.archived) === showingArchived);

  $("#content").innerHTML = `
    <div class="toolbar">
      <h1>Projects</h1>
      ${tabs("Project status", "project-status", statuses, state.projectStatus)}
      <div class="toolbar-end">
        ${view === "grid" && !showingArchived ? `
          <label class="checkbox">
            <input type="checkbox" id="show-archived-tasks" ${state.showArchivedTasks ? "checked" : ""}>
            Archived tasks
          </label>` : ""}
        <select id="projects-sort" aria-label="Sort by">
          ${choiceList(PROJECT_SORTS, sort)}
        </select>
        ${sort === "recent" ? "" : `
          <select id="projects-direction" aria-label="Sort direction">
            ${choiceList(SORT_DIRECTIONS, direction)}
          </select>`}
        ${tabs("Projects view", "projects-view", PROJECT_VIEWS, view)}
        <button type="button" class="primary" data-action="new-project">
          ${icon("plus")}New project
        </button>
      </div>
    </div>
    ${projects.length
      ? (view === "grid" ? projectGrid : projectTable)(projects)
      : `<div class="card">${emptyState(showingArchived
          ? "No archived projects."
          : "No active projects. Create one, or restore one from Archived.")}</div>`}`;
}

/* Returns a lookup from project to its tracked time in these entries. */
function timeByProject(entries) {
  const totals = new Map();
  entries.filter(isValidEntry).forEach(entry => {
    const projectId = getTask(entry.taskId)?.projectId;
    totals.set(projectId, (totals.get(projectId) || 0) + entry.end - entry.start);
  });
  return project => totals.get(project.id) || 0;
}

/* Both include the running timer. */
const timeEver = () => timeByProject(allEntries());

function timeThisWeek() {
  const start = monday(new Date());
  return timeByProject(entriesBetween(start, addDays(start, 7)));
}

/* ---------- Weekly goals ---------- */

const hasGoal = project => Boolean(project.weeklyGoal) && !project.archived;

function goalProgress(project, tracked) {
  const goal = project.weeklyGoal * HOUR;
  const percent = Math.min(100, tracked / goal * 100);

  return `
    <div class="goal" style="--color:${safeColor(project.color)}">
      <div class="goal-track" aria-hidden="true"><div style="width:${percent}%"></div></div>
      <small>
        ${shortDuration(tracked)} of ${shortDuration(goal)} this week
        ${tracked >= goal ? badge("Goal met") : ""}
      </small>
    </div>`;
}

/* ---------- Sorting ---------- */

const nameCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
const byName = (a, b) => nameCollator.compare(a.name, b.name);
const byCategory = (a, b) =>
  nameCollator.compare(categoryName(a), categoryName(b)) || byName(a, b);

/* Running project first, then newest; never tracked goes last. */
function byRecent() {
  const lastTracked = new Map();
  allEntries().filter(isValidEntry).forEach(entry => {
    const projectId = getTask(entry.taskId)?.projectId;
    lastTracked.set(projectId, Math.max(lastTracked.get(projectId) ?? 0, entry.end));
  });
  if (db.running) lastTracked.set(getTask(db.running.taskId).projectId, Infinity);

  const recency = project => lastTracked.get(project.id) ?? 0;
  return (a, b) => recency(b) - recency(a) || byName(a, b);
}

function sortProjects(projects) {
  const { sort, direction } = preferences.projectView;
  if (sort === "recent") return [...projects].sort(byRecent());

  const compare = sort === "category" ? byCategory : byName;
  const sign = direction === "asc" ? 1 : -1;
  return [...projects].sort((a, b) => sign * compare(a, b));
}

/* ---------- Grid and list ---------- */

const projectLink = project => `
  <button type="button" class="project-link" title="Open report"
    ${actionAttributes("project-report", { id: project.id })}>
    ${dot(project.color)}${escapeHtml(project.name)}
  </button>
  ${project.archived ? badge("Archived") : ""}`;

const itemMenu = (kind, item) => moreMenu(`Actions for ${item.name}`, [
  { label: "Edit", action: `edit-${kind}`, data: { id: item.id } },
  {
    label: item.archived ? "Restore" : "Archive",
    action: "set-archived",
    data: { kind, id: item.id, value: !item.archived }
  }
]);

function projectGrid(projects) {
  const total = timeEver();
  const week = timeThisWeek();

  return `<div class="project-grid">
    ${projects.map(project => projectCard(project, total(project), week(project))).join("")}
  </div>`;
}

function projectCard(project, total, week) {
  /* An archived project always shows everything inside it. */
  const tasks = tasksIn(project.id).filter(task =>
    !task.archived || project.archived || state.showArchivedTasks);

  return `
    <article class="card project-card" data-project-id="${escapeHtml(project.id)}"
      style="--color:${safeColor(project.color)}">
      <header>
        <div>
          <h2>${projectLink(project)}</h2>
          <small>${escapeHtml(categoryName(project))}</small>
        </div>
        <strong title="Tracked, all time">${formatDuration(total)}</strong>
        ${itemMenu("project", project)}
      </header>
      ${hasGoal(project) ? goalProgress(project, week) : ""}
      ${tasks.map(task => taskRow(task, project)).join("") || '<p class="muted">No tasks yet.</p>'}
      ${project.archived ? "" : `
        <button type="button" class="ghost" ${actionAttributes("new-task", { id: project.id })}>
          ${icon("plus")}Add task
        </button>`}
    </article>`;
}

function taskRow(task, project) {
  return `
    <div class="task ${task.archived ? "archived" : ""}">
      <div>
        ${escapeHtml(task.name)} ${task.archived ? badge("Archived") : ""}
        <small>${escapeHtml(subcategoryName(task))}</small>
      </div>
      ${task.archived || project.archived
        ? ""
        : iconButton("play", `Start ${task.name}`, "start", { id: task.id })}
      ${itemMenu("task", task)}
    </div>`;
}

function projectTable(projects) {
  const total = timeEver();
  const week = timeThisWeek();
  const anyGoals = projects.some(hasGoal);

  const goalCell = project =>
    `<td>${hasGoal(project) ? goalProgress(project, week(project)) : '<span class="muted">–</span>'}</td>`;

  return `
    <div class="card scroll">
      <table class="project-table">
        <thead>
          <tr>
            <th scope="col">Project</th>
            <th scope="col">Category</th>
            ${anyGoals ? '<th scope="col">Weekly goal</th>' : ""}
            <th scope="col" class="num">Total time</th>
            <th scope="col"><span class="visually-hidden">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          ${projects.map(project => `
            <tr data-project-id="${escapeHtml(project.id)}">
              <th scope="row">${projectLink(project)}</th>
              <td>${escapeHtml(categoryName(project))}</td>
              ${anyGoals ? goalCell(project) : ""}
              <td class="num"><strong>${formatDuration(total(project))}</strong></td>
              <td class="num">${itemMenu("project", project)}</td>
            </tr>`).join("")}
        </tbody>
      </table>
    </div>`;
}

/* ---------- Archiving ---------- */

/*
 * Archiving a project leaves its tasks' own archived flags alone, so
 * restoring it brings back exactly the tasks that were active before.
 */
function setArchived(kind, itemId, archived) {
  const isProject = kind === "project";
  const item = isProject ? getProject(itemId) : getTask(itemId);
  if (!item) return;

  if (archived && db.running) {
    const runningId = isProject ? projectOf(db.running.taskId)?.id : db.running.taskId;
    if (runningId === itemId) {
      return notice("Stop the running timer before archiving this item.");
    }
  }

  item.archived = archived;
  const saved = save();
  render();
  if (!saved) return;

  if (!archived && !isProject && getProject(item.projectId)?.archived) {
    notice("Task restored. Restore its project too before tracking time.");
  } else {
    notice(`${isProject ? "Project" : "Task"} ${archived ? "archived" : "restored"}.`);
  }
}

function updateProjectView(change) {
  Object.assign(preferences.projectView, change);
  writePreference(STORAGE_KEYS.projectView, JSON.stringify(preferences.projectView));
  renderProjectsPage();
}
