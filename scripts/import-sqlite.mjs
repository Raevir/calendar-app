// One-time import of the desktop app's data into Supabase.
//
//   npm run import:sqlite -- [--db <path to calendar.sqlite>] [--dry-run]
//
// Reads the Tauri app's SQLite database and its `images/` folder (next to the database), and genre
// icons from the `icons/` folder next to the database and from this repo's `public/icons/`. Then
// signs in as you and copies categories, genres, tasks and images to your account.
//
// - --dry-run only reads and checks the local data and prints what would be imported.
// - The import refuses to run if your account already has tasks. Categories and genres without
//   tasks (the defaults the app creates on first sign-in) are deleted first, after asking.
// - If anything fails, everything this run wrote is deleted again, so it can simply be re-run.
// - Ids are not kept: categories and genres get new ids and tasks point at those.
// - Rows the new database would reject are fixed and reported: a missing category, genre or
//   image is cleared, an invalid recurrence is removed.
//
// Needs VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env, and the email and password of the
// account (prompted, or SUPABASE_EMAIL / SUPABASE_PASSWORD).

import { DatabaseSync } from "node:sqlite";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const TASK_BATCH_SIZE = 200;

// ---- Arguments -----------------------------------------------------------------------------------

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const dbArg = args.indexOf("--db");
const dbPath = dbArg >= 0
  ? args[dbArg + 1]
  // Tauri's app data folder on Windows: %APPDATA%\<identifier from tauri.conf.json>
  : join(process.env.APPDATA ?? "", "local.calendar.app", "calendar.sqlite");

if (!dbPath || !existsSync(dbPath)) {
  fail(`Database not found: ${dbPath}\nPass its location with --db <path>.`);
}
const dataDir = dirname(dbPath);

// ---- Read and convert the local data -------------------------------------------------------------

const warnings = [];
const warn = (message) => warnings.push(message);

const sqlite = new DatabaseSync(dbPath, { readOnly: true });
const categories = sqlite.prepare("SELECT id, name, color FROM task_categories ORDER BY id").all();
const genres = sqlite.prepare("SELECT id, icon, name, colors FROM task_genres ORDER BY id").all();
const tasks = sqlite.prepare(
  `SELECT id, category_id, genre_id, title, description, due_datetime, completed_datetime,
          recurrence_type, recurrence_value, background_image, created_at
   FROM tasks ORDER BY id`
).all();
sqlite.close();

const categoryIds = new Set(categories.map((c) => c.id));
const genreIds = new Set(genres.map((g) => g.id));

const genreRows = genres.map((g) => ({
  oldId: g.id,
  row: { name: g.name, icon: g.icon ?? null, colors: parseColors(g) },
}));

/** Files to upload: { bucket, path (inside the user's folder), file, contentType }. */
const uploads = [];

// The desktop app lists icons from its data folder but shows them from public/icons, so both are
// imported; when a name is in both, the data folder's file is used.
const repoIconsDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
const iconDirs = [join(dataDir, "icons"), repoIconsDir];
for (const dir of iconDirs.filter((d) => existsSync(d))) {
  for (const name of readdirSync(dir)) {
    if (![".png", ".svg", ".ico", ".webp"].includes(extname(name).toLowerCase())) continue;
    if (uploads.some((u) => u.bucket === "genre-icons" && u.path === name)) continue;
    uploads.push(imageUpload("genre-icons", name, join(dir, name)));
  }
}
for (const g of genres) {
  if (g.icon && !uploads.some((u) => u.bucket === "genre-icons" && u.path === g.icon)) {
    warn(`Genre "${g.name}": icon file ${g.icon} not found in ${iconDirs.join(" or ")}`);
  }
}

