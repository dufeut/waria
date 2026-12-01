import { test, expect } from "@playwright/test";

test("w-avatar loads its image once", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__imgLoads = 0;
    document.addEventListener(
      "load",
      (e) => {
        if ((e.target as Element).localName === "img") (window as any).__imgLoads++;
      },
      true,
    );
  });
  await page.goto("/tests/fixtures/component.html?c=avatar");
  await page.waitForFunction(() => window.__ready === true);
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>("w-avatar > img")?.complete);
  await page.waitForTimeout(500);
  const loads = await page.evaluate(() => (window as any).__imgLoads);
  // One avatar in the example has a src; re-assigning src on load used to
  // restart the load forever (hundreds of thousands of events per second).
  expect(loads).toBe(1);
  expect(await page.evaluate(() => document.readyState)).toBe("complete");
});
