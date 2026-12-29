"use strict";

/*
 * Focus sessions, turned on in Settings: the timer counts down, saves
 * its entry when the time is up, and then counts down a break.
 */

/* When the countdown on screen ends, if there is one. */
const countdownEnd = () => db.running ? db.running.focusEnd : state.breakEnd;

const newFocusEnd = start =>
  preferences.focus.on ? start + preferences.focus.work * MINUTE : undefined;

/*
 * Browsers slow down background tabs, so this can run late. Times are
 * worked out from when the session was due to end, not from now.
 */
function tickFocus() {
  if (countdownEnd() == null || countdownEnd() > Date.now()) return;
  if (db.running) finishFocus();
  else finishBreak();
}

function finishFocus() {
  const end = db.running.focusEnd;
  const { rest } = preferences.focus;
  finishTimer(end);

  const breakEnd = end + rest * MINUTE;
  state.breakEnd = breakEnd > Date.now() ? breakEnd : null;

  const saved = save();
  render();
  if (saved) {
    notice("Focus session saved." + (state.breakEnd ? ` Take a ${rest}-minute break.` : ""));
  }
  chimeFor(end);
}

function finishBreak() {
  const end = state.breakEnd;
  endBreak();
  notice("Break over. Press play when you're ready.");
  chimeFor(end);
}

function endBreak() {
  state.breakEnd = null;
  renderTimerBar();
}

/* The countdown shows in the tab, so it can be seen from other tabs. */
const PAGE_TITLE = document.title;

function updatePageTitle() {
  if (countdownEnd() == null) {
    document.title = PAGE_TITLE;
    return;
  }
  const name = db.running ? getTask(db.running.taskId).name : "Break";
  document.title = `${clockText()} · ${name}`;
}

/* ---------- Chime ---------- */

let audio = null;

/* Browsers only allow sound that was set up during a click or key press. */
function prepareChime() {
  audio ??= new AudioContext();
  audio.resume().then(() => audio.suspend());
}

/* Two soft notes. Skipped when the time ran out long ago, such as overnight. */
async function chimeFor(time) {
  if (!audio || Date.now() - time > 2 * MINUTE) return;
  await audio.resume();

  [660, 880].forEach((frequency, index) => {
    const start = audio.currentTime + index * .2;
    const note = audio.createOscillator();
    const volume = audio.createGain();
    note.frequency.value = frequency;
    volume.gain.setValueAtTime(.25, start);
    volume.gain.exponentialRampToValueAtTime(.001, start + 1);
    note.connect(volume).connect(audio.destination);
    note.start(start);
    note.stop(start + 1);
  });
  setTimeout(() => audio.suspend(), 2000);
}

/* ---------- Settings ---------- */

function toggleFocus() {
  preferences.focus.on = !preferences.focus.on;

  /* Turned off partway, a session carries on as a normal timer. */
  if (!preferences.focus.on) {
    state.breakEnd = null;
    if (db.running?.focusEnd) {
      delete db.running.focusEnd;
      save();
    }
  }
  saveFocusSettings();
  positionMenu($(".settings"));   /* The panel changed height */
}

function setFocusMinutes(name, minutes) {
  preferences.focus[name] = focusMinutes(name, minutes, preferences.focus[name]);
  saveFocusSettings();
}

function saveFocusSettings() {
  renderSettings();
  renderTimerBar();
  if (!writePreference(STORAGE_KEYS.focus, JSON.stringify(preferences.focus))) {
    notice("Focus settings changed, but your browser could not save them.");
  }
}
