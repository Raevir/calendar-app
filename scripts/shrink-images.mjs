// One-time shrink of the images already in Supabase Storage, and ThumbHashes for old backgrounds.
//
//   npm run images:shrink -- [--dry-run] [--dir <folder>] [--yes]
//
// Backgrounds and genre icons uploaded before the image changes are full-size PNGs, and old
// backgrounds have no blurred preview (`tasks.background_thumbhash`). This script:
//
// 1. Signs in as you and reads which backgrounds your tasks use and which icons your genres use.
// 2. Takes each one from the old desktop app's data folder (--dir, default
//    %APPDATA%/local.calendar.app), where the SQLite import uploaded it from under the same path:
//    `images/<name>` is `backgrounds/<user id>/images/<name>`, `icons/<name>` is
//    `genre-icons/<user id>/<name>` (or this repo's public/icons/). Files not there (uploaded from
//    the app since) are downloaded. The data folder is only read: it stays the backup of the
//    originals.
// 3. Converts them with the app's rules (src/lib/imageEncode.ts): backgrounds at most 1200 px, WebP
//    at 80%, on the card colour; icons at most 128 px, WebP at 85% with transparency, SVG and ICO
//    as they are. Computes each background's ThumbHash (as src/lib/thumbhash.ts does). Files that
//    are already WebP and small enough are kept and only get a ThumbHash if they lack one.
// 4. Writes the converted files and a report to .images-shrink/ in this repo.
//
// --dry-run stops there: nothing is written to Supabase (it only reads your tasks and genres).
// Look at the report and the files, then run without --dry-run, which goes on to:
//
// 5. Upload the converted files under new names (files are cached for a year, so never replaced).
// 6. Point every task using an old background at the new file, with its ThumbHash, in one update
//    per image (`where background_image = <old path>`, so recurring copies are included); the same
//    for genre icons.
// 7. After asking (or with --yes), delete the old files that no row uses any more.
//
// Safe to re-run: what was done is skipped. One failing file is reported and the rest carry on;
// a file whose update failed is not deleted, and its new upload is removed again.
//
// Needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, and the email and password of the
// account (prompted, or SUPABASE_EMAIL / SUPABASE_PASSWORD).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { rgbaToThumbHash } from "thumbhash";

// Same as src/lib/imageEncode.ts and src/lib/thumbhash.ts.
const BACKGROUND_MAX_SIDE = 1200;
const BACKGROUND_QUALITY = 80;
const PHOTO_BACKGROUND = "#030712";
const ICON_MAX_SIDE = 128;
const ICON_QUALITY = 85;
const HASH_MAX_SIDE = 100;
// Same as src/api/images.ts.
const CACHE_SECONDS = String(365 * 24 * 60 * 60);

const PAGE_SIZE = 1000;

// ---- Arguments -----------------------------------------------------------------------------------

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const assumeYes = args.includes("--yes");
const dirArg = args.indexOf("--dir");
const dataDir = dirArg >= 0 ? args[dirArg + 1] : join(process.env.APPDATA ?? "", "local.calendar.app");
if (!dataDir || !existsSync(dataDir)) fail(`Folder not found: ${dataDir}\nPass its location with --dir <folder>.`);

const repoDir = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoIconsDir = join(repoDir, "public", "icons");
const outDir = join(repoDir, ".images-shrink");

// ---- Sign in and read what is in use -------------------------------------------------------------

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) fail("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.");

const supabase = createClient(url, key, { auth: { persistSession: false } });
const email = process.env.SUPABASE_EMAIL || (await ask("Email: "));
const password = process.env.SUPABASE_PASSWORD || (await ask("Password: ", { hidden: true }));
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({ email, password });
if (authError) fail(`Sign-in failed: ${authError.message}`);
const userId = auth.user.id;
console.log(`Signed in as ${auth.user.email}.`);
console.log(`Originals: ${dataDir}${dryRun ? "\nDry run: nothing will be written to Supabase." : ""}\n`);

