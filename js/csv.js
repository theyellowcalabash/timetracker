"use strict";

/*
 * CSV backup: exports every entry, and imports files in that format.
 * Export always covers everything, whatever the report filters say.
 */

const REQUIRED_COLUMNS = ["Project", "Task", "Start UTC", "End UTC"];
const MAX_IMPORT_BYTES = 10 * 1024 * 1024;
const SNAPSHOT_STATUS = "Running snapshot";

/* ---------- Export ---------- */

/* Column name -> value for one entry. */
function exportRecord(entry) {
  const task = getTask(entry.taskId);
  const project = getProject(task.projectId);
  const ms = entry.end - entry.start;

  return {
    "Entry ID": entry.id,
    "Project ID": project.id,
    "Project": project.name,
    "Category": project.category || "",
    "Project Color": project.color,
    "Task ID": task.id,
    "Task": task.name,
    "Subcategory": task.subcategory || "",
    "Start UTC": new Date(entry.start).toISOString(),
    "End UTC": new Date(entry.end).toISOString(),
    "Start Local": new Date(entry.start).toLocaleString(),
    "End Local": new Date(entry.end).toLocaleString(),
    "Duration Seconds": Math.round(ms / 1000),
    "Duration Hours": (ms / HOUR).toFixed(6),
    "Status": entry.live ? SNAPSHOT_STATUS : "Completed"
  };
}

/* Spreadsheets may run text like "=SUM(A1)" as a formula. */
const looksLikeFormula = text =>
  /^\s*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text);

