import { test, expect, type Page } from "@playwright/test";
import { readdirSync } from "node:fs";

// The fixture page loads no demo CSS, so these tests see only what waria
// itself ships: the structural `@layer waria` sheet.
const COMPONENTS = readdirSync("src/_examples/components")
  .filter((f) => f.endsWith(".html") && !f.startsWith("_"))
  .map((f) => f.replace(/\.html$/, ""));

async function mount(page: Page, name: string) {
  await page.goto(`/tests/fixtures/component.html?c=${name}`);
  await page.waitForFunction(() => window.__ready === true);
}

/** Every rule waria put into its layer, as one string. */
async function wariaCss(page: Page): Promise<string> {
  return page.evaluate(() => {
    const sheets = [
      ...document.adoptedStyleSheets,
      ...Array.from(document.querySelectorAll<HTMLStyleElement>("style[data-waria]"))
        .map((s) => s.sheet!),
    ];
    return sheets
      .flatMap((s) => Array.from(s.cssRules))
      .filter((r) => r instanceof CSSLayerBlockRule && r.name === "waria")
      .map((r) => r.cssText)
      .join("\n");
  });
}

test.describe("hidden elements stay hidden without demo CSS", () => {
  for (const name of COMPONENTS) {
    test(name, async ({ page }) => {
      await mount(page, name);
      const leaks = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>("#root [hidden]"))
          .filter((el) => el.getAttribute("hidden") !== "until-found")
          .filter((el) => getComputedStyle(el).display !== "none")
          .map((el) => el.outerHTML.slice(0, 80)),
      );
      expect(leaks).toEqual([]);
    });
  }

  test("collapsed treegrid rows are not rendered", async ({ page }) => {
    await mount(page, "treegrid");
    const rendered = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>("w-treegrid [role=row][hidden]"))
        .map((row) => row.getClientRects().length),
    );
    expect(rendered.length).toBeGreaterThan(0);
    expect(rendered.every((n) => n === 0)).toBe(true);
  });

  test("a hidden waria host or slot is not rendered", async ({ page }) => {
    await mount(page, "tabs");
    const shown = await page.evaluate(() => {
      const tags = Array.from(
        new Set(Array.from(document.querySelectorAll("*")).map((e) => e.localName)),
      );
      // Every registered w-* tag, not just the ones on this page.
      // w-view is left out: the router drives its visibility with an inline
      // display, so a bare view matching the current route shows itself.
      const all = ["w-slot", "w-tabs", "w-nav", "w-toolbar", "w-choice",
        "w-accordion", "w-range", "w-split", "w-separator", "w-avatar", ...tags]
        .filter((t, i, a) => t.startsWith("w-") && t !== "w-view" && a.indexOf(t) === i && customElements.get(t));
      return all.filter((tag) => {
        const el = document.createElement(tag);
        el.hidden = true;
        el.append(document.createElement("span"));
        document.body.append(el);
        const visible = getComputedStyle(el).display !== "none";
        el.remove();
        return visible;
      });
    });
    expect(shown).toEqual([]);
  });
});

test.describe("orientation drives the layout axis", () => {
  const cases: Array<[string, string, (host: string) => string]> = [
    ["choice", "w-choice", (h) => h],
    ["navigation", "w-nav", (h) => h],
    ["toolbar", "w-toolbar", (h) => h],
    ["tabs", "w-tabs", (h) => `${h} > w-slot[list] > *`],
  ];
  for (const [example, host, target] of cases) {
    test(host, async ({ page }) => {
      await mount(page, example);
      const directions = await page.evaluate(
        ([hostSel, targetSel]) => {
          const el = document.querySelector<HTMLElement>(hostSel)!;
          const read = () =>
            getComputedStyle(document.querySelector<HTMLElement>(targetSel)!).flexDirection;
          el.setAttribute("orientation", "horizontal");
          const h = read();
          el.setAttribute("orientation", "vertical");
          const v = read();
          return { h, v, aria: el.getAttribute("aria-orientation") };
        },
        [host, target(host)],
      );
      expect(directions.h).toBe("row");
      expect(directions.v).toBe("column");
    });
  }

  test("w-separator thickness follows orientation", async ({ page }) => {
    await mount(page, "separator");
    const size = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>("w-separator")!;
      el.setAttribute("orientation", "horizontal");
      const h = el.getBoundingClientRect().height;
      el.setAttribute("orientation", "vertical");
      const v = el.getBoundingClientRect().width;
      return { h, v };
    });
    expect(size).toEqual({ h: 1, v: 1 });
  });
});

test("waria ships no cosmetic CSS", async ({ page }) => {
  await mount(page, "avatar");
  const css = await wariaCss(page);
  expect(css.length).toBeGreaterThan(0);
  // Looks are the consumer's: no colours, fonts, spacing, radii or fades.
  // Structural custom properties (var(--w-...)) are allowed.
  const banned =
    /(?:^|[\s;{])(?:color|background(?:-color)?|font-size|border-radius|opacity|gap|padding|margin)\s*:\s*(?!var\(--w-)/m;
  const hit = css.match(new RegExp(banned.source, "gm"));
  expect(hit, `cosmetic declarations in the waria layer`).toBeNull();
});
