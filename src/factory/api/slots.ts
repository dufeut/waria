/**
 * Slot descriptions and spec resolution
 */

import type { SlotName, SlotSpec } from "../types";

export const SLOT_DESCRIPTIONS: Record<SlotName, string> = {
  trigger: "Element that opens or toggles the component",
  body: "Main content area",
  close: "Element that closes the component",
  item: "Repeated item",
  label: "Visible label",
  docs: "Documentation or help content",
  icon: "Icon content",
  head: "Header content",
  foot: "Footer content",
  opt: "Selectable option",
  sep: "Separator between items",
  msg: "Message content",
  list: "Container for the tabs",
  tab: "Tab button",
  panels: "Container for the tab panels",
  panel: "Tab panel content",
  prev: "Previous control",
  next: "Next control",
  dots: "Container for the pagination dots",
  dot: "Pagination dot",
  cell: "Grid cell",
  row: "Grid row",
  knob: "Draggable thumb",
  fill: "Filled portion of the track",
  rail: "Track the knob moves along",
  input: "Text input element",
  value: "Displayed value",
  up: "Increment control",
  down: "Decrement control",
  menu: "Menu content",
  img: "Image element",
  alt: "Alternative content",
  sub: "Nested submenu or sub content",
};

export function resolveSlots(
  specs: readonly SlotSpec[],
): { name: string; description: string }[] {
  return specs.map((spec) =>
    typeof spec === "string"
      ? { name: spec, description: SLOT_DESCRIPTIONS[spec] }
      : { name: spec[0], description: spec[1] },
  );
}