const taskRows = tasks.map((t) => {
  const label = `Task ${t.id} "${t.title}"`;

  let categoryId = t.category_id;
  if (categoryId != null && !categoryIds.has(categoryId)) {
    warn(`${label}: category ${categoryId} no longer exists, cleared`);
    categoryId = null;
  }
  let genreId = t.genre_id;
  if (genreId != null && !genreIds.has(genreId)) {
    warn(`${label}: genre ${genreId} no longer exists, cleared`);
    genreId = null;
  }

  let recurrenceType = t.recurrence_type ?? null;
  let recurrenceValue = t.recurrence_value ?? null;
  if (!isValidRecurrence(recurrenceType, recurrenceValue)) {
    warn(`${label}: invalid recurrence (${recurrenceType}, ${recurrenceValue}), removed`);
    recurrenceType = null;
    recurrenceValue = null;
  }

  let backgroundImage = t.background_image ?? null;
  if (backgroundImage) {
    const file = join(dataDir, backgroundImage);
    if (existsSync(file)) {
      uploads.push(imageUpload("backgrounds", backgroundImage, file));
    } else {
      warn(`${label}: background image ${backgroundImage} not found, cleared`);
      backgroundImage = null;
    }
  }

  return {
    oldCategoryId: categoryId,
    oldGenreId: genreId,
    row: {
      title: t.title,
      description: t.description ?? null,
      due_datetime: toIso(t.due_datetime, `${label} due date`),
      completed_datetime: toIso(t.completed_datetime, `${label} completion date`),
      created_at: toIso(t.created_at, `${label} creation date`) ?? new Date().toISOString(),
      recurrence_type: recurrenceType,
      recurrence_value: recurrenceValue,
      background_image: backgroundImage,
    },
  };
});

const byBucket = (bucket) => uploads.filter((u) => u.bucket === bucket).length;
console.log(`Database: ${dbPath}`);
console.log(
  `Found ${categories.length} categories, ${genres.length} genres, ${tasks.length} tasks, ` +
  `${byBucket("backgrounds")} background images, ${byBucket("genre-icons")} icons.`
);
if (warnings.length) {
  console.log(`\n${warnings.length} problem(s) that will be fixed during the import:`);
  for (const w of warnings) console.log(`  - ${w}`);
}

if (dryRun) {
  console.log("\nDry run: nothing was imported.");
  process.exit(0);
}

// ---- Import --------------------------------------------------------------------------------------

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
if (!url || !key) fail("Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.");

const supabase = createClient(url, key, { auth: { persistSession: false } });

const email = process.env.SUPABASE_EMAIL || (await ask("\nEmail: "));
const password = process.env.SUPABASE_PASSWORD || (await ask("Password: ", { hidden: true }));
const { data: auth, error: authError } = await supabase.auth.signInWithPassword({ email, password });
if (authError) fail(`Sign-in failed: ${authError.message}`);
const userId = auth.user.id;
console.log(`Signed in as ${auth.user.email}.`);

const existing = {};
for (const table of ["task_categories", "task_genres", "tasks"]) {
  const { count, error } = await supabase.from(table).select("id", { count: "exact", head: true });
  if (error) fail(`Could not check ${table}: ${error.message}`);
  existing[table] = count ?? 0;
}
if (existing.tasks > 0) {
  fail(`Your account already has ${existing.tasks} task(s). The import only runs into an account ` +
    "without tasks, so nothing is mixed or duplicated.");
}
if (existing.task_categories > 0 || existing.task_genres > 0) {
  console.log(
    `\nYour account has ${existing.task_categories} categories and ${existing.task_genres} genres ` +
    "but no tasks: most likely the defaults the app creates on first sign-in. The imported ones " +
    "replace them."
  );
  if ((await ask("Delete them and continue? (y/N) ")).toLowerCase() !== "y") fail("Import cancelled.");
  for (const table of ["task_genres", "task_categories"]) {
    const { error } = await supabase.from(table).delete().not("id", "is", null);
    if (error) fail(`Could not clear ${table}: ${error.message}`);
  }
}

