import { describe, expect, it } from "vitest";
import type { ComponentSchema } from "../factory";
import { loadDefinitions } from "./load";
import { propsSnapshot } from "./test-utils";
import baseline from "./props-baseline.json";

/** Tags whose schemas declare full API metadata. Later groups extend this. */
const CONVERTED = [
  "w-accordion",
  "w-collapsible",
  "w-tabs",
  "w-tree",
  "w-breadcrumb",
  "w-nav",
  "w-toolbar",
  "w-view",
  "w-aspect-ratio",
  "w-avatar",
  "w-carousel",
  "w-link",
  "w-scrollbar",
  "w-separator",
  "w-split",
  "w-slot",
  "w-choice",
  "w-label",
  "w-range",
  "w-select",
  "w-spinbutton",
  "w-switch",
  "w-toggles",
  "w-context-menu",
  "w-dialog",
  "w-hover-card",
  "w-menu",
  "w-popover",
  "w-toast",
  "w-tooltip",
];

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

describe.each(CONVERTED)("%s metadata", (tag) => {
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
