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


const lastEvent = (page: Page) => page.evaluate(() => window.__events.at(-1));

test.describe("router", () => {
  test("track replaces URL without hooks", async ({ page }) => {
    await page.goto(`${HASH}#/home`);
    const before = await page.evaluate(() => ({ len: history.length, hooks: window.__before }));
    await page.evaluate(() => window.Router.track("/services"));
    expect(await page.evaluate(() => location.hash)).toBe("#/services");
    expect(await page.evaluate(() => history.length)).toBe(before.len);
    expect(await page.evaluate(() => window.__before)).toBe(before.hooks);
    expect(await lastEvent(page)).toMatchObject({ to: "/services", source: "scroll" });
  });

  test("track keeps query", async ({ page }) => {
    await page.goto(`${HASH}#/home?ref=x`);
    await page.evaluate(() => window.Router.track("/about"));
    expect(await page.evaluate(() => location.hash)).toBe("#/about?ref=x");
  });

  test("navigate pushes with source", async ({ page }) => {
    await page.goto(`${HASH}#/home`);
    const b = await page.evaluate(() => ({ len: history.length, bf: window.__before, af: window.__after }));
    await page.evaluate(() => window.Router.navigate("/about"));
    expect(await page.evaluate(() => history.length)).toBe(b.len + 1);
    expect(await lastEvent(page)).toMatchObject({ to: "/about", source: "navigate" });
    expect(await page.evaluate(() => window.__before)).toBe(b.bf + 1);
    expect(await page.evaluate(() => window.__after)).toBe(b.af + 1);
  });

  test("navigate to current route re-emits in scroll mode", async ({ page }) => {
    await page.goto(`${HASH}#/home`);
    const bf = await page.evaluate(() => window.__before);
    await page.evaluate(() => {
      window.Router.navigate("/about");
      window.Router.navigate("/about");
    });
    const events = await page.evaluate(() => window.__events.filter((e) => e.to === "/about"));
    expect(events).toHaveLength(2);
    expect(await page.evaluate(() => window.__before)).toBe(bf + 1);
  });

  test("scrollRestoration manual only in scroll mode", async ({ page }) => {
    await page.goto(HASH);
    expect(await page.evaluate(() => history.scrollRestoration)).toBe("manual");
    await page.goto(SHOW_HIDE);
    expect(await page.evaluate(() => history.scrollRestoration)).toBe("auto");
  });

  test("track in path mode", async ({ page }) => {
    await page.goto(PATH);
    const len = await page.evaluate(() => history.length);
    await page.evaluate(() => window.Router.track("/about"));
    expect(await page.evaluate(() => location.pathname)).toMatch(/\/about$/);
    expect(await page.evaluate(() => history.length)).toBe(len);
  });
});
