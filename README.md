# Tempo — Personal Time Tracker

Tempo is a lightweight, Toggl Track–inspired time tracker for classes, job searches, personal projects, and other activities.

It runs entirely in your browser, with nothing to install. Organize your work into projects and tasks, track time live or add it retroactively, and explore your activity through calendars, timesheets, and reports.

## Getting started

1. Download this repository (**Code → Download ZIP**) and unzip it, or clone it.
2. Open `index.html` in a recent version of Chrome, Edge, Firefox, or Safari.
3. Pick a task in the bar at the top, then press the round **play** button.
4. Press **stop** to save the time entry.

Keep `index.html` in the same folder as `css` and `js`. The page needs both.

No installation, account, or build process is required. The app starts with example projects and tasks, but no recorded time.

> **Storage:** Your data is saved in this browser using local storage—not inside the app's files. Copying the files to another device does not transfer your data.

## Organizing your work

Tempo uses four organizational fields:

| Field | Purpose | Example |
|---|---|---|
| **Category** | Groups related projects, similar to a client in Toggl Track | Classes |
| **Project** | A specific course, initiative, or area of work | Biology 101 |
| **Subcategory** | Classifies tasks within a project | Studying |
| **Task** | An activity you track time against | Review lecture notes |

Each project has a customizable color, used throughout the app.

## Tracking time

### Start and stop a timer

The timer bar stays at the top of every page:

