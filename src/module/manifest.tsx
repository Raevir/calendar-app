// What Rae Hub shows before opening the calendar (its card and tab). Kept apart from the screen, so
// the hub's start doesn't load the calendar's code.
import { CONTRACT_VERSION, type ModuleManifest } from "./hub";
import image from "./icon.svg";

/** A calendar page: outline, 24 x 24, in the colour the hub gives it. */
function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M8 3v4M16 3v4M3.5 10h17" />
      <path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" strokeWidth={2.25} />
    </svg>
  );
}

export const manifest: ModuleManifest = {
  id: "calendar",
  name: "Calendar",
  description: "Tasks, reminders and recurring plans",
  icon: CalendarIcon,
  image,
  accent: "#8b5cf6",
  contractVersion: CONTRACT_VERSION,
};
