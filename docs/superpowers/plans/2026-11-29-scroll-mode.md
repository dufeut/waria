# Router Scroll Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an opt-in `App.start({ scroll: true })` mode where all `w-view`s stay visible on one long page, nav clicks smooth-scroll to sections, and the URL + nav highlight follow the reader's scroll.

**Architecture:** `Router` (src/app.ts) gains a `scroll` setting, a `source` on route-change events, a replace-URL path and `Router.track()`. `w-view` skips hiding in scroll mode and delegates scrolling to a new focused module `src/components/view-scroll.ts` (scroll-to, focus, lock, IntersectionObserver scroll-spy). `w-nav` switches `aria-current` to `"location"` in scroll mode.

**Tech Stack:** TypeScript 5.9, Vite 7, custom elements via `defineComponent`, Playwright (`@playwright/test`, Edge channel per existing `playwright.config.ts`).

**Spec:** `docs/superpowers/specs/2026-11-29-scroll-mode-design.md`

## Global Constraints

- `scroll` defaults to `false`; with it off, behavior is byte-for-byte today's (views hide, `pushState`/`location.hash`, `aria-current="page"`).
- Scroll-spy runs no `before`/`after` hooks and always uses `history.replaceState`.
- Active line: `rootMargin: "-33% 0px -66% 0px"`; bottom of page → last view.
- `scrollend` lock fallback timeout: `1000` ms.
- `prefers-reduced-motion: reduce` → `behavior: "auto"`; first load always `"auto"`.
- `history.scrollRestoration = "manual"` only when `scroll` is true.
- `w-route-change` detail: `{ from, to, source }`, `source: "init" | "navigate" | "browser" | "scroll"`.
- No new runtime dependencies. Only dev dependency added: `@playwright/test`.
- Work on branch `feat/scroll-mode`, not `main`.

## Review Focus

1. **Programmatic scroll + IO race** — during a click from first to last section, no intermediate `source: "scroll"` route event may fire. (Task 4 `no flicker` test.)
2. **Short final / second-to-last sections** — clicking them keeps the clicked route after scroll ends. (Task 4 `click short section keeps route` test.)
3. **Hash mode `replaceState` not firing `hashchange`** — scroll-spy must not trigger `handleBrowserNavigation` (which would run guards). (Task 4 guard-count test.)
4. **Scroll off regression** — existing apps unchanged. (Task 1 regression test.)
5. **Views added after start** — a `w-view` appended later is tracked and scrollable. (Task 4 `dynamic view` test.)

---

### Task 1: Test harness + regression baseline

**Files:**
- Modify: `package.json` (devDependency `@playwright/test`, script `"test": "playwright test"`)
- Create: `tests/fixtures/scroll.html`, `tests/fixtures/scroll-path.html`, `tests/fixtures/show-hide.html`, `tests/fixtures/fixture.ts`
- Create: `tests/scroll-mode.spec.ts`
- Modify: `.gitignore` (add `test-results/`, `playwright-report/`) — create if missing

**Interfaces:**
- Produces: fixture pages served by Vite at `/tests/fixtures/*.html`. `fixture.ts` exports `start(opts: { hash: boolean; scroll: boolean; base?: string })`, which calls `App.start` with a `before` hook that increments `window.__before` and cancels when `to.path === "/blocked"`, an `after` hook that increments `window.__after`, and pushes every `w-route-change` detail into `window.__events: {from,to,source}[]`. Also sets `window.Router = Router`.
- Fixture markup (scroll.html / scroll-path.html): sticky `<header>` 60px tall containing `w-nav` with `w-link`s to `/home`, `/about`, `/services`, `/pricing`, `/contact`, `/blocked`; five `w-view`s with those paths, each `min-height: 120vh` except `/pricing` and `/contact` at `30vh`; CSS `w-view { scroll-margin-top: 60px }`.
- `show-hide.html`: same views, `scroll: false`, `hash: true`.

