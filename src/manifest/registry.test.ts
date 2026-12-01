import { describe, expect, it } from "vitest";
import { loadDefinitions } from "./load";
import { propsSnapshot } from "./test-utils";
import baseline from "./props-baseline.json";

const EXPECTED_TAGS = [
  "w-accordion", "w-aspect-ratio", "w-avatar", "w-breadcrumb", "w-carousel",
  "w-choice", "w-collapsible", "w-context-menu", "w-dialog", "w-feed",
  "w-grid", "w-hover-card", "w-label", "w-link", "w-menu", "w-nav",
  "w-popover", "w-progressbar", "w-range", "w-scrollbar", "w-select",
  "w-separator", "w-slot", "w-spinbutton", "w-split", "w-switch", "w-tabs",
  "w-toast", "w-toggles", "w-toolbar", "w-tooltip", "w-tree", "w-treegrid",
  "w-view",
];

describe("definitions registry", () => {
  it("records all 34 component tags without a DOM", async () => {
    const defs = await loadDefinitions();
    expect(defs.map((d) => d.tag).sort()).toEqual(EXPECTED_TAGS);
  });
});

describe("props baseline", () => {
  it("props match baseline", async () => {
    const snap = propsSnapshot(await loadDefinitions());
    expect(snap).toEqual(baseline);
  });
});
