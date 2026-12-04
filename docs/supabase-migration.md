# Importing data from the old desktop app

Before the move to Supabase, the desktop app kept its data in a local SQLite database. The app
no longer reads it, so its tasks only reach Supabase through this one-time import. Setting up
the project itself is described in the [README](../README.md).

## Import

1. Close the desktop app, so its data doesn't change during the import.
2. Make sure `.env` has `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (see the README).
3. Check what will be imported, and which problems will be fixed on the way:
   ```
   npm run import:sqlite -- --dry-run
   ```
   The database is read from `%APPDATA%\local.calendar.app\calendar.sqlite`. If it is somewhere
   else, add `--db <path>`.
4. Import:
   ```
   npm run import:sqlite
   ```
   It asks for your email and password, or reads `SUPABASE_EMAIL` and `SUPABASE_PASSWORD` from
   the environment.
5. Open the app and check the tasks, images and genre icons.

## What the import does

- Copies categories, genres and tasks. Ids change; tasks are linked to the new ones.
- Uploads background images (from `images/` next to the database) and genre icons (from
  `icons/` next to the database, and from `public/icons/` in this repo if that folder exists).
- Fixes what the new database would reject and lists each fix: a missing category, genre, image
  or invalid date is cleared, an invalid recurrence is removed.
- Refuses to run if your account already has tasks. Categories and genres without tasks (the
  defaults the app creates on first sign-in) are deleted first, after asking.
- Undoes everything it wrote if it fails, so it can simply be run again.

**Genre icons that used to ship with the app** (`reading.svg`, `writing.svg`, `fitness.svg`,
`cooking.svg`, `gardening.svg`, `crafts.svg`) were removed from `public/icons/`. If the dry run
reports one of them as not found, restore them for the import and delete them again afterwards:

```
git checkout 290663f -- public/icons
```

## Starting over

To import again into an account that already has tasks, clear it first in the Supabase dashboard:

- **SQL Editor**: `delete from public.tasks; delete from public.task_genres; delete from public.task_categories;`
  (this clears every account, which is fine with a single user).
- **Storage**: delete your folder in the `backgrounds` and `genre-icons` buckets.
