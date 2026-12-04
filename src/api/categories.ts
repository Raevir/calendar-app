import { supabase } from "../lib/supabase";
import { TaskCategory } from "../types/taskTypes";
import { check } from "./errors";

export async function getCategories(): Promise<TaskCategory[]> {
  const { data, error } = await supabase.from("task_categories").select("id, name, color").order("id");
  check(error, "Failed to fetch categories");
  return data as TaskCategory[];
}

export async function createCategory(category: { name: string; color: string }): Promise<void> {
  const { error } = await supabase.from("task_categories").insert(category);
  check(error, "Failed to create category");
}

export async function updateCategory(id: number, changes: { name?: string; color?: string }): Promise<void> {
  const { error } = await supabase.from("task_categories").update(changes).eq("id", id);
  check(error, "Failed to update category");
}

/** Tasks in the category keep existing, without a category. */
export async function deleteCategory(id: number): Promise<void> {
  const { error } = await supabase.from("task_categories").delete().eq("id", id);
  check(error, "Failed to delete category");
}