- [ ] **Step 1:** `git checkout -b feat/scroll-mode`; `npm i -D @playwright/test`.
- [ ] **Step 2: Write regression test** `scroll off: only the routed view is visible` — goto `/tests/fixtures/show-hide.html#/about`; expect `w-view[path="/about"]` visible, the other four `hidden`; click Contact link → only contact visible; `aria-current="page"` on Contact.
- [ ] **Step 3:** Run `npx playwright test -g "scroll off"` → PASS (baseline, no product change).
- [ ] **Step 4:** Commit `test: add playwright harness and show-hide regression test` (include spec + plan docs).

### Task 2: Router — scroll setting, event source, replace + track

**Files:**
- Modify: `src/app.ts`
- Test: `tests/scroll-mode.spec.ts`

**Interfaces:**
- Produces:
  - `RouterConfig.scroll?: boolean`; `Router.settings.scroll: boolean` (default `false`).
  - `export type RouteSource = "init" | "navigate" | "browser" | "scroll"`; exported from `src/index.ts`.
  - `emitRouteChange(from, to, source: RouteSource)` — all existing call sites pass the right source (initListeners → `"init"`, setRoute → `"navigate"`, handleBrowserNavigation → `"browser"`).
  - `updateBrowserUrl(route: string, replace = false)` — replace uses `history.replaceState(history.state, "", url)` where url is `"#" + route` in hash mode or `base + path + query` in path mode.
  - `static track(path: string): void` — no-op unless `settings.scroll`; builds `normalizePath(path) + extractQueryString(currentRoute)`; if equal to `currentRoute` return; else set `currentRoute`, replace URL, emit with `"scroll"`. No hooks.
  - `setRoute` in scroll mode: when target equals `currentRoute`, emit `(cur, cur, "navigate")` without hooks instead of returning.
  - `config()` sets `history.scrollRestoration = "manual"` when `scroll` is true.

- [ ] **Step 1: Write failing tests** (scroll.html, hash mode):
  - `track replaces URL without hooks`: `history.length` before == after `Router.track("/services")`; `location.hash === "#/services"`; `__before` unchanged; last event `{to:"/services", source:"scroll"}`.
  - `track keeps query`: goto `#/home?ref=x`; `Router.track("/about")` → `location.hash === "#/about?ref=x"`.
  - `navigate pushes with source`: `Router.navigate("/about")` → `history.length` +1, last event source `"navigate"`, `__before`/`__after` +1.
  - `navigate to current route re-emits in scroll mode`: navigate `/about` twice → two events with `to:"/about"`; `__before` incremented once.
  - `scrollRestoration manual`: `history.scrollRestoration === "manual"`; on show-hide.html it is `"auto"`.
  - scroll-path.html: `track in path mode`: `Router.track("/about")` → `location.pathname` ends with `/about`, `history.length` unchanged.
- [ ] **Step 2:** `npx playwright test -g "track|navigate|scrollRestoration"` → FAIL (`Router.track is not a function`).
- [ ] **Step 3:** Implement the Interfaces above in `src/app.ts`.
- [ ] **Step 4:** Rerun → PASS; rerun `-g "scroll off"` → PASS; `npx tsc --noEmit` → no errors.
- [ ] **Step 5:** Commit `feat(router): add scroll setting, route source, and track()`.

### Task 3: w-view — stay visible, scroll to target, focus

**Files:**
- Create: `src/components/view-scroll.ts`
- Modify: `src/components/view.ts`
- Test: `tests/scroll-mode.spec.ts`

