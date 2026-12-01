# Strip API metadata from the shipped bundle: design

> **Superseded 2026-12-01.** The strip was removed: custom AST rewriting at build time was judged too fragile for ~4.4 kB gzip. API descriptions ship in the bundle.

## Intent

The Custom Elements Manifest work put the API metadata (component and prop
descriptions, `emits`, `slots`) on the runtime schema objects. Nothing at
runtime reads it. It exists only for `scripts/manifest.mjs`. It added about
10 kB raw / 4.5 kB gzip (+14%) to `dist/index.js`. The shipped bundle
should go back to its previous size, and every generated output must stay
byte-identical.

## Goals
- `dist/index.js` (ES and IIFE) contains no description text from the
  manifest.
- `custom-elements.json` and every `--dist` converter output are unchanged.
- No runtime behavior change: the props baseline and Playwright stay green.
- A test fails if description text ever leaks back into the bundle.

## Non-goals
- Changing how components declare metadata (the single source of truth stays).
- Shrinking anything else in the bundle.

## Approaches
- **A. Build-only Vite plugin (chosen).** It uses `apply: "build"` and runs
  after the TS transform. It parses each module with Rollup's parser and
  edits with magic-string. In `defineComponent({...})` it drops the
  `description`, `emits` and `slots` keys. It blanks the description argument
  of `prop.*` / `common.*` calls, using a position table that lives next to
  the helpers. It blanks the helpers' default description parameters and the
  values of `SLOT_DESCRIPTIONS` (w-slot still needs the keys). The dev
  server, vitest, Playwright and the manifest script (Vite `createServer` in
  serve mode) never run it, so the outputs are untouched.
- B. Sidecar description files. Rejected: every prop name would be repeated,
  which breaks the single source of truth.
- C. A compile-time flag at each call site (`__DOCS__ ? "…" : undefined`).
  Rejected: it adds noise to all 34 components.

The user picked A.

## Constraints
- No new runtime dependencies. `magic-string` and Rollup's `this.parse` are
  already available through Vite. Add `magic-string` as a dev dependency only
  if it isn't directly importable. pnpm only, and commit the lockfile.
- The plugin must fail the build loudly on any call shape it can't handle,
  for example a non-literal where it expects a description argument, rather
  than silently leaving text in.

## Left to the builder
- Plugin file location (e.g. `scripts/vite-strip-api-metadata.ts` or under
  `src/manifest/`) and whether the position table is exported from
  `src/factory/api/`.
- How the leak test gets a built bundle: build in the test, or check
  `dist/` after `pnpm build` in a separate script that CI runs after Build.
