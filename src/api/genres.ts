import { supabase } from "../lib/supabase";
import { TaskGenre } from "../types/taskTypes";
import { check } from "./errors";

interface GenreRow {
  id: number;
  name: string;
  icon: string | null;
  colors: string[];
}

export const toGenre = (row: GenreRow): TaskGenre => ({
  id: row.id,
  name: row.name,
  icon: row.icon ?? undefined,
  colors: row.colors,
});

export async function getGenres(): Promise<TaskGenre[]> {
  const { data, error } = await supabase.from("task_genres").select("id, name, icon, colors").order("id");
  check(error, "Failed to fetch genres");
  return (data as GenreRow[]).map(toGenre);
}

export async function createGenre(genre: { name: string; colors: string[]; icon: string | null }): Promise<void> {
  const { error } = await supabase.from("task_genres").insert(genre);
  check(error, "Failed to create genre");
}

export async function updateGenre(
  id: number,
  changes: { name?: string; colors?: string[]; icon?: string | null },
): Promise<void> {
  const { error } = await supabase.from("task_genres").update(changes).eq("id", id);
  check(error, "Failed to update genre");
}

/** Tasks of the genre keep existing, without a genre. */
export async function deleteGenre(id: number): Promise<void> {
  const { error } = await supabase.from("task_genres").delete().eq("id", id);
  check(error, "Failed to delete genre");
}

/** Creates the default categories and genres if the user has none yet. Safe to call every time. */
export async function seedReferenceData(): Promise<void> {
  const { error } = await supabase.rpc("seed_reference_data");
  check(error, "Failed to create default categories and genres");
}
