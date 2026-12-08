// What Rae Hub shows before opening the calendar (its card and tab). Kept apart from the screen, so
// the hub's start doesn't load the calendar's code.
import { CONTRACT_VERSION, type ModuleManifest } from "./hub";

export const manifest: ModuleManifest = {
  id: "calendar",
  name: "Calendar",
  description: "Tasks, reminders and recurring plans",
  icon: "📅",
  accent: "#8b5cf6",
  contractVersion: CONTRACT_VERSION,
};
