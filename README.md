# Tempo — Personal Time Tracker

Tempo is a lightweight, Toggl Track–inspired time tracker for classes, job searches, personal projects, and other activities.

It runs in your browser from a single HTML file. Organize your work into projects and tasks, track time live or add it retroactively, and explore your activity through calendars, timesheets, and reports.

## Getting started

1. Download `index.html`.
2. Open it in a modern browser, such as Chrome, Firefox, Edge, or Safari.
3. Select a project and task, then click **Start**.
4. Click **Stop** to save the time entry.

No installation, account, or build process is required. The app starts with example projects and tasks, but no recorded time.

> **Storage:** Your data is saved in this browser using local storage—not inside the HTML file. Copying the file to another device does not transfer your data.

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

The timer bar is available across the app:

1. Select a **project**.
2. Select a **task**, or click **+ Task** to create one.
3. Click **Start**.
4. Click **Stop** when finished.

Only one timer can run at a time. Project and task selectors are locked while it runs.

You can also start a task using its **▶** button in the Projects grid or a previous time entry in the list view. This creates a new session rather than extending the old one.

A running timer is saved using its start timestamp. If browser storage is available, reopening the same app in the same browser lets it continue calculating elapsed time.

### Keyboard shortcuts

| Shortcut | Action |
|---|---|
| **N** | Start the selected task |
| **S** | Stop the running timer |

Shortcuts are ignored while typing in form fields or while a dialog is open.

### Add past time manually

Click **+ Past time** to record work you have already completed:

1. Choose a project.
2. Select an existing task or choose **+ Create a new task**.
3. Enter the start and end dates and times.
4. Click **Save time**.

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

Use **+ Past time** for keyboard entry or sessions spanning midnight. Calendar dragging creates entries; it does not move or resize existing entries.

## Timer dashboard

Use the week navigation arrows to browse your history. **Today** returns to the current week.

### List

Displays entries grouped by day, including:

- Task and project
- Task subcategory
- Start and end times
- Recorded duration
- Running status

Completed entries include buttons to start another session for the same task or delete the entry. Deletion requires confirmation and cannot be undone.

### Calendar

Displays a weekly hourly timeline with project-colored entries. Overlapping sessions appear in separate lanes.

Drag within a day to add historical time.

### Timesheet

Displays a weekly table with:

- One row per task with tracked time
- Daily task totals
- Weekly task totals
- Daily and overall totals

Sessions crossing midnight are split across the appropriate days for display and totals.

## Managing projects and tasks

### Create a project

Click **+ Project**, then enter:

- Project name
- Category
- Project color

### Create a task

Use **+ Task** in the timer bar or **+ Add task** on a project card.

Each task belongs to a project and has a name and optional subcategory.

### Edit project or task information

In **Projects**, open the relevant **Actions ▾** menu and select **Edit**.

- Projects: edit name, category, and color.
- Tasks: edit name and subcategory.

Task actions are available in grid view.

Changes appear in historical entries and reports because entries remain linked to their project and task. Editing names or classifications does not change recorded timestamps or durations.

### Grid and list views

Switch between **Grid** and **List** in the Projects tab.

- **Grid:** project cards with tasks and task actions.
- **List:** project name, category, all-time tracked time, and project actions.

Sort either view by:

- **Project name**
- **Category**, with project name as the secondary sort

Choose ascending or descending order. View and sorting preferences are remembered in your browser.

Project totals include all recorded time and a snapshot of any running timer at the latest refresh.

### Open a project report

Double-click a project card or list row to open its report. In list view, you can also click the project name.

The report is filtered to that project, grouped by task, and uses its recorded date range. Projects without entries open with the current month selected.

## Archiving completed work

Archiving hides completed work from active selections without deleting its history.

### Archive a project

Choose **Projects → Actions ▾ → Archive**.

Archived projects:

- Are hidden from the default Active projects view.
- Are excluded from timer and manual-entry project selectors.
- Remain available in historical reports and CSV exports.

Open **Projects → Archived** to view them. Choose **Actions ▾ → Restore** to make one active again.

### Archive a task

In Projects grid view, choose the task’s **Actions ▾ → Archive**.

