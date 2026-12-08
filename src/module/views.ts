// The calendar's views as addresses inside the hub, so Back, reloading and links keep the view:
//
//   /m/calendar                     tasks
//   /m/calendar/upcoming            tasks that recurring tasks will create next
//   /m/calendar/calendar            calendar
//   /m/calendar/calendar/upcoming   calendar, with the upcoming tasks
//
// `path` is the part after /m/calendar, as the hub passes it (ModuleProps.path).

export interface CalendarView {
  mode: "grid" | "calendar";
  upcoming: boolean;
}

export const MODULE_BASE = "/m/calendar";

/** The view an address shows; anything it doesn't know shows the tasks. */
export function parseView(path: string): CalendarView {
  const parts = path.split("/").filter(Boolean);
  const mode = parts[0] === "calendar" ? "calendar" : "grid";
  const rest = mode === "calendar" ? parts.slice(1) : parts;
  return { mode, upcoming: rest[0] === "upcoming" };
}

/** The hub address of a view. */
export function viewPath({ mode, upcoming }: CalendarView): string {
  return MODULE_BASE + (mode === "calendar" ? "/calendar" : "") + (upcoming ? "/upcoming" : "");
}
