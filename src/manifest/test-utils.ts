import type { ComponentSchema } from "../factory";

export type PropTypeName = "String" | "Number" | "Boolean" | "Array" | "Object";

export interface BaselineProp {
  name: string;
  type: PropTypeName;
  default: unknown;
  attribute?: string;
  reflect?: boolean;
}

export type BaselineShape = Record<string, BaselineProp[]>;

/** Snapshot of each schema's runtime props, keyed by tag. */
export function propsSnapshot(
  defs: readonly ComponentSchema[],
): BaselineShape {
  const out: BaselineShape = {};
  for (const def of defs) {
    out[def.tag] = (def.props ?? []).map((p) => {
      const entry: BaselineProp = {
        name: p.name,
        type: p.type.name as PropTypeName,
        default: p.default,
      };
      if (p.attribute !== undefined) entry.attribute = p.attribute;
      if (p.reflect !== undefined) entry.reflect = p.reflect;
      return entry;
    });
  }
  return out;
}
