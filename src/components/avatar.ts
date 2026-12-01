import { common, defineComponent, prop } from "../factory";
import { observeAttributes } from "../core/observe";
import { SLOT, ARIA } from "../constants";

interface AvatarElement extends HTMLElement {
  src: string;
  fallback: string;
  decorative: boolean;
  label: string;
}

defineComponent({
  tag: "w-avatar",
  description: "A user image with a text fallback",

  styles: `
    w-avatar {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      user-select: none;
      vertical-align: middle;
    }
    /* Image and fallback fill the host */
    w-avatar > img { width: 100%; height: 100%; object-fit: cover; }
  `,

  props: [
    prop.string("src", "Image URL"),
    prop.string("fallback", "Text shown when the image is missing or fails to load"),
    prop.boolean("decorative", "Hides the avatar from assistive technology"),
    common.label(),
  ],

  slots: [
    ["img", "Custom image element, used instead of src"],
    ["alt", "Custom fallback content, shown when the image is missing or fails to load"],
  ],

  emits: {},

  children: {
    image: SLOT.img,
    fallbackSlot: SLOT.alt,
  },

  setup(ctx) {
    const el = ctx.element as unknown as AvatarElement;

    let imageLoaded = false;
    let imageFailed = false;
    let imgElement: HTMLImageElement | null = null;

    const updateAria = (): void => {
      // Set role for accessibility
      if (el.decorative) {
        el.setAttribute("role", "presentation");
        el.setAttribute(ARIA.hidden, "true");
      } else {
        el.setAttribute("role", "img");
        el.removeAttribute(ARIA.hidden);
        if (el.label) {
          el.setAttribute(ARIA.label, el.label);
        }
      }
    };

    const updateDisplay = (): void => {
      // Check for slotted image first
      const slottedImage = ctx.query<HTMLElement>(SLOT.img);
      const slottedFallback = ctx.query<HTMLElement>(SLOT.alt);

      if (slottedImage) {
        slottedImage.hidden = imageFailed;
      }

      if (slottedFallback) {
        slottedFallback.hidden = !imageFailed && imageLoaded;
      }

      // Handle src-based image
      if (el.src && !slottedImage) {
        if (!imgElement) {
          imgElement = document.createElement("img");
          imgElement.setAttribute(ARIA.hidden, "true"); // Avatar itself has the label

          imgElement.onload = () => {
            imageLoaded = true;
            imageFailed = false;
            updateDisplay();
          };

          imgElement.onerror = () => {
            imageLoaded = false;
            imageFailed = true;
            updateDisplay();
          };

          el.insertBefore(imgElement, el.firstChild);
        }

        // updateDisplay also runs from onload; re-assigning the same src
        // restarts the load, which would fire onload again forever.
        if (imgElement.getAttribute("src") !== el.src) imgElement.src = el.src;
        imgElement.hidden = imageFailed;
      } else if (imgElement && !el.src) {
        imgElement.remove();
        imgElement = null;
      }

      // Show fallback text if no image or image failed
      const showFallback = (!el.src && !slottedImage) || imageFailed;

      // If we have fallback text and need to show it, create/update fallback element
      if (showFallback && el.fallback && !slottedFallback) {
        let fallbackEl = el.querySelector(".w-avatar-fallback") as HTMLElement;
        if (!fallbackEl) {
          fallbackEl = document.createElement("span");
          fallbackEl.className = "w-avatar-fallback";
          fallbackEl.setAttribute(ARIA.hidden, "true"); // Avatar itself has the label
          el.appendChild(fallbackEl);
        }
        fallbackEl.textContent = el.fallback;
        fallbackEl.hidden = false;
      } else {
        const fallbackEl = el.querySelector(".w-avatar-fallback");
        if (fallbackEl) {
          (fallbackEl as HTMLElement).hidden = !showFallback;
        }
      }

      // Hide img element if showing fallback
      if (imgElement) {
        imgElement.hidden = showFallback;
      }
    };

    updateAria();
    updateDisplay();

    ctx.onCleanup(
      observeAttributes({
        element: ctx.element,
        attributes: ["src", "fallback", "decorative", "label"],
        handler: (attr) => {
          if (attr === "src") {
            imageLoaded = false;
            imageFailed = false;
            updateDisplay();
          } else if (attr === "fallback") {
            updateDisplay();
          } else if (attr === "decorative" || attr === "label") {
            updateAria();
          }
        },
      })
    );
  },
});

export {};
