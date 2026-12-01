import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";

// Every example in the published agent skill (skills/waria/references/components.md)
// is mounted on its own and must render without errors and pass axe.
const TAGS = [...readFileSync("skills/waria/references/components.md", "utf8").matchAll(/^## (w-[a-z-]+)\s*$/gm)].map(
  (m) => m[1],
);

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Components whose initial `value` must select the matching option: catches
// examples that name options the wrong way (name vs value vs data-value).
const SELECTED: Record<string, { selector: string; attr: string }> = {
  "w-tabs": { selector: 'w-slot[tab][name="profile"] > *', attr: "aria-selected" },
  "w-accordion": { selector: 'w-slot[item][name="shipping"] w-slot[trigger] > *', attr: "aria-expanded" },
  "w-choice": { selector: '[name="standard"]', attr: "aria-checked" },
  "w-toggles": { selector: '[name="left"]', attr: "aria-pressed" },
  "w-select": { selector: '[value="apple"]', attr: "aria-selected" },
  "w-tree": { selector: 'w-slot[item][name="docs"] > *', attr: "aria-expanded" },
};

test("the skill has examples", () => {
  expect(TAGS.length).toBeGreaterThan(0);
});

for (const tag of TAGS) {
  test(`skill example: ${tag}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto(`/tests/fixtures/skill.html?c=${tag}`);
    await page.waitForFunction(() => window.__ready === true);

    const selected = SELECTED[tag];
    if (selected) {
      await expect(page.locator(`${tag} ${selected.selector}`)).toHaveAttribute(selected.attr, "true");
    }

    const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
    expect(violations.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`)).toEqual([]);
    expect(errors).toEqual([]);
  });
}
