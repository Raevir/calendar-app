// Keyword search for the filter bar, ported from `parse_keyword` / `apply_keyword_token` in
// src-tauri/src/tasks.rs. Words are separated by spaces and all of them must match:
// - `title:x`, `description:x`, `genre:x`, `category:x` look in that field only
// - any other word looks in all four
// Matching is case-insensitive and finds the word anywhere in the field. Words with an unknown
// prefix (`foo:x`) are ignored.
import { Task } from "../types/taskTypes";

type Field = 'title' | 'description' | 'genre' | 'category';

export interface KeywordToken {
  field: Field | 'any';
  value: string;
}

const FIELDS: Field[] = ['title', 'description', 'genre', 'category'];

export function parseKeyword(input: string): KeywordToken[] {
  const tokens: KeywordToken[] = [];
  for (const word of input.split(/\s+/).filter(Boolean)) {
    const colon = word.indexOf(':');
    if (colon < 0) {
      tokens.push({ field: 'any', value: word.toLowerCase() });
      continue;
    }
    const key = word.slice(0, colon);
    if ((FIELDS as string[]).includes(key)) {
      tokens.push({ field: key as Field, value: word.slice(colon + 1).trim().toLowerCase() });
    }
  }
  return tokens;
}

function fieldValue(task: Task, field: Field): string | undefined {
  switch (field) {
    case 'title': return task.title;
    case 'description': return task.description;
    case 'genre': return task.genre?.name;
    case 'category': return task.category?.name;
  }
}

/** A field without a value never matches, as in SQL. */
const contains = (text: string | undefined | null, value: string) =>
  text != null && text.toLowerCase().includes(value);

export function matchesKeyword(task: Task, tokens: KeywordToken[]): boolean {
  return tokens.every(({ field, value }) =>
    field === 'any'
      ? FIELDS.some(f => contains(fieldValue(task, f), value))
      : contains(fieldValue(task, field), value));
}
