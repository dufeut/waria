/**
 * Scroll-mode helpers for <w-view>: scrolling to a section, moving focus,
 * and scroll-spy (URL + nav follow the reader's scroll).
 * Only used when Router.settings.scroll is true.
 */
import { Router } from "../app";

type ViewLike = HTMLElement & { path?: string };

// ─── Scroll-to ───────────────────────────────────────────────────────────────

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll a view to the top of the viewport (honors CSS scroll-margin-top),
 * or to the page top when view is null.
 * - instant: jump without animation (first load). Reduced motion also jumps.
 * - focus: move focus into the section (WCAG 2.4.3) without re-scrolling.
 * Scroll-spy is locked until this programmatic scroll ends.
 */
export function scrollToView(
  view: HTMLElement | null,
  opts: { instant: boolean; focus: boolean }
): void {
  const behavior: ScrollBehavior =
    opts.instant || prefersReducedMotion() ? "auto" : "smooth";

  lock(view);

  if (!view) {
    window.scrollTo({ top: 0, behavior });
    return;
  }

  view.scrollIntoView({ block: "start", behavior });

  if (opts.focus) {
    if (!view.hasAttribute("tabindex")) view.setAttribute("tabindex", "-1");
    view.focus({ preventScroll: true });
  }
}

// ─── Lock: ignore scroll-spy while a programmatic scroll runs ────────────────

/** No scroll event for this long = the programmatic scroll is over. */
const IDLE_MS = 150;
/**
 * Without scrollend, idle can also mean jank (scroll events stalled). Until
 * this long after lock(), idle releases only once the target is reached.
 */
const MAX_LOCK_MS = 1000;
// Feature-detected lazily (in ensureListeners) so importing the library
// never touches `window` (SSR / prerender safe).
let hasScrollEnd = false;

let locked = false;
let lockedAt = 0;
let lockTarget: HTMLElement | null = null;
let releasedAt = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * The programmatic scroll can't go further: the target sits at its
 * scroll-margin-top (±2px), or the scroller hit the edge it was moving to.
 */
const reachedTarget = (): boolean => {
  const s = lockTarget ? scrollerOf(lockTarget) : document.scrollingElement ?? document.documentElement;
  if (!lockTarget) return s.scrollTop <= 2;
  const root = document.scrollingElement ?? document.documentElement;
  const top = s === root ? 0 : s.getBoundingClientRect().top;
  const margin = parseFloat(getComputedStyle(lockTarget).scrollMarginTop) || 0;
  const delta = lockTarget.getBoundingClientRect().top - top - margin;
  if (Math.abs(delta) <= 2) return true;
  if (delta > 0) return s.scrollTop + s.clientHeight >= s.scrollHeight - 2;
  return s.scrollTop <= 2;
};

const onIdle = (): void => {
  if (!hasScrollEnd && performance.now() - lockedAt < MAX_LOCK_MS && !reachedTarget()) {
    armIdle();
    return;
  }
  unlock();
};

const armIdle = (): void => {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(onIdle, IDLE_MS);
};

function lock(target: HTMLElement | null): void {
  ensureListeners();
  locked = true;
  lockedAt = performance.now();
  lockTarget = target;
  // Covers "already at target" (no scroll, so no scrollend) and browsers
  // without scrollend; each scroll event pushes the deadline back.
  armIdle();
}

function unlock(): void {
  if (!locked) return;
  locked = false;
  lockTarget = null;
  clearTimeout(idleTimer);
  // Intersection entries computed during the scroll may arrive after this;
  // they must not override the clicked route.
  releasedAt = performance.now();
}

// Reader input during a programmatic scroll hands control back to them.
const SCROLL_KEYS = new Set([
  "PageUp",
  "PageDown",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
  " ",
]);

const onUserInput = (e: Event): void => {
  if (!locked) return;
  if (e instanceof KeyboardEvent) {
    if (!SCROLL_KEYS.has(e.key)) return;
    // Arrow/Home/End inside a nav move focus between items, not the page
    if ((e.target as Element | null)?.closest?.("w-nav")) return;
  }
  locked = false;
  lockTarget = null;
  clearTimeout(idleTimer);
};

// ─── Scroll-spy ──────────────────────────────────────────────────────────────

const tracked = new Set<ViewLike>();
const seen = new WeakSet<Element>();
let observer: IntersectionObserver | null = null;
let fallbackTimer: ReturnType<typeof setTimeout> | undefined;

