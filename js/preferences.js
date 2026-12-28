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
  timeDisplay: "tempo-time-display-v1"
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

function readProjectView() {
  try {
    return projectViewFrom(JSON.parse(readPreference(STORAGE_KEYS.projectView)));
  } catch {
    return projectViewFrom(null);
  }
}

const preferences = {
  palette: oneOf(Object.keys(PALETTES), readPreference(STORAGE_KEYS.palette), "plum"),
  /* Light or dark. null means "follow the device". */
  theme: oneOf(["light", "dark"], readPreference(STORAGE_KEYS.theme), null),
  timeDisplay: oneOf(["12", "24"], readPreference(STORAGE_KEYS.timeDisplay), "24"),
  projectView: readProjectView()
};

const deviceTheme = window.matchMedia("(prefers-color-scheme: dark)");

const currentTheme = () =>
  preferences.theme || (deviceTheme.matches ? "dark" : "light");

function applyTheme() {
  document.documentElement.dataset.theme = currentTheme();
  document.documentElement.dataset.palette = preferences.palette;
}

applyTheme();
