import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

// Every other e2e test runs from source through the dev server; this is the
// only check that the built bundle, with API metadata stripped, still works.
const BUNDLE = "dist/waria.iife.js";

test("built IIFE bundle registers every component and keeps runtime defaults", async ({ page }) => {
  test.skip(!existsSync(BUNDLE), `${BUNDLE} not built`);

  const manifest = JSON.parse(readFileSync("custom-elements.json", "utf8"));
  const tags: string[] = manifest.modules.flatMap((m: { declarations?: { tagName?: string }[] }) =>
    (m.declarations ?? []).flatMap((d) => (d.tagName ? [d.tagName] : [])),
  );
  expect(tags.length).toBeGreaterThan(0);

  await page.goto("about:blank");
  await page.addScriptTag({ path: BUNDLE });
  await page.evaluate(() => (window as any).waria.App.start({ hash: true }));

  const missing = await page.evaluate(
    (list) => list.filter((tag) => !customElements.get(tag)),
    tags,
  );
  expect(missing).toEqual([]);

  const state = await page.evaluate(() => {
    document.body.innerHTML = `<w-dialog></w-dialog><w-slot trigger></w-slot>`;
    const dialog = document.querySelector("w-dialog") as any;
    const slot = document.querySelector("w-slot") as any;
    return { closeOnEscape: dialog.closeOnEscape, trigger: slot.trigger };
  });
  // Non-false default survives; SLOT_DESCRIPTIONS keys still become w-slot props
  expect(state).toEqual({ closeOnEscape: true, trigger: true });
});