const pathOf = (view: ViewLike): string =>
  view.path ?? view.getAttribute("path") ?? "";

const inDomOrder = (): ViewLike[] =>
  Array.from(tracked).sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  );

/**
 * The element that scrolls the sections: the nearest scrollable ancestor
 * (app-shell layouts with a scrolling <main>), else the document.
 */
const scrollerOf = (el: HTMLElement): Element => {
  const root = document.scrollingElement ?? document.documentElement;
  for (let p = el.parentElement; p && p !== document.body && p !== root; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll" || o === "overlay") && p.scrollHeight > p.clientHeight) {
      return p;
    }
  }
  return root;
};

/**
 * The section the reader is on: at the very bottom of the page, the last
 * one (short final sections never reach the line); otherwise the one
 * spanning the line 1/3 down the viewport; above all sections, the first.
 */
export function computeActive(views: HTMLElement[]): HTMLElement | null {
  if (views.length === 0) return null;
  const s = scrollerOf(views[0]);
  const scrollable = s.scrollHeight > s.clientHeight + 2;
  if (scrollable && s.scrollTop + s.clientHeight >= s.scrollHeight - 2) {
    return views[views.length - 1];
  }
  const line = window.innerHeight / 3;
  for (const view of views) {
    const r = view.getBoundingClientRect();
    if (r.top <= line && r.bottom > line) return view;
  }
  return views[0].getBoundingClientRect().top > line ? views[0] : null;
}

const recompute = (): void => {
  if (locked) return;
  const active = computeActive(inDomOrder()) as ViewLike | null;
  if (active) Router.track(pathOf(active));
};

const onIntersect = (entries: IntersectionObserverEntry[]): void => {
  let relevant = false;
  for (const entry of entries) {
    // IntersectionObserver reports every element once on observe(); that is
    // page layout, not the reader scrolling — don't rewrite the landing URL.
    if (!seen.has(entry.target)) {
      seen.add(entry.target);
      continue;
    }
    if (entry.time <= releasedAt) continue;
    relevant = true;
  }
  if (relevant) recompute();
};

const onScrollEnd = (): void => {
  if (locked) {
    // End of our own scroll: keep the clicked route (no recompute)
    unlock();
    return;
  }
  recompute();
};

const onScroll = (): void => {
  if (locked) {
    armIdle();
    return;
  }
  if (!hasScrollEnd) {
    clearTimeout(fallbackTimer);
    fallbackTimer = setTimeout(onScrollEnd, 100);
  }
};

const passive = { passive: true } as const;
// Capture on document: element scroll events don't bubble, so this catches
// both the page scrolling and a scrolling container (app-shell layouts).
const captured = { passive: true, capture: true } as const;

let listening = false;
function ensureListeners(): void {
  if (listening) return;
  listening = true;
  hasScrollEnd = "onscrollend" in window;
  document.addEventListener("scroll", onScroll, captured);
  if (hasScrollEnd) document.addEventListener("scrollend", onScrollEnd, captured);
  window.addEventListener("wheel", onUserInput, passive);
  window.addEventListener("touchstart", onUserInput, passive);
  window.addEventListener("keydown", onUserInput, passive);
}

/** Last view gone: drop listeners, observer and any pending lock/timers. */
function teardown(): void {
  observer?.disconnect();
  observer = null;
  clearTimeout(idleTimer);
  clearTimeout(fallbackTimer);
  locked = false;
  lockTarget = null;
  if (!listening) return;
  listening = false;
  document.removeEventListener("scroll", onScroll, captured);
  if (hasScrollEnd) document.removeEventListener("scrollend", onScrollEnd, captured);
  window.removeEventListener("wheel", onUserInput);
  window.removeEventListener("touchstart", onUserInput);
  window.removeEventListener("keydown", onUserInput);
}

/** Start tracking a view for scroll-spy. */
export function observeView(view: HTMLElement): void {
  ensureListeners();
  observer ??= new IntersectionObserver(onIntersect, {
    rootMargin: "-33% 0px -66% 0px",
    threshold: 0,
  });
  tracked.add(view);
  observer.observe(view);
}

/** Stop tracking a view (on disconnect). */
export function unobserveView(view: HTMLElement): void {
  tracked.delete(view);
  observer?.unobserve(view);
  seen.delete(view);
  if (tracked.size === 0) teardown();
}