const tasks = await selectAll("tasks", "id, background_image, background_thumbhash", (q) =>
  q.not("background_image", "is", null));
const genres = await selectAll("task_genres", "id, name, icon", (q) => q.not("icon", "is", null));

/** One item per distinct file: { kind, oldPath, rows, needsHash, ... }. */
const items = [];
for (const [path, rows] of groupBy(tasks, (t) => t.background_image)) {
  items.push({ kind: "background", oldPath: path, rows: rows.length, needsHash: rows.some((t) => !t.background_thumbhash) });
}
for (const [icon, rows] of groupBy(genres, (g) => g.icon)) {
  items.push({ kind: "icon", oldPath: icon, rows: rows.length, needsHash: false, genres: rows.map((g) => g.name) });
}
const backgroundCount = items.filter((i) => i.kind === "background").length;
console.log(`${tasks.length} tasks use ${backgroundCount} background(s); ${genres.length} genres use ` +
  `${items.length - backgroundCount} icon(s).`);

// ---- 1. Convert (local only) ---------------------------------------------------------------------

mkdirSync(join(outDir, "backgrounds", "images"), { recursive: true });
mkdirSync(join(outDir, "genre-icons"), { recursive: true });

const iconNames = new Set(await listIconNames());
console.log("\nConverting...");
for (const [index, item] of items.entries()) {
  try {
    await convert(item);
  } catch (e) {
    item.action = "failed";
    item.error = `convert: ${e.message}`;
  }
  process.stdout.write(`\r  ${index + 1}/${items.length}`);
}
process.stdout.write("\n");

printSummary();
writeReport();

if (dryRun) {
  console.log(`\nDry run: nothing was written to Supabase. Converted files and report.json are in ${outDir}.`);
  process.exit(0);
}

// ---- 2. Upload -----------------------------------------------------------------------------------

const toReplace = items.filter((i) => i.action === "replace");
if (toReplace.length) console.log(`\nUploading ${toReplace.length} file(s)...`);
for (const item of toReplace) {
  const { error } = await supabase.storage
    .from(bucketOf(item))
    .upload(`${userId}/${item.newPath}`, item.output, { contentType: "image/webp", cacheControl: CACHE_SECONDS, upsert: true });
  if (error) markFailed(item, `upload: ${error.message}`);
}

// ---- 3. Update the rows --------------------------------------------------------------------------

const toUpdate = items.filter((i) => i.action === "replace" || i.action === "hash");
if (toUpdate.length) console.log(`Updating ${toUpdate.length} image(s) in the database...`);
for (const item of toUpdate) {
  let query;
  if (item.kind === "icon") {
    query = supabase.from("task_genres").update({ icon: item.newPath }).eq("icon", item.oldPath);
  } else if (item.action === "replace") {
    query = supabase.from("tasks")
      .update({ background_image: item.newPath, background_thumbhash: item.thumbhash })
      .eq("background_image", item.oldPath);
  } else {
    query = supabase.from("tasks")
      .update({ background_thumbhash: item.thumbhash })
      .eq("background_image", item.oldPath)
      .is("background_thumbhash", null);
  }
  const { data, error } = await query.select("id");
  if (error) {
    markFailed(item, `update: ${error.message}`);
    if (item.action === "replace") {
      // Nothing points at the new file: take it away again.
      await supabase.storage.from(bucketOf(item)).remove([`${userId}/${item.newPath}`]);
    }
    continue;
  }
  item.updated = data.length;
}

// ---- 4. Delete the replaced originals ------------------------------------------------------------

const replaced = items.filter((i) => i.action === "replace");
writeReport();
printResult();

