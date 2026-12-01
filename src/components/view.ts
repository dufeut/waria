import { common, defineComponent, event, prop } from "../factory";
import { Router, ROUTE_CHANGE_EVENT, type RouteSource } from "../app";
import { scrollToView, observeView, unobserveView } from "./view-scroll";

interface ViewElement extends HTMLElement {
  path: string;
  label: string;
  mode: "hash" | "path";
  hash: boolean;
  base: string;
  active: boolean;
}

// Track all view instances for efficient updates
const VIEWS = new Set<ViewElement>();

// Normalize path for comparison (lowercase, remove trailing slashes, hyphens)
const normalizePath = (path: string): string => {
  return path
    .toLowerCase()
    .replace(/^[#/]+/, "") // Remove leading # or /
    .replace(/\/+$/, "") // Remove trailing slashes
    .replace(/-/g, ""); // Remove hyphens for flexible matching
};

/** First registered view (DOM order) whose path matches, or null. */
export const matchView = (path: string): ViewElement | null => {
  const target = normalizePath(path);
  const matches = Array.from(VIEWS).filter(
    (v) => normalizePath(v.path) === target
  );
  if (matches.length === 0) return null;
  return matches.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1
  )[0];
};

// Scroll mode: scroll to the route's section ("/" with no view = page top;
// any other unknown route = no scroll).
// Returns whether it landed (scrolled to a section or the page top).
const scrollToRoute = (path: string, instant: boolean): boolean => {
  const match = matchView(path);
  if (match) {
    if (!instant) nameFromHeading(match);
    scrollToView(match, { instant, focus: !instant });
    return true;
  }
  if (normalizePath(path) === "") {
    scrollToView(null, { instant, focus: false });
    return true;
  }
  return false;
};

// Scroll mode: an unlabelled view receives focus, so give it a name from its
// first heading (WCAG 4.1.2). An explicit `label` always wins.
let headingIds = 0;
const nameFromHeading = (view: ViewElement): void => {
  if (!Router.settings.scroll || view.label) return;
  const heading = view.querySelector<HTMLElement>("h1, h2, h3, h4, h5, h6");
  if (!heading) return;
  if (!heading.id) heading.id = `w-view-heading-${++headingIds}`;
  view.setAttribute("role", "region");
  view.setAttribute("aria-labelledby", heading.id);
};

// First load in scroll mode: once all views are registered, jump (no
// animation, no focus steal) to the URL's section.
let initialScrollScheduled = false;
// Until the first jump lands, a view rendered later (framework mount, lazy
// content) that matches the URL still gets it.
let initialLanded = false;
const landInitial = (path: string): void => {
  if (initialLanded) return;
  if (scrollToRoute(path, true)) initialLanded = true;
};
const scheduleInitialScroll = (): void => {
  if (initialScrollScheduled) return;
  initialScrollScheduled = true;
  requestAnimationFrame(() => landInitial(Router.getPath()));
};

// Global route change handler - updates all views
const handleGlobalRouteChange = (e: Event): void => {
  VIEWS.forEach((view) => {
    updateViewVisibility(view);
  });

  if (!Router.settings.scroll) return;
  const { to, source } = (e as CustomEvent<{ to: string; source: RouteSource }>)
    .detail;
  if (source === "scroll") return;
  if (source === "init") {
    // The init route can resolve after views registered (async guard
    // redirect on landing): always jump to it, not only the first time.
    scheduleInitialScroll();
    requestAnimationFrame(() => {
      if (scrollToRoute(to, true)) initialLanded = true;
    });
  } else {
    // The reader navigated: a late view must not yank them back.
    initialLanded = true;
    scrollToRoute(to, false);
  }
};

// Update a single view's visibility based on current route
const updateViewVisibility = (view: ViewElement, forceUpdate = false): void => {
  // Use getPath() to compare only the path portion, ignoring query strings
  const currentPath = Router.getPath();
  const normalizedRoute = normalizePath(currentPath);
  const normalizedPath = normalizePath(view.path);

  const shouldBeActive = normalizedRoute === normalizedPath;

  if (forceUpdate || view.active !== shouldBeActive) {
    view.active = shouldBeActive;
    // Scroll mode: every section stays visible; `active` marks the current one
    if (!Router.settings.scroll) {
      view.hidden = !shouldBeActive;
      view.style.display = shouldBeActive ? "block" : "none";
    }

    // Dispatch visibility change event (only if not initial setup)
    if (!forceUpdate) {
      view.dispatchEvent(
        new CustomEvent("view-change", {
          detail: { active: shouldBeActive, path: view.path },
          bubbles: true,
        })
      );
    }
  }
};

// Setup global listeners once
let globalListenersSetup = false;
const setupGlobalListeners = (): void => {
  if (globalListenersSetup) return;
  globalListenersSetup = true;

  // Listen to Router's route change event (single source of truth)
  window.addEventListener(ROUTE_CHANGE_EVENT, handleGlobalRouteChange);
};

defineComponent({
  tag: "w-view",
  description: "A container shown only when the URL matches its path",

  styles: `
    w-view { display: block; }
    [data-w-scroll] w-view:focus:not(:focus-visible) { outline: none; }
  `,

  props: [
    prop.string("path", "URL path that activates this view"),
    common.label("", "Accessible label (adds a region landmark)"),
    prop.boolean("active", "Whether the view is currently visible"),
  ],

  emits: {
    "view-change": event("Fired when the view's visibility changes", {
      active: "boolean",
      path: "string",
    }),
  },

  // No default role - views are structural containers
  // If label is provided, we'll add role="region" with aria-label

  setup(ctx) {
    const el = ctx.element as unknown as ViewElement;
    el.mode = Router.settings.hash ? "hash" : "path";
    el.base = Router.settings.base;

    // Only add role="region" if a label is provided (WCAG: regions must have accessible names)
    if (el.label) {
      el.setAttribute("role", "region");
      el.setAttribute("aria-label", el.label);
    }

    // Register this view
    VIEWS.add(el);
    setupGlobalListeners();

    // Initial visibility check (force update to ensure correct initial state)
    updateViewVisibility(el, true);
    if (Router.settings.scroll) {
      observeView(el);
      scheduleInitialScroll();
      // Rendered after the first jump ran and missed: this may be its target
      requestAnimationFrame(() => {
        nameFromHeading(el);
        if (initialScrollScheduled && !initialLanded && matchView(Router.getPath()) === el) {
          landInitial(Router.getPath());
        }
      });
    }

    // Method to programmatically navigate to this view
    Object.assign(ctx.element, {
      /**
       * Navigate to this view's path
       */
      navigate(): void {
        // Use Router.navigate - it handles hash/path mode internally
        Router.navigate(el.path);
      },

      /**
       * Check if this view is currently active
       */
      isActive(): boolean {
        return el.active;
      },

      /**
       * Force refresh visibility state
       */
      refresh(): void {
        updateViewVisibility(el);
      },
    });

    // Watch for attribute changes
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.attributeName === "path" ||
          mutation.attributeName === "mode" ||
          mutation.attributeName === "base"
        ) {
          updateViewVisibility(el);
        }
        if (mutation.attributeName === "active" && !Router.settings.scroll) {
          el.hidden = !el.active;
          el.style.display = el.active ? "block" : "none";
        }
        if (mutation.attributeName === "label") {
          if (el.label) {
            el.setAttribute("role", "region");
            el.setAttribute("aria-label", el.label);
            el.removeAttribute("aria-labelledby");
          } else {
            el.removeAttribute("role");
            el.removeAttribute("aria-label");
            nameFromHeading(el);
          }
        }
      }
    });

    observer.observe(ctx.element, { attributes: true });

    // Cleanup
    ctx.onCleanup(() => {
      observer.disconnect();
      VIEWS.delete(el);
      unobserveView(el);

      // Remove global listeners if no more views
      if (VIEWS.size === 0) {
        window.removeEventListener(ROUTE_CHANGE_EVENT, handleGlobalRouteChange);
        globalListenersSetup = false;
      }
    });
  },
});

export {};
