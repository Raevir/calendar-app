/** Supabase returns errors as plain objects; turn them into Errors so `${error}` reads well. */
export function check(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/** The browsers' ways of saying a request never reached the server. */
const NETWORK_ERROR = /failed to fetch|load failed|networkerror|network request failed|network connection was lost/i;

export function isNetworkError(error: unknown): boolean {
  // Only a definite "offline" counts: where onLine is unknown (undefined), the message decides.
  return (typeof navigator !== "undefined" && navigator.onLine === false) || NETWORK_ERROR.test(String(error));
}

export const OFFLINE_MESSAGE = "No connection. Changes will load once you're back online.";

/** An error as a toast shows it: no "Error:" prefix, and one plain message for lost connections. */
export function describeError(error: unknown): string {
  if (isNetworkError(error)) return OFFLINE_MESSAGE;
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/^(\w*Error:\s*)+/, "");
}
