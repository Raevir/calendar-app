// Tasks, replacing the Tauri commands in src-tauri/src/tasks.rs and `get_upcoming_tasks` in
// recurrences.rs. Results have the same shape as before: category and genre embedded, datetimes
// as ISO 8601 UTC strings.
import { supabase } from "../lib/supabase";
import { previewNextTask } from "../lib/recurrence";
import { matchesKeyword, parseKeyword } from "../lib/search";
import { Task, TaskCategory } from "../types/taskTypes";
import { FilterState } from "../types/filterTypes";
import { check } from "./errors";
import { toGenre } from "./genres";
import { uploadBackground } from "./images";

const TASK_SELECT = `
  id, title, description, due_datetime, completed_datetime, recurrence_type, recurrence_value,
  background_image, background_thumbhash, created_at,
  category:task_categories(id, name, color, reminder_hours),
  genre:task_genres(id, name, icon, colors)
`;

interface TaskRow {
  id: number;
  title: string;
  description: string | null;
  due_datetime: string | null;
  completed_datetime: string | null;
  recurrence_type: string | null;
  recurrence_value: number | null;
  background_image: string | null;
  background_thumbhash: string | null;
  created_at: string;
  category: TaskCategory | null;
  genre: { id: number; name: string; icon: string | null; colors: string[] } | null;
}

/** Postgres sends `+00:00`; the app keeps one format (`...Z`) so datetimes compare as strings. */
const iso = (value: string | null) => (value ? new Date(value).toISOString() : undefined);

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? undefined,
    due_datetime: iso(row.due_datetime),
    completed_datetime: iso(row.completed_datetime),
    recurrence_type: row.recurrence_type ?? undefined,
    recurrence_value: row.recurrence_value ?? undefined,
    background_image: row.background_image ?? undefined,
    background_thumbhash: row.background_thumbhash ?? undefined,
    created_at: iso(row.created_at)!,
    category: row.category ?? undefined,
    genre: row.genre ? toGenre(row.genre) : undefined,
  };
}

// ---- Changes made from this device ---------------------------------------------------------------

/** Ids of tasks changed from this device recently, with when; their realtime echoes are ignored. */
const localChanges = new Map<number, number>();
const LOCAL_CHANGE_MS = 5000;

const markLocalChange = (id: number) => localChanges.set(id, Date.now());

/** Whether a realtime event for this task is most likely the echo of a change made here. */
export function isRecentLocalChange(id: number): boolean {
  const at = localChanges.get(id);
  return at !== undefined && Date.now() - at < LOCAL_CHANGE_MS;
}

/** Changes being saved, and how many there have been: a list fetched meanwhile may predate them. */
const savingChanges = new Set<Promise<unknown>>();
let changeCount = 0;

/** Sends a change, counted above. */
async function saveChange<T>(request: PromiseLike<T>): Promise<T> {
  changeCount++;
  const saving = Promise.resolve(request);
  savingChanges.add(saving);
  try {
    return await saving;
  } finally {
    savingChanges.delete(saving);
  }
}

// ---- Queries -------------------------------------------------------------------------------------

/**
 * Tasks matching the filter bar, by due date (no due date last), then newest first. Asked for again
 * if a task was changed here meanwhile, so an old list never undoes the change on screen.
 */
export async function getTasks(filters: FilterState): Promise<Task[]> {
  while (true) {
    await Promise.allSettled(savingChanges);
    const changesBefore = changeCount;
    const tasks = await queryTasks(filters);
    if (changeCount === changesBefore) return tasks;
  }
}

