import { describe, expect, it } from "vitest";
import { SLOT } from "../../constants";
import { toKebabCase, toPascalCase } from "../naming";
import { common, event, emits, prop, resolveSlots, SLOT_DESCRIPTIONS } from "./index";

describe("naming", () => {
  it("converts camelCase to kebab-case", () => {
    expect(toKebabCase("closeOnEscape")).toBe("close-on-escape");
  });
  it("converts a tag name to PascalCase", () => {
    expect(toPascalCase("w-context-menu")).toBe("WContextMenu");
  });
});

describe("prop", () => {
  it("builds a boolean prop without undefined keys", () => {
    expect(prop.boolean("modal", "Modal", true)).toEqual({
      name: "modal",
      type: Boolean,
      default: true,
      description: "Modal",
    });
    expect("attribute" in prop.string("a", "A")).toBe(false);
    expect("reflect" in prop.number("n", "N")).toBe(false);
  });
  it("builds a oneOf prop", () => {
    const p = prop.oneOf("direction", ["horizontal", "vertical"], "horizontal", "Axis");
    expect(p.type).toBe(String);
    expect(p.values).toEqual(["horizontal", "vertical"]);
    expect(p.default).toBe("horizontal");
  });
  it("applies extra attribute/reflect", () => {
    expect(prop.string("a", "A", "", { reflect: true, attribute: "x" })).toMatchObject({
      reflect: true,
      attribute: "x",
    });
  });
});

describe("common", () => {
  it("provides shared props", () => {
    expect(common.orientation("vertical").default).toBe("vertical");
    expect(common.label().description).toBeTruthy();
    expect(common.placement("bottom").default).toBe("bottom");
  });
  it("takes the default value first, then an optional description", () => {
    expect(common.label()).toMatchObject({ default: "", description: "Accessible label (sets aria-label)" });
    expect(common.label("Grid", "Grid label")).toMatchObject({ default: "Grid", description: "Grid label" });
    expect(common.portal().default).toBe(false);
    expect(common.portal(true, "Portal it")).toMatchObject({ type: Boolean, default: true, description: "Portal it" });
  });
});

describe("events", () => {
  it("emits.openClose has open and close", () => {
    const e = emits.openClose();
    expect(Object.keys(e)).toEqual(["open", "close"]);
    expect(e.open.description).toBeTruthy();
    expect(e.close.description).toBeTruthy();
  });
  it("event and emits.change carry detail", () => {
    expect(event("x", { a: "string" })).toEqual({ description: "x", detail: { a: "string" } });
    expect(emits.change({ value: "string" }).change.detail).toEqual({ value: "string" });
  });
});

describe("slots", () => {
  it("resolves slot specs", () => {
    expect(resolveSlots(["trigger", ["item", "Tree item"]])).toEqual([
      { name: "trigger", description: SLOT_DESCRIPTIONS.trigger },
      { name: "item", description: "Tree item" },
    ]);
  });
  it("describes every slot except the items alias", () => {
    expect(Object.keys(SLOT_DESCRIPTIONS).sort()).toEqual(
      Object.keys(SLOT)
        .filter((k) => k !== "items")
        .sort(),
    );
  });
});
