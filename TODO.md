# TODO

Done earlier, in git history: the images already in Supabase Storage shrunk to WebP, with their
ThumbHashes (`npm run images:shrink`).

## 1. Replace the app icon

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

## 2. Reuse filter dropdowns in task creation

- [ ] Calendar: use the same dropdown components and options from Filters in task creation.
