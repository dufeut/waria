import { test, expect, type Page } from "@playwright/test";

const HASH = "/tests/fixtures/scroll.html";
const PATH = "/tests/fixtures/scroll-path.html";
const SHOW_HIDE = "/tests/fixtures/show-hide.html";
const HEADER = 60;
const SECTIONS = ["/home", "/about", "/services", "/pricing", "/contact"];

const view = (page: Page, path: string) => page.locator(`w-view[path="${path}"]`);
const link = (page: Page, path: string) => page.locator(`w-link[href$="${path}"] a`);

/** Top of a view relative to the viewport. */
const topOf = (page: Page, path: string) =>
  view(page, path).evaluate((el) => Math.round(el.getBoundingClientRect().top));

/** Poll until a section sits just below the sticky header. */
const expectAtTop = (page: Page, path: string) =>
  expect.poll(() => topOf(page, path)).toBeGreaterThanOrEqual(HEADER - 2).then(() =>
    expect.poll(() => topOf(page, path)).toBeLessThanOrEqual(HEADER + 2)
  );

/** Wait until window.scrollY stops changing. */
const settle = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = -1;
        let stable = 0;
        const tick = () => {
          if (window.scrollY === last) stable++;
          else stable = 0;
          last = window.scrollY;
          if (stable >= 10) resolve();
          else requestAnimationFrame(tick);
        };
        tick();
      })
  );

test.describe("scroll off", () => {
  test("scroll off: only the routed view is visible", async ({ page }) => {
    await page.goto(`${SHOW_HIDE}#/about`);
    await expect(view(page, "/about")).toBeVisible();
    for (const p of SECTIONS.filter((p) => p !== "/about")) {
      await expect(view(page, p)).toBeHidden();
    }

    await link(page, "/contact").click();
    await expect(view(page, "/contact")).toBeVisible();
    await expect(view(page, "/about")).toBeHidden();
    await expect(link(page, "/contact").locator("..")).toHaveAttribute("aria-current", "page");
  });
});

