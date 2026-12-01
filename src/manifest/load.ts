import { getDefinitions } from "../factory";
import type { ComponentSchema } from "../factory";

/**
 * Import every component module (each calls defineComponent as a side
 * effect) and return the collected schemas.
 */
export async function loadDefinitions(): Promise<readonly ComponentSchema[]> {
  await import("../components");
  return getDefinitions();
}
