# TODO

## 1. Optimize the images already in Supabase Storage and add their ThumbHashes

Images uploaded since the image changes are already small and have a blurred preview
(`tasks.background_thumbhash`). Older ones are still full-size PNGs without a preview.

- [ ] Write a one-time script, `npm run images:shrink`, in the style of `scripts/import-sqlite.mjs`:
  it signs in as you (email and password), so it can only touch your own files.
- [ ] For each background image that tasks use (in Supabase Storage):
  - download it;
  - save the original to a local folder (name to be decided, e.g. `backups/images-<date>/`),
    **added to `.gitignore`**: it holds your original photos and must never be committed;
  - keep the storage folder structure in it (e.g. `<folder>/backgrounds/<path>`), or write a list
    file next to the images, so each local file can be traced back to its remote path and the
    tasks that use it.
- [ ] For each image in the local folder:
  - scale it to at most 1200 px and save it as WebP at about 80% quality (the same rules as
    `src/lib/imageEncode.ts`), using `sharp`;
  - compute its ThumbHash (the same way as `src/lib/thumbhash.ts`);
  - upload it under a new name with the one-year cache setting;
  - point every task that uses the old file at the new one, with its ThumbHash, in one update;
  - delete the old file in the remote (or keep it, see "Decide" below), only once that update has
    succeeded.
- [ ] Keep the local folder until the app has been checked with the new images: once the remote
  originals are deleted, it is the only backup.
- [ ] Do the same for genre icons, including the download to the local folder first: at most
  128 px, WebP with transparency; SVG and ICO stay as they are; update `task_genres.icon`.
- [ ] `--dry-run`: convert and report (files, size before and after, problems) without writing
  anything to Supabase. Downloading to the local folder is fine; the real run reuses those files.
  Run it first.
- [ ] Skip files that are already small enough, so the script can be run again safely. One failing
  file is reported and the rest carry on.
- [ ] Delete old files and files no task uses any more (`--delete-unused`) at once.

## 2. Replace the app icon

The current icon (a detailed anime-style face) looks good large but becomes an unreadable blur at
home-screen (~60 px), taskbar (32 px) and tray (16 px) sizes, and doesn't say "calendar".
Most important is the app icon on the home screen and the desktop icon.
Proposals that keep its feel (silver, lavender and violet, anime-style eyes):

- **A · Clock eye:** an anime eye whose violet iris is a clock face. Keeps the original's most
  striking feature; becomes a small purple lens at 16 px.
- **B · Calendar mascot:** a calendar page with a silver fringe and two big violet eyes peeking
  out, with one ticked day. Closest to the original's character feel and clearly a calendar at
  60 px; loses its detail at 16 px.
- **C · Iris check:** a shiny violet anime-style iris with a white check mark, on a silver tile.
  The most readable at every size, including the tray; the least "character".

- [ ] Pick a direction and refine it (proportions, a simplified small-size version).
- [ ] Generate every size the PWA (`public/pwa-192.png`, `pwa-512.png`, `apple-touch-icon.png`,
  maskable variant) and the Tauri app (`src-tauri/icons/`, e.g. with `npx tauri icon`) need.
- [ ] Re-add the Home Screen bookmark on the iPhone, so iOS picks up the new icon.
