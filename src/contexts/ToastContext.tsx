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

interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  position: ToastPosition;
  durationMs?: number;
  persistent?: boolean;
  visible?: boolean;
  exiting?: boolean;
}

interface ToastOptions {
  type?: ToastType;
  position?: ToastPosition;
  durationMs?: number;
  persistent?: boolean;
}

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
    toastGap: 16,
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
      position = "tm",
      durationMs,
      persistent = false
    } = options || {};


    const id = crypto.randomUUID();
    const toast: ToastMessage = {
      id,
      type,
      message,
      position,
      visible: false,
      exiting: false,
      durationMs,
      persistent
    };

    console.log('Showing toast', toast);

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
          const duration = durationMs ?? this.props.defaultDuration ?? 3000;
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
    const toastGap = this.props.toastGap ?? 16;

    const getToastIcon = (type: ToastType, className: string = "w-5 h-5") => {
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
          // Clear of the status bar, and of the home indicator and the phone's navigation bar.
          const padding = position[0] === 't' ? 'pt-[calc(var(--safe-top)+1rem)]' :
            position[0] === 'b' ? 'pb-[calc(var(--safe-bottom)+var(--bottom-nav-h)+1rem)]' : 'py-0';

          return (
            <div
              key={position}
              className={`fixed ${posY} ${posX} z-9999 ${padding} flex ${flexDirection} items-center`}
              style={{
                gap: `${toastGap}px`,
                maxWidth: 'calc(100vw - 2rem)',
              }}
            >
              {toasts.map((toast, index) => {
                const base = `transform transition-all duration-300 ease-out`;
                const enter = toast.visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2";
                const exit = toast.exiting ? "opacity-0 -translate-y-2" : "";
                const color =
                  toast.type === 'success' ? "bg-emerald-600" :
                    toast.type === 'error' ? "bg-rose-600" :
                      toast.type === 'warning' ? "bg-amber-600" :
                        "bg-sky-600";

                return (
                  <div
                    key={toast.id}
                    className={`${base} ${enter} ${exit} max-w-full`}
                    style={{
                      order: position[0] === 't' ? index : -index,
                    }}
                  >
                    <div
                      onMouseEnter={() => this.onMouseEnter(toast.id)}
                      onMouseLeave={() => this.onMouseLeave(toast.id)}
                      className={`px-4 py-3 border-2 border-black/90 rounded-lg shadow-md flex items-center gap-3 text-white ${color}`}
                    >
                      {getToastIcon(toast.type)}
                      <div className="flex-1 wrap-break-words">{toast.message}</div>
                      <button
                        aria-label="Close toast"
                        onClick={() => this.dismissToast(toast.id)}
                        className="ml-3 text-white/90 hover:text-white shrink-0 self-center cursor-pointer"
                      >
                        <FaXmark className="w-4 h-4" />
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
    throw new Error('useFilters must be used within a FilterProvider');
  }
  return context;
}