import { describe, expect, it } from "vitest";
import manifest from "../../custom-elements.json";
import skill from "../../skills/waria/SKILL.md?raw";
import { skillSnippets } from "./skill";

const declarations = manifest.modules
  .flatMap((m) => m.declarations)
  .filter((d) => d.tagName !== "w-slot") as { tagName: string; slots?: { name: string }[] }[];

const slotsOf = new Map(declarations.map((d) => [d.tagName, (d.slots ?? []).map((s) => s.name)]));
const snippets = skillSnippets();

describe("agent skill", () => {
  it("SKILL.md frontmatter follows the Agent Skills spec", () => {
    const front = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? "";
    const name = /^name: (.+)$/m.exec(front)?.[1];
    const description = /^description: (.+)$/m.exec(front)?.[1] ?? "";
    // name must match the skill's directory
    expect(name).toBe("waria");
    expect(description.length).toBeGreaterThan(0);
    expect(description.length).toBeLessThanOrEqual(1024);
  });

  it("has an example for every component, and only for components", () => {
    expect(Object.keys(snippets).sort()).toEqual([...slotsOf.keys()].sort());
  });

  for (const [tag, html] of Object.entries(snippets)) {
    it(`${tag} example uses only slots its components declare`, () => {
      const tags = new Set(html.match(/<w-[a-z-]+/g)!.map((t) => t.slice(1)));
      const allowed = new Set([...tags].flatMap((t) => slotsOf.get(t) ?? []));
      const used = [...html.matchAll(/<w-slot ([a-z-]+)/g)].map((m) => m[1]);
      expect(used.filter((s) => !allowed.has(s))).toEqual([]);
    });
  }
});
