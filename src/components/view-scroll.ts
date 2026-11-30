/**
 * Scroll-mode helpers for <w-view>: scrolling to a section and moving focus.
 * Only used when Router.settings.scroll is true.
 */

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Scroll a view to the top of the viewport (honors CSS scroll-margin-top),
 * or to the page top when view is null.
 * - instant: jump without animation (first load). Reduced motion also jumps.
 * - focus: move focus into the section (WCAG 2.4.3) without re-scrolling.
 */
export function scrollToView(
  view: HTMLElement | null,
  opts: { instant: boolean; focus: boolean }
): void {
  const behavior: ScrollBehavior =
    opts.instant || prefersReducedMotion() ? "auto" : "smooth";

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
