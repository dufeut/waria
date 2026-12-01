import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readdirSync } from "node:fs";

// Every example page under src/_examples/components (files starting with _ are
// demo scaffolding, not components).
const COMPONENTS = readdirSync("src/_examples/components")
  .filter((f) => f.endsWith(".html") && !f.startsWith("_"))
  .map((f) => f.replace(/\.html$/, ""));

const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

test.describe("axe: WCAG 2.1 AA", () => {
  for (const name of COMPONENTS) {
    test(name, async ({ page }) => {
      await page.goto(`/tests/fixtures/component.html?c=${name}`);
      await page.waitForFunction(() => window.__ready === true);
      const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
      const summary = violations.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`);
      expect(summary, `axe violations in ${name}`).toEqual([]);
    });
  }
});
