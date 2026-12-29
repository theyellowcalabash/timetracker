"use strict";

/*
 * Workspace data, saved in this browser.
 *
 *   projects  { id, name, category, color, weeklyGoal?, archived? }
 *   tasks     { id, projectId, name, subcategory, archived? }
 *   entries   { id, taskId, start, end, note? }
 *   running   { taskId, start, note?, checkedAt?, focusEnd? } or null
 *
 * Timestamps are in ms and weeklyGoal is in hours. checkedAt is when
 * the user last said that a long timer should keep running. focusEnd is
 * when a focus session stops by itself.
 */

function sampleWorkspace() {
  return {
    projects: [
      { id: "p1", name: "Design fundamentals", category: "Classes", color: COLORS[0] },
      { id: "p2", name: "Job search", category: "Career", color: COLORS[1] }
    ],
    tasks: [
      { id: "t1", projectId: "p1", name: "Lecture notes", subcategory: "Studying" },
      { id: "t2", projectId: "p1", name: "Weekly assignment", subcategory: "Coursework" },
      { id: "t3", projectId: "p2", name: "Applications", subcategory: "Outreach" }
    ],
    entries: [],
    running: null
  };
}

function loadWorkspace() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.workspace));
    if (!saved) return sampleWorkspace();

    if (![saved.projects, saved.tasks, saved.entries].every(Array.isArray)) {
      throw new Error("Invalid saved data");
    }
    return saved;
  } catch {
    setTimeout(() =>
      notice("Could not load saved data. A fresh workspace was opened."));
    return sampleWorkspace();
  }
}

/* Returns whether the save succeeded. */
function save() {
  expireUndo();
  try {
    localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(db));
    return true;
  } catch {
    notice("Browser storage unavailable. Changes may not survive closing this page.");
    return false;
  }
}

let db = loadWorkspace();

/* Makes a change, then offers to undo it until the next one. */
function changeWithUndo(message, change) {
  const before = structuredClone(db);
  change();
  const saved = save();
  render();
  if (!saved) return;

  notice(message, () => {
    db = before;
    save();
    render();
    notice("Undone.");
  });
}

/* Another tab saved: use its data, so this tab never saves over it. */
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEYS.workspace || !event.newValue) return;
  expireUndo();
  db = loadWorkspace();
  render();
});

/* ---------- Lookups ---------- */

const getTask = taskId => db.tasks.find(task => task.id === taskId);
const getProject = projectId => db.projects.find(project => project.id === projectId);
const getEntry = entryId => db.entries.find(entry => entry.id === entryId);
const projectOf = taskId => getProject(getTask(taskId)?.projectId);

const tasksIn = projectId => db.tasks.filter(task => task.projectId === projectId);

/* Archived items stay in reports but can't be picked for new time. */
const activeProjects = () => db.projects.filter(project => !project.archived);
const activeTasksIn = projectId => tasksIn(projectId).filter(task => !task.archived);

function canTrack(taskId) {
  const task = getTask(taskId);
  const project = projectOf(taskId);
  return Boolean(task && project && !task.archived && !project.archived);
}

if (db.running && !getTask(db.running.taskId)) db.running = null;

/* ---------- Time entries ---------- */

/* A focus session's time never runs past its planned end. */
const runningEnd = (now = Date.now()) => Math.min(now, db.running.focusEnd ?? now);

/* Completed entries, plus a snapshot of the running timer. */
function allEntries() {
  if (!db.running) return [...db.entries];
  return [...db.entries, { ...db.running, id: "running", end: runningEnd(), live: true }];
}

/* Entries overlapping a range, clipped to it. */
function entriesBetween(start, end) {
  return allEntries()
    .filter(entry => getTask(entry.taskId))
    .map(entry => ({
      ...entry,
      start: Math.max(entry.start, +start),
      end: Math.min(entry.end, +end)
    }))
    .filter(entry => entry.end > entry.start);
}

const entriesOn = day => entriesBetween(day, addDays(day, 1));

const totalTime = entries =>
  entries.reduce((sum, entry) => sum + entry.end - entry.start, 0);

const isValidEntry = ({ start, end }) =>
  Number.isFinite(start) && Number.isFinite(end) && end > start;

/* ---------- Sorting ---------- */

const nameCollator = new Intl.Collator(undefined, { sensitivity: "base", numeric: true });
const byName = (a, b) => nameCollator.compare(a.name, b.name);

/*
 * Running first, then newest; never tracked goes last. idOf(entry)
 * returns the ID of the project or task that the entry counts toward.
 */
function byLastTracked(idOf) {
  const lastTracked = new Map();
  allEntries().filter(isValidEntry).forEach(entry =>
    lastTracked.set(idOf(entry), Math.max(lastTracked.get(idOf(entry)) ?? 0, entry.end)));
  if (db.running) lastTracked.set(idOf(db.running), Infinity);

  const recency = item => lastTracked.get(item.id) ?? 0;
  return (a, b) => recency(b) - recency(a) || byName(a, b);
}

/* ---------- Screen state (not saved) ---------- */

const state = {
  page: "timer",
  view: "calendar",
  week: monday(new Date()),

  /* Timer selection */
  projectId: "",
  taskId: "",
  note: "",   /* Typed before starting; a running timer has its own */
  breakEnd: null,   /* While resting after a focus session */

  /* Reports */
  ...monthRange(0),   /* from and to */
  group: "project",
  filter: "",

  /* Projects */
  projectStatus: "active",
  showArchivedTasks: false
};

function selectTask(projectId, taskId = "") {
  state.projectId = projectId;
  state.taskId = taskId;
}

/* Keep the timer selection on something that can be tracked. */
function normalizeSelection() {
  if (db.running && canTrack(db.running.taskId)) {
    selectTask(getTask(db.running.taskId).projectId, db.running.taskId);
    return;
  }

  const projects = activeProjects();
  if (!projects.some(project => project.id === state.projectId)) {
    state.projectId = projects[0]?.id || "";
  }

  const tasks = activeTasksIn(state.projectId);
  if (!tasks.some(task => task.id === state.taskId)) {
    state.taskId = tasks[0]?.id || "";
  }
}
