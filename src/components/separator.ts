import { common, defineComponent, prop } from "../factory";
import { ARIA } from "../constants";

interface SeparatorElement extends HTMLElement {
  orientation: "horizontal" | "vertical";
  decorative: boolean;
}

defineComponent({
  tag: "w-separator",
  description: "A visual divider between content",

  styles: `
    w-separator { display: block; flex-shrink: 0; --w-separator-size: 1px; }
    w-separator[orientation="horizontal"] { width: 100%; height: var(--w-separator-size); }
    w-separator[orientation="vertical"]   { width: var(--w-separator-size); height: 100%; align-self: stretch; }
  `,

  props: [
    common.orientation("horizontal", "Separator direction"),
    prop.boolean("decorative", "Hides the separator from assistive technology"),
  ],

  emits: {},

  setup(ctx) {
    const el = ctx.element as unknown as SeparatorElement;

    const updateAria = (): void => {
      if (el.decorative) {
        // Decorative separators are hidden from accessibility tree
        el.setAttribute(ARIA.hidden, "true");
        el.removeAttribute("role");
      } else {
        el.setAttribute("role", "separator");
        el.removeAttribute(ARIA.hidden);
        el.setAttribute(ARIA.orientation, el.orientation);
      }
    };

    updateAria();

    // Observe attribute changes
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.attributeName === "orientation" ||
          mutation.attributeName === "decorative"
        ) {
          updateAria();
        }
      }
    });

    observer.observe(ctx.element, { attributes: true });

    ctx.onCleanup(() => {
      observer.disconnect();
    });
  },
});

export {};
