import { useAnyActivity, useShownWhile } from "../../lib/activity";

/**
 * A thin moving line along the top of the screen while the app is loading or saving anything
 * (src/lib/activity.ts). On phones it sits just below the status bar; in Rae Hub, below the hub's bar.
 */
export function ActivityBar() {
  const shown = useShownWhile(useAnyActivity());

  return (
    <div
      role="progressbar"
      aria-label="Loading"
      aria-hidden={!shown}
      className={`fixed inset-x-0 top-(--cal-frame-top) max-sm:top-[calc(var(--cal-frame-top)+var(--cal-safe-top))] z-[120] h-0.5 overflow-hidden pointer-events-none
        transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"}`}
    >
      <div className="activity-bar h-full w-2/5 rounded-full bg-linear-to-r from-sky-400/0 via-sky-400 to-violet-400" />
    </div>
  );
}
