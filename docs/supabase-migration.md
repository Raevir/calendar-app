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

## 2. Try the app

```
npm run dev
```

Open http://localhost:1420 and sign in. On the first sign-in the app creates the default
categories and genres. Everything you do here is stored in Supabase.

## 3. Import the desktop app's data

Do this when you switch over, after the server-side jobs (Phase 4) are in place: anything you
add in the desktop app after the import stays in its local database.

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

## Notes

- **The desktop app's background jobs still use the local database.** Recurring tasks, due-soon
  reminders and the startup summary in `src-tauri` read SQLite, not Supabase. They move to the
  server in Phase 4; until then, building the desktop app from this code is not recommended.
- **`npm run dev:mock`** no longer has any effect on data: the app talks to Supabase, not the
  Tauri commands the mock replaces.
