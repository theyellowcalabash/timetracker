"use strict";

/*
 * Display preferences.
 * Loaded in <head> so the saved theme applies before the first paint.
 */

/* Existing data is saved under these keys. Renaming one orphans it. */
const STORAGE_KEYS = {
  workspace: "tempo-complete-v1",
  projectView: "tempo-project-view-v1",
  theme: "tempo-theme-v1",
  palette: "tempo-palette-v1",
  timeDisplay: "tempo-time-display-v1",
  focus: "tempo-focus-v1"
};

/* Color themes. Their colors are in css/styles.css. */
const PALETTES = {
  plum: "Plum",
  ocean: "Ocean",
  forest: "Forest",
  sunset: "Sunset",
  indigo: "Indigo",
  graphite: "Graphite"
};

/* Preferences are optional: the app still works if storage is blocked. */
function readPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writePreference(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

const oneOf = (allowed, value, fallback) =>
  allowed.includes(value) ? value : fallback;

/* Anything missing or unknown falls back to the defaults. */
const projectViewFrom = saved => ({
  view: oneOf(["grid", "list"], saved?.view, "grid"),
  sort: oneOf(["name", "category", "recent"], saved?.sort, "name"),
  direction: oneOf(["asc", "desc"], saved?.direction, "asc")
});

/* Focus sessions: minutes of work, then of rest. No rest means no break. */
const FOCUS_LIMITS = { work: [1, 180], rest: [0, 60] };

function focusMinutes(name, value, fallback) {
  if (!Number.isFinite(value)) return fallback;
  const [min, max] = FOCUS_LIMITS[name];
  return Math.max(min, Math.min(max, Math.round(value)));
}

const focusFrom = saved => ({
  on: saved?.on === true,
  work: focusMinutes("work", saved?.work, 25),
  rest: focusMinutes("rest", saved?.rest, 5)
});

/* For preferences saved as JSON. from() fills in anything unusable. */
function readJsonPreference(key, from) {
  try {
    return from(JSON.parse(readPreference(key)));
  } catch {
    return from(null);
  }
}

const preferences = {
  palette: oneOf(Object.keys(PALETTES), readPreference(STORAGE_KEYS.palette), "plum"),
  /* Light or dark. null means "follow the device". */
  theme: oneOf(["light", "dark"], readPreference(STORAGE_KEYS.theme), null),
  timeDisplay: oneOf(["12", "24"], readPreference(STORAGE_KEYS.timeDisplay), "24"),
  projectView: readJsonPreference(STORAGE_KEYS.projectView, projectViewFrom),
  focus: readJsonPreference(STORAGE_KEYS.focus, focusFrom)
};

const deviceTheme = window.matchMedia("(prefers-color-scheme: dark)");

const currentTheme = () =>
  preferences.theme || (deviceTheme.matches ? "dark" : "light");

function applyTheme() {
  document.documentElement.dataset.theme = currentTheme();
  document.documentElement.dataset.palette = preferences.palette;
}

applyTheme();
