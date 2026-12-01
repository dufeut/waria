// Reads the example snippets from the published agent skill
// (skills/waria/references/components.md): each `## w-tag` heading is followed
// by one ```html block. Used by the unit test and the browser test fixture.
import source from "../../skills/waria/references/components.md?raw";

export function skillSnippets(): Record<string, string> {
  const snippets: Record<string, string> = {};
  const sections = source.split(/^## (w-[a-z-]+)\s*$/m);
  for (let i = 1; i < sections.length; i += 2) {
    const html = /```html\n([\s\S]*?)```/.exec(sections[i + 1]);
    if (html) snippets[sections[i]] = html[1];
  }
  return snippets;
}
