// Whether the calendar runs as a module in Rae Hub ("module mode"), and what the hub gave it. Set
// only by the module entry (src/module/index.tsx): standalone, there is no provider and useHub()
// gives null, so the calendar draws its own frame (header, bottom bar) as before.
import { createContext, useContext } from "react";
import type { HostServices } from "./hub";

export interface Hub {
  host: HostServices;
  /** The part of the hub's address after /m/calendar (see views.ts). */
  path: string;
}

export const HubContext = createContext<Hub | null>(null);

/** The hub's services and address in module mode; null when the calendar runs on its own. */
export function useHub(): Hub | null {
  return useContext(HubContext);
}
