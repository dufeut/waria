import type {
  Attribute,
  CustomElementField,
  CustomElementDeclaration,
  CustomElementExport,
  Event,
  Package,
} from "custom-elements-manifest/schema";
import { toKebabCase, toPascalCase } from "../factory/naming";
import { resolveSlots } from "../factory/api/slots";
import type { ComponentSchema, DetailShape, PropDefinition } from "../factory";

const MODULE_PATH = "dist/index.js";

const PROP_TYPE_TEXT: Record<string, string> = {
  String: "string",
  Number: "number",
  Boolean: "boolean",
  Array: "unknown[]",
  Object: "object",
};

function typeText(prop: PropDefinition): string {
  if (prop.values?.length) {
    return prop.values.map((v) => JSON.stringify(v)).join(" | ");
  }
  return PROP_TYPE_TEXT[prop.type.name] ?? "unknown";
}

function eventTypeText(detail: DetailShape | undefined): string {
  if (!detail) return "CustomEvent";
  const fields = Object.entries(detail).map(([k, t]) => `${k}: ${t}`);
  return `CustomEvent<{ ${fields.join("; ")} }>`;
}

function buildDeclaration(def: ComponentSchema): CustomElementDeclaration {
  const decl: CustomElementDeclaration = {
    kind: "class",
    customElement: true,
    name: toPascalCase(def.tag),
    tagName: def.tag,
  };
  if (def.description !== undefined) decl.description = def.description;

  const props = def.props ?? [];
  if (props.length) {
    decl.attributes = props.map((p): Attribute => {
      const attr: Attribute = {
        name: p.attribute ?? toKebabCase(p.name),
        fieldName: p.name,
        type: { text: typeText(p) },
      };
      if (p.default !== undefined) attr.default = JSON.stringify(p.default);
      if (p.description !== undefined) attr.description = p.description;
      return attr;
    });
    decl.members = props.map((p): CustomElementField => {
      const field: CustomElementField = {
        kind: "field",
        name: p.name,
        attribute: p.attribute ?? toKebabCase(p.name),
        type: { text: typeText(p) },
      };
      if (p.default !== undefined) field.default = JSON.stringify(p.default);
      if (p.description !== undefined) field.description = p.description;
      return field;
    });
  }

  const emits = Object.entries(def.emits ?? {});
  if (emits.length) {
    decl.events = emits.map(([name, e]): Event => ({
      name,
      description: e.description,
      type: { text: eventTypeText(e.detail) },
    }));
  }

  if (def.slots?.length) {
    decl.slots = resolveSlots(def.slots);
  }
  return decl;
}

/** Map component definitions to a Custom Elements Manifest (pure). */
export function buildManifest(defs: readonly ComponentSchema[]): Package {
  const sorted = [...defs].sort((a, b) => a.tag < b.tag ? -1 : a.tag > b.tag ? 1 : 0);
  const declarations = sorted.map(buildDeclaration);
  const exports = declarations.map((d): CustomElementExport => ({
    kind: "custom-element-definition",
    name: d.tagName!,
    declaration: { name: d.name, module: MODULE_PATH },
  }));
  return {
    schemaVersion: "2.1.0",
    modules: [
      { kind: "javascript-module", path: MODULE_PATH, declarations, exports },
    ],
  };
}
