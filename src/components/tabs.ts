import { common, defineComponent, emits, prop } from "../factory";
import { ensureId } from "../aria";
import { createRovingTabindex } from "../infra/focus";
import { SLOT, ARIA, getSlotName } from "../constants";

interface TabsElement extends HTMLElement {
  value: string;
  orientation: string;
  activation: string;
}

defineComponent({
  tag: "w-tabs",
  description: "A tab list where each tab shows its own panel",

  styles: `
    w-tabs { display: block; }
    w-tabs > w-slot[list] > * { display: flex; }
    w-tabs[orientation="horizontal"] > w-slot[list] > * { flex-direction: row; }
    w-tabs[orientation="vertical"]   > w-slot[list] > * { flex-direction: column; }
    w-tabs[orientation="vertical"] { display: flex; flex-direction: row; }
  `,

  props: [
    common.value("Name of the selected tab"),
    common.orientation("horizontal", "Tab list orientation"),
    prop.oneOf(
      "activation",
      ["automatic", "manual"],
      "automatic",
      "Whether tabs activate on focus or on Enter and Space",
    ),
  ],

  emits: emits.change({ value: "string" }, "Fired when the selected tab changes"),

  slots: [
    "list",
    ["tab", "Tab button inside the list (requires a name attribute)"],
    "panels",
    ["panel", "Tab panel inside the panels container (requires a name matching its tab)"],
  ],

  children: {
    tabs: SLOT.list,
    views: SLOT.panels,
  },

  events: {
    click: {
      selector: SLOT.tab,
      handler: "handleTabClick",
    },
    keydown: {
      selector: SLOT.tab,
      handler: "handleKeyDown",
    },
  },

  setup(ctx) {
    const el = ctx.element as unknown as TabsElement;

    // Get the direct slot="list" container (not nested ones)
    const getTabsContainer = (): HTMLElement | null => {
      return ctx.query<HTMLElement>(SLOT.list);
    };

    // Get the direct slot="panels" container (not nested ones)
    const getViewsContainer = (): HTMLElement | null => {
      return ctx.query<HTMLElement>(SLOT.panels);
    };

    const getTabs = (): HTMLElement[] => {
      const container = getTabsContainer();
      if (!container) return [];
      // Get tab buttons inside the tabs container
      return Array.from(container.querySelectorAll<HTMLElement>(SLOT.tab));
    };

    const getPanels = (): HTMLElement[] => {
      const container = getViewsContainer();
      if (!container) return [];
      // Get panels inside the panels container
      return Array.from(container.querySelectorAll<HTMLElement>(SLOT.panel));
    };

    let rovingTabindex: ReturnType<typeof createRovingTabindex> | null = null;

    const updateAria = (): void => {
      const tabs = getTabs();
      const panels = getPanels();
      const tabsContainer = getTabsContainer();
      const value = el.value || getSlotName(tabs[0]) || "";

      if (tabsContainer) {
        tabsContainer.setAttribute("role", "tablist");
        tabsContainer.setAttribute(ARIA.orientation, el.orientation);
      }

      tabs.forEach((tab) => {
        const tabName = getSlotName(tab) ?? "";
        const isSelected = tabName === value;
        const tabId = ensureId(tab, "w-tab");

        const panel = panels.find((p) => getSlotName(p) === tabName);
        const panelId = panel ? ensureId(panel, "w-tabpanel") : "";

        tab.setAttribute("role", "tab");
        tab.setAttribute(ARIA.selected, String(isSelected));
        tab.setAttribute(ARIA.controls, panelId);

        if (panel) {
          panel.setAttribute("role", "tabpanel");
          panel.setAttribute(ARIA.labelledby, tabId);
          panel.hidden = !isSelected;
        }
      });
    };

    const setupRovingTabindex = (): void => {
      const tabs = getTabs();

      if (rovingTabindex) {
        rovingTabindex.destroy();
      }

      // The selected tab is the tab stop. Setup and programmatic value changes
      // must not move focus (that would scroll the page to the tabs on load);
      // clicks and arrow keys already focus the tab themselves.
      const selectedIndex = tabs.findIndex(
        (t) => getSlotName(t) === el.value
      );

      rovingTabindex = createRovingTabindex(tabs, {
        initialIndex: Math.max(0, selectedIndex),
        orientation: el.orientation === "vertical" ? "vertical" : "horizontal",
        wrap: true,
        onFocus: (index) => {
          if (el.activation === "automatic") {
            const tab = tabs[index];
            const tabName = getSlotName(tab);
            if (tabName && tabName !== el.value) {
              el.value = tabName;
              updateAria();
              ctx.emit("change", { value: tabName });
            }
          }
        },
      });

      ctx.onCleanup(() => rovingTabindex?.destroy());
    };

    updateAria();
    setupRovingTabindex();

    Object.assign(ctx.element, {
      handleTabClick(_e: Event, target: HTMLElement): void {
        // Only handle if this tab belongs to our tabs container
        const tabsContainer = getTabsContainer();
        if (!tabsContainer || !tabsContainer.contains(target)) return;

        const tabName = getSlotName(target);

        if (tabName && tabName !== el.value) {
          el.value = tabName;
          updateAria();
          ctx.emit("change", { value: tabName });
        }
      },

      handleKeyDown(e: KeyboardEvent): void {
        const target = e.target as HTMLElement;
        const tabsContainer = getTabsContainer();
        if (!tabsContainer || !tabsContainer.contains(target)) return;

        if (e.key === "Enter" || e.key === " ") {
          if (el.activation === "manual") {
            const tabName = getSlotName(target);
            if (tabName && tabName !== el.value) {
              e.preventDefault();
              el.value = tabName;
              updateAria();
              ctx.emit("change", { value: tabName });
            }
          }
        }

        if (e.key === "Home") {
          e.preventDefault();
          rovingTabindex?.first();
        }
        if (e.key === "End") {
          e.preventDefault();
          rovingTabindex?.last();
        }
      },

      selectTab(name: string): void {
        if (name !== el.value) {
          el.value = name;
          updateAria();
          setupRovingTabindex();
          ctx.emit("change", { value: name });
        }
      },

      getSelectedTab(): string {
        return el.value;
      },
    });

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (
          mutation.attributeName === "value" ||
          mutation.attributeName === "orientation"
        ) {
          updateAria();
          setupRovingTabindex();
        }
      }
    });

    observer.observe(ctx.element, { attributes: true });
    ctx.onCleanup(() => observer.disconnect());
  },
});

export {};
