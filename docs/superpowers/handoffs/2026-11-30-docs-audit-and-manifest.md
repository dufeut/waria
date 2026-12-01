# Handoff: Custom Elements Manifest, then strip metadata, merge, push

**Status (2026-11-30):** the manifest project is complete and reviewed on
branch `feat/cem-manifest`, which is not pushed. One follow-up plan, approved
by the user, is written but not started. When it's done the user wants:
**merge into `main`, re-run all tests, push `main`, delete the branch.**

The fix-only phase that began 2026-11-30 has ended; the user confirmed this.

## Start here

1. `git switch feat/cem-manifest`.
2. Execute `docs/superpowers/plans/2026-11-30-strip-api-metadata.md`, which
   has its spec at `docs/superpowers/specs/2026-11-30-strip-api-metadata-design.md`.
   - Two tasks: a pure transform `src/manifest/strip.ts`, then a build-only
     Vite plugin, a post-build leak check and a Playwright smoke test of
     `dist/waria.iife.js`.
   - The user approved the plan. Recommended execution is native (implement
     inline), then one whole-change review on the most capable model.
3. Then: `git switch main && git pull && git merge feat/cem-manifest`. Run
   the full verification (below) on the merged result, then `git push origin
   main` and `git branch -d feat/cem-manifest`. If tests fail after the
   merge, stop and leave the branch in place.

## Environment

- Windows, Git Bash or PowerShell. `pnpm` isn't on PATH, so use
  `corepack pnpm …`. Never use npm.
- `core.autocrlf=true`. `.gitattributes` pins `custom-elements.json` to LF.
  A `git status` of `M` with an empty diff is only line endings.
- Full verification:
  - `corepack pnpm exec tsc --noEmit`
  - `corepack pnpm test:unit` (vitest, 335 tests; collects only
    `src/**/*.test.ts`)
  - `corepack pnpm build`
  - `corepack pnpm test:types`
  - `corepack pnpm test` (Playwright, 40 tests, dev server, msedge)
  - `corepack pnpm manifest && git diff --exit-code custom-elements.json`
  - docs build, from `docs/`: `node node_modules/@docusaurus/core/bin/docusaurus.mjs build`

## What the branch contains

Spec: `docs/superpowers/specs/2026-11-30-custom-elements-manifest-design.md`.
Plan: `docs/superpowers/plans/2026-11-30-custom-elements-manifest.md`.

- **Single source of truth.** Every component's `defineComponent` schema
  declares:
  - `description`, with each prop built through `prop.*` / `common.*`
    (`src/factory/api/`);
  - `emits` (`event()` / `emits.*`, typed details);
  - `slots` (names, with defaults from `SLOT_DESCRIPTIONS`).

  `ctx.emit` is typed, so an undeclared event name fails to compile.
- **Registry and builder.** `getDefinitions()` lists every registered
  component. `src/manifest/build.ts` is a pure `buildManifest()` that
  produces CEM 2.1.0. `scripts/manifest.mjs` loads the components through
  Vite `createServer` + `ssrLoadModule` and writes the committed root
  `custom-elements.json`. With `--dist`, which `build` runs, it also writes
  `dist/custom-elements.json`, `dist/types/jsx.d.ts` (Preact, React 19,
  Solid 1.x), `dist/types/vue.d.ts`, `dist/vscode.html-custom-data.json` and
  `dist/web-types.json`. The package.json fields and exports point at all of
  these.
- **Tests in `src/manifest/`.**
  - The frozen props baseline (`props-baseline.json`, never edit it).
  - Completeness: every component has a description, described props,
    declared emits and declared slots.
  - DRY: no prop literals, and shared props must use `common.*`.
  - Schema validation of the real manifest.
  - Every docs page uses `<ApiTable>`.
- **CI** (`.github/workflows/ci.yml`): unit tests, the manifest stale check
  and `test:types`. The docs workflow also triggers on `custom-elements.json`.
- **Docs.**
  - Pages render their Props, Events and Slots tables from the manifest via
    `docs/src/components/ApiTable.tsx`.
  - About 40 docs-vs-code contradictions are fixed.
  - The new page `docs/docs/concepts/typescript-and-editors.mdx` covers the
    typings. They are types-only imports placed in a `.d.ts`, and
    `moduleResolution` must be `bundler`, `node16` or `nodenext`.
  - Handwritten `waria.d.ts` is deleted.
- **Adding a component.** Declare `description`, `emits` and `slots`, build
  props with `common.*` / `prop.*`, run `corepack pnpm manifest`, and commit
  `custom-elements.json`.

## Decisions and notes for the user

- **Bundle size.** This is what the strip plan fixes. `dist/index.js` is
  136.12 kB / 37.06 kB gzip, up from 126.26 / 32.49 on `main`, because the
  description strings ship but nothing reads them.
- **Release note.** `ctx.emit<T>(…)`'s type argument is now the event name
  rather than the detail type. Untyped `ctx.emit("x", d)` still works.
  Done: it's under `Unreleased` in `CHANGELOG.md`, which the release
  workflow now puts above the generated notes.
- **Typings limits** (documented on the concepts page):
  - Solid 2.x isn't supported by the converter.
  - Including both the `jsx` and `vue` entries may conflict.
  - Element refs are typed as the generic `WComponent`.
- **Controller rulings made during execution:**
  - Tests read files through `import.meta.glob(?raw)`, not `node:fs`; there
    are no `@types/node`.
  - `src/manifest` is excluded from `tsconfig.build.json`.
  - Slots that belong to a nested child go in the per-tag `FOREIGN_SLOTS`
    list in `definitions.test.ts` (only `w-label` uses it).
  - Handwritten docs errors were fixed after checking them against the code.
  - The spec, plan and handoff under `docs/superpowers/` still mention
    `waria.d.ts` as history.

## Deferred, not blocking

- `emit` regex in the tests matches only double-quoted literals.
- No Vue or Solid type fixture. A Vue compile was smoke-tested once.
- The `/// <reference types>` form is documented but has no fixture.
- `common.required`'s default description ("Marks the field as required")
  is misleading; both callers override it.
- **Pre-existing, outside this work:**
  - The `spinbutton.ts` attribute observer compares `"pageStep"` instead of
    `"page-step"`.
  - Boolean props that default to `true` can't be turned off through the
    HTML attribute.
  - `files: ["dist"]` also ships `dist/_examples.d.ts` and `dist/main.d.ts`.