To find archived tasks in active projects, enable **Show archived tasks in grid view**. Use **Restore** to reactivate a task.

Archiving a project does not overwrite individual task archive flags. Restoring the project makes its previously active tasks available again; individually archived tasks stay archived.

> Stop a running timer before archiving its task or project.

## Reports

Open **Reports** to explore tracked time.

### Filters and grouping

- Choose **From** and **To** dates.
- Filter to one project or include all projects.
- Group by **project**, **subcategory**, or **task**.

When grouping across projects by subcategory, tasks with the same subcategory label are combined.

### Visualizations and numeric data

Reports include:

- Total tracked time
- Number of projects and tasks with time in the selected range
- Horizontal duration bars
- A donut chart showing each group’s share
- A table with duration, decimal hours, and percentage share

Reports include a snapshot of the running timer when rendered. Entries crossing a date boundary are clipped to the selected range.

Archived projects and tasks remain included when they match the filters.

## CSV export

Click **Export CSV** to download all recorded time entries, independent of the current week or report filters.

The export includes:

- Entry ID
- Project ID, name, category, and color
- Task ID, name, and subcategory
- Start and end timestamps in UTC
- Start and end timestamps in local time
- Duration in seconds and decimal hours
- Entry status

If a timer is running, it is included as a **Running snapshot**. Exporting does not stop it.

CSV files can be opened in spreadsheet tools such as Excel or Google Sheets.

> **CSV export is not a complete workspace backup.** It does not include projects or tasks without time entries, archive flags, or app preferences. The app does not currently support importing CSV files.

## Dark mode

Use **Dark mode: On / Off** beneath the sidebar navigation.

- On first use, the app follows your device’s theme.
- After you toggle it, your choice is saved in the browser.
- Theme changes do not affect your data or running timer.

## Data storage and privacy

The app runs locally and does not use a backend, account system, or external application libraries. Its code does not send tracked data to a server.

Browser storage keys:

| Key | Contents |
|---|---|
| `tempo-complete-v1` | Projects, tasks, entries, archive flags, and running timer |
| `tempo-project-view-v1` | Projects view and sorting preferences |
| `tempo-theme-v1` | Light/dark preference |

### Important storage limitations

- Data is not synchronized across browsers or devices.
- Clearing browser/site data may permanently remove your workspace.
- Private browsing may discard data when the session ends.
- Storage behavior for directly opened `file://` pages varies by browser.
- Moving or renaming the HTML file may affect access to previously saved data.
- Multiple open copies are not coordinated; use one active tab to avoid conflicting saves.

Export important records regularly.

## Technical overview

Tempo is a single-file application containing:

- **HTML** for page structure
- **CSS** for responsive layouts, charts, and themes
- **Vanilla JavaScript** for timers, forms, reports, and calendar interactions
- **Local Storage** for persistence

There are no package dependencies or build commands.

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
- No built-in data import or full workspace backup/restore.
- Existing time entries cannot be edited, moved, or resized directly; delete and recreate them to correct timestamps.
- Only the timer clock updates every second. Other totals and charts refresh when their view is rendered or when you return to the browser tab.
- The calendar uses a fixed 24-hour layout; daylight-saving transitions may not be represented accurately on the timeline.

## Troubleshooting

### Only the sidebar appears, or buttons do nothing

This usually indicates a JavaScript error or incomplete script.

- Confirm that JavaScript is enabled.
- Ensure the file ends with the completed script and closing HTML tags.
- Keep CSS inside `<style>` and JavaScript inside `<script>`.
- When applying upgrades, insert them before the final `render();` inside the existing function.
- Do not paste the same upgrade twice.
- Check the browser’s developer console for errors.

### Saved data is missing

Open the same file or web address in the same browser profile. Check whether the file was moved, browser data was cleared, or private browsing was used.

### A project or task is missing from the timer

It may be archived. Restore the project and, if necessary, the task from the Projects tab.

### Reports show no time

Check the selected date range and project filter. For older entries, opening a project report from Projects automatically selects its recorded date range.

### A storage warning appears

The browser may be blocking storage or may have reached its storage limit. Export your entries before closing the page; changes may not persist.
