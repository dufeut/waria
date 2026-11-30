import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

/**
 * Poll until a section sits just below the sticky header *because the page
 * scrolled* (sections after the first start below the fold in scroll mode).
 */
const expectAtTop = async (page: Page, path: string) => {
  if (path !== "/home") {
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  }
  await expect.poll(() => topOf(page, path)).toBeGreaterThanOrEqual(HEADER - 2);
  await expect.poll(() => topOf(page, path)).toBeLessThanOrEqual(HEADER + 2);
};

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

/** True when the scroll jumped (no animation): once moved, it never moves again. */
const scrollIsInstant = async (page: Page) => {
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const first = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(250);
  return first === (await page.evaluate(() => window.scrollY));
};

test.describe("view", () => {
  test("all views visible", async ({ page }) => {
    await page.goto(HASH);
    for (const p of SECTIONS) await expect(view(page, p)).toBeVisible();
  });

  test("click scrolls to section below sticky header", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/about").click();
    await expectAtTop(page, "/about");
    expect(await page.evaluate(() => location.hash)).toBe("#/about");
  });

  test("deep link jumps instantly without stealing focus", async ({ page }) => {
    await page.goto(`${HASH}#/services`);
    expect(await scrollIsInstant(page)).toBe(true);
    await expectAtTop(page, "/services");
    expect(await view(page, "/services").evaluate((el) => document.activeElement === el)).toBe(false);
  });

  test("focus moves to section after click", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/services").click();
    await settle(page);
    const v = view(page, "/services");
    await expect.poll(() => v.evaluate((el) => document.activeElement === el)).toBe(true);
    await expect(v).toHaveAttribute("tabindex", "-1");
  });

  test("reduced motion scrolls instantly", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(HASH);
    await link(page, "/contact").click();
    expect(await scrollIsInstant(page)).toBe(true);
  });

  test("smooth scroll by default", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/services").click();
    expect(await scrollIsInstant(page)).toBe(false);
  });

  test("back returns to previous section", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/about").click();
    await settle(page);
    await link(page, "/services").click();
    await settle(page);
    await page.goBack();
    await expectAtTop(page, "/about");
  });

  test("clicking current section re-scrolls", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/about").click();
    await settle(page);
    await page.evaluate(() => window.scrollBy(0, 300));
    await link(page, "/about").click();
    await expectAtTop(page, "/about");
  });

  test("unknown route does nothing", async ({ page }) => {
    await page.goto(`${HASH}#/nope`);
    await page.waitForTimeout(200);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const active = await page.$$eval("w-view", (els) => els.filter((e) => (e as any).active).length);
    expect(active).toBe(0);
  });

  test("root scrolls to top", async ({ page }) => {
    await page.goto(`${HASH}#/services`);
    await expectAtTop(page, "/services");
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.evaluate(() => window.Router.navigate("/"));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  });

  test("blocked route cancels", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/about").click();
    await settle(page);
    const y = await page.evaluate(() => window.scrollY);
    expect(y).toBeGreaterThan(0);
    await link(page, "/blocked").click();
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => location.hash)).toBe("#/about");
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });
});

/**
 * The deep-link jump runs on the first animation frame after load and holds
 * the scroll-spy lock for ~150ms; a reader can't scroll before that.
 */
const afterInitialJump = (page: Page) => page.waitForTimeout(300);

/** Wheel-scroll (reader input) until a section crosses the 1/3 line. */
const wheelTo = async (page: Page, path: string) => {
  await page.mouse.move(400, 300);
  const dy = await view(page, path).evaluate(
    (el) => el.getBoundingClientRect().top - window.innerHeight / 3 + 20
  );
  await page.mouse.wheel(0, dy);
  await settle(page);
};