1. Click the **task name** and pick a task. See [Find a task](#find-a-task).
2. Press the **play** button.
3. Press **stop** when finished.

To record what you worked on, type in **Add a note** beside the task. You can write the note before you start or while the timer runs. Pressing **Enter** in the note starts the timer.

You can also start a task using the play button beside it in the Projects grid or on a previous entry in the list view. This creates a new session rather than extending the old one.

In the calendar, point at an entry and click its play icon to start it again from now, with the same task and note. You can also click the entry and choose **Start**. If you have already typed a note in the timer bar, that note is used instead.

### Find a task

Click the task name in the timer bar, or press **/**, then type part of a task, subcategory, project, or category. Use the arrow keys and **Enter**, or click a result. Recently tracked tasks come first.

If nothing matches, choose **Create** to make a new task with that name. **+ Task** also creates one.

### Switch tasks

Only one timer runs at a time, but you don't need to stop it first. Pick another task, or press play on one, and Tempo saves the current entry and starts the new one at the same moment. Click **Undo** in the message if you didn't mean to.

### Focus sessions

Turn on **Focus sessions** in **Settings** to work in timed blocks. The default is 25 minutes of work and a 5-minute break, and you can change both. Set the break to `0` for none.

- Pressing play starts a countdown, which also shows in the browser tab.
- At zero, Tempo plays a chime, saves the entry, and counts down your break. **Skip break** ends it early.
- Stopping early saves the time so far, without a break.
- Switching tasks keeps the same countdown.
- Turning focus sessions off partway leaves a normal timer running.

If the tab is closed when time runs out, the entry is saved with the correct end time when you next open Tempo.

### Fix a running timer

Open the **⋮** menu beside the clock while a timer runs:

- **Edit start time:** for when you started late or early. You can also click the running entry in the calendar or its pencil button in the list.
- **Stop at an earlier time:** for when you forgot to stop. Choose when the work ended.
- **Discard timer:** removes the timer without saving an entry. It asks first.

After 4 hours, Tempo asks whether you forgot to stop the timer. You can stop it at an earlier time, discard it, or choose **Keep running**, which hides the reminder for another 4 hours. Focus sessions stop by themselves, so they don't show it.

A running timer is saved using its start timestamp. If browser storage is available, reopening the same app in the same browser lets it continue calculating elapsed time.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| **/** | Find a task |
| **N** | Start the selected task |
| **S** | Stop the running timer |
| **+** | Add past time |

Shortcuts are ignored while typing in form fields or while a dialog is open.

When adding or editing a time entry, press **Enter** to save it. If a button is selected, **Enter** presses that button instead, and in an open menu it picks the highlighted option. Press **Space** to open a menu.

### Add past time manually

Click **+ Past time** in the timer bar to record work you have already completed:

1. Choose a project.
2. Select an existing task or choose **+ Create a new task**.
3. Enter the start and end dates and times.
4. Add a note if you want one.
5. Click **Add time**.

Manual entries:

- Use your device’s local time zone.
- Can span midnight.
- Must end after they start.
- Cannot end in the future.
- May overlap other entries.

Overlapping entries are counted separately in totals.

### Add past time from the calendar

1. Open **Timer → Calendar**.
2. Navigate to the desired week.
3. Drag vertically within a day to select a time range.
4. Choose a project and task in the dialog.
5. Adjust the timestamps if needed, then save.

Selections snap to **15-minute intervals**. The dialog allows more precise times.

Use **+ Past time** for keyboard entry or sessions spanning midnight.

### Move, resize, or duplicate an entry

In the calendar:

| To | Do this |
|---|---|
| **Move** an entry | Drag it to another time or day |
| **Resize** an entry | Drag its top or bottom edge |
| **Duplicate** an entry | Drag the copy icon that appears when you point at it, or hold **Ctrl** (**Option** on a Mac) while dragging the entry |

Duplicating is useful for anything that repeats, such as a class. Drag Monday's lecture to Wednesday, and the copy keeps its time of day, length, task, and note.

- Dragging moves in 15-minute steps. Dragging straight sideways keeps the exact time.
- Press **Escape** to cancel a drag, or click **Undo** afterward.
- To copy to another week, click the copy icon, or click the entry and choose **Duplicate**. Then change the start date, and the end follows. This also works on touch screens and on entries too small to show the icons.
- Entries cannot end in the future, so a class can only be copied to a day once it is over.
- To duplicate an entry from an archived task or project, restore it first.

### Edit or delete an entry

- **Calendar:** click an entry to edit it, or drag it as described above. To delete it, point at it and click the trash icon, or click the entry and choose **Delete**.
- **List:** use the pencil button to edit an entry, or the trash button to delete it.

You can change an entry's project, task, start, end, and note. Entries can be moved to archived projects or tasks without restoring them. To change a running entry, see [Fix a running timer](#fix-a-running-timer).

Deletion requires confirmation and cannot be undone.

## Timer page

Use the week navigation arrows to browse your history. **Today** returns to the current week. The page opens on the calendar.

### Calendar

Displays a weekly hourly timeline with project-colored entries, each day's total, and a line at the current time. Overlapping sessions appear in separate lanes.

Drag within a day to add historical time. Drag an entry to move it, its edge to resize it, or its copy icon to duplicate it. Click an entry to edit it, its play icon to start it again now, or its trash icon to delete it.

### List

Displays a card for each day, including:

- Task and project
- Task subcategory
- Note, if there is one
- Start and end times
- Recorded duration
- Running status

Completed entries include buttons to start another session for the same task, edit the entry, or delete it.

### Timesheet

Displays a weekly table with:

- One row per task with tracked time
- Daily task totals
- Weekly task totals
- Daily and overall totals

Sessions crossing midnight are split across the appropriate days for display and totals.

## Managing projects and tasks

### Create a project

In **Projects**, click **+ New project**, then enter:

- Project name
- Category
- Project color
- Weekly goal, if you want one

### Set a weekly goal

Enter a number of hours, such as `6` or `7.5`, under **Weekly goal** when you create or edit a project. The project then shows a progress bar, such as "4h 10m of 6h this week", in both the grid and list views.

Weeks start on Monday, and the running timer counts. Clear the field to remove the goal. Archived projects do not show their goal.

### Create a task

Use **+ Task** in the timer bar or **+ Add task** on a project card.

Each task belongs to a project and has a name and optional subcategory.

### Edit project or task information

In **Projects**, open the **⋮** menu beside the project or task and select **Edit**.

- Projects: edit name, category, color, and weekly goal.
- Tasks: edit name and subcategory.

Tasks are shown in grid view only.

Changes appear in historical entries and reports because entries remain linked to their project and task. Editing names or classifications does not change recorded timestamps or durations.

### Grid and list views

Switch between **Grid** and **List** in the Projects tab.

- **Grid:** project cards with tasks and task actions.
- **List:** project name, category, weekly goal, all-time tracked time, and project actions.

Sort either view by:

- **Name**
- **Category**, with project name as the secondary sort
- **Recently tracked**, with the running project first

Name and category can be sorted in either direction. View and sorting preferences are remembered in your browser.

Project totals include all recorded time and a snapshot of any running timer at the latest refresh.

### Open a project report

Click a project's name to open its report. You can also double-click its card or list row.

The report is filtered to that project, grouped by task, and uses its recorded date range. Projects without entries open with the current month selected.

## Archiving completed work

Archiving hides completed work from active selections without deleting its history.

### Archive a project

In **Projects**, choose **⋮ → Archive** on the project.

Archived projects:

- Are hidden from the default Active projects view.
- Are excluded from the task search and the manual-entry project list.
- Remain available in historical reports and CSV exports.

Open **Projects → Archived** to view them. Choose **⋮ → Restore** to make one active again.

### Archive a task

In Projects grid view, choose **⋮ → Archive** on the task.

To find archived tasks in active projects, tick **Archived tasks** at the top of the grid view. Use **Restore** to reactivate a task.

Archiving a project does not overwrite individual task archive flags. Restoring the project makes its previously active tasks available again; individually archived tasks stay archived.

> Stop a running timer before archiving its task or project.

## Reports

Open **Reports** to explore tracked time.

### Filters and grouping

- Pick **This week**, **Last week**, **This month**, or **Last month**, or choose a start and end date.
- Filter to one project or include all projects.
- Group by **project**, **subcategory**, or **task**.

When grouping across projects by subcategory, tasks with the same subcategory label are combined.

### Visualizations and numeric data

Reports include:

- Total tracked time
- Number of projects and tasks with time in the selected range
- A bar chart of time per day, stacked by group. Longer ranges use a bar per week, month, or year. Point at a bar, or tab to it, for its details
- A donut chart showing each group’s share
- A table with duration bars, time, decimal hours, and percentage share

Reports include a snapshot of the running timer when rendered. Entries crossing a date boundary are clipped to the selected range.

Archived projects and tasks remain included when they match the filters.

## Backup and restore

Both are under **Settings** in the sidebar.

- **Back up everything** downloads one file with all of your projects, tasks, time entries, notes, goals, archive flags, running timer, and settings.
- **Restore a backup** replaces everything in Tempo with the contents of that file. It shows what will change and asks first.

Restoring cannot be undone, so back up your current data first if you may want it again. If a file is damaged or is not a Tempo backup, nothing changes.

If a timer was running when you made the backup, it continues from its original start time after you restore. Use **Stop at an earlier time** to correct it.

To move to another browser or device, back up in the old one and restore in the new one.

## CSV import and export

Both are under **Settings** in the sidebar. Use CSV to open your time in a spreadsheet, or to add entries to what you already have.

### Export

**Export CSV** downloads all recorded time entries, independent of the current week or report filters.

The export includes:

- Entry ID
- Project ID, name, category, and color
- Task ID, name, and subcategory
- Start and end timestamps in UTC
- Start and end timestamps in local time
- Duration in seconds and decimal hours
- Entry status
- Note

If a timer is running, it is included as a **Running snapshot**. Exporting does not stop it.

CSV files can be opened in spreadsheet tools such as Excel or Google Sheets.

### Import

**Import CSV** reads files in Tempo's own export format, up to 10 MB. It shows a summary to confirm before anything changes.

- **Required columns:** `Project`, `Task`, `Start UTC`, `End UTC`
- **Optional columns:** `Project ID`, `Category`, `Project Color`, `Task ID`, `Subcategory`, `Status`, `Note`

Timestamps must be ISO format with a timezone, such as `2026-01-20T14:30:00.000Z`.

- Projects and tasks are matched by ID, then by name. Missing ones are created.
- Existing projects and tasks are not overwritten.
- Entries you already have are skipped, even if their note is different.
- Running snapshots become completed entries.
- If any row is invalid, nothing is imported.

> **A CSV is not a complete workspace backup.** It does not include projects or tasks without time entries, weekly goals, archive flags, or app preferences. Use **Back up everything** for that.

## Settings

Open **Settings** at the bottom of the sidebar.

- **Dark mode:** follows your device’s theme until you change it here.
- **Color theme:** Plum (the default), Ocean, Forest, Sunset, Indigo, or Graphite. Each one works in light and dark mode.
- **Time format:** 12-hour or 24-hour. The default is 24-hour.
- **Focus sessions:** off by default. Turn them on to set the length of your work and breaks.
- **Back up everything** and **Restore a backup**
- **Import CSV** and **Export CSV**
- A list of keyboard shortcuts

These choices are saved in the browser and do not affect your recorded time or project colors.

## Data storage and privacy

The app runs locally and does not use a backend, account system, or external application libraries. Its code does not send tracked data to a server.

Browser storage keys:

| Key | Contents |
|---|---|
| `tempo-complete-v1` | Projects, tasks, entries, notes, goals, archive flags, and running timer |
| `tempo-project-view-v1` | Projects view and sorting preferences |
| `tempo-theme-v1` | Light/dark preference |
| `tempo-palette-v1` | Color theme |
| `tempo-time-display-v1` | 12-hour/24-hour preference |
| `tempo-focus-v1` | Focus session settings |

### Important storage limitations

- Data is not synchronized across browsers or devices.
- Clearing browser/site data may permanently remove your workspace.
- Private browsing may discard data when the session ends.
- Storage behavior for directly opened `file://` pages varies by browser.
- Moving or renaming `index.html` or its folder may affect access to previously saved data.
- Tabs open in the same browser pick up each other's saved time. A break countdown only shows in the tab where the focus session ended.

Back up regularly.

## Technical overview

Tempo is plain HTML, CSS, and JavaScript. There are no package dependencies or build commands.

| File | Purpose |
|---|---|
| `index.html` | Page structure and icons |
| `css/styles.css` | All styling. Color themes are at the top |
| `js/preferences.js` | Dark mode, color theme, time format, focus lengths, and saved view settings |
| `js/utils.js` | DOM helpers, dates, and formatting |
| `js/store.js` | Workspace data, undo, lookups, and screen state |
| `js/components.js` | Shared buttons, tabs, and menus |
| `js/dialogs.js` | Project, task, and time entry forms |
| `js/picker.js` | Task search in the timer bar |
| `js/focus.js` | Focus sessions, breaks, and the chime |
| `js/timer.js` | Timer bar, start, stop, switching, and the forgotten timer reminder |
| `js/views/calendar.js` | Calendar layout |
| `js/views/calendar-drag.js` | Dragging to add, move, resize, and duplicate |
| `js/views/timer-page.js` | Timer page, list, and timesheet |
| `js/views/reports.js` | Reports |
| `js/views/projects.js` | Projects, goals, sorting, and archiving |
| `js/csv.js` | CSV import and export |
| `js/backup.js` | Full backup and restore |
| `js/app.js` | Rendering, events, shortcuts, and startup |

When changing the code:

- The scripts share one scope and load in the order listed in `index.html`. They are not ES modules, because browsers block modules on pages opened directly from disk.
- To add a button, give it a `data-action` and add a matching entry to `ACTIONS` in `js/app.js`.
- To add a color theme, add a `[data-palette]` rule beside the others in `css/styles.css` and its name to `PALETTES` in `js/preferences.js`. It then appears in Settings.
- Pass anything the user typed through `escapeHtml()` before adding it to the page.
- To make a change that can be undone, wrap it in `changeWithUndo()` from `js/store.js`.
- If you save a new field, add it to the checks in `js/backup.js` so damaged backups are caught.
- Do not rename the storage keys in `js/preferences.js`. Existing data is saved under them.

For a consistent local web address, you can optionally serve the folder with Python:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/index.html
```

Data stored under that address is separate from data saved when opening the HTML file directly.

## Current limitations

- No accounts, cloud sync, or collaboration.
- Backups are manual. Tempo does not make them for you.
- Browsers slow down background tabs, so the focus chime can be up to a minute late. The saved time is still exact. After reloading the page partway through a session, the chime may not play.
- Dragging works within the week on screen, and the running entry cannot be dragged.
- While a timer runs, the clock, week total, and calendar day totals update every second. Other totals and charts refresh when their view is rendered or when you return to the browser tab.
- The calendar uses a fixed 24-hour layout; daylight-saving transitions may not be represented accurately on the timeline.

## Troubleshooting

### The page has no styling, or buttons do nothing

The browser probably cannot find the `css` and `js` folders.

- Confirm that `index.html`, `css`, and `js` are in the same folder.
- If you downloaded a ZIP, unzip it before opening `index.html`.
- Confirm that JavaScript is enabled.
- Check the browser’s developer console for errors.

### Saved data is missing

Open the same file or web address in the same browser profile. Check whether the file was moved, browser data was cleared, or private browsing was used.

### A project or task is missing from the timer

It may be archived. Restore the project and, if necessary, the task from the Projects tab.

### Reports show no time

Check the selected date range and project filter. For older entries, opening a project report from Projects automatically selects its recorded date range.

### A storage warning appears

The browser may be blocking storage or may have reached its storage limit. Back up everything before closing the page; changes may not persist.
