// The parts of Rae Hub's module contract the calendar uses, copied from the hub's
// packages/module-contract (github.com/Raevir/rae-hub). The calendar can't install that package on
// its own, and doesn't need to: TypeScript compares shapes, and the hub type-checks this module
// against the real contract, so if they drift apart the hub's build fails.
import type { ComponentType } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

/** The contract version this module was made for. */
export const CONTRACT_VERSION = 1;

/** An outline SVG component on a 24 x 24 grid in currentColor, or a short text. */
export type ModuleIcon = ComponentType<{ className?: string }> | string;

export interface ModuleManifest {
  id: string;
  name: string;
  description?: string;
  icon?: ModuleIcon;
  /** The address of its square picture on the hub's start screen. */
  image?: string;
  accent?: string;
  contractVersion: number;
}

export type ToastType = "info" | "success" | "warning" | "error";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  type?: ToastType;
  action?: ToastAction;
  persistent?: boolean;
}

export interface HostServices {
  toast(message: string, options?: ToastType | ToastOptions): void;
  notify(title: string, body?: string): void;
  navigate(path: string): void;
  setBadge(count: number | null): void;
}

export interface ModuleProps {
  host: HostServices;
  /** The part of the hub's address after /m/calendar; "/" for the calendar's start. */
  path: string;
  /** The account signed in to the hub: the hub signs in, not the calendar. */
  account: Account;
}

export interface Account {
  user: { id: string; email?: string };
  /** The hub's Supabase client, used instead of the calendar's own (src/lib/supabase.ts). */
  supabase: SupabaseClient;
  signOut(): Promise<void>;
  /** Each request the client sends (the hub counts them for its activity bar itself). */
  watchRequests(listener: (request: Promise<unknown>) => void): () => void;
}

export type ModuleScreen = ComponentType<ModuleProps>;

/** What the calendar's background task receives (src/module/background.ts). */
export interface BackgroundProps {
  host: HostServices;
  account: Account;
}