test.describe("scroll-spy", () => {
  test("scrolling updates URL via replace", async ({ page }) => {
    await page.goto(HASH);
    const len = await page.evaluate(() => history.length);
    await wheelTo(page, "/services");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/services");
    expect(await page.evaluate(() => history.length)).toBe(len);
    await expect(link(page, "/services").locator("..")).toHaveAttribute("aria-current", /.+/);
    expect(await lastEvent(page)).toMatchObject({ to: "/services", source: "scroll" });
  });

  test("scroll runs no guards", async ({ page }) => {
    await page.goto(HASH);
    const bf = await page.evaluate(() => window.__before);
    for (const p of ["/about", "/services", "/pricing"]) await wheelTo(page, p);
    await expect.poll(() => page.evaluate(() => location.hash)).not.toBe("");
    expect(await page.evaluate(() => window.__before)).toBe(bf);
  });

  test("no flicker on long click", async ({ page }) => {
    await page.goto(HASH);
    await page.evaluate(() => (window.__events = []));
    await link(page, "/contact").click();
    await settle(page);
    await page.waitForTimeout(300);
    const events = await page.evaluate(() => window.__events);
    expect(events).toEqual([{ from: "/", to: "/contact", source: "navigate" }]);
  });

  test("click short section keeps route", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/pricing").click();
    await settle(page);
    await page.waitForTimeout(1200);
    expect(await page.evaluate(() => location.hash)).toBe("#/pricing");
  });

  test("bottom selects last section", async ({ page }) => {
    await page.goto(`${HASH}#/home`);
    await afterInitialJump(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/contact");
  });

  test("landing does not rewrite URL", async ({ page }) => {
    await page.goto(HASH);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => location.hash)).toBe("");
    expect(await page.evaluate(() => window.__events.map((e) => e.source))).toEqual(["init"]);
  });

  test("user interrupt releases lock", async ({ page }) => {
    // Contrast with "no flicker on long click": the same click, but reader
    // input mid-scroll hands control back, so scroll-spy reports again.
    await page.goto(HASH);
    await page.mouse.move(400, 300);
    await page.evaluate(() => (window.__events = []));
    await link(page, "/contact").click();
    await page.waitForTimeout(50);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(1500);
    const sources = await page.evaluate(() => window.__events.map((e) => e.source));
    expect(sources[0]).toBe("navigate");
    expect(sources.slice(1)).toContain("scroll");
  });

  test("dynamic view is tracked", async ({ page }) => {
    await page.goto(HASH);
    await page.evaluate(() => {
      const v = document.createElement("w-view");
      v.setAttribute("path", "/extra");
      v.style.minHeight = "120vh";
      document.querySelector("main")!.append(v);
    });
    await afterInitialJump(page);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/extra");
  });

  test("path mode scroll-spy", async ({ page }) => {
    await page.goto(PATH);
    const len = await page.evaluate(() => history.length);
    await wheelTo(page, "/about");
    await expect.poll(() => page.evaluate(() => location.pathname)).toMatch(/\/about$/);
    expect(await page.evaluate(() => history.length)).toBe(len);
  });
});

test.describe("nav", () => {
  test("nav uses aria-current=location in scroll mode", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/about").click();
    await expect(link(page, "/about").locator("..")).toHaveAttribute("aria-current", "location");

    await page.goto(`${SHOW_HIDE}#/home`);
    await link(page, "/about").click();
    await expect(link(page, "/about").locator("..")).toHaveAttribute("aria-current", "page");
  });
});

test("demo page loads without errors and scrolls", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/src/_examples/scroll-demo.html");
  await link(page, "/services").click();
  await expectAtTop(page, "/services");
  expect(errors).toEqual([]);
});

test.describe("review fixes", () => {
  test("library imports without window (SSR)", async () => {
    const { build } = await import("esbuild");
    const out = await build({
      entryPoints: ["src/index.ts"],
      bundle: true,
      format: "esm",
      platform: "neutral",
      write: false,
    });
    const code = out.outputFiles[0].text;
    const url = "data:text/javascript;base64," + Buffer.from(code).toString("base64");
    await expect(import(url)).resolves.toBeTruthy();
  });

  test("async redirect on landing scrolls to target and spy keeps it", async ({ page }) => {
    await page.goto(`${HASH}?asyncRedirect#/old`);
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/services");
    await expectAtTop(page, "/services");
    await page.mouse.move(400, 300);
    await page.mouse.wheel(0, 50);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => location.hash)).toBe("#/services");
  });

  test("app-shell scroller: click short section keeps route", async ({ page }) => {
    await page.goto("/tests/fixtures/scroll-shell.html");
    await link(page, "/pricing").click();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => location.hash)).toBe("#/pricing");
    expect(await page.evaluate(() => window.__events.filter((e) => e.source === "scroll"))).toEqual([]);
  });

  test("app-shell scroller: scrolling the container updates URL", async ({ page }) => {
    await page.goto("/tests/fixtures/scroll-shell.html");
    await page.mouse.move(400, 300);
    const dy = await view(page, "/services").evaluate(
      (el) => el.getBoundingClientRect().top - window.innerHeight / 3 + 20
    );
    await page.mouse.wheel(0, dy);
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/services");
    await page.evaluate(() => document.querySelector("main")!.scrollTo(0, 0));
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/home");
  });
});

