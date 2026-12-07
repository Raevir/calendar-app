# Calendar App

[![Cloudflare build](https://gitlab.com/Reavir/calendar-app/badges/main/pipeline.svg?ignore_skipped=true)](https://gitlab.com/Reavir/calendar-app/-/pipelines)
[![Live app](https://img.shields.io/badge/live-calendar--app.babiczpiotr02.workers.dev-f38020)](https://calendar-app.babiczpiotr02.workers.dev)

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
- Reminders 24 h, 12 h, then every hour from 6 h to 1 h before a task is due.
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
| Service worker | `src/sw.ts` | Makes the web app installable and work offline; shows push notifications. |
| Database and files | `supabase/migrations/` | Postgres tables, Row Level Security (each user sees only their own data), Storage buckets for images and icons. |
| Server job | `supabase/functions/tick/` | Runs every minute (`pg_cron`): creates recurring tasks, sends reminders as Web Push and to the desktop app. |
| Desktop app | `src-tauri/` (Tauri 2, Rust) | A window around the web app, plus autostart, tray and Windows notifications. |
| Hosting | `wrangler.jsonc`, `public/_headers` | The built web app on Cloudflare Workers. |

Recurrence rules shared by the app and the server job are in `supabase/functions/_shared/`.

## Setup from scratch

Everything below uses free tiers: Supabase, Cloudflare and GitLab (or GitHub). Commands are run
in the project folder.

### 1. Prerequisites

- [Node.js](https://nodejs.org/) 22 or later.
- For the desktop app only: [Rust](https://www.rust-lang.org/tools/install) and the
  [Tauri prerequisites for Windows](https://v2.tauri.app/start/prerequisites/#windows)
  (Microsoft C++ Build Tools and WebView2).

```
git clone <repository url>
cd calendar-app
npm install
```

### 2. Supabase project

1. Create a project at [supabase.com](https://supabase.com) (pick a region close to you). In
   **Data access**: keep **Enable Data API** on, turn **Grant API access to new tables
   automatically** off (the migrations grant access themselves), keep **Enable RLS on new
   tables automatically** on.
2. Link the repo to it and create the database (tables, access rules, storage, server-job
   functions, schedule):
   ```
   npx supabase login
   npx supabase link --project-ref <project ref>
   npx supabase db push --remote
   ```
   The project ref is the `<ref>` in `https://<ref>.supabase.co`. Run `db push --remote` again
   whenever a new file appears in `supabase/migrations/`.
3. Create your account: **Authentication → Users → Add user** (email and password).
4. Turn off sign-ups: **Authentication → Sign In / Providers → Allow new users to sign up** off.
   Accounts are only created in the dashboard.

### 3. Server job and notification keys

1. Generate the Web Push keys and the secret the schedule uses to call the job:
   ```
   npm run secrets:tick -- --subject mailto:<your email>
   ```
   This writes `supabase/.env.functions` (git-ignored). **Keep this file**: new keys mean every
   device has to turn reminders on again. It also prints the next steps, which are:
2. Upload the job's secrets:
   ```
   npx supabase secrets set --env-file supabase/.env.functions
   ```
3. In the dashboard's **SQL Editor**, run the two lines it printed, which store the project
   address and the job's secret for the schedule:
   ```sql
   select vault.create_secret('https://<project ref>.supabase.co', 'project_url');
   select vault.create_secret('<TICK_SECRET from supabase/.env.functions>', 'tick_secret');
   ```
4. Deploy the job (`--use-api` bundles it on Supabase's side, so Docker isn't needed):
   ```
   npx supabase functions deploy tick --use-api --no-verify-jwt
   ```
5. Check that the schedule calls it, after a minute or two, in the SQL Editor:
   ```sql
   select status_code, content, created from net._http_response order by created desc limit 3;
   ```
   Expect `200` and something like `{"created":0,"reminded":0,"pushed":0,...}` every minute.

### 4. App settings (`.env`)

Copy `.env.example` to `.env` and fill in:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | `https://<project ref>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | **Project Settings → API**: the *publishable* key (`sb_publishable_…`) or the legacy *anon* key |
| `VITE_VAPID_PUBLIC_KEY` | printed by `npm run secrets:tick` (also `VAPID_PUBLIC_KEY` in `supabase/.env.functions`) |

Everything starting with `VITE_` is built into the app and visible to anyone who loads it. These
three are public by design; **never** put the secret / service_role key or a password here.

### 5. Run it locally

```
npm run dev
```

Open http://localhost:1420 and sign in. On the first sign-in the app creates default categories
and activities.

### 6. Hosting (Cloudflare)

A phone needs an HTTPS address to install the app and receive notifications.

1. Push the repo to GitLab or GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Import a repository**, connect the Git
   provider and pick the repo. Keep the name `calendar-app` (it must match `name` in
   `wrangler.jsonc`).
3. Build settings: build command `npm run build`, deploy command `npx wrangler deploy`.
4. **Settings → Build → Variables and secrets**: add the three `VITE_` variables from `.env`.
   They must be *build* variables (the app is static, there are no runtime variables). After
   changing them, start a new build (**Retry build** or push a commit).
5. The app is at `https://calendar-app.<your subdomain>.workers.dev`. Every push to `main`
   deploys again.
6. In Supabase, **Authentication → URL Configuration → Site URL**: set it to that address.

Without Git: `npx wrangler login` once, then `npm run deploy` (builds with your `.env`).

### 7. Phone and browser reminders

- **iPhone / iPad** (iOS 16.4+; notifications only work in the installed app): open the address
  in Safari → **Share → Add to Home Screen** → open the app from the Home Screen → sign in →
  tap **More** (bottom bar) → **Reminders** → **Allow**.
- **Android, desktop Chrome / Edge**: open the address (optionally install it from the address
  bar) → **Reminders** → **Allow**.

To test, create a task due in about 50 minutes; "🟠 …" with "Due in 50 min · today …" arrives
within a minute.

Notifications are worded alike everywhere (`supabase/functions/_shared/notificationText.ts`): a
coloured dot for how urgent the task is (🟡 later, 🟠 within the hour, 🔴 now, ⚫ overdue), 🔁 for
a new occurrence of a recurring task and 📋 for the desktop app's start-up summary.

### 8. Windows desktop app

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

### 9. Data from the old desktop app

If you used the desktop app before it moved to Supabase, import its local data once: see
[docs/supabase-migration.md](docs/supabase-migration.md).

## Making changes

| Change | What to do |
|---|---|
| App code (`src/`) | Push; Cloudflare deploys. Rebuild the desktop app (`npm run tauri build`) to update it too. Installed web apps update on their next start. |
| New migration (`supabase/migrations/`) | `npx supabase db push --remote` |
| Server job (`supabase/functions/`) | `npx supabase functions deploy tick --use-api --no-verify-jwt` |
| Desktop shell (`src-tauri/`) | `npm run tauri build` and reinstall |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Web app on http://localhost:1420 |
| `npm run build` | Type check and production build into `dist/` |
| `npm test` | Unit tests (Vitest): recurrence rules, timezones, search, notification texts |
| `npm run deploy` | Build and upload to Cloudflare from this PC |
| `npm run tauri dev` / `npm run tauri build` | Desktop app: development / installer |
| `npm run secrets:tick` | Generate the server job's secrets (once) |
| `npm run import:sqlite` | One-time import from the old desktop app |

## Troubleshooting

- **"Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY"** in the browser console: the build
  didn't have the variables. Locally, check `.env`; on Cloudflare, check the *build* variables
  and start a new build.
- **No reminders arrive**: run the `net._http_response` query from step 3.5. `403` means the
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
Functions), Workbox, Cloudflare Workers, and Tauri 2.
