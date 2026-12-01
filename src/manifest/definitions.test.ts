import { describe, expect, it } from "vitest";
import type { ComponentSchema } from "../factory";
import { loadDefinitions } from "./load";
import { propsSnapshot } from "./test-utils";
import baseline from "./props-baseline.json";

/** Slots a source references that belong to a nested child component, not the tag itself. */
const FOREIGN_SLOTS: Record<string, string[]> = {
  // w-label looks inside the labelled field for these slots; they belong to w-spinbutton, w-range, w-select and w-switch
  "w-label": ["input", "knob", "value", "trigger"],
};

const SOURCES = import.meta.glob<string>("../components/*.ts", {
  query: "?raw",
  import: "default",
  eager: true,
});

/** Source text of the component file that defines `tag`. */
function sourceFor(tag: string): string {
  const hits = Object.values(SOURCES).filter((src) =>
    src.includes(`tag: "${tag}"`),
  );
  expect(hits, `exactly one source file defines ${tag}`).toHaveLength(1);
  return hits[0];
}

function matchAll(src: string, re: RegExp): string[] {
  return [...src.matchAll(re)].map((m) => m[1]);
}

/** Source with block and line comments removed (keeps `://` inside URLs). */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
}

/** Event names passed to ctx.emit as string literals. */
function emittedEvents(source: string): Set<string> {
  const src = stripComments(source);
  return new Set(matchAll(src, /emit\("([^"]+)"/g));
}

/** Slot names referenced via SLOT.x, a raw w-slot[x] selector, or querySlot("x"). */
function referencedSlots(source: string): Set<string> {
  const src = stripComments(source);
  const names = [
    ...matchAll(src, /SLOT\.(\w+)/g),
    ...matchAll(src, /w-slot\[(\w+)\]/g),
    ...matchAll(src, /querySlot(?:<[^>]*>)?\("(\w+)"\)/g),
  ];
  return new Set(names.map((n) => (n === "items" ? "item" : n)));
}

function slotNames(def: ComponentSchema): string[] {
  return (def.slots ?? []).map((s) => (typeof s === "string" ? s : s[0]));
}

const defs = await loadDefinitions();
const byTag = new Map(defs.map((d) => [d.tag, d]));
/** Every registered component must declare full API metadata. */
const ALL_TAGS = defs.map((d) => d.tag).sort();

/** Patterns that mean a prop was written by hand instead of via prop.* / common.*. */
const DRY_PATTERNS: RegExp[] = [
  /\btype:\s*(String|Number|Boolean|Array|Object)\b/,
  /\.\.\.\s*(prop|common)\./,
  // Shared props must go through their common.* helper.
  /\bprop\.(boolean|string|number|oneOf)\(\s*"(portal|label|open|disabled|required|name|placement)"/,
  /\bprop\.(boolean|string|number)\(\s*"orientation"/,
  // common.orientation() only offers horizontal | vertical, so a wider value
  // set (w-scrollbar adds "both") may use prop.oneOf.
  /\bprop\.oneOf\(\s*"orientation",\s*\[\s*"horizontal",\s*"vertical"\s*\]/,
  // common.value() is string-typed, so only a number-typed `value` may bypass it.
  /\bprop\.(boolean|string|oneOf)\(\s*"value"/,
];
const violatesDry = (src: string): boolean =>
  DRY_PATTERNS.some((re) => re.test(stripComments(src)));

describe("no hand-written props in component sources", () => {
  it("found component sources", () => {
    expect(Object.keys(SOURCES).length).toBeGreaterThan(0);
  });

  it("flags literals and spread overrides (self-test)", () => {
    expect(violatesDry('{ name: "x", type: String }')).toBe(true);
    expect(violatesDry("{ type: Number, name: 'x' }")).toBe(true);
    expect(violatesDry('{ ...prop.string("a", "b"), default: null }')).toBe(true);
    expect(violatesDry('{ ...common.open(), default: true }')).toBe(true);
    expect(violatesDry('prop.string("a", "b", null)')).toBe(false);
  });

  it("flags shared props that bypass common.* (self-test)", () => {
    expect(violatesDry('prop.boolean("portal", "x", true)')).toBe(true);
    expect(violatesDry('prop.string(\n  "label", "x", "Grid")')).toBe(true);
    expect(violatesDry('prop.oneOf("orientation", ["horizontal", "vertical"], "vertical", "x")')).toBe(true);
    expect(violatesDry('prop.string("orientation", "x")')).toBe(true);
    expect(violatesDry('prop.oneOf(\n  "orientation",\n  ["horizontal", "vertical", "both"],')).toBe(false);
    expect(violatesDry('prop.string("value", "x")')).toBe(true);
    expect(violatesDry('prop.number("value", "x")')).toBe(false);
    expect(violatesDry('prop.string("labelledby", "x")')).toBe(false);
    expect(violatesDry('common.portal(true, "x")')).toBe(false);
  });

  it("every file that calls defineComponent is registered", () => {
    const files = Object.values(SOURCES).filter((s) =>
      stripComments(s).includes("defineComponent("),
    );
    expect(files).toHaveLength(defs.length);
  });

  it.each(Object.entries(SOURCES))("%s", (_path, source) => {
    expect(violatesDry(source)).toBe(false);
  });
});

describe.each(ALL_TAGS)("%s metadata", (tag) => {
  const def = byTag.get(tag)!;
  const src = sourceFor(tag);

  it("is registered", () => {
    expect(def).toBeDefined();
  });

  it("has a description", () => {
    expect(def.description?.trim()).toBeTruthy();
  });

  it("describes every prop", () => {
    for (const p of def.props ?? []) {
      expect(p.description?.trim(), `${tag} prop ${p.name}`).toBeTruthy();
    }
  });

  it("declares emits with descriptions", () => {
    expect(def.emits).toBeDefined();
    for (const [name, e] of Object.entries(def.emits ?? {})) {
      expect(e.description.trim(), `${tag} event ${name}`).toBeTruthy();
    }
  });

  it("declares every emitted event", () => {
    const declared = Object.keys(def.emits ?? {});
    for (const name of emittedEvents(src)) {
      expect(declared, `${tag} emits "${name}"`).toContain(name);
    }
  });

  it("declares every referenced slot", () => {
    const declared = slotNames(def);
    for (const name of referencedSlots(src)) {
      if (FOREIGN_SLOTS[tag]?.includes(name)) continue;
      expect(declared, `${tag} uses slot "${name}"`).toContain(name);
    }
  });

  it("keeps runtime props identical to the baseline", () => {
    const snap = propsSnapshot([def]);
    expect(snap[tag]).toEqual((baseline as Record<string, unknown>)[tag]);
  });
});
