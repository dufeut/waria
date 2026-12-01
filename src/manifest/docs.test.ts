import { describe, expect, it } from "vitest";
import manifest from "../../custom-elements.json";

const pages = import.meta.glob("../../docs/docs/*/*.mdx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const sources = Object.values(pages);

const declarations = manifest.modules
  .flatMap((m) => m.declarations)
  .filter((d) => d.tagName !== "w-slot") as {
  tagName: string;
  events?: unknown[];
  slots?: unknown[];
}[];

const usage = (tag: string, kind: string) => `<ApiTable tag="${tag}" kind="${kind}"`;

describe("docs pages render API tables from the manifest", () => {
  it("finds the docs pages", () => {
    expect(sources.length).toBeGreaterThan(0);
  });

  it("no page keeps a handwritten Prop table", () => {
    const offenders = Object.entries(pages)
      .filter(([, src]) => /\|\s*Prop\s/.test(src))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  for (const d of declarations) {
    it(`${d.tagName} page uses ApiTable`, () => {
      const page = sources.find((s) => s.includes(usage(d.tagName, "props")));
      expect(page, "props table").toBeDefined();
      const has = (kind: string) => page!.includes(usage(d.tagName, kind));
      expect(has("events")).toBe((d.events?.length ?? 0) > 0);
      expect(has("slots")).toBe((d.slots?.length ?? 0) > 0);
    });
  }
});
