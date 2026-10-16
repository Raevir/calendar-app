# Calendar App

A Windows desktop app for keeping track of work, hobbies, and everyday tasks. Organize tasks by category and activity, add due dates or recurring schedules, and switch between a task grid and monthly calendar.

## What it does

- Create, edit, complete, and delete tasks.
- Add descriptions, due dates, recurring schedules, and optional background images.
- Organize tasks with categories and activity labels, such as work, reading, fitness, or cooking.
- Filter by activity, category, completion status, recurrence, or keyword.
- See overdue and upcoming task notifications when the app starts.

Task data is stored locally in SQLite in the app's data directory.

## Run the app

The desktop app currently targets Windows. Install [Node.js](https://nodejs.org/), [Rust](https://www.rust-lang.org/tools/install), and the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/#windows), then run:

```sh
npm install
npm run tauri dev
```

To create a production build:

```sh
npm run tauri build
```

`npm run build` builds the frontend and runs the TypeScript check.

## Built with

React, TypeScript, Vite, Tauri 2, and SQLite.
