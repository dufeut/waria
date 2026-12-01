/**
 * Component Factory - Declarative component definition
 */

export { defineComponent, init, isInitialized, getDefinitions } from './define';
export { createContext, invalidateChildCache } from './context';
export * from './api';
export type {
  ComponentSchema,
  ComponentContext,
  PropDefinition,
  PropType,
  DetailTypeName,
  DetailShape,
  EmitDefinition,
  EmitMap,
  SlotName,
  SlotSpec,
  ChildConfig,
  ChildDefinition,
  EventConfig,
  ViewportConfig,
  AriaConfig,
  SchemaTransitionConfig,
  CleanupFn,
  WComponent,
} from './types';
