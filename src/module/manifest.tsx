// What Rae Hub shows before opening the calendar (its card and tab). Kept apart from the screen, so
// the hub's start doesn't load the calendar's code.
import { CONTRACT_VERSION, type ModuleManifest } from "./hub";
import image from "./icon.svg";

/** A calendar page as a cat: outline, 24 x 24, in the colour the hub gives it. */
function CalendarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M4 9.5V4l4.5 3.2h7L20 4v14a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18ZM4 11.2h16" />
      <path d="M9 14.6h.01M15 14.6h.01" strokeWidth={2.25} />
      <path d="M10.6 17c.5.6 1 .6 1.4 0 .4.6.9.6 1.4 0" />
    </svg>
  );
}

export const manifest: ModuleManifest = {
  id: "calendar",
  name: "Calendar",
  icon: CalendarIcon,
  image,
  accent: "#8b5cf6",
  contractVersion: CONTRACT_VERSION,
};
