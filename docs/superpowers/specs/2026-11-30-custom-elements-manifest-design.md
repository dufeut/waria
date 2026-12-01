# Custom Elements Manifest — design

## Intent

Make each component's definition the single source of truth for its public
API (attributes, events, slots, descriptions), and generate everything that
describes that API from it: a standard `custom-elements.json`, framework
typings, editor data and the docs reference tables. Nothing that describes
the API is written by hand twice.

## Why

A 2026-11-30 audit found the hand-maintained copies had drifted:

- `tree.mdx` documented `change`/`expand` events; the component fires
  `select`/`toggle`. It also documents a `label` prop that does not exist and
  omits `multiselect`.
- About a dozen attributes and several events were missing from docs pages
  (Avatar, Toast, Treegrid, Toolbar, Select, Context Menu, …).
- `waria.d.ts` (handwritten, Preact-only, not published) was missing
  `w-split` and typed a `placement` attribute `w-select` does not have.

## Goals

- Standard, tool-neutral output: the Custom Elements Manifest schema
  (`schemaVersion` `2.1.0`), discoverable via `"customElements"` in
  `package.json`. Not aimed at any one editor.
- From that manifest: JSX typings (Preact, React 19, Solid), Vue typings,
  VS Code HTML custom data, JetBrains web-types — all shipped in `dist/`.
- Docs pages render their Props / Events / Slots tables from the manifest.
- CI fails when the committed manifest is stale or invalid.
- DRY: shared helpers for the props, events and slots many components repeat.
- Typed `ctx.emit`: emitting an undeclared event name is a compile error.

## Non-goals

- Methods, CSS parts and CSS custom properties in the manifest (pages keep
  their handwritten Methods/Styling sections).
- Generating the cheat sheet, keyboard tables or prose.
- React ≤18 wrappers.
- Any runtime behavior change: attribute names, types and defaults stay
  exactly as they are today.

## Approaches

- **A. Own generator reading `defineComponent` schemas (chosen).** Schemas
  are already plain data; a registry exposes them; a small pure function maps
  them to the manifest. Exact, no heuristics.
- B. `@custom-elements-manifest/analyzer` + custom plugin. Built for class
  elements (`observedAttributes`, Lit); would need a plugin that re-parses our
  `defineComponent` calls from the AST. More code, less exact.
- C. Handwritten manifest. Drifts like `waria.d.ts` did.

## Design

**Schema additions (`src/factory/types.ts`)**
- `ComponentSchema.description`, `.emits` (event name → description +
  detail shape), `.slots` (slot names, optional description override).
- `PropDefinition.description`, `.values` (allowed string values).
- Detail shapes are runtime objects of type names
  (`{ value: "string" }`) so one declaration yields both the manifest text
  and the static type of `ctx.emit`'s detail.

**Helpers (`src/factory/api/`)**: `prop.*` builders, `common.*` shared props
(value, label, disabled, open, portal, placement, orientation, required,
name), `event()` + shared `emits.*` (open/close/change), `SLOT_DESCRIPTIONS`
defaults keyed by the existing `SLOT` names. `toKebabCase` moves to a shared
module so the factory and the generator use one implementation.

**Registry**: `defineComponent` records every schema; `getDefinitions()`
returns them.

**Generator**: pure `buildManifest(defs)` in `src/manifest/`; a Node script
loads the components through Vite's module runner (no DOM needed: modules
only queue schemas until `init()`), writes `custom-elements.json` at the repo
root (committed, reviewable), and with `--dist` copies it to `dist/` and runs
the community converters for typings and editor data.

**Docs**: `<ApiTable tag kind>` MDX component in the docs site reads the
root manifest; each page keeps its `## Props` / `## Events` / `## Slots`
headings and replaces the table under them.

**CI**: unit tests (vitest), regenerate + `git diff --exit-code`, JSON-schema
validation, type-fixture compile.

## Constraints

- Starts only after the fix-only phase ends.
- pnpm only; lockfile committed.
- No new runtime dependencies.
