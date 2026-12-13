# Calendar App

> **Part of [Rae Hub](https://gitlab.com/Reavir/rae-hub).** The calendar is deployed and installed
> as a module of the hub (its `modules/calendar` submodule); it's no longer hosted on its own. On
> its own it runs only locally (`npm run dev`), for testing it in isolation, and only from the hub's
> folder (`modules/calendar`): it uses components shared with the hub's other modules
> (`@reavir/ui`, the hub's `packages/ui`), which a separate clone of this repository doesn't have.

A task calendar for work, hobbies and everyday things. Tasks have categories, activities (genres),
due dates, recurring schedules and background images, and can be shown as a grid or a monthly
calendar. Data lives in Supabase, so the same tasks are on every device:

- **Web app**, installable on iPhone, Android and desktop browsers, with reminders as push
  notifications (also when the app is closed or the phone is locked).
- **Windows desktop app** (Tauri) that starts with Windows, runs in the tray and shows the same
  reminders as Windows notifications.

## Features

- Create, edit, complete and delete tasks; descriptions, due dates and background images.
- Recurring tasks: every N days, or on a day of the month. The next occurrence is created
  automatically when its period starts.
- Reminders 24 h, 12 h, then every hour from 6 h to 1 h before a task is due. A category can start
  them later (the Dailies: 6 h); until then its recurring tasks' new copies don't notify either.
- Categories and activities with colors and icons; filters by category, activity, status,
  recurrence and keywords (`title:`, `description:`, `genre:`, `category:` limit a word to one
  field).
- Grid and calendar views, and a preview of the tasks recurring tasks will create next.
- Changes appear live on all open devices.

Keyboard shortcuts: **F1** switches grid / calendar, **F2** opens the header, **Ctrl+Z** brings
back a card hidden after completing it. In the desktop app, **Ctrl+1 / Ctrl+2 / Ctrl+3** turn
start-with-Windows on / show its status / turn it off.

## How it fits together

| Part | Where | What it does |
|---|---|---|
| Web app | `src/` (React, Vite) | The whole interface. Talks to Supabase directly (`src/api/`). |
| Service worker | `src/sw.ts` | When it runs on its own: makes it installable and work offline, shows push notifications. Inside Rae Hub the hub's service worker does this. |
| Backend | In Rae Hub (`supabase/`) | The database, file storage and the server job (recurring tasks, reminders): see the hub's README, "Backend (Supabase)". |
| Desktop app | `src-tauri/` (Tauri 2, Rust) | A window around the web app, plus autostart, tray and Windows notifications. |
| Module entry | `src/module/` | What Rae Hub imports: the manifest (`manifest.ts`) and the screen (`index.tsx`). |

Recurrence rules and notification wording shared with the server job are copies in `src/shared/`
(the originals are in the hub; see `src/shared/README.md`).

## Setup from scratch

Everything below uses free tiers: Supabase and GitLab (or GitHub). Commands are run in this
folder, `modules/calendar` inside Rae Hub, unless they say otherwise.

### 1. Prerequisites

- [Node.js](https://nodejs.org/) 22 or later.
- For the desktop app only: [Rust](https://www.rust-lang.org/tools/install) and the
  [Tauri prerequisites for Windows](https://v2.tauri.app/start/prerequisites/#windows)
  (Microsoft C++ Build Tools and WebView2).

The calendar is set up as part of Rae Hub, not on its own (it uses the hub's shared packages):

```
git clone https://gitlab.com/Reavir/rae-hub.git
cd rae-hub
git submodule update --init       # the modules, this one in modules/calendar
npm install                       # the hub's and every module's packages
cd modules/calendar
git switch main                   # submodules check out without a branch
```

### 2. Backend

The Supabase project (database, storage, server job) is set up and changed from **Rae Hub**:
see the hub's README, "Backend (Supabase)". The calendar only needs its address and keys.

### 3. App settings (`.env`)

Copy `.env.example` to `.env` and fill in:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | **Project Settings → API**: the *publishable* key (`sb_publishable_…`) or the legacy *anon* key |
| `VITE_VAPID_PUBLIC_KEY` | the same as Rae Hub's (`VAPID_PUBLIC_KEY` in the hub's `supabase/.env.functions`) |

Everything starting with `VITE_` is built into the app and visible to anyone who loads it. These
three are public by design; **never** put the secret / service_role key or a password here.

### 4. Run it locally

On its own, for testing it in isolation (here, in `modules/calendar`):

```
npm run dev
```

Open http://localhost:1420 and sign in. On the first sign-in the app creates default categories
and activities.

**Inside Rae Hub** (as it's deployed): run `npm run dev` in the hub's folder instead, open
http://localhost:1430 and choose **Calendar** (`/m/calendar`). There it uses the hub's sign-in,
toasts and navigation instead of its own (`src/module/`).

**Working on it from the hub's `modules/calendar`**: git leaves a submodule on a commit, not a
branch, so `git switch main` there first; commit and push here, then commit the updated submodule
in the hub (see "Making changes").

### 5. Hosting

The calendar isn't hosted on its own any more: it's deployed as part of Rae Hub (Cloudflare),
see the hub's README, "Hosting (Cloudflare)". Supabase's Site URL and Redirect URLs point at the
hub's address.

### 6. Phone and browser reminders

Reminders reach phones and browsers through **Rae Hub**, which is the installed app and has the
service worker (see the hub's README, "Home Screen app"):

- **iPhone / iPad** (iOS 16.4+; notifications only work in the installed app): open the hub's
  address in Safari → **Share → Add to Home Screen** → open it from the Home Screen → sign in →
  **Calendar** → **More** (bottom bar) → **Reminders** → **Allow**.
- **Android, desktop Chrome / Edge**: open the hub's address (optionally install it from the
  address bar) → **Calendar** → **Reminders** → **Allow**.

To test, create a task due in about 50 minutes; "🟠 …" with "Due in 50 min · today …" arrives
within a minute.

Notifications are worded alike everywhere (`src/shared/notificationText.ts`, from the hub): a
coloured dot for how urgent the task is (🟡 later, 🟠 within the hour, 🔴 now, ⚫ overdue), 🔁 for
a new occurrence of a recurring task and 📋 for the desktop app's start-up summary.

### 7. Windows desktop app

Rae Hub has a desktop app of its own for all its modules (its `src-tauri/`, made from this one, not
built yet). Until it replaces this one, this is the calendar's desktop app:

```
npm run tauri build
```

This builds the web app with your `.env` and creates an installer in
`src-tauri/target/release/bundle/`. Install it, sign in, and press **Ctrl+1** once so it starts
with Windows (hidden in the tray). Closing the window keeps it in the tray; left-click the tray
icon to open it, right-click for **Quit**.

It shows a summary of overdue and upcoming tasks when it starts, and the server's reminders
while it runs. A reminder sent while the app isn't running isn't shown later.

For development: `npm run tauri dev`.

## Making changes

| Change | What to do |
|---|---|
| App code (`src/`) | Push, then update the submodule in Rae Hub (`git submodule update --remote modules/calendar`, commit); the hub's deploy carries it. Installed apps update on their next start. |
| Database or server job | In Rae Hub: see its README, "Backend (Supabase)" |
| Desktop shell (`src-tauri/`) | `npm run tauri build` and reinstall |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Web app on http://localhost:1420 |
| `npm run build` | Type check and production build into `dist/` |
| `npm test` | Unit tests (Vitest): recurrence rules, timezones, search, notification texts |
| `npm run tauri dev` / `npm run tauri build` | Desktop app: development / installer |
| `npm run import:sqlite` | One-time import from the old desktop app |

## Troubleshooting

- **"Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY"** in the browser console: the build
  didn't have the variables. Locally, check `.env`; for the deployed app, check Rae Hub's
  Cloudflare *build* variables and start a new build.
- **No reminders arrive**: run the `net._http_response` query from Rae Hub's README ("Backend (Supabase)", step 8). `403` means the
  Vault `tick_secret` and `TICK_SECRET` differ; `404` means the job isn't deployed; `500` shows
  the error in `content`. If it is `200` but `pushed` stays 0, no device has turned reminders
  on. Function logs: **Edge Functions → tick → Logs**.
- **The Reminders button says "Add to Home Screen"**: on iPhone, notifications only work in the
  installed app, opened from the Home Screen.
- **An installed app shows an old version**: close and reopen it once more; the first start
  fetches the update.
- **Supabase project paused**: free projects pause after about a week without activity. Restore
  it from the dashboard.

## Notes and limits

- Changes need a connection; the installed app opens offline but can't save.
- Times use the device's timezone, which the app saves to Supabase on each start; the server
  job uses it for recurrence rules and reminder times.
- Background images are not deleted when replaced: recurring tasks share them with the next
  occurrence.

Planned work is listed in [TODO.md](TODO.md).

## Built with

React, TypeScript, Vite, Tailwind CSS, Supabase (Postgres, Auth, Storage, Realtime, Edge
Functions), Workbox, and Tauri 2. Deployed as part of Rae Hub.
