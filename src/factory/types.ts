/**
 * Component Factory Types - Schema definitions for declarative components
 */

import type { State } from '../core/state';
import type { Transition, TransitionConfig } from '../core/transitions';
import type { SchedulerInstance } from '../core/scheduler';
import type { CacheInstance } from '../core/cache';
import type { EventScope } from '../core/events';
import type { SLOT } from '../constants';

// Property types
export type PropType =
  | typeof String
  | typeof Number
  | typeof Boolean
  | typeof Array
  | typeof Object;

export interface PropDefinition {
  name: string;
  type: PropType;
  default?: unknown;
  reflect?: boolean;
  attribute?: string;
  description?: string;
  values?: readonly string[];
}

// Event detail documentation
export type DetailTypeName =
  | "string"
  | "number"
  | "boolean"
  | "string[]"
  | "number[]"
  | "HTMLElement"
  | "HTMLElement[]"
  | "string | null"
  | "HTMLElement | null"
  | "Record<string, string>"
  | "unknown";

export type DetailShape = Readonly<Record<string, DetailTypeName>>;

export interface EmitDefinition<
  S extends DetailShape | undefined = DetailShape | undefined,
> {
  description: string;
  detail?: S;
}

export type EmitMap = Readonly<Record<string, EmitDefinition>>;

interface DetailTypeMap {
  string: string;
  number: number;
  boolean: boolean;
  "string[]": string[];
  "number[]": number[];
  HTMLElement: HTMLElement;
  "HTMLElement[]": HTMLElement[];
  "string | null": string | null;
  "HTMLElement | null": HTMLElement | null;
  "Record<string, string>": Record<string, string>;
  unknown: unknown;
}

/** Maps an emit definition's detail shape to the TypeScript detail type. */
export type DetailOf<E extends EmitDefinition> = E["detail"] extends infer S
  ? S extends DetailShape
    ? { -readonly [K in keyof S]: DetailTypeMap[S[K]] }
    : undefined
  : undefined;

// Slot documentation
export type SlotName = Exclude<keyof typeof SLOT, "items">;
export type SlotSpec = SlotName | readonly [SlotName, string];

// Child configuration
export interface ChildConfig {
  selector: string;
  lazy?: boolean;
  multiple?: boolean;
  observe?: boolean;
}

export type ChildDefinition = string | ChildConfig;

// Event configuration
export interface EventConfig {
  selector?: string;
  handler: string;
  prevent?: boolean;
  stop?: boolean;
  passive?: boolean;
  capture?: boolean;
  once?: boolean;
}

// Viewport configuration
export interface ViewportConfig {
  scroll?: boolean;
  resize?: boolean;
  handler: string;
}

// ARIA configuration
export interface AriaConfig {
  role?: string;
  labelledBy?: string;
  describedBy?: string;
}

// Transition configuration for schema
export interface SchemaTransitionConfig extends TransitionConfig {
  target?: string;
}

// Cleanup function type
export type CleanupFn = () => void;

/**
 * Component Context - Provided to setup function
 */
export interface ComponentContext<
  T extends HTMLElement = HTMLElement,
  // `any` default keeps every typed context assignable to plain ComponentContext
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  E extends EmitMap = any,
> {
  /** The custom element instance */
  element: T;

  /** AbortSignal for cleanup */
  signal: AbortSignal;

  /** Create reactive state */
  state: <S>(initial: S) => State<S>;

  /** Child access (lazy, cached) */
  children: {
    [key: string]: HTMLElement | HTMLElement[] | null;
  };

  /** Transitions */
  transitions: {
    [name: string]: Transition;
  };

  /** Event scope (auto-cleanup) */
  events: EventScope;

  /** Scheduler access */
  scheduler: SchedulerInstance;

  /** Cache access */
  cache: CacheInstance;

  /** Register cleanup function */
  onCleanup(fn: CleanupFn): void;

  /** Query helpers */
  query<E extends Element = Element>(selector: string): E | null;
  queryAll<E extends Element = Element>(selector: string): E[];
  querySlot<E extends Element = Element>(slot: string): E[];

  /** Emit custom event */
  emit<K extends keyof E & string>(
    event: K,
    detail?: string extends keyof E ? unknown : DetailOf<E[K]>,
    options?: CustomEventInit,
  ): boolean;

  /** ARIA helpers */
  aria: {
    setExpanded(value: boolean): void;
    setSelected(value: boolean): void;
    setChecked(value: boolean | 'mixed'): void;
    setPressed(value: boolean | 'mixed'): void;
    setDisabled(value: boolean): void;
    setHidden(value: boolean): void;
    setActiveDescendant(id: string | null): void;
  };
}

/**
 * Component Schema - Declarative configuration for defineComponent
 */
export interface ComponentSchema<
  T extends HTMLElement = HTMLElement,
  E extends EmitMap = EmitMap,
> {
  /** Custom element tag name (must include hyphen) */
  tag: string;

  /** Human-readable component description */
  description?: string;

  /** Documented custom events, used to type ctx.emit */
  emits?: E;

  /** Documented slots */
  slots?: readonly SlotSpec[];

  /** Reactive properties */
  props?: PropDefinition[];

  /** Child element collection */
  children?: {
    [key: string]: ChildDefinition;
  };

  /** Event delegation */
  events?: {
    [eventType: string]: EventConfig | EventConfig[];
  };

  /** Viewport event handling (RAF-throttled) */
  viewport?: boolean | ViewportConfig;

  /** Transitions */
  transitions?: {
    [name: string]: SchemaTransitionConfig;
  };

  /** ARIA configuration */
  aria?: AriaConfig;

  /** Lifecycle setup */
  setup?: (ctx: ComponentContext<T, E>) => void | CleanupFn;

  /** Methods to add to the element prototype */
  methods?: {
    [name: string]: (this: T, ...args: unknown[]) => unknown;
  };

  /**
   * Structural CSS contributed by this component.
   *
   * Aggregated by the factory and emitted into a single `@layer waria`
   * stylesheet on `init()`. Authors do not need to wrap their CSS — the
   * factory does it. Because every contribution lives in the `waria`
   * cascade layer, any unlayered user CSS automatically wins, regardless
   * of selector specificity.
   *
   * Use this for *functional* layout (positioning, overflow, axis-driven
   * geometry) — never for aesthetics (colors, fonts, spacing).
   */
  styles?: string;
}

/**
 * Extended HTMLElement interface for components
 */
export interface WComponent extends HTMLElement {
  /** Update the component (re-query children, etc.) */
  $update(): void;
}
