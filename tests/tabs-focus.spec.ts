import { test, expect } from "@playwright/test";

const PAGE = "/tests/fixtures/tabs-below-fold.html";
const tab = (name: string) => `w-slot[tab][name="${name}"] > button`;

test.describe("w-tabs focus", () => {
  test("setup does not steal focus or scroll the page", async ({ page }) => {
    await page.goto(PAGE);
    // Tabs are ready once the selected tab is the roving tab stop
    await expect(page.locator(tab("tab-2"))).toHaveAttribute("tabindex", "0");
    await expect(page.locator(tab("tab-1"))).toHaveAttribute("tabindex", "-1");

    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("changing value from code does not move focus", async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator(tab("tab-2"))).toHaveAttribute("tabindex", "0");

    await page.evaluate(() => document.querySelector("w-tabs")!.setAttribute("value", "tab-3"));
    await expect(page.locator(tab("tab-3"))).toHaveAttribute("tabindex", "0");

    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("keyboard navigation still moves focus between tabs", async ({ page }) => {
    await page.goto(PAGE);
    await page.locator(tab("tab-2")).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(tab("tab-3"))).toBeFocused();
  });
});