test.describe("follow-ups", () => {
  test("late-rendered view gets the deep-link jump", async ({ page }) => {
    await page.goto(`${HASH}?late#/services`);
    await expect(view(page, "/services")).toBeAttached();
    await expectAtTop(page, "/services");
    expect(await view(page, "/services").evaluate((el) => document.activeElement === el)).toBe(false);
  });

  test("unlabelled view is named by its first heading", async ({ page }) => {
    await page.goto(HASH);
    const id = await page.evaluate(() => {
      const v = document.createElement("w-view");
      v.setAttribute("path", "/nolabel");
      v.innerHTML = "<p>intro</p><h2>No label</h2>";
      document.querySelector("main")!.append(v);
      return new Promise<string | null>((r) =>
        requestAnimationFrame(() => r(v.getAttribute("aria-labelledby")))
      );
    });
    expect(id).toBeTruthy();
    expect(await page.locator(`w-view[path="/nolabel"] h2`).getAttribute("id")).toBe(id);
    await expect(view(page, "/nolabel")).toHaveAttribute("role", "region");
  });

  test("lock holds through a scroll-event stall without scrollend", async ({ page }) => {
    await page.addInitScript(() => {
      for (const o of [window, Window.prototype, Document.prototype, Element.prototype, HTMLElement.prototype]) {
        delete (o as any).onscrollend;
      }
      // Jank: swallow scroll events (before the library sees them) while stalled
      (window as any).__stall = false;
      document.addEventListener(
        "scroll",
        (e) => { if ((window as any).__stall) e.stopImmediatePropagation(); },
        { capture: true }
      );
    });
    await page.goto(HASH);
    expect(await page.evaluate(() => "onscrollend" in window)).toBe(false);
    await page.evaluate(() => (window.__events = []));
    await link(page, "/contact").click();
    await page.waitForTimeout(60);
    await page.evaluate(() => {
      (window as any).__stall = true;
      setTimeout(() => ((window as any).__stall = false), 300);
    });
    await settle(page);
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => window.__events)).toEqual([
      { from: "/", to: "/contact", source: "navigate" },
    ]);
  });

  test("listeners are torn down with the last view and resume when re-added", async ({ page }) => {
    await page.addInitScript(() => {
      const live = new Map<string, number>();
      const key = (t: EventTarget, type: string, o?: boolean | AddEventListenerOptions) =>
        `${t === window ? "window" : t === document ? "document" : "other"}|${type}|${
          typeof o === "boolean" ? o : !!o?.capture
        }`;
      const add = EventTarget.prototype.addEventListener;
      const remove = EventTarget.prototype.removeEventListener;
      EventTarget.prototype.addEventListener = function (type: string, l: any, o?: any) {
        const k = key(this, type, o);
        live.set(k, (live.get(k) ?? 0) + 1);
        return add.call(this, type, l, o);
      };
      EventTarget.prototype.removeEventListener = function (type: string, l: any, o?: any) {
        const k = key(this, type, o);
        live.set(k, (live.get(k) ?? 0) - 1);
        return remove.call(this, type, l, o);
      };
      (window as any).__live = (k: string) => live.get(k) ?? 0;
    });
    await page.goto(HASH);
    const counts = () =>
      page.evaluate(() =>
        ["document|scroll|true", "document|scrollend|true", "window|wheel|false", "window|touchstart|false"].map(
          (k) => (window as any).__live(k)
        )
      );
    expect((await counts()).every((n) => n > 0)).toBe(true);

    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.evaluate(() => {
      const main = document.querySelector("main")!;
      (window as any).__views = Array.from(main.children);
      main.replaceChildren();
    });
    expect(await counts()).toEqual([0, 0, 0, 0]);

    await page.evaluate(() => {
      window.__events = [];
      window.scrollTo(0, 500);
    });
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.__events)).toEqual([]);

    await page.evaluate(() => {
      window.scrollTo(0, 0);
      document.querySelector("main")!.append(...(window as any).__views);
    });
    await afterInitialJump(page);
    await wheelTo(page, "/services");
    await expect.poll(() => page.evaluate(() => location.hash)).toBe("#/services");
    expect(errors).toEqual([]);
  });

  test("focus CSS is scoped to scroll mode", async ({ page }) => {
    await page.goto(SHOW_HIDE);
    await expect(page.locator("html")).not.toHaveAttribute("data-w-scroll");
    await page.goto(HASH);
    await expect(page.locator("html")).toHaveAttribute("data-w-scroll", "");
  });

  test("path-mode track keeps the #fragment", async ({ page }) => {
    await page.goto(`${PATH}#frag`);
    await page.evaluate(() => window.Router.track("/about"));
    expect(await page.evaluate(() => location.pathname)).toMatch(/\/about$/);
    expect(await page.evaluate(() => location.hash)).toBe("#frag");
  });

  test("scroll page has no axe violations after a click", async ({ page }) => {
    await page.goto(HASH);
    await link(page, "/services").click();
    await settle(page);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(", ")}`)).toEqual([]);
  });
});
