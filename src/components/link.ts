import { common, defineComponent, prop } from "../factory";
import { ARIA } from "../constants";
import { forwardClasses } from "../core/forward-class";

interface LinkElement extends HTMLElement {
  href: string;
  external: boolean;
  disabled: boolean;
}

defineComponent({
  tag: "w-link",
  description: "An anchor with external and disabled handling",

  styles: `
    w-link { display: inline; }
    w-link[disabled] > a { pointer-events: none; }
  `,

  props: [
    prop.string("href", "Link destination"),
    prop.boolean("external", "Opens the link in a new tab with rel noopener noreferrer"),
    common.disabled("Disables the link"),
  ],

  emits: {},

  setup(ctx) {
    const el = ctx.element as unknown as LinkElement;

    let anchorElement: HTMLAnchorElement | null = null;

    const createAnchor = (): void => {
      // Check if anchor already exists or was provided via slot
      const existingAnchor = el.querySelector("a");
      if (existingAnchor) {
        anchorElement = existingAnchor;
      } else {
        // Wrap text content in anchor
        anchorElement = document.createElement("a");

        // Move all children to the anchor
        while (el.firstChild) {
          anchorElement.appendChild(el.firstChild);
        }

        el.appendChild(anchorElement);
      }

      updateAnchor();
    };

    const updateAnchor = (): void => {
      if (!anchorElement) return;

      // Set href
      if (el.href) {
        anchorElement.href = el.href;
      } else {
        anchorElement.removeAttribute("href");
      }

      // Handle external links
      if (el.external) {
        anchorElement.target = "_blank";
        anchorElement.rel = "noopener noreferrer";
      } else {
        anchorElement.removeAttribute("target");
        anchorElement.rel = "";
      }

      // Handle disabled state
      if (el.disabled) {
        anchorElement.setAttribute(ARIA.disabled, "true");
        anchorElement.tabIndex = -1;

        // Prevent navigation when disabled
        anchorElement.onclick = (e) => {
          e.preventDefault();
          return false;
        };
      } else {
        anchorElement.removeAttribute(ARIA.disabled);
        anchorElement.tabIndex = 0;
        anchorElement.onclick = null;
      }
    };

    // Initial setup
    createAnchor();

    // w-link is a shapeless wrapper, so classes on the host should style the
    // inner <a> (which is what the user actually sees and clicks).
    const stopForwarding = anchorElement
      ? forwardClasses(ctx.element as HTMLElement, anchorElement)
      : () => {};

    // href/external/disabled touch ARIA and listeners, so they need JS handling.
    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.attributeName === "href" ||
          mutation.attributeName === "external" ||
          mutation.attributeName === "disabled"
        ) {
          updateAnchor();
        }
      }
    });

    observer.observe(ctx.element, { attributes: true });

    ctx.onCleanup(() => {
      observer.disconnect();
      stopForwarding();
    });
  },
});

export {};
