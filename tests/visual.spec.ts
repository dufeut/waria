// Visual regression over the full demo app: every component page as it
// loads, then the same page after each interaction that applies to it.
//
// Reference images are Linux-only (fonts render differently per OS), so this
// spec runs only in the "visual" project, which exists only on Linux. From
// Windows or macOS run it in the Playwright Docker image:
//   pnpm test:visual          compare against tests/visual.spec.ts-snapshots
//   pnpm test:visual:update   rewrite the reference images after a deliberate change
import { test, expect, type Page, type Locator } from "@playwright/test";
import { readFileSync } from "node:fs";

// The demo's own nav is the list of pages, so a new demo is covered as soon
// as it is linked.
const ROUTES = [
  ...readFileSync("src/_examples/components/_app.html", "utf8").matchAll(
    /href="\/([A-Za-z]+)"/g,
  ),
].map((m) => m[1]);

async function open(page: Page, route: string): Promise<Locator> {
  // A fake clock makes autoplay, transitions and delayed focus deterministic.
  // Paused, time moves only when settle() runs it forward.
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:01Z"));
  // Smooth scrolling, CSS transitions and animations run on real time, not
  // the fake clock, so a capture could land mid-fade. Show end states only.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent =
        "*, *::before, *::after { scroll-behavior: auto !important; transition: none !important; animation: none !important; }";
      document.head.append(style);
    });
  });
  await page.goto(`/#/${route}`);
  // The router ignores case; some demo paths differ in case from their link.
  const view = page.locator(`w-view[path="/${route}" i]`);
  await expect(view).toBeVisible();
  await settle(page);
  return view;
}

async function settle(page: Page) {
  await page.clock.runFor(1000);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((img) => !img.complete)
        .map((img) => new Promise((done) => img.addEventListener("load", done, { once: true }))),
    );
  });
}

async function firstVisible(view: Locator, selector: string): Promise<Locator | null> {
  const found = view.locator(selector).filter({ visible: true }).first();
  return (await found.count()) ? found : null;
}

type Step = (page: Page, view: Locator) => Promise<boolean>;

const click = (selector: string, options?: Parameters<Locator["click"]>[0]): Step =>
  async (_page, view) => {
    const target = await firstVisible(view, selector);
    if (!target) return false;
    await target.click(options);
    return true;
  };

const TRIGGER = (tags: string[]) => tags.map((t) => `${t} w-slot[trigger] > *`).join(", ");

const STEPS: Record<string, Step> = {
  expand: click('[aria-expanded="false"]'),
  collapse: click('[aria-expanded="true"]'),
  "second-tab": async (_page, view) => {
    const tab = view.locator('[role="tab"]').filter({ visible: true }).nth(1);
    if (!(await tab.count())) return false;
    await tab.click();
    return true;
  },
  toggle: click('[role="radio"], [role="checkbox"], [role="switch"], [aria-pressed]'),
  arrows: async (page, view) => {
    const target = await firstVisible(
      view,
      '[tabindex="0"], [role="slider"], [role="spinbutton"], [role="tab"], [role="treeitem"], [role="row"], button, a[href]',
    );
    if (!target) return false;
    await target.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    return true;
  },
  hover: async (_page, view) => {
    const target = await firstVisible(view, TRIGGER(["w-tooltip", "w-hover-card"]));
    if (!target) return false;
    await target.hover();
    return true;
  },
  "context-menu": click(TRIGGER(["w-context-menu"]), { button: "right" }),
  "open-overlay": click(TRIGGER(["w-dialog", "w-popover", "w-menu", "w-select"])),
  dismiss: click("w-toast button"),
};

for (const route of ROUTES) {
  test.describe(route, () => {
    test("initial", async ({ page }) => {
      const view = await open(page, route);
      await expect(view).toHaveScreenshot(`${route}.png`);
    });

    for (const [name, run] of Object.entries(STEPS)) {
      test(name, async ({ page }) => {
        const view = await open(page, route);
        test.skip(!(await run(page, view)), "nothing on this page for this step");
        await settle(page);
        // Whole viewport: overlays render in a portal outside the view.
        await expect(page).toHaveScreenshot(`${route}-${name}.png`);
      });
    }
  });
}
