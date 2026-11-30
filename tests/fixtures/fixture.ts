import { App, Router } from "../../src/index";

type Detail = { from: string; to: string; source?: string };

declare global {
  interface Window {
    __before: number;
    __after: number;
    __events: Detail[];
    Router: typeof Router;
  }
}

export function start(opts: { hash: boolean; scroll: boolean; base?: string }): void {
  // ?asyncRedirect: landing on /old redirects to /services after 300ms
  const asyncRedirect = new URLSearchParams(location.search).has("asyncRedirect");
  window.__before = 0;
  window.__after = 0;
  window.__events = [];
  window.Router = Router;
  window.addEventListener("w-route-change", (e) => {
    window.__events.push({ ...(e as CustomEvent<Detail>).detail });
  });
  App.start({
    ...opts,
    before: (_from, to, { next, cancel, redirect }) => {
      window.__before++;
      if (asyncRedirect && to.path === "/old") setTimeout(() => redirect("/services"), 300);
      else if (to.path === "/blocked") cancel();
      else next();
    },
    after: () => {
      window.__after++;
    },
  });
}
