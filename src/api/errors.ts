/** Supabase returns errors as plain objects; turn them into Errors so `${error}` reads well. */
export function check(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`${what}: ${error.message}`);
}
