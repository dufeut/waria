/**
 * Component Factory - defineComponent implementation
 */

import { scheduler } from "../core/scheduler";
import { createEventScope, type EventScope } from "../core/events";
import type { Transition } from "../core/transitions";
import type { State } from "../core/state";
import { createContext, invalidateChildCache } from "./context";
import { toKebabCase } from "./naming";
import type {
  ComponentSchema,
  PropType,
  CleanupFn,
  ComponentContext,
  EmitMap,
  WComponent,
} from "./types";

// Queue of pending component schemas (for lazy initialization)
const pendingComponents: ComponentSchema<HTMLElement & WComponent>[] = [];

// Accumulated structural CSS contributed by component schemas. Flushed into
// a single `@layer waria` stylesheet on init().
const pendingStyles: string[] = [];

// The single CSSStyleSheet adopted by the document. Created on first init().
let wariaSheet: CSSStyleSheet | null = null;

// Every schema passed to defineComponent, in call order. Read by tooling
// (e.g. the manifest generator) via getDefinitions().
const definitions: ComponentSchema[] = [];

// Whether the library has been initialized
let initialized = false;

/**
 * Parse an attribute value based on type
 */
function parseAttribute(
  value: string | null,
  type: PropType,
  defaultValue?: unknown,
): unknown {
  if (value === null) {
    return defaultValue;
  }

  switch (type) {
    case String:
      return value;
    case Number:
      return Number(value);
    case Boolean:
      return value !== null && value !== "false";
    case Array:
    case Object:
      try {
        return JSON.parse(value);
      } catch {
        return defaultValue;
      }
    default:
      return value;
  }
}

/**
 * Convert a value to an attribute string
 */
function toAttributeValue(value: unknown, type: PropType): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  switch (type) {
    case Boolean:
      return value ? "" : null;
    case Array:
    case Object:
      return JSON.stringify(value);
    default:
      return String(value);
  }
}

/**
 * Update an attribute based on type
 */
function updateAttribute(
  element: HTMLElement,
  name: string,
  value: unknown,
  type: PropType,
): void {
  const attrValue = toAttributeValue(value, type);

  if (attrValue === null) {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, attrValue);
  }
}

/**
 * Actually register a component with the browser's custom elements registry
 */