if (replaced.length) {
  const answer = assumeYes ? "y" : (await ask(
    `\nDelete the ${replaced.length} replaced original(s) from Supabase Storage? You can check the app ` +
    "first and answer then; the local originals stay either way. (y/N) "
  )).toLowerCase();
  if (answer !== "y") {
    console.log("Kept them. Re-run later to delete them (the converted files are skipped then).");
  } else {
    let deleted = 0;
    for (const item of replaced) {
      // Anything still pointing at it (e.g. an app that saved a task with the old path meanwhile)?
      const stillUsed = item.kind === "icon"
        ? await countRows("task_genres", "icon", item.oldPath)
        : await countRows("tasks", "background_image", item.oldPath);
      if (stillUsed !== 0) {
        item.error = stillUsed == null ? "could not check whether it is still used: kept" : `still used by ${stillUsed} row(s): kept`;
        continue;
      }
      const { error } = await supabase.storage.from(bucketOf(item)).remove([`${userId}/${item.oldPath}`]);
      if (error) item.error = `delete: ${error.message}`;
      else { item.deleted = true; deleted++; }
    }
    console.log(`Deleted ${deleted} original(s).`);
    const kept = replaced.filter((i) => !i.deleted);
    for (const i of kept) console.log(`  kept ${bucketOf(i)}/${i.oldPath}: ${i.error}`);
    writeReport();
  }
}
console.log(`\nReport: ${join(outDir, "report.json")}`);

// ---- Conversion ----------------------------------------------------------------------------------

async function convert(item) {
  if (item.kind === "icon" && /\.(svg|ico)$/i.test(item.oldPath)) {
    item.action = "keep";
    item.reason = "SVG and ICO stay as they are";
    return;
  }

  const source = await readOriginal(item);
  item.source = source.from;
  item.sizeBefore = source.bytes.length;
  const meta = await sharp(source.bytes).metadata();
  item.formatBefore = meta.format;
  item.dimensionsBefore = `${meta.width}x${meta.height}`;

  const maxSide = item.kind === "icon" ? ICON_MAX_SIDE : BACKGROUND_MAX_SIDE;
  const alreadySmall = meta.format === "webp" && Math.max(meta.width, meta.height) <= maxSide;

  let output = null;
  if (!alreadySmall) {
    let image = sharp(source.bytes).rotate().resize(maxSide, maxSide, { fit: "inside", withoutEnlargement: true });
    image = item.kind === "icon"
      ? image.webp({ quality: ICON_QUALITY, alphaQuality: 100 })
      : image.flatten({ background: PHOTO_BACKGROUND }).webp({ quality: BACKGROUND_QUALITY });
    output = await image.toBuffer();
    // Keep the original if re-encoding didn't help (as encodeIcon does).
    if (output.length >= source.bytes.length && Math.max(meta.width, meta.height) <= maxSide) output = null;
  }

  if (output) {
    item.action = "replace";
    item.output = output;
    item.newPath = newPathFor(item);
    item.sizeAfter = output.length;
    const after = await sharp(output).metadata();
    item.dimensionsAfter = `${after.width}x${after.height}`;
    writeFileSync(join(outDir, bucketOf(item), item.newPath), output);
  } else {
    item.reason = alreadySmall ? "already small WebP" : "re-encoding would not make it smaller";
  }

  if (item.kind === "background" && (output || item.needsHash)) {
    item.thumbhash = await thumbHashOf(output ?? source.bytes);
    if (!output) item.action = "hash";
  }
  item.action ??= "keep";
}

/** The original from the data folder (or public/icons), else downloaded from Supabase Storage. */
async function readOriginal(item) {
  const candidates = item.kind === "icon"
    ? [join(dataDir, "icons", item.oldPath), join(repoIconsDir, item.oldPath)]
    : [join(dataDir, ...item.oldPath.split("/"))];
  for (const file of candidates) {
    if (existsSync(file)) return { from: file, bytes: readFileSync(file) };
  }
  const { data, error } = await supabase.storage.from(bucketOf(item)).download(`${userId}/${item.oldPath}`);
  if (error) throw new Error(`not in ${dataDir} and could not be downloaded: ${error.message}`);
  return { from: "downloaded", bytes: Buffer.from(await data.arrayBuffer()) };
}