function csvCell(value) {
  const text = String(value ?? "");
  const safe = looksLikeFormula(text) ? "'" + text : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/* The leading BOM makes Excel read the file as UTF-8. */
function buildCsv(entries) {
  const records = entries.map(exportRecord);
  return "\uFEFF" + [Object.keys(records[0]), ...records.map(Object.values)]
    .map(row => row.map(csvCell).join(","))
    .join("\r\n");
}

function exportCsv() {
  const entries = allEntries()
    .filter(entry => projectOf(entry.taskId))
    .sort((a, b) => a.start - b.start);

  if (!entries.length) return notice("There are no time entries to export yet.");

  const blob = new Blob([buildCsv(entries)], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `tempo-time-entries-${dayKey(new Date())}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);

  notice(`Exported ${entries.length} time entries.`);
}

/* ---------- Parsing ---------- */

/* Handles quoted commas, escaped quotes, and multi-line fields. */
function parseCsv(source) {
  const text = source.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let closedQuote = false;

  function finishField() {
    row.push(field);
    field = "";
    closedQuote = false;
  }

  function finishRow() {
    finishField();
    if (row.some(value => value !== "")) rows.push(row);
    row = [];
  }

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (quoted) {
      if (char !== '"') {
        field += char;
      } else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closedQuote = true;
      }
    } else if (char === ",") {
      finishField();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      finishRow();
    } else if (char === '"') {
      if (field !== "" || closedQuote) throw new Error("Unexpected quote in CSV.");
      quoted = true;
    } else {
      if (closedQuote) throw new Error("Unexpected text after a quoted CSV field.");
      field += char;
    }
  }

  if (quoted) throw new Error("The CSV contains an unclosed quoted field.");
  if (field !== "" || row.length || closedQuote) finishRow();
  return rows;
}

/* CSV text -> [{ number, raw(column), label(column) }] */
function readRecords(text) {
  const [headerRow, ...rows] = parseCsv(text);
  if (!rows.length) throw new Error("The CSV has no time entries to import.");

  const headers = headerRow.map(value => value.trim());
  if (new Set(headers).size !== headers.length) {
    throw new Error("The CSV contains duplicate column names.");
  }

  const missing = REQUIRED_COLUMNS.find(column => !headers.includes(column));
  if (missing) throw new Error(`Missing required CSV column: ${missing}`);

  return rows.map((row, index) => {
    const number = index + 2;
    if (row.length !== headers.length) {
      throw new Error(`Record ${number}: column count does not match the header.`);
    }
    const raw = column => row[headers.indexOf(column)] ?? "";
    return { number, raw, label: column => removeFormulaGuard(raw(column)).trim() };
  });
}

/* Undoes the quote that csvCell adds. */
const removeFormulaGuard = text =>
  text.startsWith("'") && looksLikeFormula(text.slice(1)) ? text.slice(1) : text;

/* An explicit timezone is required, because local dates are ambiguous. */
const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i;

function readTimestamp({ number, raw }, column) {
  const text = raw(column).trim();
  if (!ISO_TIMESTAMP.test(text)) {
    throw new Error(
      `Record ${number}: ${column} must be an ISO timestamp ` +
      "with a timezone, such as 2026-01-20T14:30:00.000Z.");
  }

  const timestamp = Date.parse(text);
  if (!Number.isFinite(timestamp)) {
    throw new Error(`Record ${number}: invalid ${column}.`);
  }
  return timestamp;
}

/* ---------- Import ---------- */

/*
 * Works out the result of an import on a copy of the workspace, so
 * nothing changes unless the whole file is valid and gets confirmed.
 */
function planImport(text) {
  const next = structuredClone(db);
  const stats = { projects: 0, tasks: 0, entries: 0, duplicates: 0, snapshots: 0 };
  const now = Date.now();

  const entryKey = (taskId, start, end) => JSON.stringify([taskId, start, end]);
  const knownEntries = new Set(
    next.entries.map(entry => entryKey(entry.taskId, entry.start, entry.end)));

  const findProject = createProjectMatcher(next, stats);
  const findTask = createTaskMatcher(next, stats);

  readRecords(text).forEach(record => {
    const { number, raw, label } = record;
    if (!label("Project") || !label("Task")) {
      throw new Error(`Record ${number}: Project and Task cannot be empty.`);
    }

    const start = readTimestamp(record, "Start UTC");
    const end = readTimestamp(record, "End UTC");
    if (end <= start) throw new Error(`Record ${number}: End UTC must be after Start UTC.`);
    if (end > now) throw new Error(`Record ${number}: the entry ends in the future.`);

    const task = findTask(record, findProject(record));
    const key = entryKey(task.id, start, end);
    if (knownEntries.has(key)) {
      stats.duplicates++;
      return;
    }

    knownEntries.add(key);
    next.entries.push({ id: createId(), taskId: task.id, start, end });
    stats.entries++;
    if (raw("Status") === SNAPSHOT_STATUS) stats.snapshots++;
  });

  return { next, stats };
}

/*
 * Projects and tasks match by ID, then by name. New ones keep the ID
 * from the file, so later imports still match after a rename.
 *
 * Each source item is resolved once and remembered, so all of its
 * records land in the same place.
 */
function createProjectMatcher(workspace, stats) {
  const resolved = new Map();

  return ({ raw, label }) => {
    const sourceId = raw("Project ID").trim();
    const name = label("Project");
    const category = label("Category");

    const key = JSON.stringify(sourceId ? ["id", sourceId] : ["name", name, category]);
    if (resolved.has(key)) return resolved.get(key);

    let project =
      (sourceId && workspace.projects.find(p => p.id === sourceId)) ||
      workspace.projects.find(p => p.name === name && (p.category || "") === category);

    if (!project) {
      project = {
        id: sourceId || createId(),
        name,
        category,
        color: safeColor(raw("Project Color")),
        archived: false
      };
      workspace.projects.push(project);
      stats.projects++;
    }

    resolved.set(key, project);
    return project;
  };
}

function createTaskMatcher(workspace, stats) {
  const resolved = new Map();

  return ({ raw, label }, project) => {
    const sourceId = raw("Task ID").trim();
    const name = label("Task");
    const subcategory = label("Subcategory");

    const key = JSON.stringify(
      sourceId ? [project.id, sourceId, ""] : [project.id, name, subcategory]);
    if (resolved.has(key)) return resolved.get(key);

    const candidates = workspace.tasks.filter(t => t.projectId === project.id);
    let task =
      (sourceId && candidates.find(t => t.id === sourceId)) ||
      candidates.find(t => t.name === name && (t.subcategory || "") === subcategory);

    if (!task) {
      const idIsFree = sourceId && !workspace.tasks.some(t => t.id === sourceId);
      task = {
        id: idIsFree ? sourceId : createId(),
        projectId: project.id,
        name,
        subcategory,
        archived: false
      };
      workspace.tasks.push(task);
      stats.tasks++;
    }

    resolved.set(key, task);
    return task;
  };
}

function importSummary(stats) {
  return [
    "Import this CSV?\n",
    `${stats.projects} new projects`,
    `${stats.tasks} new tasks`,
    `${stats.entries} new time entries`,
    `${stats.duplicates} duplicate entries skipped\n`,
    ...(stats.snapshots
      ? [`${stats.snapshots} running snapshots will become completed entries.\n`]
      : []),
    "Existing project/task details will not be overwritten.",
    "Your current running timer will not be stopped."
  ].join("\n");
}

async function importCsv(file) {
  if (file.size > MAX_IMPORT_BYTES) return notice("Choose a CSV smaller than 10 MB.");

  try {
    const { next, stats } = planImport(await file.text());
    if (!confirm(importSummary(stats))) return;

    /* Save first: if storage fails, the open workspace is untouched. */
    localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(next));
    db = next;
    render();
    notice(`Imported ${stats.entries} entries; ${stats.duplicates} duplicates skipped.`);
  } catch (error) {
    console.error("CSV import failed:", error);
    alert(
      "CSV import was not completed. Your workspace was not changed.\n\n" +
      (error instanceof Error ? error.message : String(error)));
  }
}
