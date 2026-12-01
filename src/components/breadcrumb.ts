import { common, defineComponent, prop } from "../factory";
import { onAttributeChange } from "../core/observe";
import { SLOT, ARIA } from "../constants";

interface BreadcrumbElement extends HTMLElement {
  separator: string;
  label: string;
}

defineComponent({
  tag: "w-breadcrumb",
  description: "A trail of links showing the current page's location",

  styles: `
    w-breadcrumb { display: block; }
    w-breadcrumb > w-slot[list] > * {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      list-style: none;
      margin: 0;
      padding: 0;
    }
  `,

  props: [
    prop.string("separator", "Reserved; currently has no effect, use the sep slot", "/"),
    common.label("", "Accessible label (defaults to \"Breadcrumb\")"),
  ],

  emits: {},

  slots: [
    ["list", "Container for the breadcrumb items"],
    ["item", "Breadcrumb item; add a current attribute to mark the current page"],
    ["sep", "Visual separator between items"],
  ],

  children: {
    list: SLOT.list,
    items: { selector: SLOT.item, multiple: true },
  },

  setup(ctx) {
    const el = ctx.element as unknown as BreadcrumbElement;

    const getList = (): HTMLElement | null => ctx.query<HTMLElement>(SLOT.list);
    const getItems = (): NodeListOf<HTMLElement> =>
      el.querySelectorAll<HTMLElement>(SLOT.item);

    const updateAria = (): void => {
      // Set navigation role and label
      el.setAttribute("role", "navigation");
      if (el.label) {
        el.setAttribute(ARIA.label, el.label);
      } else if (!el.hasAttribute(ARIA.labelledby)) {
        el.setAttribute(ARIA.label, "Breadcrumb");
      }

      // Set list role on the list container
      const list = getList();
      if (list) {
        list.setAttribute("role", "list");
      }

      // Set listitem role and aria-current on items
      const items = getItems();
      items.forEach((item) => {
        item.setAttribute("role", "listitem");

        if (item.hasAttribute("current")) {
          item.setAttribute(ARIA.current, "page");
        } else {
          item.removeAttribute(ARIA.current);
        }
      });
    };

    updateAria();

    // Observe changes to items
    const observer = new MutationObserver(() => {
      updateAria();
    });

    observer.observe(ctx.element, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["current"],
    });

    ctx.onCleanup(() => {
      observer.disconnect();
    });

    ctx.onCleanup(onAttributeChange(ctx.element, ["label"], updateAria));
  },
});

export {};
