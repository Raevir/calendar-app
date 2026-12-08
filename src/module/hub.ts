// The parts of Rae Hub's module contract the calendar uses, copied from the hub's
// packages/module-contract (gitlab.com/Reavir/rae-hub). The calendar can't install that package on
// its own, and doesn't need to: TypeScript compares shapes, and the hub type-checks this module
// against the real contract, so if they drift apart the hub's build fails.
import type { ComponentType } from "react";

/** The contract version this module was made for. */
export const CONTRACT_VERSION = 1;

/** An outline SVG component on a 24 x 24 grid in currentColor, or a short text. */
export type ModuleIcon = ComponentType<{ className?: string }> | string;

export interface ModuleManifest {
  id: string;
  name: string;
  description?: string;
  icon?: ModuleIcon;
  accent?: string;
  contractVersion: number;
}

export type ToastType = "info" | "success" | "warning" | "error";

export interface HostServices {
  toast(message: string, type?: ToastType): void;
  notify(title: string, body?: string): void;
  navigate(path: string): void;
  setBadge(count: number | null): void;
}

export interface ModuleProps {
  host: HostServices;
  /** The part of the hub's address after /m/calendar; "/" for the calendar's start. */
  path: string;
}

export type ModuleScreen = ComponentType<ModuleProps>;
