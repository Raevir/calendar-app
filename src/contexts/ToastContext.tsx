'use client';

import React from "react";
import { 
  FaCircleCheck,
  FaCircleExclamation,
  FaCircleXmark, 
  FaCircleInfo, 
  FaSpinner, 
  FaXmark 
} from "react-icons/fa6";

export type ToastType = 'success' | 'error' | "info" | 'warning' | 'loading';

export type ToastPosition =
  "tr" | "tm" | "tl" |
  "mr" | "mm" | "ml" |
  "br" | "bm" | "bl";

/** A button in the toast, e.g. Undo. Pressing it also closes the toast. */
export interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastMessage {
  id: string;
  message: string;
  action?: ToastAction;
  type: ToastType;
  position: ToastPosition;
  durationMs?: number;
  persistent?: boolean;
  visible?: boolean;
  exiting?: boolean;
}

export interface ToastOptions {
  type?: ToastType;
  position?: ToastPosition;
  durationMs?: number;
  persistent?: boolean;
  action?: ToastAction;
}

/** How long toasts stay, by type: errors take longer to read; an action needs time to reach. */
const DURATION_MS: Record<ToastType, number> = {
  success: 2500,
  info: 3500,
  warning: 5000,
  error: 6000,
  loading: 6000,
};
const ACTION_DURATION_MS = 5000;
/** More than this many at once and the oldest goes. */
const MAX_TOASTS = 3;

/** Phones: at the bottom, above the navigation bar, within thumb reach and off the screen title. */
const defaultPosition = (): ToastPosition =>
  typeof window !== "undefined" && window.matchMedia("(width < 40rem)").matches ? "bm" : "tm";

interface ToastContextType {
  showToast: (message: string, options?: ToastOptions) => string;
  dismissToast: (id: string) => void;
}

export const ToastContext = React.createContext<ToastContextType>({
  showToast: () => "",
  dismissToast: () => { },
});

interface Props {
  children: React.ReactNode;
  defaultDuration?: number;
  animationDuration?: number;
  toastGap?: number;
}

interface State {
  toastsByPosition: Record<ToastPosition, ToastMessage[]>;
}

export class ToastProvider extends React.Component<Props, State> {
  static defaultProps = {
    defaultDuration: 3000,
    animationDuration: 300,
    toastGap: 8,
  };

  state: State = {
    toastsByPosition: {
      tr: [], tm: [], tl: [],
      mr: [], mm: [], ml: [],
      br: [], bm: [], bl: []
    }
  };

  private timers = new Map<string, number>();

  showToast = (
    message: string,
    options?: ToastOptions
  ): string => {
    const {
      type = "info",
      position = defaultPosition(),
      durationMs,
      persistent = false,
      action,
    } = options || {};

    // The same message already on screen (e.g. one error from several failed requests).
    const shown = this.state.toastsByPosition[position].find(t => t.message === message && !t.exiting);
    if (shown) return shown.id;

    // Too many at once: the oldest makes room.
    const active = this.state.toastsByPosition[position].filter(t => !t.exiting);
    active.slice(0, Math.max(0, active.length - MAX_TOASTS + 1)).forEach(t => this.startExit(t.id, position));

    const id = crypto.randomUUID();
    const toast: ToastMessage = {
      id,
      type,
      message,
      action,
      position,
      visible: false,
      exiting: false,
      durationMs,
      persistent
    };

    this.setState(
      (prev) => ({
        toastsByPosition: {
          ...prev.toastsByPosition,
          [position]: [...prev.toastsByPosition[position], toast]
        }
      }),
      () => {
        requestAnimationFrame(() => {
          this.setState((prev) => ({
            toastsByPosition: {
              ...prev.toastsByPosition,
              [position]: prev.toastsByPosition[position].map((t) =>
                t.id === id ? { ...t, visible: true } : t
              )
            }
          }));
        });

        if (!persistent) {
          const duration = durationMs ?? (action ? ACTION_DURATION_MS : DURATION_MS[type]);
          const timer = window.setTimeout(() => this.startExit(id, position), duration);
          this.timers.set(id, timer);
        }
      }
    );

    return id;
  };

  dismissToast = (id: string) => {
    const position = this.findToastPosition(id);
    if (position) {
      this.startExit(id, position);
    }
  };

  findToastPosition = (id: string): ToastPosition | null => {
    const { toastsByPosition } = this.state;
    for (const position in toastsByPosition) {
      if (toastsByPosition[position as ToastPosition].some(t => t.id === id)) {
        return position as ToastPosition;
      }
    }
    return null;
  };

  startExit = (id: string, position: ToastPosition) => {
    const toast = this.state.toastsByPosition[position].find((t) => t.id === id);
    if (!toast || toast.exiting) return;

    this.setState(
      (prev) => ({
        toastsByPosition: {
          ...prev.toastsByPosition,
          [position]: prev.toastsByPosition[position].map((t) =>
            t.id === id ? { ...t, exiting: true, visible: false } : t
          )
        }
      }),
      () => {
        const existing = this.timers.get(id);
        if (existing) {
          clearTimeout(existing);
          this.timers.delete(id);
        }

        const removal = window.setTimeout(() => this.removeToast(id, position), this.props.animationDuration);
        this.timers.set(id, removal);
      }
    );
  };