**Interfaces:**
- Consumes: `Router.settings.scroll`, `ROUTE_CHANGE_EVENT` detail `source` (Task 2).
- Produces (`view-scroll.ts`):
  - `scrollToView(view: HTMLElement | null, opts: { instant: boolean }): void` — `null` → `window.scrollTo({ top: 0, behavior })`; else `view.scrollIntoView({ block: "start", behavior })`. `behavior` is `"auto"` if `instant` or reduced motion (`matchMedia("(prefers-reduced-motion: reduce)")`), else `"smooth"`. Then focuses the view: set `tabindex="-1"` if no tabindex, `focus({ preventScroll: true })`. Skips focus when `instant` from init (don't steal focus on page load).
  - Styles added to w-view in scroll mode: `w-view:focus:not(:focus-visible) { outline: none; }`.
- `view.ts` changes: `updateViewVisibility` in scroll mode sets `active` and dispatches `view-change` but never touches `hidden`/`display`; `active` mutation handler likewise skips hiding. Global route handler in scroll mode, when `source !== "scroll"`: finds matching view (existing `normalizePath` match) and calls `scrollToView(match, { instant: source === "init" })`; route `/` with no match → `scrollToView(null, …)`; unknown route with no match and not `/` → no scroll. On `"init"`, defer one `requestAnimationFrame`.
- Export `normalizePath` matching helper from view.ts as `matchView(path: string): ViewElement | null` for Task 4.

- [ ] **Step 1: Write failing tests** (scroll.html):
  - `all views visible`: all five `w-view` visible.
  - `click scrolls to section below sticky header`: click About; poll until `about.getBoundingClientRect().top` is within ±2 of `60`; `location.hash === "#/about"`.
  - `deep link jumps instantly`: goto `#/services`; within 1 frame after load, services top ≈ 60; `document.activeElement` is not the view.
  - `focus moves to section after click`: click Services, after scroll `document.activeElement === services view`, `tabindex="-1"`.
  - `reduced motion scrolls instantly`: `page.emulateMedia({ reducedMotion: "reduce" })`; click Contact; in the same `evaluate` turn after click (via `requestAnimationFrame`), scrollY is final (no further change after 300ms).
  - `back returns to previous section`: click About, click Services, `page.goBack()` → about top ≈ 60.
  - `clicking current section re-scrolls`: click About, `window.scrollBy(0, 300)`, click About → about top ≈ 60.
  - `unknown route does nothing`: goto `#/nope` → `scrollY === 0`, no view has `active`.
  - `root scrolls to top`: scroll down, `Router.navigate("/")` → scrollY 0.
  - `blocked route cancels`: scroll to About, click Blocked → URL and scroll unchanged.
- [ ] **Step 2:** Run → FAIL (views hidden).
- [ ] **Step 3:** Implement `view-scroll.ts` and the `view.ts` changes.
- [ ] **Step 4:** Rerun Task 1–3 tests → PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat(view): scroll mode keeps views visible and scrolls to target`.

### Task 4: Scroll-spy tracker with lock

**Files:**
- Modify: `src/components/view-scroll.ts`, `src/components/view.ts`
- Test: `tests/scroll-mode.spec.ts`

**Interfaces:**
- Consumes: `Router.track` (Task 2), `scrollToView`, `matchView` (Task 3).
- Produces (`view-scroll.ts`):
  - `observeView(view: HTMLElement): void` / `unobserveView(view: HTMLElement): void` — called from w-view setup/cleanup in scroll mode; lazily create one shared `IntersectionObserver` (rootMargin above, threshold `0`). Ignore each element's first callback (initial observe notification).
  - `computeActive(views: HTMLElement[]): HTMLElement | null` — if `innerHeight + scrollY >= scrollHeight - 2` return last view (DOM order); else the view whose rect spans `innerHeight / 3`; if above all, first view.
  - Lock: `scrollToView` sets `locked = true` when behavior is smooth; released on `scrollend` (once, `{ once: true }`) or after 1000 ms, whichever first; also released by passive `wheel`, `touchstart`, and `keydown` (PageUp, PageDown, ArrowUp, ArrowDown, Home, End, Space). The release triggered by scrollend/timeout does **not** recompute; release by user input does nothing extra (next IO/scroll event recomputes).
  - Recompute triggers when not locked: IO callback, and `scrollend` on window (fallback: `scroll` debounced 100 ms when `"onscrollend" in window` is false). Recompute → `computeActive` → `Router.track(view.path)`.

- [ ] **Step 1: Write failing tests** (scroll.html unless noted):
  - `scrolling updates URL via replace`: `const len = history.length`; `mouse.wheel` down until services in view → hash `#/services`, `history.length === len`, Services link `aria-current` set, last event source `"scroll"`.
  - `scroll runs no guards`: record `__before`; wheel through all sections; `__before` unchanged.
  - `no flicker on long click`: clear `__events`; click Contact from top; after scroll settles, `__events` has exactly one entry `{to:"/contact", source:"navigate"}`.
  - `click short section keeps route`: click Pricing (30vh, second-to-last); after settle wait 1200ms; hash still `#/pricing`.
  - `bottom selects last section`: `window.scrollTo(0, document.body.scrollHeight)` → hash `#/contact`.
  - `landing does not rewrite URL`: goto fixture with no hash → after 500ms hash is `""` or `"#/"`, `__events` only the init event.
  - `user interrupt releases lock`: click Contact, immediately `mouse.wheel(0, -2000)` → within 2s hash reflects the section at the 1/3 line, not `/contact`.
  - `dynamic view is tracked`: append `<w-view path="/extra" style="min-height:120vh">` at end, scroll to bottom → hash `#/extra`.
  - scroll-path.html: `path mode scroll-spy`: wheel to About → pathname ends `/about`, `history.length` unchanged.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement tracker, lock, recompute; wire `observeView`/`unobserveView` in `view.ts`.
- [ ] **Step 4:** Rerun the full suite 3× (`npx playwright test --repeat-each=3`) → all PASS (flake check); `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat(view): add IntersectionObserver scroll-spy with click lock`.

### Task 5: w-nav `aria-current="location"` in scroll mode

**Files:**
- Modify: `src/components/navigation.ts:96-108` (`updateAriaCurrent`)
- Test: `tests/scroll-mode.spec.ts`

**Interfaces:**
- Consumes: `Router.settings.scroll`.

- [ ] **Step 1: Write failing test** `nav uses aria-current=location in scroll mode`: scroll.html click About → link has `aria-current="location"`; show-hide.html → `"page"` (regression already covered, assert value explicitly).
- [ ] **Step 2:** Run → FAIL (`"page"`).
- [ ] **Step 3:** Set value to `Router.settings.scroll ? "location" : "page"`.
- [ ] **Step 4:** Full suite → PASS.
- [ ] **Step 5:** Commit `feat(nav): use aria-current=location in scroll mode`.

### Task 6: Docs, demo page, build

**Files:**
- Modify: `docs/docs/navigation/routing.mdx` — add "### Scroll Mode (single long page)" under Routing Modes with `App.start({ hash: true, scroll: true })`, behaviors (click scrolls, scroll updates URL via replace, guards on clicks only, reduced motion, `scroll-margin-top` tip); add `scroll` row to Configuration table (`boolean`, `false`, "Single long page: views stay visible, nav scrolls"); document `source` in event detail.
- Modify: `docs/docs/navigation/view.mdx` — "Scroll mode" note: views never hide, `active`/`view-change` mark the current section, set `scroll-margin-top` for sticky headers.
- Modify: `docs/docs/navigation/nav.mdx` — note `aria-current="location"` in scroll mode.
- Create: `src/_examples/components/scroll.html` — demo mirroring the fixture (follow existing example file structure).

- [ ] **Step 1:** Write docs and demo.
- [ ] **Step 2:** `npm run build` → succeeds with no TS errors; `npx playwright test` → all PASS.
- [ ] **Step 3:** Commit `docs: document router scroll mode`.