const uploaded = [];
try {
  console.log("\nImporting...");

  const categoryMap = new Map();
  for (const c of categories) {
    const { data, error } = await supabase
      .from("task_categories").insert({ name: c.name, color: c.color }).select("id").single();
    check(error, `category "${c.name}"`);
    categoryMap.set(c.id, data.id);
  }
  console.log(`  categories: ${categoryMap.size}`);

  const genreMap = new Map();
  for (const { oldId, row } of genreRows) {
    const { data, error } = await supabase.from("task_genres").insert(row).select("id").single();
    check(error, `genre "${row.name}"`);
    genreMap.set(oldId, data.id);
  }
  console.log(`  genres: ${genreMap.size}`);

  const rows = taskRows.map(({ oldCategoryId, oldGenreId, row }) => ({
    ...row,
    category_id: oldCategoryId == null ? null : categoryMap.get(oldCategoryId),
    genre_id: oldGenreId == null ? null : genreMap.get(oldGenreId),
  }));
  for (let i = 0; i < rows.length; i += TASK_BATCH_SIZE) {
    const { error } = await supabase.from("tasks").insert(rows.slice(i, i + TASK_BATCH_SIZE));
    check(error, `tasks ${i + 1}-${Math.min(i + TASK_BATCH_SIZE, rows.length)}`);
  }
  console.log(`  tasks: ${rows.length}`);

  for (const u of uploads) {
    const storagePath = `${userId}/${u.path}`;
    const { error } = await supabase.storage
      .from(u.bucket)
      .upload(storagePath, readFileSync(u.file), { contentType: u.contentType, upsert: true });
    check(error, `${u.bucket}/${u.path}`);
    uploaded.push({ bucket: u.bucket, path: storagePath });
  }
  console.log(`  images: ${uploaded.length}`);

  console.log("\nImport finished.");
} catch (e) {
  console.error(`\nImport failed: ${e.message}`);
  console.error("Removing what this run imported...");
  await rollback(supabase, uploaded);
  console.error("Your account is empty again. Fix the problem above and re-run.");
  process.exit(1);
}

// ---- Helpers -------------------------------------------------------------------------------------

function fail(message) {
  console.error(message);
  process.exit(1);
}

function check(error, what) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/**
 * The account had no data when the import started (defaults were cleared above), so deleting all
 * its rows undoes exactly this run.
 */
async function rollback(client, files) {
  for (const table of ["tasks", "task_genres", "task_categories"]) {
    const { error } = await client.from(table).delete().not("id", "is", null);
    if (error) console.error(`  could not clear ${table}: ${error.message}`);
  }
  for (const bucket of ["backgrounds", "genre-icons"]) {
    const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path);
    if (!paths.length) continue;
    const { error } = await client.storage.from(bucket).remove(paths);
    if (error) console.error(`  could not remove files from ${bucket}: ${error.message}`);
  }
}

/** UTC text as stored by the desktop app (`YYYY-MM-DD HH:MM:SS`, or RFC 3339) to ISO 8601. */
function toIso(value, what) {
  if (value == null || value === "") return null;
  const text = String(value);
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(text)
    ? `${text.replace(" ", "T")}Z`
    : text;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    warn(`${what} "${text}" is not a valid date, cleared`);
    return null;
  }
  return date.toISOString();
}

function parseColors(genre) {
  try {
    const colors = JSON.parse(genre.colors);
    if (Array.isArray(colors)) return colors;
  } catch {
    // reported below
  }
  warn(`Genre "${genre.name}": colors are not a JSON array, replaced with []`);
  return [];
}

/** Same rules as `Recurrence::parse` in src-tauri/src/recurrences.rs. */
function isValidRecurrence(type, value) {
  if (type == null) return value == null;
  if (!Number.isInteger(value)) return false;
  if (type === "days") return value >= 1;
  if (type === "month") return value >= 1 && value <= 31;
  return false;
}

/** The desktop app names every background `.png`, so the type is taken from the file's bytes. */
function imageUpload(bucket, path, file) {
  return { bucket, path: path.replaceAll("\\", "/"), file, contentType: detectImageType(file) };
}

function detectImageType(file) {
  const bytes = readFileSync(file).subarray(0, 12);
  const ascii = (from, to) => bytes.subarray(from, to).toString("latin1");
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (bytes[0] === 0 && bytes[1] === 0 && bytes[2] === 1 && bytes[3] === 0) return "image/x-icon";
  if (extname(file).toLowerCase() === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function ask(question, { hidden = false } = {}) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      // Print the prompt, then stop echoing what is typed.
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