/** A name no file has yet: same name with .webp, or with `-small` if that's the old name or taken. */
function newPathFor(item) {
  const ext = extname(item.oldPath);
  const stem = item.oldPath.slice(0, item.oldPath.length - ext.length);
  const plain = `${stem}.webp`;
  if (plain === item.oldPath) return `${stem}-small.webp`;
  // An icon with that name that another genre uses already is a different icon: don't replace it.
  if (item.kind === "icon" && iconNames.has(plain) && genres.some((g) => g.icon === plain)) return `${stem}-small.webp`;
  return plain;
}

/** Same as thumbHashOf in src/lib/thumbhash.ts: the image at most 100 x 100, RGBA, in base64. */
async function thumbHashOf(bytes) {
  const { data, info } = await sharp(bytes)
    .resize(HASH_MAX_SIDE, HASH_MAX_SIDE, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Buffer.from(rgbaToThumbHash(info.width, info.height, data)).toString("base64");
}

// ---- Reporting -----------------------------------------------------------------------------------

function printSummary() {
  for (const kind of ["background", "icon"]) {
    const of = items.filter((i) => i.kind === kind);
    if (!of.length) continue;
    const replace = of.filter((i) => i.action === "replace");
    const before = sum(replace.map((i) => i.sizeBefore));
    const after = sum(replace.map((i) => i.sizeAfter));
    console.log(`\n${kind === "background" ? "Backgrounds" : "Genre icons"} (${of.length}):`);
    console.log(`  to replace: ${replace.length}` +
      (replace.length ? `, ${formatBytes(before)} -> ${formatBytes(after)} (${Math.round((1 - after / before) * 100)}% smaller)` : ""));
    if (kind === "background") {
      console.log(`  ThumbHash only: ${of.filter((i) => i.action === "hash").length}`);
      console.log(`  downloaded (not in the data folder): ${of.filter((i) => i.source === "downloaded").length}`);
    }
    console.log(`  nothing to do: ${of.filter((i) => i.action === "keep").length}`);
    for (const i of of.filter((x) => x.action === "failed")) console.log(`  FAILED ${i.oldPath}: ${i.error}`);
  }
}

function printResult() {
  const done = items.filter((i) => i.updated != null);
  console.log(`\nUpdated ${done.length} image(s): ${sum(done.map((i) => i.updated))} row(s).`);
  for (const i of items.filter((x) => x.action === "failed")) console.log(`  FAILED ${i.oldPath}: ${i.error}`);
}

function writeReport() {
  const rows = items.map(({ output, ...rest }) => rest);
  writeFileSync(join(outDir, "report.json"), JSON.stringify({ dryRun, dataDir, at: new Date().toISOString(), items: rows }, null, 2));
}

function markFailed(item, message) {
  item.action = "failed";
  item.error = message;
}

// ---- Helpers -------------------------------------------------------------------------------------

function bucketOf(item) {
  return item.kind === "icon" ? "genre-icons" : "backgrounds";
}

async function selectAll(table, columns, filter) {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await filter(supabase.from(table).select(columns)).order("id").range(from, from + PAGE_SIZE - 1);
    if (error) fail(`Could not read ${table}: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

async function listIconNames() {
  const { data, error } = await supabase.storage.from("genre-icons").list(userId, { limit: 1000 });
  if (error) fail(`Could not list icons: ${error.message}`);
  return data.map((f) => f.name);
}

async function countRows(table, column, value) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true }).eq(column, value);
  return error ? null : count;
}

function groupBy(list, keyOf) {
  const groups = new Map();
  for (const x of list) groups.set(keyOf(x), [...(groups.get(keyOf(x)) ?? []), x]);
  return groups;
}

function sum(numbers) {
  return numbers.reduce((a, b) => a + b, 0);
}

function formatBytes(bytes) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (text) => {
        if (text.includes(question)) process.stdout.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}
