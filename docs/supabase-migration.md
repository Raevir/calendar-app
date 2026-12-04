# Moving to Supabase

How to set up the Supabase backend and move the desktop app's data into it.

## 1. One-time setup

1. **Database.** Apply the migrations in `supabase/migrations/` to the linked project:
   ```
   npx supabase db push --remote
   ```
   Run this again whenever a new migration is added.
2. **Keys.** Copy `.env.example` to `.env` and fill in the values from **Project Settings → API**.
   Use the *publishable* (or legacy *anon*) key, never the secret / service_role key.
3. **Account.** In the dashboard:
   - **Authentication → Users → Add user**: create your account (email and password).
   - **Authentication → Sign In / Providers**: turn off **Allow new users to sign up**.

## 2. Server job (recurring tasks and reminders)

The `tick` Edge Function runs once a minute (scheduled by `pg_cron`). It creates the next
occurrence of recurring tasks and sends due-soon reminders (24 h, 12 h, then every hour from 6 h to
1 h before) as push notifications to every device that enabled them.

1. **Secrets.** Generate the Web Push keys and the secret shared with `pg_cron`:
   ```
   npm run secrets:tick -- --subject mailto:<your email>
   ```
   This writes `supabase/.env.functions` (git-ignored; keep it, since new keys mean every device
   has to enable notifications again) and prints the next three steps:
   - upload the function's secrets: `npx supabase secrets set --env-file supabase/.env.functions`
   - run the two `vault.create_secret(...)` lines it prints in the dashboard's **SQL Editor**
   - add `VITE_VAPID_PUBLIC_KEY=...` to `.env` (used by the app in Phase 5)
2. **Database.** Apply the new migrations (job functions, and the schedule):
   ```
   npx supabase db push --remote
   ```
3. **Function.** Deploy it (`--use-api` bundles on Supabase's side, so Docker isn't needed):
   ```
   npx supabase functions deploy tick --use-api --no-verify-jwt
   ```
4. **Check it runs.** In the SQL Editor:
   ```sql
   -- last runs of the schedule
   select status, return_message, start_time from cron.job_run_details order by start_time desc limit 5;
   -- the function's answers, e.g. {"created":0,"reminded":0,"pushed":0,...}
   select status_code, content, created from net._http_response order by created desc limit 5;
   ```
   The function's own logs are under **Edge Functions → tick → Logs**. A `403` means the
   `tick_secret` in Vault and `TICK_SECRET` differ.

The app saves your timezone (from the device) on every start; the job uses it for recurrence
rules and for the times in reminders.

## 3. Hosting (Cloudflare)

The web app is a set of static files (`dist/`), served by Cloudflare Workers for free on an
HTTPS address such as `https://calendar-app.<your-subdomain>.workers.dev`. A phone needs that
address to install the app and receive notifications. The setup is in the repo:

- `wrangler.jsonc`: publishes `dist/`; any path that isn't a file gets the app (`index.html`).
- `public/_headers`: `index.html`, `sw.js` and the manifest are checked on every load, so
  installed apps update right after a deploy; built files in `assets/` are cached for a year.
- `.node-version`: the Node version Cloudflare builds with.

**Automatic deploys from GitLab (recommended):**

1. Push the repo to GitLab.
2. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → connect GitLab and
   pick `calendar-app`. Keep the name `calendar-app` (it must match `name` in `wrangler.jsonc`).
3. Build settings:
   - Build command: `npm run build`
   - Deploy command: `npx wrangler deploy`
   - Under **Build variables**, add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and
     `VITE_VAPID_PUBLIC_KEY` with the same values as in `.env`. They are built into the app, so
     they must be build variables, not runtime ones.
4. Deploy. Every push to `main` deploys again.

**Or deploy from this PC:** `npx wrangler login` once, then `npm run deploy` (builds with your
`.env` and uploads `dist/`).

After the first deploy, in Supabase **Authentication → URL Configuration**, set **Site URL** to
the app's address (used in emails such as password resets).

## 4. Notifications on a device

The app is an installable web app: its service worker (`src/sw.ts`) shows the job's push
notifications, also while the app is closed or the phone is locked.

