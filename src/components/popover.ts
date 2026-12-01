import { defineComponent, emits, prop, common } from "../factory";
import { ensureId } from "../aria";
import { onDismiss } from "../infra/click-outside";
import { teleport } from "../infra/portal";
import { autoPosition, type Placement } from "../infra/position";
import { onAttributeChange } from "../core/observe";
import { SLOT, ARIA, KEY } from "../constants";

interface PopoverElement extends HTMLElement {
  open: boolean;
  placement: string;
  persistent: boolean;
  closeOnOutsideClick: boolean;
  closeOnEscape: boolean;
  returnFocus: boolean;
  portal: boolean;
  label: string;
  handleTriggerClick(e: Event): void;
  handleKeyDown(e: KeyboardEvent): void;
}

defineComponent({
  tag: "w-popover",
  description: "A floating panel of interactive content anchored to a trigger",

  styles: `
    w-popover { display: contents; }
  `,

  props: [
    common.open("Whether the popover is open"),
    common.placement("bottom"),
    prop.boolean("persistent", "Prevents closing via Escape or outside click"),
    prop.boolean("closeOnOutsideClick", "Closes the popover when clicking outside", true),
    prop.boolean("closeOnEscape", "Closes the popover when Escape is pressed", true),
    prop.boolean("returnFocus", "Returns focus to the previously focused element on close", true),
    prop.boolean("portal", "Render the content in a portal; placement only applies when true", true),
    common.label("Accessible label for the popover (sets aria-label on the content)"),
  ],

  emits: emits.openClose(),

  slots: [
    ["trigger", "Element that toggles the popover"],
    ["body", "Popover content"],
  ],

  children: {
    trigger: SLOT.trigger,
    content: SLOT.body,
  },

  events: {
    click: {
      selector: SLOT.trigger,
      handler: "handleTriggerClick",
    },
    keydown: {
      handler: "handleKeyDown",
    },
  },

  setup(ctx) {
    const el = ctx.element as unknown as PopoverElement;

    let dismissCleanup: (() => void) | null = null;
    let previousFocus: HTMLElement | null = null;
    let portalCleanup: (() => void) | null = null;
    let positionCleanup: (() => void) | null = null;

    const getTrigger = (): HTMLElement | null =>
      ctx.query<HTMLElement>(SLOT.trigger);

    let contentRef: HTMLElement | null = null;

    const getContent = (): HTMLElement | null => {
      const localContent = ctx.query<HTMLElement>(SLOT.body);
      if (localContent) {
        contentRef = localContent;
        return localContent;
      }
      if (contentRef && document.body.contains(contentRef)) {
        return contentRef;
      }
      const portaledContent = document.querySelector<HTMLElement>(
        `${SLOT.body}[data-portal-owner="${ctx.element.id}"]`
      );
      if (portaledContent) {
        contentRef = portaledContent;
        return portaledContent;
      }
      return null;
    };

    const updateAria = (): void => {
      const trigger = getTrigger();
      const content = getContent();

      if (trigger) {
        trigger.setAttribute(ARIA.haspopup, "dialog");
        trigger.setAttribute(ARIA.expanded, String(el.open));

        if (content) {
          trigger.setAttribute(
            ARIA.controls,
            ensureId(content, "w-popover-content")
          );
        }
      }

      if (content) {
        content.setAttribute("role", "dialog");
        if (el.label) {
          content.setAttribute(ARIA.label, el.label);
        }
        content.hidden = !el.open;
      }
    };

    const openPopover = (): void => {
      if (el.open) return;

      if (el.returnFocus) {
        previousFocus = document.activeElement as HTMLElement;
      }

      el.open = true;
      updateAria();

      const content = getContent();

      // Teleport content to portal if enabled
      const trigger = getTrigger();
      if (el.portal && content) {
        // Add tracking attribute to link portaled content back to owner
        ensureId(ctx.element, "w-popover");
        content.setAttribute("data-portal-owner", ctx.element.id);

        portalCleanup = teleport(content);

        // Position content relative to trigger
        if (trigger) {
          positionCleanup = autoPosition({
            reference: trigger,
            floating: content,
            placement: el.placement as Placement,
            offset: 8,
          });
        }
      }

      // Setup dismiss handlers (skip if persistent)
      const allowEscape = el.persistent ? false : el.closeOnEscape;
      const allowOutsideClick = el.persistent ? false : el.closeOnOutsideClick;

      if (content && (allowOutsideClick || allowEscape)) {
        dismissCleanup = onDismiss(
          trigger ? [trigger, content] : [content],
          () => closePopover(),
          {
            escapeKey: allowEscape,
            delay: 10,
          }
        );
      }

      // Focus first focusable element in content
      const content2 = getContent();
      if (content2) {
        const focusable = content2.querySelector<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusable) {
          focusable.focus();
        }
      }

      ctx.emit("open");
    };

    const closePopover = (): void => {
      if (!el.open) return;

      const content = getContent();

      el.open = false;
      updateAria();

      dismissCleanup?.();
      dismissCleanup = null;

      // Cleanup position
      positionCleanup?.();
      positionCleanup = null;

      // Restore content from portal
      if (portalCleanup) {
        portalCleanup();
        portalCleanup = null;
        // Remove tracking attribute
        content?.removeAttribute("data-portal-owner");
      }

      if (el.returnFocus && previousFocus) {
        previousFocus.focus();
        previousFocus = null;
      }

      ctx.emit("close");
    };

    updateAria();

    Object.assign(ctx.element, {
      handleTriggerClick(e: Event): void {
        e.preventDefault();
        if (el.open) {
          closePopover();
        } else {
          openPopover();
        }
      },

      handleKeyDown(e: KeyboardEvent): void {
        const trigger = getTrigger();

        if (document.activeElement === trigger && !el.open) {
          if (e.key === KEY.Enter || e.key === KEY.Space) {
            e.preventDefault();
            openPopover();
          }
        }
      },
    });

    ctx.onCleanup(
      onAttributeChange(ctx.element, ["open", "label"], updateAria)
    );

    ctx.onCleanup(() => {
      dismissCleanup?.();
      positionCleanup?.();
      portalCleanup?.();
    });
  },
});

export {};
