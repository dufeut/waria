/**
 * Event builders - documented custom event definitions
 */

import type { DetailShape, EmitDefinition } from "../types";

export function event<const S extends DetailShape | undefined = undefined>(
  description: string,
  detail?: S,
): EmitDefinition<S> {
  return detail === undefined ? { description } : { description, detail };
}

export const emits = {
  openClose: (): { open: EmitDefinition; close: EmitDefinition } => ({
    open: event("Fired when the component opens"),
    close: event("Fired when the component closes"),
  }),

  change: <const S extends DetailShape>(
    detail: S,
    description = "Fired when the value changes",
  ): { change: EmitDefinition<S> } => ({
    change: event(description, detail),
  }),
};
