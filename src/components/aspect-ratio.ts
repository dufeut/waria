import { defineComponent, prop } from "../factory";

interface AspectRatioElement extends HTMLElement {
  ratio: string;
}

defineComponent({
  tag: "w-aspect-ratio",

  description: "A container that keeps its content at a fixed aspect ratio",

  styles: `
    w-aspect-ratio { display: block; position: relative; width: 100%; }
    w-aspect-ratio > :not(w-slot),
    w-aspect-ratio > w-slot[body] > * {
      position: absolute; inset: 0; object-fit: cover;
    }
  `,

  props: [prop.string("ratio", "Aspect ratio as width/height or a decimal", "1/1")],

  slots: [["body", "Content sized to the ratio"]],

  emits: {},

  aria: {
    role: "none",
  },

  setup(ctx) {
    const el = ctx.element as unknown as AspectRatioElement;

    const parseRatio = (ratioStr: string): number => {
      const parts = ratioStr.split("/");
      if (parts.length === 2) {
        const width = parseFloat(parts[0]);
        const height = parseFloat(parts[1]);
        if (!isNaN(width) && !isNaN(height) && height !== 0) {
          return width / height;
        }
      }
      const decimal = parseFloat(ratioStr);
      return !isNaN(decimal) ? decimal : 1;
    };

    const applyRatio = (): void => {
      el.style.aspectRatio = String(parseRatio(el.ratio));
    };

    applyRatio();

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.attributeName === "ratio") {
          applyRatio();
        }
      }
    });

    observer.observe(ctx.element, { attributes: true });
    ctx.onCleanup(() => observer.disconnect());
  },
});

export {};
