"use strict";

/* Small HTML builders shared by the views and dialogs. */

/* Icons are <symbol>s in index.html. */
const icon = name =>
  `<svg class="icon" aria-hidden="true"><use href="#icon-${name}"></use></svg>`;

const dot = color =>
  `<span class="dot" style="background:${safeColor(color)}"></span>`;

const badge = text => `<span class="badge">${escapeHtml(text)}</span>`;

const emptyState = text => `<div class="empty">${escapeHtml(text)}</div>`;

const categoryName = project => project.category?.trim() || "Uncategorized";
const subcategoryName = task => task.subcategory?.trim() || "No subcategory";

/* data-* attributes for a control handled in app.js. */
const actionAttributes = (action, data = {}) =>
  [["action", action], ...Object.entries(data)]
    .map(([name, value]) => `data-${name}="${escapeHtml(value)}"`)
    .join(" ");

function iconButton(iconName, label, action, data, className = "") {
  return `
    <button type="button" class="icon-button ${className}"
      aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"
      ${actionAttributes(action, data)}>${icon(iconName)}</button>`;
}

/* items: [{ id, name }] */
function optionList(items, selectedId, label = item => item.name) {
  return items.map(item => `
    <option value="${escapeHtml(item.id)}" ${item.id === selectedId ? "selected" : ""}>
      ${escapeHtml(label(item))}
    </option>`).join("");
}

/* choices: { value: label } */
const choiceList = (choices, selected) =>
  optionList(Object.entries(choices).map(([id, name]) => ({ id, name })), selected);

/* Segmented control. choices: { value: label } or { value: { label, icon } } */
function tabs(label, action, choices, selected) {
  const buttons = Object.entries(choices).map(([value, choice]) => `
    <button type="button" aria-pressed="${value === selected}"
      ${actionAttributes(action, { value })}>
      ${choice.icon ? icon(choice.icon) : ""}${escapeHtml(choice.label ?? choice)}
    </button>`);
  return `<div class="tabs" role="group" aria-label="${escapeHtml(label)}">${buttons.join("")}</div>`;
}

/* "More" menu. items: [{ label, action, data }] */
function moreMenu(label, items) {
  const buttons = items.map(item => `
    <button type="button" class="menu-item"
      ${actionAttributes(item.action, item.data)}>${escapeHtml(item.label)}</button>`);
  return `
    <details class="menu">
      <summary class="icon-button" aria-label="${escapeHtml(label)}" title="More actions">
        ${icon("more")}
      </summary>
      <div class="menu-panel">${buttons.join("")}</div>
    </details>`;
}

/* ---------- Menu behavior ---------- */

function closeMenus(except) {
  $$(".menu[open]").forEach(menu => {
    if (menu !== except) menu.open = false;
  });
}

/* Panels are position:fixed so scrolling containers can't clip them. */
function positionMenu(menu) {
  const panel = $(".menu-panel", menu);
  const trigger = $("summary", menu).getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = panel;
  const gap = 6;

  const fitsBelow = trigger.bottom + gap + height <= window.innerHeight;
  const top = fitsBelow ? trigger.bottom + gap : trigger.top - gap - height;
  const left = Math.min(trigger.right - width, window.innerWidth - width - gap);

  panel.style.top = `${Math.max(gap, top)}px`;
  panel.style.left = `${Math.max(gap, left)}px`;
}

document.addEventListener("toggle", event => {
  const menu = event.target;
  if (!menu.matches?.(".menu") || !menu.open) return;
  closeMenus(menu);
  if (menu.matches(".picker")) showPicker();   /* CSS attaches it to the timer bar */
  else positionMenu(menu);
}, true);

document.addEventListener("click", event => {
  const pickedItem = event.target.closest(".menu-item");
  closeMenus(pickedItem ? null : event.target.closest(".menu"));
});

document.addEventListener("keydown", event => {
  if (event.key !== "Escape") return;
  const open = $(".menu[open]");
  if (!open) return;
  open.open = false;
  $("summary", open).focus();
});

/*
 * A menu can't follow its trigger, so it closes when something scrolls it.
 * One being typed in stays, because on-screen keyboards move the page.
 */
function closeMovedMenus(event) {
  const activeElement = document.activeElement ?? document.body;
  $$(".menu[open]").forEach(menu => {
    const moved = event.type === "resize" || event.target.contains(menu);
    const typing = activeElement.matches("input") && menu.contains(activeElement);
    if (moved && !typing) menu.open = false;
  });
}

document.addEventListener("scroll", closeMovedMenus, { capture: true, passive: true });
window.addEventListener("resize", closeMovedMenus);