function registerComponent<T extends HTMLElement = HTMLElement & WComponent>(
  schema: ComponentSchema<T>,
): void {
  const {
    tag,
    props = [],
    children = {},
    events = {},
    viewport,
    transitions = {},
    aria,
    setup,
    methods = {},
  } = schema;

  // Validate tag name
  if (!tag.includes("-")) {
    throw new Error(`Component tag must include a hyphen: ${tag}`);
  }

  // Check if already defined
  if (customElements.get(tag)) {
    console.warn(`Component ${tag} is already defined`);
    return;
  }

  // Build observed attributes list
  const observedAttributes = props
    .filter((p) => p.reflect !== false)
    .map((p) => p.attribute ?? toKebabCase(p.name));

  class Component extends HTMLElement implements WComponent {
    // Lifecycle state
    #abortController: AbortController | null = null;
    #eventScope: EventScope | null = null;
    #stateMap = new Map<string, State<unknown>>();
    #transitionMap = new Map<string, Transition>();
    #cleanupFns: CleanupFn[] = [];
    #setupCleanup: CleanupFn | null = null;
    #context: ComponentContext | null = null;

    static get observedAttributes(): string[] {
      return observedAttributes;
    }

    connectedCallback(): void {
      // Reset if reconnecting
      if (this.#abortController?.signal.aborted) {
        this.#abortController = new AbortController();
      } else {
        this.#abortController = new AbortController();
      }

      this.#eventScope = createEventScope(this);

      // Setup delegated events from schema
      for (const [eventType, configs] of Object.entries(events)) {
        const configArray = Array.isArray(configs) ? configs : [configs];
        for (const config of configArray) {
          this.#eventScope.on(eventType, {
            selector: config.selector ?? "*",
            handler: (e, target) => {
              const method = (this as unknown as Record<string, unknown>)[
                config.handler
              ];
              if (typeof method === "function") {
                method.call(this, e, target);
              }
            },
            options: {
              prevent: config.prevent,
              stop: config.stop,
              capture: config.capture,
              once: config.once,
            },
          });
        }
      }

      // Setup viewport listeners (RAF-throttled)
      if (viewport) {
        const config =
          typeof viewport === "boolean"
            ? { scroll: true, resize: true, handler: "onViewportChange" }
            : viewport;

        let rafId: number | null = null;

        const handler = (): void => {
          if (rafId !== null) return;
          rafId = requestAnimationFrame(() => {
            rafId = null;
            const method = (this as unknown as Record<string, unknown>)[
              config.handler
            ];
            if (typeof method === "function") {
              scheduler.read(() => {
                (method as () => void).call(this);
              });
            }
          });
        };

        if (config.scroll) {
          window.addEventListener("scroll", handler, {
            passive: true,
            capture: true,
          });
          this.#cleanupFns.push(() => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            window.removeEventListener("scroll", handler, { capture: true });
          });
        }

        if (config.resize) {
          window.addEventListener("resize", handler, { passive: true });
          this.#cleanupFns.push(() => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            window.removeEventListener("resize", handler);
          });
        }
      }

      // Reflect prop defaults onto the host's attributes so CSS attribute
      // selectors like `[orientation="horizontal"]` match without the user
      // having to spell out the default. Booleans only reflect when their
      // default is true (presence === true). Skip props with reflect: false
      // and props that are already explicitly set on the element.
      for (const prop of props) {
        if (prop.reflect === false) continue;
        if (prop.default === undefined || prop.default === null) continue;
        const attrName = prop.attribute ?? toKebabCase(prop.name);
        if (this.hasAttribute(attrName)) continue;
        if (prop.type === Boolean) {
          if (prop.default === true) this.setAttribute(attrName, "");
          continue;
        }
        const attrValue = toAttributeValue(prop.default, prop.type);
        if (attrValue !== null) this.setAttribute(attrName, attrValue);
      }

      // Setup ARIA
      if (aria?.role) {
        this.setAttribute("role", aria.role);
      }

      // Create context and call setup
      if (setup) {
        this.#context = createContext({
          element: this,
          abortController: this.#abortController,
          eventScope: this.#eventScope,
          children,
          transitions,
          cleanupFns: this.#cleanupFns,
          stateMap: this.#stateMap,
          transitionMap: this.#transitionMap,
        });

        const cleanup = setup.call(this, this.#context as ComponentContext<T>);
        if (typeof cleanup === "function") {
          this.#setupCleanup = cleanup;
        }
      }
    }

    disconnectedCallback(): void {
      // Abort pending operations
      this.#abortController?.abort();

      // Run setup cleanup
      if (this.#setupCleanup) {
        try {
          this.#setupCleanup();
        } catch (e) {
          console.error(`[${tag}] Setup cleanup error:`, e);
        }
        this.#setupCleanup = null;
      }

      // Destroy event scope
      this.#eventScope?.destroy();
      this.#eventScope = null;

      // Destroy transitions
      for (const transition of this.#transitionMap.values()) {
        transition.destroy();
      }
      this.#transitionMap.clear();

      // Run cleanup functions
      for (const fn of this.#cleanupFns) {
        try {
          fn();
        } catch (e) {
          console.error(`[${tag}] Cleanup error:`, e);
        }
      }
      this.#cleanupFns = [];

      // Clear state
      this.#stateMap.clear();
      this.#abortController = null;
      this.#context = null;
    }

    attributeChangedCallback(
      name: string,
      oldValue: string | null,
      newValue: string | null,
    ): void {
      if (oldValue === newValue) return;

      // Find the corresponding prop
      const prop = props.find(
        (p) => (p.attribute ?? toKebabCase(p.name)) === name,
      );

      if (prop) {
        // Trigger property setter if it exists
        const propName = prop.name;
        const descriptor = Object.getOwnPropertyDescriptor(
          Component.prototype,
          propName,
        );

        if (descriptor?.set) {
          const value = parseAttribute(newValue, prop.type, prop.default);
          (this as unknown as Record<string, unknown>)[propName] = value;
        }
      }
    }

    /**
     * Update the component (invalidate caches, re-query children)
     */
    $update(): void {
      if (this.#context) {
        invalidateChildCache(this.#context);
      }
    }
  }

  // Define reactive properties
  for (const prop of props) {
    const attrName = prop.attribute ?? toKebabCase(prop.name);

    Object.defineProperty(Component.prototype, prop.name, {
      get(this: Component) {
        const attr = this.getAttribute(attrName);
        return parseAttribute(attr, prop.type, prop.default);
      },
      set(this: Component, value: unknown) {
        if (prop.reflect !== false) {
          updateAttribute(this, attrName, value, prop.type);
        }
      },
      enumerable: true,
      configurable: true,
    });
  }

  // Define methods
  for (const [name, method] of Object.entries(methods)) {
    Object.defineProperty(Component.prototype, name, {
      value: method,
      writable: true,
      enumerable: false,
      configurable: true,
    });
  }

  // Register the custom element
  customElements.define(tag, Component);
}

