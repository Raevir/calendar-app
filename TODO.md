# TODO

## 1. Optimize the images already in Supabase Storage and add their ThumbHashes

Images uploaded since the image changes are already small and have a blurred preview
(`tasks.background_thumbhash`). Older ones are still full-size PNGs without a preview.

- [ ] Write a one-time script, `npm run images:shrink`, in the style of `scripts/import-sqlite.mjs`:
  it signs in as you (email and password), so it can only touch your own files.
- [ ] For each background image that tasks use (in Supabase Storage):
  - download and save new ones it;
  - keep the storage folder structure in it, or write a list file next to the images, so each local file can be traced back to its remote path and the tasks that use it.
- [ ] For each image in the local folder:
  - scale it to at most 1200 px and save it as WebP at about 80% quality (the same rules as
    `src/lib/imageEncode.ts`), using `sharp`;
  - compute its ThumbHash (the same way as `src/lib/thumbhash.ts`);
  - upload it under a new name with the one-year cache setting;
  - point every task that uses the old file at the new one, with its ThumbHash, in one update;
  - delete the old file in the remote only once that update has succeeded.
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
