import { describe, expect, it } from "vitest";
import { stripApiMetadata } from "./strip";

const COMPONENT = "/repo/src/components/x.ts";
const PROPS = "/repo/src/factory/api/props.ts";

function strip(code: string, id = COMPONENT): string {
  const out = stripApiMetadata(code, id);
  return out === null ? code : out.code;
}

describe("stripApiMetadata", () => {
  it("removes metadata keys", () => {
    const out = strip(
      `defineComponent({ tag: "w-x", description: "A thing", emits: { a: event("b") }, slots: ["item"], props: [] });`,
    );
    expect(out).toContain(`tag: "w-x"`);
    expect(out).toContain("props: []");
    for (const s of ["description", "emits", "slots", `"A thing"`]) {
      expect(out).not.toContain(s);
    }
  });

  it("removes a trailing metadata key", () => {
    const out = strip(`defineComponent({ tag: "w-x", emits: {}, });`);
    expect(out).toBe(`defineComponent({ tag: "w-x", });`);
  });

  it("blanks description args", () => {
    expect(strip(`prop.oneOf("dir", ["a","b"], "a", "Axis")`)).toBe(
      `prop.oneOf("dir", ["a","b"], "a", "")`,
    );
  });

  it("blanks template-literal description args", () => {
    expect(strip("prop.number(\"n\", `Count`)")).toBe(`prop.number("n", "")`);
  });

  it("blanks event description args", () => {
    expect(strip(`event("Fired when it opens")`, PROPS)).toBe(`event("")`);
  });

  it("keeps defaults", () => {
    expect(strip(`common.label("Carousel")`)).toBe(`common.label("Carousel")`);
    const out = strip(`prop.string("placement", "Where it goes", "bottom")`);
    expect(out).toContain(`"bottom"`);
    expect(out).not.toContain("Where it goes");
  });

  it("blanks default description params", () => {
    const out = strip(`const common = { open: (description = "Whether open") => 1 };`, PROPS);
    expect(out).toContain(`description = ""`);
    expect(out).not.toContain("Whether open");
  });

  it("blanks SLOT_DESCRIPTIONS values only", () => {
    const out = strip(
      `export const SLOT_DESCRIPTIONS = { trigger: "Opens it", body: "Content" };`,
      "/repo/src/factory/api/slots.ts",
    );
    expect(out).toContain("trigger:");
    expect(out).toContain("body:");
    expect(out).not.toContain("Opens it");
    expect(out).not.toContain("Content");
  });

  it("passes through a forwarded `description` identifier", () => {
    const code = `items.map(([name, description]) => prop.boolean(name, description))`;
    expect(strip(code)).toBe(code);
  });

  it("throws on a non-literal description", () => {
    expect(() => strip(`prop.string("a", desc)`)).toThrow(/non-literal description.*transformed line 1/);
    expect(() => strip(`prop.string("a", "x" + y)`)).toThrow(/non-literal description/);
  });

  it("names the call and argument in the error, since the line is of transformed JS", () => {
    expect(() => strip(`

prop.number("current", DESC)`)).toThrow(
      /prop\.number\(\) argument `DESC` at \/repo\/src\/components\/x\.ts \(transformed line 3\)/,
    );
  });

  it("ignores other files", () => {
    expect(stripApiMetadata(`prop.string("a", "b")`, "/repo/src/core/cache.ts")).toBeNull();
  });

  it("normalises Windows paths", () => {
    expect(stripApiMetadata(`prop.string("a", "b")`, "C:\\repo\\src\\components\\x.ts")).not.toBeNull();
  });
});
