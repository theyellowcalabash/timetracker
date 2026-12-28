"use strict";

/*
 * Workspace data, saved in this browser.
 *
 *   projects  { id, name, category, color, weeklyGoal?, archived? }
 *   tasks     { id, projectId, name, subcategory, archived? }
 *   entries   { id, taskId, start, end, note? }
 *   running   { taskId, start, note?, checkedAt? } or null
 *
 * Timestamps are in ms and weeklyGoal is in hours. checkedAt is when
 * the user last said that a long timer should keep running.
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
  try {
    localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(db));
    return true;
  } catch {
    notice("Browser storage unavailable. Changes may not survive closing this page.");
    return false;
  }
}

let db = loadWorkspace();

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

/* Completed entries, plus a snapshot of the running timer. */
function allEntries() {
  if (!db.running) return [...db.entries];
  return [...db.entries, { ...db.running, id: "running", end: Date.now(), live: true }];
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

/* ---------- Screen state (not saved) ---------- */

const state = {
  page: "timer",
  view: "calendar",
  week: monday(new Date()),

  /* Timer selection */
  projectId: "",
  taskId: "",
  note: "",   /* Typed before starting; a running timer has its own */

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
