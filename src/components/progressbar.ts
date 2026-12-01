import { defineComponent, prop, common } from "../factory";
import { onAttributeChange } from "../core/observe";
import { SLOT, ARIA } from "../constants";

interface ProgressbarElement extends HTMLElement {
  value: number;
  min: number;
  max: number;
  indeterminate: boolean;
  label: string;
}

defineComponent({
  tag: "w-progressbar",
  description: "A progress indicator for a task with a known or unknown duration",

  styles: `
    w-progressbar {
      display: block;
      position: relative;
      --w-fill: 0%;
    }
    w-progressbar > w-slot[dot] > * { width: var(--w-fill); }
  `,

  props: [
    prop.number("value", "Current progress, clamped between min and max"),
    prop.number("min", "Minimum value"),
    prop.number("max", "Maximum value", 100),
    prop.boolean("indeterminate", "Progress is unknown; removes aria-valuenow"),
    common.label(),
  ],

  emits: {},

  slots: [["dot", "Fill element; its width is set from the --w-fill custom property"]],

  children: {
    indicator: SLOT.dot,
  },

  aria: {
    role: "progressbar",
  },

  setup(ctx) {
    const el = ctx.element as unknown as ProgressbarElement;

    const updateAria = (): void => {
      ctx.element.setAttribute(ARIA.valuemin, String(el.min));
      ctx.element.setAttribute(ARIA.valuemax, String(el.max));

      if (el.label) {
        ctx.element.setAttribute(ARIA.label, el.label);
      }

      if (el.indeterminate) {
        // Indeterminate progress bars don't have a current value
        ctx.element.removeAttribute(ARIA.valuenow);
      } else {
        // Clamp value between min and max
        const clampedValue = Math.max(el.min, Math.min(el.max, el.value));
        ctx.element.setAttribute(ARIA.valuenow, String(clampedValue));
      }
    };

    const updateVisual = (): void => {
      if (el.indeterminate) return;
      const range = el.max - el.min;
      const percentage = range > 0 ? ((el.value - el.min) / range) * 100 : 0;
      ctx.element.style.setProperty(
        "--w-fill",
        `${Math.max(0, Math.min(100, percentage))}%`
      );
    };

    updateAria();
    updateVisual();

    const update = (): void => {
      updateAria();
      updateVisual();
    };

    ctx.onCleanup(
      onAttributeChange(
        ctx.element,
        ["value", "min", "max", "indeterminate", "label"],
        update
      )
    );
  },
});

export {};
