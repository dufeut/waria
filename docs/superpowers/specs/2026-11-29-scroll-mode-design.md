# Router scroll mode — design

## Intent

Support long single-page websites: all sections stacked on one page, nav links
smooth-scroll to a section, and the URL + nav highlight follow the reader as
they scroll. The whole site is one scrolling page (no mixing with show/hide
routes).

## Goals

- `App.start({ scroll: true })` turns it on globally; works with `hash: true`
  and pathname mode.
- Same markup as today: `w-nav` + `w-link` + `w-view path="..."`.
- Back/forward, deep links (`/#/contact`), guards, `aria-current` keep working.

## Non-goals

- Mixing scroll and show/hide views on one site.
- Making plain `<a href="#section">` anchors work in hash mode.

## Anti-goals

- Jittery highlight / URL flicker during a click-triggered smooth scroll.
- Back button filling up with every section the reader scrolled past.
- Breaking existing apps: off by default, zero behavior change when `scroll`
  is false.

## Approaches

- **A. Global `scroll: true` router option (chosen).** Reuses `w-view`/`w-nav`;
  branch inside `view.ts` and `app.ts`. Smallest surface, one flag.
- B. New `w-section` component. Clean separation but duplicates `w-view`,
  needs markup changes and `w-nav` support.
- C. Per-container `<w-views mode="scroll">`. Allows mixing; most work, not
  needed.

## Design

**`app.ts` (Router)**
- New setting `scroll: boolean` (default `false`).
- `updateBrowserUrl(route, { replace })`: replace uses `history.replaceState`
  in both modes (hash mode writes `"#" + route`; `replaceState` does not fire
  `hashchange`, so no double-handling).
- New `Router.track(path)`: used by the scroll tracker. Updates `currentRoute`,
  replaces the URL, emits `w-route-change` with `detail.source = "scroll"`.
  Runs **no** `before`/`after` hooks.
- `navigate()` in scroll mode: if the target equals the current route, still
  emit so the view re-scrolls to its section top (today it early-returns).

**`view.ts` (w-view)**
- Scroll mode: never hide (`hidden`/`display:none` skipped, including the
  `active` attribute mutation handler). `active` / `view-change` still mark the
  current section.
- On route change with `source !== "scroll"`: scroll the matching view into
  view, then move focus to it (`tabindex="-1"`, `focus({ preventScroll: true })`)
  so keyboard/screen-reader users land in the section.
- One shared tracker (`IntersectionObserver`) watching all registered views;
  views `observe` on setup and `unobserve` on cleanup.

## Edge cases (decided)

1. **Feedback loop.** A click-triggered scroll sets a "scrolling" lock; the
   tracker ignores intersections until `scrollend` fires (fallback: 1s timeout
   for browsers without `scrollend`). User wheel/touch/key input during the
   scroll releases the lock early so the tracker takes over.
2. **Guards.** Clicks, `navigate()`, back/forward and first load run
   `before`/`after` as today. Scroll tracking runs neither. If `before`
   cancels a click, nothing scrolls.
3. **History.** Clicks push an entry; scroll tracking replaces. Back/forward
   triggers `hashchange`/`popstate` → existing handler → view scrolls there.
4. **First load / reload.** `history.scrollRestoration = "manual"`. After the
   initial route resolves, wait one animation frame and jump (no smooth
   animation) to the matching section.
5. **Which section is active.** The section crossing a line at 1/3 from the
   top of the viewport (`rootMargin: "-33% 0px -66% 0px"`). When scrolled to
   the very bottom, the last section wins (short final sections never reach
   the line). Above the first section → first section.
6. **Sticky headers.** `scrollIntoView` honors CSS `scroll-margin-top`; docs
   tell users to set it on `w-view`. No JS offset option.
7. **Reduced motion.** `prefers-reduced-motion: reduce` → instant scroll.
8. **Root `/` with no matching view.** Scroll to top; first section active.
9. **Unknown route.** No scroll, nothing marked active.
10. **Query strings.** Scroll tracking keeps the current query string and only
    swaps the path.
11. **Path normalization.** Reuse view.ts's existing matching (case-insensitive,
    hyphen-insensitive) so tracker and router agree.
12. **No URL rewrite on landing.** `IntersectionObserver` fires once on
    `observe()`; that initial callback is ignored. Only reader-driven scrolling
    updates the URL, so landing on `/` keeps `/`.
13. **Programmatic scroll end.** When a click-scroll ends, the tracker does not
    recompute — the clicked route stays even if that section can't reach the
    1/3 line (e.g. a short second-to-last section). The next reader scroll
    takes over.
14. **`aria-current`.** In scroll mode `w-nav` sets `aria-current="location"`
    (WAI-ARIA: current location within a context) instead of `"page"`.
15. **Event source.** `w-route-change` detail gains
    `source: "init" | "navigate" | "browser" | "scroll"` (additive, existing
    listeners unaffected).

## Standards followed

- WAI-ARIA 1.2 `aria-current` values; WCAG 2.4.3 focus order (focus moves to
  the target section, `preventScroll` so focus doesn't fight the scroll);
  WCAG 2.3.3 / `prefers-reduced-motion`.
- `IntersectionObserver` for scroll-spy (same approach as Bootstrap 5
  ScrollSpy), passive input listeners, `scrollend` with timeout fallback.
- `history.pushState` for user navigation, `replaceState` for scroll spy;
  `history.scrollRestoration = "manual"` only in scroll mode.
- CSS `scroll-margin-top` for fixed-header offset (no JS offsets).

## Verification

The repo already has `playwright.config.ts` (Edge channel, Vite dev server,
`tests/` dir) but no tests or `@playwright/test` dependency. Add the dev
dependency and Playwright tests in `tests/` covering each edge case above, in
both `hash: true` and pathname mode, plus a regression test that `scroll` off
still shows one view at a time. Also add `src/_examples/components/scroll.html`
as a human-viewable demo.

## Docs

- `docs/docs/navigation/routing.mdx`: "Scroll Mode" section + config row.
- `docs/docs/navigation/view.mdx`: scroll-mode behavior, `scroll-margin-top` tip.

## Left to the builder

Internal naming, exact lock/timer plumbing, where the shared tracker lives.