/**
 * All schemas registered through defineComponent so far (internal).
 */
export function getDefinitions(): readonly ComponentSchema[] {
  return definitions;
}

/**
 * Define a custom element from a schema.
 *
 * If the library hasn't been initialized yet, the component is queued
 * and will be registered when `init()` is called.
 *
 * If already initialized, the component is registered immediately.
 */
export function defineComponent<
  T extends HTMLElement = HTMLElement & WComponent,
  const E extends EmitMap = EmitMap,
>(schema: ComponentSchema<T, E>): void {
  definitions.push(schema as unknown as ComponentSchema);

  // Author-origin `display` on a host (even `display: contents` on w-slot)
  // beats the UA's `[hidden] { display: none }`, so every host needs its own
  // hidden rule. hidden="until-found" is left to the browser.
  const css = `${schema.tag}[hidden]:not([hidden="until-found"]) { display: none; }\n${schema.styles ?? ""}`;
  if (initialized && wariaSheet) {
    // Library already running — append to the live stylesheet.
    appendToWariaSheet(css);
  } else {
    // Queue for the first init() flush.
    pendingStyles.push(css);
  }

  if (initialized) {
    // Already initialized - register immediately
    registerComponent(schema as unknown as ComponentSchema<T>);
  } else {
    // Queue for later registration
    pendingComponents.push(
      schema as unknown as ComponentSchema<HTMLElement & WComponent>,
    );
  }
}

/**
 * Build the document-adopted stylesheet from accumulated component CSS.
 * Wraps every contribution in `@layer waria { ... }` so user CSS in the
 * implicit unlayered group beats library defaults regardless of specificity.
 */
function flushWariaSheet(): void {
  if (typeof document === "undefined") return;
  if (pendingStyles.length === 0) return;

  const css = `@layer waria {\n${pendingStyles.join("\n\n")}\n}`;

  if (
    typeof CSSStyleSheet !== "undefined" &&
    "adoptedStyleSheets" in Document.prototype
  ) {
    wariaSheet = new CSSStyleSheet();
    wariaSheet.replaceSync(css);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, wariaSheet];
  } else {
    // Fallback: inject a <style> tag at the very top of <head> so user
    // stylesheets that follow win on equal specificity too.
    const style = document.createElement("style");
    style.setAttribute("data-waria", "");
    style.textContent = css;
    document.head.insertBefore(style, document.head.firstChild);
  }

  pendingStyles.length = 0;
}

/**
 * Append a late-defined component's styles to the already-adopted sheet.
 */
function appendToWariaSheet(css: string): void {
  if (!wariaSheet) return;
  // Insert as a new top-level @layer waria block; the cascade folds
  // identically-named layer blocks together.
  wariaSheet.insertRule(
    `@layer waria { ${css} }`,
    wariaSheet.cssRules.length,
  );
}

/**
 * Initialize the component library.
 *
 * This registers all queued components with the browser's custom elements registry.
 * Call this after configuring any global settings (like Router).
 *
 * @example
 * ```ts
 * import { Router, init } from '@dufeut/waria';
 *
 * // Configure before init
 * Router.config({ hash: true });
 *
 * // Now register all components
 * init();
 * ```
 */
export function init(): void {
  if (initialized) {
    return;
  }

  initialized = true;

  // Flush the structural stylesheet first so styles are present before any
  // component connects.
  flushWariaSheet();

  // Register all pending components
  for (const schema of pendingComponents) {
    registerComponent(schema);
  }

  // Clear the queue
  pendingComponents.length = 0;
}

/**
 * Check if the library has been initialized
 */
export function isInitialized(): boolean {
  return initialized;
}
