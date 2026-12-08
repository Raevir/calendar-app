import { ReactNode, useEffect, useState } from "react";
import ReactDOM from "react-dom";
import { FaXmark } from "react-icons/fa6";

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel that slides up from the bottom of the screen, for the phone layout. */
export function BottomSheet({ title, onClose, children }: BottomSheetProps) {
  const [shown, setShown] = useState(false);

  // Slide in after the first paint, so the transition runs.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return ReactDOM.createPortal(
    <div className="fixed inset-x-0 bottom-0 top-(--cal-frame-top) z-150 flex flex-col justify-end">
      <div
        className={`absolute inset-0 bg-black/60 transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-label={title}
        className={`relative flex flex-col max-h-[calc(100dvh-var(--cal-frame-top)-var(--cal-safe-top)-1rem)] rounded-t-2xl border-t border-white/10 bg-gray-900 text-gray-100
          pb-(--safe-bottom) transition-transform duration-200 ease-out ${shown ? "translate-y-0" : "translate-y-full"}`}
      >
        <div className="flex justify-center pt-2">
          <div className="w-10 h-1 rounded-full bg-white/25" />
        </div>
        <div className="flex items-center justify-between px-4 pt-1 pb-2">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 -mr-2 flex items-center justify-center rounded-full text-gray-400 active:bg-white/10"
          >
            <FaXmark className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-4 pb-4">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}
