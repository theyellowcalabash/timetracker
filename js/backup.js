"use strict";

/*
 * Full backups: the whole workspace and the display preferences, as JSON.
 * Unlike a CSV import, restoring one replaces everything.
 */

const BACKUP_APP = "tempo";
const BACKUP_VERSION = 1;

function downloadBackup() {
  const backup = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    savedAt: new Date().toISOString(),
    preferences,
    workspace: db
  };
  downloadFile(
    `tempo-backup-${dayKey(new Date())}.json`,
    JSON.stringify(backup, null, 2),
    "application/json");
  notice("Backup created. Look for it in your downloads.");
}

/* ---------- Checking a file ---------- */

const isText = value => typeof value === "string";
const isId = value => isText(value) && value !== "";
const isTime = value => Number.isFinite(value) && Number.isFinite(new Date(value).getTime());
const isGoal = value => Number.isFinite(value) && value > 0;
const optional = check => value => value == null || check(value);

/* What each saved item must look like for the app to show it safely. */
const ITEM_CHECKS = {
  projects: {
    id: isId, name: isText, category: optional(isText),
    color: optional(isText), weeklyGoal: optional(isGoal)
  },
  tasks: { id: isId, projectId: isId, name: isText, subcategory: optional(isText) },
  entries: { id: isId, taskId: isId, start: isTime, end: isTime, note: optional(isText) }
};
const RUNNING_CHECKS = {
  taskId: isId, start: isTime, note: optional(isText),
  checkedAt: optional(isTime), focusEnd: optional(isTime)
};

function checkItem(item, checks, label) {
  if (!item || typeof item !== "object") throw new Error(`The backup is damaged: ${label} is missing.`);

  const field = Object.keys(checks).find(name => !checks[name](item[name]));
  if (field) throw new Error(`The backup is damaged: ${label} has an invalid "${field}".`);
}

function checkWorkspace(workspace) {
  Object.entries(ITEM_CHECKS).forEach(([list, checks]) => {
    if (!Array.isArray(workspace?.[list])) {
      throw new Error(`The backup is damaged: it has no list of ${list}.`);
    }
    workspace[list].forEach((item, index) =>
      checkItem(item, checks, `item ${index + 1} in ${list}`));
  });
  if (workspace.running) checkItem(workspace.running, RUNNING_CHECKS, "the running timer");

  const projectIds = new Set(workspace.projects.map(project => project.id));
  const orphan = workspace.tasks.find(task => !projectIds.has(task.projectId));
  if (orphan) throw new Error(`The backup is damaged: the task "${orphan.name}" has no project.`);
}

function readBackup(text) {
  let backup = null;
  try {
    backup = JSON.parse(text);
  } catch {
    // Reported below, like any other file that isn't a backup.
  }

  if (backup?.app !== BACKUP_APP) throw new Error("This file is not a Tempo backup.");
  if (backup.version !== BACKUP_VERSION) {
    throw new Error("This backup was made by a different version of Tempo.");
  }
  checkWorkspace(backup.workspace);
  return backup;
}

/* ---------- Restoring ---------- */

function restoreSummary({ savedAt, workspace }) {
  const made = isText(savedAt) && isTime(Date.parse(savedAt))
    ? ` from ${formatDate(savedAt, { dateStyle: "long" })}`
    : "";
  const change = (label, list) =>
    `${label}: ${db[list].length} now, ${workspace[list].length} in the backup`;

  return [
    `Restore the backup${made}?\n`,
    change("Projects", "projects"),
    change("Tasks", "tasks"),
    `${change("Time entries", "entries")}\n`,
    "Everything in Tempo now will be replaced, including your settings. This cannot be undone.",
    ...(db.running ? ["The timer running now will be lost."] : []),
    ...(workspace.running
      ? ["A timer was running when this backup was made. It will continue from its original start time."]
      : [])
  ].join("\n");
}

/* Anything missing or unknown keeps its current value. */
function restorePreferences(saved) {
  preferences.palette = oneOf(Object.keys(PALETTES), saved?.palette, preferences.palette);
  preferences.theme = oneOf(["light", "dark", null], saved?.theme, preferences.theme);
  preferences.timeDisplay = oneOf(["12", "24"], saved?.timeDisplay, preferences.timeDisplay);
  preferences.projectView = projectViewFrom(saved?.projectView);
  preferences.focus = focusFrom({ ...preferences.focus, ...saved?.focus });

  writePreference(STORAGE_KEYS.palette, preferences.palette);
  /* No theme is saved as "null", which is read back as "follow the device". */
  writePreference(STORAGE_KEYS.theme, preferences.theme);
  writePreference(STORAGE_KEYS.timeDisplay, preferences.timeDisplay);
  writePreference(STORAGE_KEYS.projectView, JSON.stringify(preferences.projectView));
  writePreference(STORAGE_KEYS.focus, JSON.stringify(preferences.focus));

  applyTheme();
  renderSettings();
}

async function restoreBackup(file) {
  if (file.size > MAX_IMPORT_BYTES) return notice("Choose a backup smaller than 10 MB.");

  try {
    const backup = readBackup(await file.text());
    if (!confirm(restoreSummary(backup))) return;

    /* Save first: if storage fails, the open workspace is untouched. */
    localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(backup.workspace));
    db = backup.workspace;
    if (db.running && !getTask(db.running.taskId)) db.running = null;

    /* The report filter may point at a project that is gone. */
    Object.assign(state, { note: "", breakEnd: null, filter: "", group: "project" });
    restorePreferences(backup.preferences);
    render();
    notice("Backup restored.");
  } catch (error) {
    console.error("Restore failed:", error);
    alert(
      "The backup was not restored. Your workspace was not changed.\n\n" +
      (error instanceof Error ? error.message : String(error)));
  }
}
