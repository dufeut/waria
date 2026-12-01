import { defineComponent, prop } from "../factory";
import { SLOT_DESCRIPTIONS } from "../factory/api/slots";

/**
 * w-slot - A slot container component for waria
 *
 * Usage:
 *   <w-slot trigger><button>Click me</button></w-slot>
 *   <w-slot body><div>Content here</div></w-slot>
 *
 * Benefits:
 * - Type safety: Only valid slot names are accepted as attributes
 * - Performance: w-slot[trigger] is faster than [slot="trigger"]
 * - Self-documenting: Clear visual indication of slot purpose
 * - Default behavior: Can apply default ARIA, styles, event handlers
 */
defineComponent({
  tag: "w-slot",
  description: "The named slot container used inside waria components",

  styles: `
    w-slot { display: contents; }
  `,

  // Order follows SLOT_DESCRIPTIONS key order; the baseline test pins it
  props: Object.entries(SLOT_DESCRIPTIONS).map(([name, description]) =>
    prop.boolean(name, description),
  ),

  emits: {},

  // No setup needed: layout is owned by the @layer waria stylesheet
  // (display: contents on w-slot keeps it transparent for layout purposes).
});

export {};
