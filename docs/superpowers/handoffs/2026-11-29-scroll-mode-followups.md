# Handoff — Router scroll mode follow-ups

**Context:** Scroll mode (`App.start({ scroll: true })`) shipped on
`feat/scroll-mode`. Spec: `docs/superpowers/specs/2026-11-29-scroll-mode-design.md`.
Plan: `docs/superpowers/plans/2026-11-29-scroll-mode.md`. The whole-branch
review's three important findings were fixed (SSR-safe import, async init
redirect, scroll-container layouts). The items below are the deferred minors,
ordered by user impact.

**Status (2026-11-30): closed.** Items 1–7 shipped in 12f4cba (released in v0.1.6),
with tests under `follow-ups` in `tests/scroll-mode.spec.ts`. Deviations: #2
also sets `role="region"`, because ARIA prohibits naming a generic element. #5
uses `data-w-scroll`, not `data-scroll`, to avoid clashing with scroll
libraries that own `data-scroll`. #6 keeps the fragment only for `track`
(replace); a push goes to a new page, so it drops the fragment. #7's axe check
is scoped to WCAG 2.1 AA tags. The product decision below is decided.

**Where things live**
- `src/components/view-scroll.ts`: scroll-to, focus, lock, scroll-spy
  (`IntersectionObserver`, `computeActive`, `scrollerOf`).
- `src/components/view.ts`: `w-view` and scroll-mode wiring (`matchView`,
  `scrollToRoute`, `scheduleInitialScroll`).
- `src/app.ts`: `Router.track()`, `updateBrowserUrl(route, replace)`, the
  route `source`.
- `src/components/navigation.ts`: `aria-current="location"` and re-clicking
  the current link.
- Tests: `tests/scroll-mode.spec.ts` with fixtures in `tests/fixtures/`. Run
  `pnpm test` (Playwright, Edge channel, Vite dev server auto-starts).

**Rules for every fix:** write a failing Playwright test first. Keep
`scroll: false` behavior unchanged, which the `scroll off` test guards. Run
the suite with `--repeat-each=3` before you commit, because scroll timing
tests can be flaky.

---

## 1. Late-rendered view never gets the deep-link jump

- **Symptom:** sections that render after the first frame (framework mount,
  lazy content) never get the deep-link jump. Landing on `#/contact` stays at
  the top.
- **Cause:** in `view.ts`, `scheduleInitialScroll()` sets
  `initialScrollScheduled` once and never resets it. Its rAF runs before the
  late view exists.
- **Fix:** track whether the initial jump actually *landed on a match*. In
  `w-view` setup, if no match has landed yet and this view matches
  `Router.getPath()`, jump to it instantly with no focus.
- **Test:** in the fixture, append the `/contact` view 200ms after load, land
  on `#/contact`, and expect contact at the top (±2px of the 60px header).

## 2. Unlabelled `w-view` gets focus with no accessible name

- **Symptom:** after a click, focus moves to the section. Without `label`
  there's no role or name, so screen readers announce nothing useful.
- **Fix (pick one):**
  - Docs only: recommend `label` in scroll mode in `view.mdx` and
    `routing.mdx`.
  - Code: in scroll mode, fall back to `aria-labelledby` pointing at the
    view's first heading (`h1`–`h6`), giving that heading an `id` if needed.
- **Test (code option):** a view with an `<h2>` and no label gets
  `aria-labelledby` pointing at the h2's id.

## 3. No hard upper bound on the lock in engines without `scrollend`

- **Symptom:** in theory, heavy jank (>150ms between scroll events) in
  browsers without `scrollend` releases the lock mid-scroll. That shows a
  transient `scroll` event, or moves a short second-to-last section to the
  last one. It couldn't be reproduced in Edge with a 250ms long task.
- **Fix:** keep the 150ms idle release. While scroll events keep arriving
  during a lock, don't release from idle until 1000ms have passed since
  `lock()`. Alternatively, release only when the target's `top` is within ±2px
  of its `scroll-margin-top`, or the scroller can't move further.
- **Test:** hard to reproduce. Stub `onscrollend` away
  (`delete window.onscrollend` before load, via `addInitScript`) and assert
  that "no flicker on long click" and "click short section keeps route" still
  pass.

## 4. Listeners and observer never torn down

- **Symptom:** the `scroll`/`scrollend` listeners (on document, capture
  phase), the `wheel`/`touchstart`/`keydown` listeners (on window) and the
  shared `IntersectionObserver` outlive the last view.
- **Fix:** in `unobserveView`, when `tracked.size === 0`, disconnect the
  observer, set it to `null`, remove all listeners and reset `listening`.
  Mirror `view.ts`'s existing route-listener teardown.
- **Test:** remove all `w-view`s, then dispatch scroll. No `w-route-change`
  fires and no errors occur. Re-add views and tracking resumes.

## 5. Focus-outline CSS ships to non-scroll apps

- **Symptom:** the `w-view:focus:not(:focus-visible){outline:none}` rule is
  unconditional. It's harmless, but it breaks "zero change when scroll is
  off".
- **Fix:** set `data-scroll` on `<html>` (or on each `w-view`) when
  `settings.scroll`, and scope the rule to `[data-scroll] w-view:focus…`.
- **Test:** on `show-hide.html`, no `data-scroll` attribute is present.

## 6. Path-mode `track` drops a real `#fragment`

- **Symptom:** in pathname mode, `replaceState` writes base + path + query
  and loses any `#fragment`. This matches existing push behavior.
- **Fix (optional):** keep `location.hash` when not in hash mode. Do the same
  in `updateBrowserUrl` for push, if desired.
- **Test:** on `scroll-path.html#frag`, after `Router.track("/about")`,
  `location.hash === "#frag"`.

## 7. Housekeeping

- (Historical: the repo has since moved to pnpm only; `package-lock.json` is gone.) `package-lock.json` was regenerated. It dropped stale `@axe-core/playwright`
  and `alpinejs` entries, which aren't in `package.json`. Playwright 1.65
  needs Node ≥ 20. If `@axe-core/playwright` was meant to be used, add it to
  `devDependencies`. It would also be a good fit for an automated a11y check
  of `scroll.html`.

---

## Product decision (not a bug)

Scroll-spy can land on a guarded section's URL without running `before`. The
spec says scroll tracking runs no guards. If a scroll page ever has
auth-gated sections, decide whether `Router.track` should consult a guard, or
whether gated content should simply not render.

**Decided (2026-11-30):** keep `Router.track` guard-free. Guarded content
must not render on a scroll page; documented in `routing.mdx` and `view.mdx`.
