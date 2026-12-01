import { describe, expect, it } from "vitest";
import { stripApiMetadata } from "./strip";

const COMPONENT = "/repo/src/components/x.ts";
const PROPS = "/repo/src/factory/api/props.ts";
const IMPORT = `import { common, defineComponent, emits, event, prop } from "../factory";\n`;

function strip(code: string, id = COMPONENT): string {
  const out = stripApiMetadata(code, id);
  return out === null ? code : out.code;
}

/** Strips a component body that imports the helpers; returns the body. */
function stripBody(body: string): string {
  const out = strip(IMPORT + body);
  expect(out.startsWith(IMPORT)).toBe(true);
  return out.slice(IMPORT.length);
}

describe("stripApiMetadata", () => {
  it("removes metadata keys", () => {
    const out = stripBody(
      `defineComponent({ tag: "w-x", description: "A thing", emits: { a: event("b") }, slots: ["item"], props: [] });`,
    );
    expect(out).toContain(`tag: "w-x"`);
    expect(out).toContain("props: []");
    for (const s of ["description", "emits", "slots", `"A thing"`]) {
      expect(out).not.toContain(s);
    }
  });

  it("removes a trailing metadata key", () => {
    const out = stripBody(`defineComponent({ tag: "w-x", emits: {}, });`);
    expect(out).toBe(`defineComponent({ tag: "w-x", });`);
  });

  it("removes metadata keys from object literals spread into defineComponent", () => {
    const out = stripBody(`defineComponent({ tag: "w-x", ...{ description: "Spread desc", slots: [] } });`);
    expect(out).toContain(`tag: "w-x"`);
    expect(out).not.toContain("Spread desc");
    expect(out).not.toContain("slots");
  });

  it("blanks description args", () => {
    expect(stripBody(`prop.oneOf("dir", ["a","b"], "a", "Axis")`)).toBe(
      `prop.oneOf("dir", ["a","b"], "a", "")`,
    );
  });

  it("blanks template-literal description args", () => {
    expect(stripBody("prop.number(\"n\", `Count`)")).toBe(`prop.number("n", "")`);
  });

  it("blanks event description args", () => {
    expect(stripBody(`event("Fired when it opens")`)).toBe(`event("")`);
    const api = `export function event(d) { return d; }\nevent("Fired");`;
    expect(strip(api, "/repo/src/factory/api/emits.ts")).toContain(`event("")`);
  });

  it("blanks emits.change descriptions", () => {
    expect(stripBody(`emits.change({ value: "string" }, "Fired on change")`)).toBe(
      `emits.change({ value: "string" }, "")`,
    );
  });

  it("follows aliased imports and computed member access", () => {
    const out = strip(
      `import { prop as p, event as ev } from "../factory";\n` +
        `p.string("a", "Alias desc"); p["boolean"]("b", "Computed desc"); ev("Event desc");`,
    );
    for (const text of ["Alias desc", "Computed desc", "Event desc"]) {
      expect(out).not.toContain(text);
    }
  });

  it("leaves same-named functions that are not waria's helpers alone", () => {
    const local = `function event(msg) { return msg; }\nevent("Runtime text");`;
    expect(strip(local)).toBe(local);
    const other = `import { event, prop } from "../core/util";\nevent("Runtime text"); prop.string("a", "Kept");`;
    expect(strip(other)).toBe(other);
    // Unbound names are neither stripped nor rejected for a non-literal arg
    expect(strip(`prop.string("a", desc)`)).toBe(`prop.string("a", desc)`);
  });

  it("leaves helper names re-declared in an inner scope alone", () => {
    const cases = [
      `function f(event) { event("Param text"); }`,
      `const f = ({ prop }) => prop.string("a", "Destructured text");`,
      `function f() { const common = make(); common.label("Block text"); }`,
      `function f() { if (x) { var event = g; } event("Hoisted text"); }`,
      `for (const event of list) event("Loop text");`,
      `try {} catch (event) { event("Catch text"); }`,
      `function f() { function emits() {} emits.change({}, "Nested fn text"); }`,
    ];
    for (const body of cases) expect(stripBody(body)).toBe(body);
    // Not rejected either, though the argument is not a literal
    expect(stripBody(`function f(prop) { prop.string("a", desc); }`)).toBe(
      `function f(prop) { prop.string("a", desc); }`,
    );
  });

  it("still strips the helper outside the shadowing scope", () => {
    const out = stripBody(`function f(event) { event("Kept"); }\nevent("Outer desc");`);
    expect(out).toContain(`event("Kept")`);
    expect(out).toContain(`event("")`);
    // A sibling scope that shadows nothing
    expect(stripBody(`{ const x = 1; } prop.string("a", "Sibling desc");`)).not.toContain("Sibling desc");
  });

  it("keeps defaults", () => {
    expect(stripBody(`common.label("Carousel")`)).toBe(`common.label("Carousel")`);
    const out = stripBody(`prop.string("placement", "Where it goes", "bottom")`);
    expect(out).toContain(`"bottom"`);
    expect(out).not.toContain("Where it goes");
  });

  it("blanks default description params", () => {
    const out = strip(`export const common = { open: (description = "Whether open") => 1 };`, PROPS);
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

  it("applies the description-default and SLOT_DESCRIPTIONS rules only in factory/api", () => {
    const code =
      `const f = (description = "Runtime default") => description;\n` +
      `const SLOT_DESCRIPTIONS = { a: "Runtime" };`;
    expect(strip(code)).toBe(code);
  });

  it("passes through a forwarded `description` identifier", () => {
    const code = `items.map(([name, description]) => prop.boolean(name, description))`;
    expect(stripBody(code)).toBe(code);
  });

  it("throws on a non-literal description", () => {
    expect(() => stripBody(`prop.string("a", desc)`)).toThrow(
      /non-literal description.*transformed line 2/,
    );
    expect(() => stripBody(`prop.string("a", "x" + y)`)).toThrow(/non-literal description/);
  });

  it("names the call and argument in the error, since the line is of transformed JS", () => {
    expect(() => stripBody(`

prop.number("current", DESC)`)).toThrow(
      /prop\.number\(\) argument `DESC` at \/repo\/src\/components\/x\.ts \(transformed line 4\)/,
    );
  });

  it("ignores other files", () => {
    expect(stripApiMetadata(IMPORT + `prop.string("a", "b")`, "/repo/src/core/cache.ts")).toBeNull();
  });

  it("normalises Windows paths", () => {
    const out = stripApiMetadata(IMPORT + `prop.string("a", "b")`, "C:\\repo\\src\\components\\x.ts");
    expect(out).not.toBeNull();
  });
});
