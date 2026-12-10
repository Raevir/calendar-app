# TODO

## 1. Optimize the images already in Supabase Storage and add their ThumbHashes (done)

Images uploaded since the image changes are already small and have a blurred preview
(`tasks.background_thumbhash`). Older ones are still full-size PNGs without a preview.

- [x] Write a one-time script, `npm run images:shrink`, in the style of `scripts/import-sqlite.mjs`:
  it signs in as you (email and password), so it can only touch your own files.
- [x] No download needed: the originals are already on disk, in the old desktop app's data folder
  `%APPDATA%/local.calendar.app` (`images/`: 233 backgrounds, `icons/`: 8 genre icons). The SQLite
  import uploaded them under the same paths, so a local file maps straight to its remote one:
  `images/<name>` → `backgrounds/<user id>/images/<name>` (= `tasks.background_image`), and
  `icons/<name>` → `genre-icons/<user id>/<name>` (= `task_genres.icon`). The script takes the
  folder as an argument (default: that path) and only reads it.
- [x] Work from the database, not the folder: for each distinct `background_image` that tasks use,
  take the local file with that path. Paths with no local file (uploaded from the app since the
  import, already WebP) only get a ThumbHash if they lack one, by downloading that one file. Local
  files no task uses are reported, not uploaded.
- [x] For each of those images:
  - scale it to at most 1200 px and save it as WebP at about 80% quality (the same rules as
    `src/lib/imageEncode.ts`), using `sharp`;
  - compute its ThumbHash (the same way as `src/lib/thumbhash.ts`);
  - upload it under a new name with the one-year cache setting;
  - point every task that uses the old file at the new one, with its ThumbHash, in one update
    (`where background_image = <old path>`, so recurring copies made meanwhile are included);
  - delete the old file in the remote only once that update has succeeded.
- [x] Keep `%APPDATA%/local.calendar.app` until the app has been checked with the new images: once
  the remote originals are deleted, it is the only backup.
- [x] Do the same for genre icons, from the local `icons/` folder: at most
  128 px, WebP with transparency; SVG and ICO stay as they are; update `task_genres.icon`.
- [x] `--dry-run`: convert and report (files, size before and after, problems) without writing
  anything to Supabase. Run it first.
- [x] Skip files that are already small enough, so the pscript can be run again safely. One failing
  file is reported and the rest carry on.
- [x] Delete old files and files no task uses any more (`--delete-unused`) at once.

## 2. Replace the app icon

The current icon (a detailed anime-style face) looks good large but becomes an unreadable blur at
home-screen (~60 px), taskbar (32 px) and tray (16 px) sizes, and doesn't say "calendar".
Most important is the app icon on the home screen and the desktop icon.
Proposals that keep its feel (silver, lavender and violet, anime-style eyes):

- **A · Clock eye:** an anime eye whose violet iris is a clock face. Keeps the original's most
  striking feature; becomes a small purple lens at 16 px.
- **D · Eyes crop:** the original art, cropped to the band of silver bangs and violet eyes, slightly
  enlarged and with stronger contrast. The most faithful option and needs no new art; the large eyes
  read well at home-screen size. Says nothing about a calendar.
- **E · Clean redraw:** the same face, framing and colours, redrawn in flat cel shading with bolder
  outlines and fewer, larger hair strands, so it stays crisp at 60 px instead of turning soft. Keeps
  the original almost entirely.
- **F · Face with a date badge:** the face (original or redrawn as in E) with a small calendar badge
  in a bottom corner: a violet header strip over a white page with today's date or a check mark,
  like a sticker. Says "calendar" without touching the face.
- **G · Calendar under the bangs:** the silver fringe falls over the top edge of a calendar page,
  with the page's binding rings in the hair like hairpins; the violet eyes look out over the page.
  Face and calendar blended into one picture.
- **H · Calendar in the eye's reflection:** a painterly close-up of one violet eye in the original's
  soft style (not graphic like A), with the light reflection in the iris shaped as a tiny calendar
  grid or check mark. A subtle hint you notice on a second look.
- **I · Calendar hair clip:** the face as in E, wearing a small hair clip shaped like a calendar page
  or a clock in the silver bangs. The character's accessory becomes the calendar cue.

- [ ] Pick a direction and write a prompt for an image generator (proportions, a simplified small-size version, large size).
- [ ] Generate every size the PWA (`public/pwa-192.png`, `pwa-512.png`, `apple-touch-icon.png`, maskable variant) and the Tauri app (`src-tauri/icons/`, e.g. with `npx tauri icon`) need.
- [ ] Re-add the Home Screen bookmark on the iPhone, so iOS picks up the new icon.

## 3. Reuse filter dropdowns in task creation

- [ ] Calendar: use the same dropdown components and options from Filters in task creation.
