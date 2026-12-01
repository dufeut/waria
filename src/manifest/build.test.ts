import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import schema from "custom-elements-manifest/schema.json";
import type { CustomElementDeclaration } from "custom-elements-manifest/schema";
import type { ComponentSchema } from "../factory";
import { buildManifest } from "./build";
import { loadDefinitions } from "./load";

const validate = new Ajv({ strict: false }).compile(schema);

const sample = [
  {
    tag: "w-zeta",
    description: "Last one",
    props: [
      { name: "foo", type: String, default: "", attribute: "data-foo" },
      { name: "closeOnEscape", type: Boolean, default: true },
      { name: "size", type: String, default: "md", values: ["sm", "md"] },
    ],
    emits: {
      change: {
        description: "Changed",
        detail: { item: "string", expanded: "boolean" },
      },
      ping: { description: "Pinged" },
    },
    slots: ["trigger", ["body", "Custom body"]],
    setup: () => {},
  },
  { tag: "w-alpha", setup: () => {} },
] as unknown as readonly ComponentSchema[];

function decl(tag: string): CustomElementDeclaration {
  const m = buildManifest(sample);
  const found = m.modules[0].declarations?.find(
    (d) => "tagName" in d && d.tagName === tag,
  );
  return found as CustomElementDeclaration;
}

describe("buildManifest", () => {
  it("uses attribute override", () => {
    const a = decl("w-zeta").attributes!.find((x) => x.fieldName === "foo")!;
    expect(a.name).toBe("data-foo");
  });

  it("derives kebab-case attribute from camelCase", () => {
    const a = decl("w-zeta").attributes!.find(
      (x) => x.fieldName === "closeOnEscape",
    )!;
    expect(a.name).toBe("close-on-escape");
    expect(a.default).toBe("true");
    expect(a.type).toEqual({ text: "boolean" });
  });

  it("maps values to a union type", () => {
    const a = decl("w-zeta").attributes!.find((x) => x.fieldName === "size")!;
    expect(a.type).toEqual({ text: '"sm" | "md"' });
    expect(a.default).toBe('"md"');
  });

  it("maps members, events and slots", () => {
    const d = decl("w-zeta");
    expect(d.members![0]).toMatchObject({
      kind: "field",
      name: "foo",
      attribute: "data-foo",
    });
    expect(d.events).toEqual([
      {
        name: "change",
        description: "Changed",
        type: { text: "CustomEvent<{ item: string; expanded: boolean }>" },
      },
      { name: "ping", description: "Pinged", type: { text: "CustomEvent" } },
    ]);
    expect(d.slots).toEqual([
      {
        name: "trigger",
        description: "Element that opens or toggles the component",
      },
      { name: "body", description: "Custom body" },
    ]);
  });

  it("omits empty optional fields", () => {
    const d = decl("w-alpha");
    expect(d).toEqual({
      kind: "class",
      customElement: true,
      name: "WAlpha",
      tagName: "w-alpha",
    });
  });

  it("sorts declarations by tag and exports each tag", () => {
    const m = buildManifest(sample);
    expect(m.schemaVersion).toBe("2.1.0");
    const tags = m.modules[0].declarations!.map(
      (d) => (d as CustomElementDeclaration).tagName,
    );
    expect(tags).toEqual(["w-alpha", "w-zeta"]);
    expect(m.modules[0].exports).toContainEqual({
      kind: "custom-element-definition",
      name: "w-alpha",
      declaration: { name: "WAlpha", module: "dist/index.js" },
    });
  });

  it("validates against the CEM JSON schema", () => {
    const ok = validate(buildManifest(sample));
    expect(validate.errors).toBeNull();
    expect(ok).toBe(true);
  });

  it("validates the real component manifest against the CEM JSON schema", async () => {
    const defs = await loadDefinitions();
    expect(defs.length).toBeGreaterThan(30);
    const ok = validate(buildManifest(defs));
    expect(validate.errors).toBeNull();
    expect(ok).toBe(true);
  });
});
