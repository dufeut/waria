# Custom Elements Manifest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Do not start while the fix-only phase is active** (since 2026-11-30). Confirm with the user that it has ended.

**Goal:** Generate a standard `custom-elements.json`, framework typings, editor data and docs reference tables from the components' own `defineComponent` definitions, so the documented API can no longer drift from the code.

**Architecture:** Component schemas gain `description`, `emits` and `slots`, built with shared helpers in `src/factory/api/`. `defineComponent` records every schema in a registry; a pure `buildManifest()` maps them to the Custom Elements Manifest; a Node script (Vite module runner, no DOM) writes the committed root `custom-elements.json` and, at build time, `dist/` copies plus converter outputs. The docs site renders Props/Events/Slots tables from the root manifest.

**Tech Stack:** TypeScript 5.9, Vite 7, vitest (new dev dep), ajv + `custom-elements-manifest` (schema, new dev deps), `@wc-toolkit/jsx-types`, `custom-element-vuejs-integration`, `custom-element-vs-code-integration`, `custom-element-jet-brains-integration` (new dev deps), Docusaurus 3.9 (docs/), Playwright (existing e2e, untouched).

**Spec:** `docs/superpowers/specs/2026-11-30-custom-elements-manifest-design.md`

## Global Constraints

- pnpm only (`pnpm add -D …`), never npm; commit `pnpm-lock.yaml` with every dependency change.
- No new runtime dependencies (`dependencies` stays empty).
- No runtime behavior change: every prop's `name`, `type`, `default`, `attribute`, `reflect` stays identical (enforced by the baseline test from Task 3).
- Manifest `schemaVersion`: `"2.1.0"`. One module, `path: "dist/index.js"`; declarations sorted by `tagName`.
- Root `custom-elements.json` is committed; written as `JSON.stringify(m, null, 2) + "\n"`.
- DRY: shared attributes use `common.*`, shared events use `emits.*`, slot descriptions default from `SLOT_DESCRIPTIONS`; component-specific props use `prop.*`. No raw `{ name, type, default }` literals remain in `src/components/`.
- Unit tests live next to code as `src/**/*.test.ts` (Playwright's `tests/` matches `*.test.ts`, so never put vitest files there); exclude them in `tsconfig.build.json`.
- Work on branch `feat/cem-manifest`, not `main`.

## Review Focus

1. **A converted default or attribute name silently changes** (e.g. `close-on-escape` default `true` becomes `false`) — expected: identical runtime behavior. Pinned by the baseline comparison in every conversion task (Task 3 fixture).
2. **Props with an explicit `attribute` override** — expected: manifest attribute uses `attribute`, field uses `name`. Pinned in Task 4 `uses attribute override` test.
3. **A component emits an event it never declares** — expected: compile error. Pinned by Task 2 type test and the Task 11 completeness test (every component has `emits`, even `{}`).
4. **Manifest edited by hand or stale after a source change** — expected: CI fails. Pinned in Task 12.
5. **Docs build cannot resolve the manifest outside `docs/`** — expected: docs build passes and tables render. Pinned in Task 13 build step.

---

### Task 1: Shared helpers and naming util

**Files:**
- Create: `src/factory/naming.ts`, `src/factory/api/props.ts`, `src/factory/api/emits.ts`, `src/factory/api/slots.ts`, `src/factory/api/index.ts`
- Modify: `src/factory/define.ts:100-104` (delete local `toKebabCase`, import from `naming.ts`), `src/factory/types.ts` (types below), `src/factory/index.ts` (re-export `./api`)
- Modify: `package.json` (add `vitest`, script `"test:unit": "vitest run"`), `tsconfig.build.json` exclude `"src/**/*.test.ts"`
- Test: `src/factory/api/api.test.ts`

**Interfaces:**
- Produces (types.ts):
  - `PropDefinition` gains `description?: string; values?: readonly string[]`
  - `type DetailTypeName = "string" | "number" | "boolean" | "string[]" | "number[]" | "HTMLElement" | "HTMLElement[]" | "unknown"`
  - `type DetailShape = Readonly<Record<string, DetailTypeName>>`
  - `interface EmitDefinition<S extends DetailShape | undefined = DetailShape | undefined> { description: string; detail?: S }`
  - `type EmitMap = Readonly<Record<string, EmitDefinition>>`
  - `type SlotName = Exclude<keyof typeof SLOT, "items">`; `type SlotSpec = SlotName | readonly [SlotName, string]`
- Produces (naming.ts): `toKebabCase(str: string): string`, `toPascalCase(tag: string): string` (`"w-context-menu"` → `"WContextMenu"`)
- Produces (api): `prop.string(name, description, def = "")`, `prop.number(name, description, def = 0)`, `prop.boolean(name, description, def = false)`, `prop.oneOf<const V extends readonly string[]>(name, values: V, def: V[number], description)` — all return `PropDefinition`; optional last arg `extra?: Pick<PropDefinition, "attribute" | "reflect">`
- Produces: `common.value(description?)`, `common.label(description?)`, `common.disabled(description?)`, `common.open(description?)`, `common.portal(description?)`, `common.required(description?)`, `common.name(description?)`, `common.placement(def: string, description?)`, `common.orientation(def: "horizontal" | "vertical" = "horizontal", description?)` — each with a default description, e.g. label → `"Accessible label (sets aria-label)"`
- Produces: `event<const S extends DetailShape | undefined = undefined>(description: string, detail?: S): EmitDefinition<S>`; `emits.openClose()` → `{ open: EmitDefinition; close: EmitDefinition }`; `emits.change<const S extends DetailShape>(detail: S, description?)` → `{ change: EmitDefinition<S> }`
- Produces: `SLOT_DESCRIPTIONS: Record<SlotName, string>` (one line per slot in `SLOT`), `resolveSlots(specs: readonly SlotSpec[]): { name: string; description: string }[]`

- [ ] **Step 1: Create branch** — `git switch -c feat/cem-manifest`; `pnpm add -D vitest`.
- [ ] **Step 2: Write failing tests** in `src/factory/api/api.test.ts`:
  - `toKebabCase("closeOnEscape") === "close-on-escape"`; `toPascalCase("w-context-menu") === "WContextMenu"`
  - `prop.boolean("modal", "Modal", true)` deep-equals `{ name: "modal", type: Boolean, default: true, description: "Modal" }`
  - `prop.oneOf("direction", ["horizontal", "vertical"], "horizontal", "Axis")` has `type: String`, `values: ["horizontal","vertical"]`, `default: "horizontal"`
  - `common.orientation("vertical").default === "vertical"`; `common.label().description` non-empty
  - `emits.openClose()` has keys `open`, `close`, each with non-empty description
  - `resolveSlots(["trigger", ["item", "Tree item"]])` → `[{ name: "trigger", description: SLOT_DESCRIPTIONS.trigger }, { name: "item", description: "Tree item" }]`
  - `Object.keys(SLOT_DESCRIPTIONS).sort()` equals `Object.keys(SLOT).filter(k => k !== "items").sort()`
- [ ] **Step 3: Run** `pnpm test:unit` — FAIL (modules missing).
- [ ] **Step 4: Implement** the files above; `define.ts` imports `toKebabCase` from `./naming`.
- [ ] **Step 5: Run** `pnpm test:unit` — PASS; `pnpm exec tsc --noEmit` — clean.
- [ ] **Step 6: Commit** — `feat(factory): add shared prop, event and slot helpers`

### Task 2: Schema fields and typed `emit`

**Files:**
- Modify: `src/factory/types.ts` (`ComponentSchema`, `ComponentContext`), `src/factory/define.ts:393` (`defineComponent` generics), `src/factory/context.ts:125` (`emit` signature only; body unchanged)
- Test: `src/factory/emit-types.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces:
  - `type DetailOf<E extends EmitDefinition>` — maps `{ value: "string" }` to `{ value: string }`, `"string[]"` to `string[]`, `"HTMLElement"` to `HTMLElement`, etc.; `undefined` detail → `undefined`
  - `ComponentSchema<T, E extends EmitMap = EmitMap>` gains `description?: string; emits?: E; slots?: readonly SlotSpec[]`; `setup?: (ctx: ComponentContext<T, E>) => void | CleanupFn`
  - `ComponentContext<T, E extends EmitMap = EmitMap>.emit<K extends keyof E & string>(event: K, detail?: DetailOf<E[K]>, options?: CustomEventInit): boolean`
  - `defineComponent<T extends HTMLElement = HTMLElement & WComponent, const E extends EmitMap = EmitMap>(schema: ComponentSchema<T, E>): void` — when `emits` is absent `E` stays `EmitMap`, so unconverted components still compile.

- [ ] **Step 1: Write failing type test** `src/factory/emit-types.test.ts` using vitest `expectTypeOf` plus `// @ts-expect-error` lines:
  - a schema with `emits: { select: event("x", { value: "string" }) }` → inside `setup`, `ctx.emit("select", { value: "a" })` compiles
  - `// @ts-expect-error` `ctx.emit("change", …)` (undeclared)
  - `// @ts-expect-error` `ctx.emit("select", { value: 1 })`
  - a schema without `emits` → `ctx.emit("anything", 1)` compiles
- [ ] **Step 2: Run** `pnpm exec tsc --noEmit` — FAIL.
- [ ] **Step 3: Implement** the generics above.
- [ ] **Step 4: Run** `pnpm exec tsc --noEmit` and `pnpm test:unit` — PASS; `pnpm build` — PASS.
- [ ] **Step 5: Commit** — `feat(factory): declare emits and slots on schemas, type ctx.emit`

### Task 3: Definitions registry and props baseline

**Files:**
- Modify: `src/factory/define.ts` (module-level `const definitions: ComponentSchema[] = []`, push in `defineComponent` before the init branch; `export function getDefinitions(): readonly ComponentSchema[]`), `src/factory/index.ts` (export it; NOT from `src/index.ts` — internal)
- Create: `src/manifest/load.ts` — `loadDefinitions(): Promise<readonly ComponentSchema[]>` (imports `../components` then returns `getDefinitions()`)
- Create: `src/manifest/props-baseline.json` (generated once in Step 3, then committed and never regenerated)
- Test: `src/manifest/registry.test.ts`

**Interfaces:**
- Produces: `getDefinitions()`, `loadDefinitions()`, and the baseline file shape `Record<tag, Array<{ name; type: "String"|"Number"|"Boolean"|"Array"|"Object"; default; attribute?; reflect? }>>`
- Produces (test util, `src/manifest/test-utils.ts`): `propsSnapshot(defs): BaselineShape` — same shape, used by the baseline test and every conversion task.

- [ ] **Step 1: Write failing test** `registry.test.ts`: after `loadDefinitions()`, the tag set equals the 34 tags from `grep -ho 'tag: "w-[a-z-]*"' src/components/*.ts` (33 components + `w-slot`), and importing runs in vitest's Node environment with no DOM.
- [ ] **Step 2: Run** `pnpm test:unit` — FAIL.
- [ ] **Step 3: Implement** registry + loader; write the baseline once with a throwaway vitest-run snippet using `propsSnapshot`, commit the JSON.
- [ ] **Step 4: Add test** `props match baseline`: `propsSnapshot(await loadDefinitions())` deep-equals `props-baseline.json`. Run `pnpm test:unit` — PASS.
- [ ] **Step 5: Commit** — `feat(manifest): record component definitions and pin props baseline`

### Task 4: `buildManifest()`

**Files:**
- Create: `src/manifest/build.ts`
- Modify: `package.json` (add `custom-elements-manifest`, `ajv` dev deps)
- Test: `src/manifest/build.test.ts`

**Interfaces:**
- Consumes: `ComponentSchema`, `toKebabCase`, `toPascalCase`, `resolveSlots`.
- Produces: `buildManifest(defs: readonly ComponentSchema[]): Package` (`Package` from `custom-elements-manifest/schema`).

Mapping (decided):
- declaration: `{ kind: "class", customElement: true, name: toPascalCase(tag), tagName: tag, description, attributes, members, events, slots }`
- attribute: `{ name: attribute ?? toKebabCase(name), fieldName: name, type: { text }, default?, description? }`; member: `{ kind: "field", name, attribute, type, default?, description? }`
- type text: `values` → `'"a" | "b"'`; else String→`string`, Number→`number`, Boolean→`boolean`, Array→`unknown[]`, Object→`object`
- default: `JSON.stringify(default)`; omitted when `undefined`
- event: `{ name, description, type: { text: detail ? "CustomEvent<{ k: t; … }>" : "CustomEvent" } }`
- exports: one `{ kind: "custom-element-definition", name: tag, declaration: { name, module: "dist/index.js" } }` per tag

- [ ] **Step 1: Write failing tests** with hand-built schemas:
  - `uses attribute override`: `{ name: "foo", attribute: "data-foo" }` → attribute `data-foo`, `fieldName` `foo`
  - camelCase → kebab attribute (`closeOnEscape` → `close-on-escape`)
  - `values` → union text; Boolean default `true` → `"true"`
  - event with detail `{ item: "string", expanded: "boolean" }` → `CustomEvent<{ item: string; expanded: boolean }>`
  - declarations sorted by tag; `schemaVersion === "2.1.0"`
  - output validates against `custom-elements-manifest/schema.json` with ajv (`strict: false`)
- [ ] **Step 2: Run** `pnpm test:unit` — FAIL.
- [ ] **Step 3: Implement** `buildManifest`.
- [ ] **Step 4: Run** `pnpm test:unit` — PASS.
- [ ] **Step 5: Commit** — `feat(manifest): map component definitions to a Custom Elements Manifest`

### Task 5: Manifest script

**Files:**
- Create: `scripts/manifest.mjs`
- Modify: `package.json` scripts: `"manifest": "node scripts/manifest.mjs"`
- Create: `custom-elements.json` (generated, committed)

**Interfaces:**
- Consumes: `loadDefinitions`, `buildManifest`.
- Produces: `pnpm manifest` → writes root `custom-elements.json`; `pnpm manifest --dist` → also writes `dist/custom-elements.json` (outputs extended in Task 12).

- [ ] **Step 1: Implement** with Vite's `runnerImport("/src/manifest/load.ts")` and `runnerImport("/src/manifest/build.ts")` (Vite ≥6.1). Fallback if unavailable: `createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" })` + `ssrLoadModule`, then `server.close()`.
- [ ] **Step 2: Run** `pnpm manifest` — file written, 34 declarations (`node -e` count check).
- [ ] **Step 3: Run** `pnpm manifest` again — `git diff --exit-code custom-elements.json` clean (deterministic).
- [ ] **Step 4: Commit** — `build: add manifest script and commit custom-elements.json`

### Tasks 6–11: Convert components (one task per group)

Each conversion task has the same shape; only the component list differs.

**Files:** the group's `src/components/*.ts`; `src/manifest/definitions.test.ts` (created in Task 6); `custom-elements.json` (regenerated).

**Interfaces:**
- Consumes: Task 1 helpers, Task 2 schema fields, `propsSnapshot` + baseline (Task 3).
- Produces: converted schemas; `CONVERTED` tag list in `definitions.test.ts` extended by this group.

**Description sources, in order:** the current docs page tables (`docs/docs/<category>/<page>.mdx`), then the source code for anything the page lacks or gets wrong. Known gaps to fill: Avatar `shape`/`decorative`/`label`; Toast `dismissible`/`label`/`portal`; Context Menu `portal`, `close` event; Tree `multiselect` (and drop the docs' nonexistent `label`); Collapsible `disabled`; Choice `required`; Select `label`, `close` event; Range/Spinbutton `name`; Toolbar `action` event; Treegrid `expand`/`collapse`/`select`/`selectionCleared`.

- [ ] **Step 1: Write/extend failing test** in `definitions.test.ts`, `it.each(CONVERTED)`:
  - schema has non-empty `description`
  - every prop has non-empty `description`
  - schema has `emits` (may be `{}`) and every entry has a description
  - every `ctx.emit("<name>"` string in the component's source file is a key of `emits` (read the file with `node:fs`, regex `emit\("([^"]+)"`)
  - `slots` covers every `SLOT.<name>` the source file references (regex `SLOT\.(\w+)`, `items` → `item`)
  - group's entries of `propsSnapshot(defs)` equal the baseline
- [ ] **Step 2: Run** `pnpm test:unit` — FAIL for the group's tags.
- [ ] **Step 3: Convert** each component: `description`, props via `common.*`/`prop.*` (`prop.oneOf` where the code accepts a fixed set, e.g. `orientation`, `direction`, `variant`), `emits` via `event`/`emits.*`, `slots` via names (override text only when the default doesn't fit).
- [ ] **Step 4: Run** `pnpm test:unit`, `pnpm exec tsc --noEmit`, `pnpm build`, `pnpm test` (existing Playwright) — all PASS.
- [ ] **Step 5: Run** `pnpm manifest`; review the diff for the group.
- [ ] **Step 6: Commit** — `feat(<group>): declare API metadata for <components>`

Groups:
- **Task 6 — Disclosure:** accordion, collapsible, tabs, tree (creates `definitions.test.ts`)
- **Task 7 — Navigation:** breadcrumb, navigation (`w-nav`), toolbar, view
- **Task 8 — Layout:** aspect-ratio, avatar, carousel, link, scrollbar, separator, split, slot (`w-slot`)
- **Task 9 — Form:** choice, label, range, select, spinbutton, switch, toggles
- **Task 10 — Overlay:** context-menu, dialog, hover-card, menu, popover, toast, tooltip
- **Task 11 — Feedback & Data:** feed, progressbar, grid, treegrid. Then replace `CONVERTED` with all tags from `getDefinitions()` (completeness), and add a test that `src/components/*.ts` contains no `{ name: "` prop literals (DRY rule).

### Task 12: Distribution outputs and CI

**Files:**
- Modify: `scripts/manifest.mjs` (`--dist` outputs), `package.json`, `.github/workflows/ci.yml`
- Create: `tests/types/tsconfig.json`, `tests/types/preact.tsx`, `tests/types/react.tsx`
- Dev deps: `@wc-toolkit/jsx-types`, `custom-element-vuejs-integration`, `custom-element-vs-code-integration`, `custom-element-jet-brains-integration`, `preact`, `@types/react`

**Interfaces:**
- Produces in `dist/`: `custom-elements.json`, `types/jsx.d.ts` (Preact, React 19, Solid augmentations), `types/vue.d.ts`, `vscode.html-custom-data.json`, `web-types.json`. Configure each converter per its README to write exactly these paths.
- `package.json`: `"customElements": "dist/custom-elements.json"`, `"web-types": "dist/web-types.json"`, exports `"./custom-elements.json"`, `"./vscode.html-custom-data.json"`, `"./web-types.json"`, `"./jsx": { "types": "./dist/types/jsx.d.ts" }`, `"./vue": { "types": "./dist/types/vue.d.ts" }`; `"build"` appends `&& node scripts/manifest.mjs --dist`; `"test:types": "tsc -p tests/types"`.

- [ ] **Step 1: Write failing type fixtures**: `preact.tsx`/`react.tsx` import the generated JSX types; `<w-tree multiselect value="a" />` and `<w-split direction="vertical" min={10} />` compile; `// @ts-expect-error` on `<w-split direction="diagonal" />`.
- [ ] **Step 2: Run** `pnpm build && pnpm test:types` — FAIL.
- [ ] **Step 3: Implement** the `--dist` outputs and package fields.
- [ ] **Step 4: Run** `pnpm build && pnpm test:types` — PASS; `pnpm pack --dry-run` lists all five outputs.
- [ ] **Step 5: CI** — in `ci.yml` after Type check add steps: `pnpm test:unit`; `pnpm manifest && git diff --exit-code custom-elements.json` (stale check); after Build: `pnpm test:types`.
- [ ] **Step 6: Commit** — `build: ship manifest, framework typings and editor data`

### Task 13: Docs tables from the manifest

**Files:**
- Create: `docs/src/components/ApiTable.tsx`
- Modify: all 33 component pages under `docs/docs/{navigation,layout,disclosure,form,overlay,feedback,data}/`; `.github/workflows/docs.yml` (add `custom-elements.json` to both `paths` lists)
- Test: `src/manifest/docs.test.ts`

**Interfaces:**
- Consumes: root `custom-elements.json` via `import manifest from "@site/../custom-elements.json"`.
- Produces: `<ApiTable tag="w-tree" kind="props" | "events" | "slots" />` rendering markdown-style tables:
  - props: Prop | Type | Default | Description
  - events: Event | Detail | Description (detail = text inside `CustomEvent<…>`, `—` when none)
  - slots: Slot | Description
  - renders nothing when the list is empty

- [ ] **Step 1: Write failing test** `docs.test.ts`: for every tag in the manifest, some page under `docs/docs/` contains `<ApiTable tag="<tag>" kind="props"`; and contains `kind="events"` / `kind="slots"` iff that declaration has events / slots; and no page under those folders still has a `| Prop ` table header.
- [ ] **Step 2: Run** `pnpm test:unit` — FAIL.
- [ ] **Step 3: Implement** `ApiTable`; on each page keep `## Props` / `## Events` / `## Slots` headings, replace the tables with the component, add missing `## Events` / `## Slots` sections where the manifest has entries. Usage, Keyboard, Methods, Styling, Accessibility stay handwritten. Exclude `w-slot` from the page check (no page).
- [ ] **Step 4: Run** `pnpm test:unit` — PASS; `cd docs && ./node_modules/.bin/docusaurus build` — SUCCESS, no broken-link warnings; open `build/disclosure/tree/index.html` and confirm the events table lists `select` and `toggle`.
- [ ] **Step 5: Commit** — `docs: render API tables from custom-elements.json`

### Task 14: Retire `waria.d.ts` and document the outputs

**Files:**
- Delete: `waria.d.ts`
- Create: `docs/docs/concepts/typescript-and-editors.mdx`
- Modify: `README.md` (new "Editor & framework support" section after "Event Handlers")

- [ ] **Step 1: Write** the concepts page: how tools find `custom-elements.json`; JSX typings import (`@dufeut/waria/jsx`) for Preact/React/Solid; Vue (`@dufeut/waria/vue`); VS Code `"html.customData": ["./node_modules/@dufeut/waria/dist/vscode.html-custom-data.json"]`; JetBrains reads `web-types` automatically; editors with a Custom Elements language server read the manifest directly.
- [ ] **Step 2: Delete** `waria.d.ts`; `git grep -n "waria.d.ts"` returns nothing.
- [ ] **Step 3: Run** `pnpm build`, `pnpm test:unit`, `pnpm test:types`, docs build — all PASS.
- [ ] **Step 4: Commit** — `docs: document typings and editor support; remove handwritten waria.d.ts`