async function queryTasks(filters: FilterState): Promise<Task[]> {
  // Not the tasks of a game turned off in the hub's settings (worked out by the database).
  let query = supabase.from("tasks").select(TASK_SELECT).is("genre_hidden", false);

  if (filters.category_ids?.length) query = query.in("category_id", filters.category_ids);
  if (filters.genre_ids?.length) query = query.in("genre_id", filters.genre_ids);

  if (filters.completed === "completed") query = query.not("completed_datetime", "is", null);
  else if (filters.completed === "incompleted") query = query.is("completed_datetime", null);

  if (filters.recurring === "recurring") query = query.not("recurrence_type", "is", null);
  else if (filters.recurring === "nonrecurring") query = query.is("recurrence_type", null);

  const { data, error } = await query
    .order("due_datetime", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  check(error, "Failed to fetch tasks");

  const tasks = (data as unknown as TaskRow[]).map(toTask);
  // The keyword search also looks at category and genre names, so it runs here rather than in
  // the query; a personal task list is small enough for that.
  const tokens = parseKeyword(filters.keyword ?? "");
  return tokens.length ? tasks.filter(task => matchesKeyword(task, tokens)) : tasks;
}

/** The tasks that recurring tasks will create next, using the same filters as `getTasks`. */
export async function getUpcomingTasks(filters: FilterState): Promise<Task[]> {
  // Completed tasks still recur, so don't let the completion filter hide them.
  const recurring = await getTasks({ ...filters, recurring: "recurring", completed: "all" });
  const now = Date.now();
  const key = (t: Task) => [t.due_datetime ? 0 : 1, t.due_datetime ?? "", t.created_at] as const;

  return recurring
    .map(task => previewNextTask(task, now))
    .filter((task): task is Task => task !== null)
    .sort((a, b) => {
      const [aNull, aDue, aCreated] = key(a);
      const [bNull, bDue, bCreated] = key(b);
      return aNull - bNull || aDue.localeCompare(bDue) || aCreated.localeCompare(bCreated);
    });
}

async function fetchTask(id: number): Promise<Task> {
  const { data, error } = await supabase.from("tasks").select(TASK_SELECT).eq("id", id).single();
  check(error, "Failed to fetch task");
  return toTask(data as unknown as TaskRow);
}

// ---- Changes -------------------------------------------------------------------------------------

export interface NewTask {
  title: string;
  description?: string | null;
  due_datetime: string | null;
  category_id: number | null;
  genre_id: number | null;
  /** When a recurring task's schedule starts (ISO UTC); left out, the database uses now. */
  created_at?: string;
  recurrence_type?: "days" | "month" | null;
  recurrence_value?: number | null;
  /** An image already uploaded (another task's), by path, and its ThumbHash. */
  background_image?: string;
  background_thumbhash?: string;
}

export async function createTask(task: NewTask): Promise<Task> {
  const { data, error } = await saveChange(supabase.from("tasks").insert(task).select(TASK_SELECT).single());
  check(error, "Failed to create task");
  const created = toTask(data as unknown as TaskRow);
  markLocalChange(created.id);
  return created;
}

/**
 * Changes to a task. Only the fields present are written, with the same rules as the desktop
 * app's `update_task`: an empty or null due date, start date, category or genre leaves the field
 * as it is, and an empty `recurrence_type` turns the recurrence off.
 */
export interface TaskChanges {
  title?: string;
  description?: string | null;
  due_datetime?: string | null;
  created_at?: string | null;
  category_id?: number | null;
  genre_id?: number | null;
  recurrence_type?: "" | "days" | "month";
  recurrence_value?: number | null;
  /** A newly picked image as a data URL; it is uploaded and the task points at it. */
  background_image?: string | null;
}

export async function updateTask(id: number, changes: TaskChanges): Promise<Task> {
  const patch: Record<string, unknown> = {};

  if (changes.title !== undefined) patch.title = changes.title;
  if (changes.description !== undefined) patch.description = changes.description;
  if (changes.due_datetime) patch.due_datetime = changes.due_datetime;
  if (changes.created_at) patch.created_at = changes.created_at;
  if (changes.category_id != null) patch.category_id = changes.category_id;
  if (changes.genre_id != null) patch.genre_id = changes.genre_id;

  if (changes.recurrence_type === "") {
    patch.recurrence_type = null;
    patch.recurrence_value = null;
  } else if (changes.recurrence_type) {
    if (changes.recurrence_value == null) throw new Error("A recurrence needs a value");
    patch.recurrence_type = changes.recurrence_type;
    patch.recurrence_value = changes.recurrence_value;
  }

  if (changes.background_image) {
    const { path, thumbhash } = await uploadBackground(id, changes.background_image);
    patch.background_image = path;
    patch.background_thumbhash = thumbhash;
  }

  if (Object.keys(patch).length === 0) return fetchTask(id);

  markLocalChange(id);
  const { data, error } = await saveChange(supabase.from("tasks").update(patch).eq("id", id).select(TASK_SELECT).single());
  check(error, "Failed to update task");
  return toTask(data as unknown as TaskRow);
}

/** Marks a task done at `completedAt` (ISO UTC), or not done with null. */
export async function completeTask(id: number, completedAt: string | null): Promise<Task> {
  markLocalChange(id);
  const { data, error } = await saveChange(supabase
    .from("tasks")
    .update({ completed_datetime: completedAt })
    .eq("id", id)
    .select(TASK_SELECT)
    .single());
  check(error, "Failed to update task");
  return toTask(data as unknown as TaskRow);
}

export async function deleteTask(id: number): Promise<void> {
  markLocalChange(id);
  const { error } = await saveChange(supabase.from("tasks").delete().eq("id", id));
  check(error, "Failed to delete task");
}

/** Open tasks whose due time has passed, counted on the server: the badge on the calendar in Rae Hub. */
export async function countOverdueTasks(now = new Date()): Promise<number> {
  const { count, error } = await supabase
    .from("tasks")
    .select("id", { count: "exact", head: true })
    .is("genre_hidden", false)
    .is("completed_datetime", null)
    .lt("due_datetime", now.toISOString());
  check(error, "Failed to count overdue tasks");
  return count ?? 0;
}