  removeToast = (id: string, position: ToastPosition) => {
    const t = this.timers.get(id);
    if (t) {
      clearTimeout(t);
      this.timers.delete(id);
    }
    this.setState((prev) => ({
      toastsByPosition: {
        ...prev.toastsByPosition,
        [position]: prev.toastsByPosition[position].filter((tt) => tt.id !== id)
      }
    }));
  };

  onMouseEnter = (id: string) => {
    const t = this.timers.get(id);
    if (t) {
      clearTimeout(t);
      this.timers.delete(id);
    }
  };

  onMouseLeave = (id: string) => {
    const position = this.findToastPosition(id);
    if (!position) return;

    const timer = window.setTimeout(() => this.startExit(id, position), this.props.defaultDuration);
    this.timers.set(id, timer);
  };

  componentWillUnmount() {
    this.timers.forEach((tm) => clearTimeout(tm));
    this.timers.clear();
  }

  render() {
    const toastGap = this.props.toastGap ?? 8;

    const getToastIcon = (type: ToastType, className: string = "w-4 h-4") => {
      switch (type) {
        case 'success':
          return <FaCircleCheck className={className} />;
        case 'error':
          return <FaCircleXmark className={className} />;
        case 'warning':
          return <FaCircleExclamation className={className} />;
        case 'loading':
          return <FaSpinner className={`${className} animate-spin`} />;
        case "info":
        default:
          return <FaCircleInfo className={className} />;
      }
    };

    return (
      <ToastContext.Provider value={{ showToast: this.showToast, dismissToast: this.dismissToast }}>
        {this.props.children}

        {/* Render containers for each position */}
        {(Object.keys(this.state.toastsByPosition) as ToastPosition[]).map((position) => {
          const toasts = this.state.toastsByPosition[position];
          if (toasts.length === 0) return null;

          const posY =
            position[0] == 't' ? "top-0" :
              position[0] == 'b' ? "bottom-0" :
                "top-1/2 -translate-y-1/2";

          const posX =
            position[1] == 'r' ? "right-0" :
              position[1] == 'l' ? "left-0" :
                // Centred with margins rather than left-1/2, which would cap toasts at half the screen width.
                "inset-x-0 mx-auto w-fit";

          const flexDirection = position[0] === 'm' ? 'flex-col' : 'flex-col-reverse';
          // Clear of the status bar (and the hub's bar in Rae Hub), and of the home indicator and the phone's navigation bar.
          const padding = position[0] === 't' ? 'pt-[calc(var(--cal-frame-top)+var(--cal-safe-top)+1rem)]' :
            position[0] === 'b' ? 'pb-[calc(var(--safe-bottom)+var(--bottom-nav-h)+1rem)]' : 'py-0';

          return (
            <div
              key={position}
              className={`fixed ${posY} ${posX} z-9999 ${padding} flex ${flexDirection} items-center`}
              style={{
                gap: `${toastGap}px`,
                maxWidth: 'min(28rem, calc(100vw - 1.5rem))',
              }}
            >
              {toasts.map((toast, index) => {
                const base = `transform transition-all duration-300 ease-out`;
                // Slides in from the edge it sits at.
                const offset = position[0] === 'b' ? "translate-y-2" : "-translate-y-2";
                const enter = toast.visible ? "opacity-100 translate-y-0" : `opacity-0 ${offset}`;
                const exit = toast.exiting ? `opacity-0 ${offset}` : "";
                const iconColor =
                  toast.type === 'success' ? "text-emerald-400" :
                    toast.type === 'error' ? "text-rose-400" :
                      toast.type === 'warning' ? "text-amber-400" :
                        "text-sky-400";

                return (
                  <div
                    key={toast.id}
                    className={`${base} ${enter} ${exit} max-w-full`}
                    style={{
                      order: position[0] === 't' ? index : -index,
                    }}
                  >
                    <div
                      role={toast.type === 'error' ? 'alert' : 'status'}
                      onMouseEnter={() => this.onMouseEnter(toast.id)}
                      onMouseLeave={() => this.onMouseLeave(toast.id)}
                      className="min-h-11 pl-3.5 pr-1 py-1 rounded-xl border border-white/10 bg-gray-900/95 backdrop-blur-md
                        shadow-lg shadow-black/40 flex items-center gap-2.5 text-sm text-gray-100"
                    >
                      <span className={`shrink-0 ${iconColor}`}>{getToastIcon(toast.type)}</span>
                      <div className="flex-1 min-w-0 py-1.5 wrap-break-word">{toast.message}</div>
                      {toast.action && (
                        <button
                          onClick={() => { toast.action!.onClick(); this.dismissToast(toast.id); }}
                          className="shrink-0 h-9 px-3 rounded-lg font-semibold text-sky-300 hover:bg-white/10 active:bg-white/10 cursor-pointer"
                        >
                          {toast.action.label}
                        </button>
                      )}
                      <button
                        aria-label="Dismiss"
                        onClick={() => this.dismissToast(toast.id)}
                        className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"
                      >
                        <FaXmark className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </ToastContext.Provider>
    );
  }
}

export const useToast = () => {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}