/**
 * Prop builders - concise, documented PropDefinition factories
 */

import type { PropDefinition } from "../types";

type PropExtra = Pick<PropDefinition, "attribute" | "reflect">;

function build(
  name: string,
  type: PropDefinition["type"],
  def: unknown,
  description: string,
  extra?: PropExtra,
): PropDefinition {
  return { name, type, default: def, description, ...extra };
}

export const prop = {
  string: (name: string, description: string, def: string | null = "", extra?: PropExtra) =>
    build(name, String, def, description, extra),

  number: (name: string, description: string, def = 0, extra?: PropExtra) =>
    build(name, Number, def, description, extra),

  boolean: (name: string, description: string, def = false, extra?: PropExtra) =>
    build(name, Boolean, def, description, extra),

  oneOf: <const V extends readonly string[]>(
    name: string,
    values: V,
    def: V[number],
    description: string,
    extra?: PropExtra,
  ): PropDefinition => ({ ...build(name, String, def, description, extra), values }),
};

export const common = {
  value: (description = "Current value") => prop.string("value", description),
  label: (def = "", description = "Accessible label (sets aria-label)") =>
    prop.string("label", description, def),
  disabled: (description = "Disables the component") =>
    prop.boolean("disabled", description),
  open: (description = "Whether the component is open") =>
    prop.boolean("open", description),
  portal: (def = false, description = "Render the content in a portal at the document body") =>
    prop.boolean("portal", description, def),
  required: (description = "Marks the field as required") =>
    prop.boolean("required", description),
  name: (description = "Form field name") => prop.string("name", description),
  placement: (def: string, description = "Preferred placement relative to the trigger") =>
    prop.string("placement", description, def),
  orientation: (
    def: "horizontal" | "vertical" = "horizontal",
    description = "Layout orientation",
  ) => prop.oneOf("orientation", ["horizontal", "vertical"], def, description),
};