1. Make sure `.env` has `VITE_VAPID_PUBLIC_KEY` (printed by `npm run secrets:tick`).
2. Open the app, expand the header, and tap **Reminders**. Allow notifications when asked; the
   button turns into **Reminders on**. Tap it again to turn reminders off for that device.
3. To test: create a task due in about 50 minutes. Within a minute the job sends
   "⏰ … Due in 50 min".

Where it works:

- **iPhone / iPad (iOS 16.4+):** only in the installed app. Open the site in Safari, tap
  **Share → Add to Home Screen**, then open it from the Home Screen and tap **Reminders**. In
  Safari itself the button explains this instead. This needs the app on an HTTPS address
  (section 3); `localhost` on the computer can't be reached from the phone.
- **Desktop Chrome / Edge:** in the browser or installed (address bar → Install). `npm run dev`
  on `localhost` works for trying it out.
- **The Tauri desktop app:** no web push, so the button is hidden; it gets the same reminders
  another way (section 7).

## 5. Try the app

```
npm run dev
```

Open http://localhost:1420 and sign in. On the first sign-in the app creates the default
categories and genres. Everything you do here is stored in Supabase.

## 6. Import the desktop app's data

Do this once, before using the new app for real: the desktop app no longer reads its local
database, so tasks in it only reach Supabase through this import.

1. Close the desktop app, so its data doesn't change during the import.
2. Check what will be imported, and which problems will be fixed on the way:
   ```
   npm run import:sqlite -- --dry-run
   ```
   The database is read from `%APPDATA%\local.calendar.app\calendar.sqlite`. If it is somewhere
   else, add `--db <path>`.
3. Import:
   ```
   npm run import:sqlite
   ```
   It asks for your email and password, or reads `SUPABASE_EMAIL` and `SUPABASE_PASSWORD`.
4. Open the app and check the tasks, images and genre icons.

What the import does:

- Copies categories, genres and tasks. Ids change; tasks are linked to the new ones.
- Uploads background images (from `images/` next to the database) and genre icons (from `icons/`
  next to the database and from `public/icons/` in this repo).
- Fixes what the new database would reject and lists each fix: a missing category, genre, image
  or invalid date is cleared, an invalid recurrence is removed.
- Refuses to run if your account already has tasks. Categories and genres without tasks (the
  defaults from the first sign-in) are deleted first, after asking.
- Undoes everything it wrote if it fails, so it can simply be run again.

### Starting over

To import again into an account that already has tasks, clear it first in the dashboard:

- **SQL Editor**: `delete from public.tasks; delete from public.task_genres; delete from public.task_categories;`
  (this clears every account, which is fine with a single user).
- **Storage**: delete your folder in the `backgrounds` and `genre-icons` buckets.

## 7. Desktop app (Windows)

The Tauri app is the same web app in a window (its data is in Supabase), plus:

- **Starts with Windows**, hidden in the tray. Turn it on once in the app with **Ctrl+1**
  (Ctrl+2 shows whether it is on, Ctrl+3 turns it off).
- **Keeps running in the tray** when the window is closed. Left-click the tray icon to open it;
  right-click for **Quit**.
- **Notifications:**
  - on start, a summary of overdue tasks and tasks due within a week;
  - while running, the server job's reminders and "task created" messages. The job broadcasts
    each one on a private Realtime channel per user (`notifications:<user id>`, only that user
    may listen); the app shows them as Windows notifications. A reminder sent while the app
    isn't running is not shown later.

Recurring tasks and reminders are worked out on the server only; the app has no background jobs
of its own any more. After pulling these changes:

1. `npx supabase db push --remote` (adds the policy for the private channel).
2. `npx supabase functions deploy tick --use-api --no-verify-jwt` (the job also broadcasts).
3. `npm run tauri build` and install the new version.

## Notes

- **Notifications reach a device once it is registered** with the **Reminders** button (section 4).
  Before any device is, the job still runs and records reminders, but has nowhere to send them
  (`pushed: 0`).
- **`npm run dev:mock`** no longer has any effect on data: the app talks to Supabase, not the
  Tauri commands the mock replaces.
