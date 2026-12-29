"use strict";

/* ---------- DOM ---------- */

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const HTML_ENTITIES = {
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
};

/* Every user-entered value must pass through this before reaching innerHTML. */
const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, char => HTML_ENTITIES[char]);

const createId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);

/* Brief message at the bottom of the screen, with an Undo button if given one. */
function notice(text, undo) {
  const element = $("#notice");
  element.textContent = text;

  if (undo) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "Undo";
    button.addEventListener("click", undo);
    element.append(button);
  }

  clearTimeout(notice.timer);
  notice.timer = setTimeout(() => (element.textContent = ""), undo ? 8000 : 4000);
}

/* An old Undo would also undo anything that changed after it. */
function expireUndo() {
  if ($("#notice button")) $("#notice").textContent = "";
}

function downloadFile(name, content, type) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ---------- Colors ---------- */

const COLORS = ["#9365cc", "#e34e94", "#37a995", "#e2a13d", "#528bce", "#d86e62"];

const safeColor = color =>
  /^#[0-9a-f]{6}$/i.test(color) ? color : COLORS[0];

/* ---------- Dates ---------- */

const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const MINUTES_PER_DAY = 1440;
const HOURS_PER_WEEK = 168;

const pad = number => String(number).padStart(2, "0");

/* Local calendar day, e.g. "2026-01-20". */
function dayKey(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/* Local midnight for a day key. */
const dayDate = key => new Date(key + "T00:00:00");

function addDays(value, count) {
  const d = new Date(value);
  d.setDate(d.getDate() + count);
  return d;
}

/* Moves a time along the local clock, so 09:00 stays 09:00 on any day. */
function shiftTime(value, days, minutes = 0) {
  const d = addDays(value, days);
  return d.setMinutes(d.getMinutes() + minutes);
}

function monday(value) {
  const d = dayDate(dayKey(value));
  return addDays(d, -((d.getDay() + 6) % 7));
}

const weekDays = start =>
  Array.from({ length: 7 }, (_, index) => addDays(start, index));

/* First and last day keys of a month, counted from the current one. */
function monthRange(offset) {
  const now = new Date();
  const month = now.getMonth() + offset;
  return {
    from: dayKey(new Date(now.getFullYear(), month, 1)),
    to: dayKey(new Date(now.getFullYear(), month + 1, 0))
  };
}

/* Minutes since local midnight, including fractional seconds. */
function minuteOfDay(value) {
  const d = new Date(value);
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}

/* Value for a datetime-local input. */
function dateTimeInput(value, withSeconds = false) {
  const d = new Date(value);
  const seconds = withSeconds ? ":" + pad(d.getSeconds()) : "";
  return `${dayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}${seconds}`;
}

/* ---------- Formatting ---------- */

const formatDate = (value, options) =>
  new Date(value).toLocaleDateString(undefined, options);

const shortDate = value => formatDate(value, { month: "short", day: "numeric" });

const formatTime = value =>
  new Date(value).toLocaleTimeString(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: preferences.timeDisplay === "12" ? "h12" : "h23"
  });

/* Formats minutes since midnight; 1440 is the end of the day. */
function formatMinute(minute) {
  if (minute === MINUTES_PER_DAY && preferences.timeDisplay === "24") return "24:00";
  return formatTime(new Date(2000, 0, 1, 0, minute));
}

/* Running clock, e.g. "01:05:09". */
function formatClock(ms) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return [seconds / 3600, (seconds / 60) % 60, seconds % 60]
    .map(part => pad(Math.floor(part)))
    .join(":");
}

/* Time left, e.g. "24:59". Rounded up, so it reaches zero at the end. */
const formatCountdown = ms => formatClock(ms + 999).replace(/^00:/, "");

/* Rounded-down duration, e.g. "42s" or "1h 05m". */
function formatDuration(ms) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 3600)}h ${pad(Math.floor(seconds / 60) % 60)}m`;
}

/* The same without empty parts, e.g. "6h", "45m", or "1h 30m". */
const shortDuration = ms =>
  ms > 0 ? formatDuration(ms).replace(/^0h 0?| 00m$/g, "") : "0h";
