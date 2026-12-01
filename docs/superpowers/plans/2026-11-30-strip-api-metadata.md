# Strip API Metadata Implementation Plan

> **Superseded 2026-12-01.** The strip was removed: custom AST rewriting at build time was judged too fragile for ~4.4 kB gzip. API descriptions ship in the bundle.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove API description text (component and prop descriptions, `emits`, `slots`) from the shipped `dist/` bundles, leaving every generated output byte-identical.

**Architecture:** A pure transform, `stripApiMetadata(code, id)`, lives in `src/manifest/strip.ts`, which is dev-only, excluded from the build tsconfig and covered by vitest. A Vite plugin wraps it with `apply: "build"` and `enforce: "post"`, so it sees per-module JS after the TS transform, and only in `vite build`. A post-build script checks `dist/` for any description text taken from `custom-elements.json`.

**Tech Stack:** TypeScript 5.9, Vite 7 (`parseAst` from `vite`), `magic-string` (dev dep), vitest, Node 22.

**Spec:** `docs/superpowers/specs/2026-11-30-strip-api-metadata-design.md`

## Global Constraints
- pnpm only, through `corepack pnpm`. Commit `pnpm-lock.yaml` whenever dependencies change. Don't add runtime `dependencies`.
- No runtime behavior change. `src/manifest/props-baseline.json` is never edited, and the props baseline test and Playwright (40 tests) stay green.
- `custom-elements.json` and all `--dist` converter outputs stay byte-identical. Check with `corepack pnpm manifest && git diff --exit-code custom-elements.json`. Also diff the `dist/` converter outputs before and after.
- The plugin never runs in serve mode, so the dev server, vitest, Playwright and the manifest script are unaffected.
- On any call shape it can't handle, the transform throws with the file and line. It never silently leaves text in place.
- Work on branch `feat/cem-manifest`.

## Review Focus
1. **A description passed as a non-literal**, such as a variable or a concatenation. The build should fail with file:line. Pinned in Task 1 by the test `throws on a non-literal description`.
2. **A string default that looks like a description**, such as `common.label("Carousel")` or `prop.string("placement", "…", "bottom")`. The default must survive and only the description be blanked. Pinned in Task 1 by `keeps defaults`.
3. **w-slot attribute names**, which come from the `SLOT_DESCRIPTIONS` keys. The keys must survive and only the values be blanked. Pinned in Task 1 by `blanks SLOT_DESCRIPTIONS values only`, and at runtime by Playwright.
4. **A new helper added without a table entry.** The post-build check must fail and name the leaked text. Pinned in Task 2, Step 2 (the RED run).
5. **The IIFE bundle** (`dist/waria.iife.js`). It must also be checked, not only `dist/index.js`. Pinned in Task 2 by the check script covering both files.

---

### Task 1: The `stripApiMetadata` transform

**Files:**
- Create: `src/manifest/strip.ts`
- Test: `src/manifest/strip.test.ts`
- Modify: `package.json` / `pnpm-lock.yaml` (`corepack pnpm add -D magic-string`)

**Interfaces:**
- Produces: `export function stripApiMetadata(code: string, id: string): { code: string; map: SourceMap } | null`. It returns `null` when `id` isn't under `/src/components/` or `/src/factory/api/`, after normalising `\` to `/`, or when nothing changed.
- Produces: `export const DESCRIPTION_ARG: Readonly<Record<string, number>>`, the zero-based index of the description argument for each helper:
  `prop.string 1, prop.number 1, prop.boolean 1, prop.oneOf 3, common.value 0, common.label 1, common.disabled 0, common.open 0, common.portal 1, common.required 0, common.name 0, common.placement 1, common.orientation 1`.
  Check each entry against `src/factory/api/props.ts` and correct the table if the signature differs.

Rules, applied to the JS that `parseAst` parses:
1. **`defineComponent({…})` calls:** in the first-argument object, remove the properties keyed `description`, `emits` and `slots`, including their trailing comma.
2. **`prop.X(…)` / `common.X(…)` calls with a table entry:** if the argument at that index exists, it must be a string `Literal` or a `TemplateLiteral` with no expressions. Replace it with `""`. Anything else throws `Error("stripApiMetadata: non-literal description at <id>:<line>")`. If the argument is absent, do nothing (rule 3 handles the default).
3. **Function parameters named `description`:** a parameter with a string-literal default has that default replaced with `""`. This covers `props.ts` and `emits.ts`.
4. **`SLOT_DESCRIPTIONS` object literal:** replace every string property value with `""`, and keep the keys.

- [ ] **Step 1: Write the failing tests** in `src/manifest/strip.test.ts`. Each one feeds a small JS snippet with an id such as `/repo/src/components/x.ts`, or `src/factory/api/props.ts` for rules 3–4.
  - `removes metadata keys`: given `defineComponent({ tag: "w-x", description: "A thing", emits: { a: event("b") }, slots: ["item"], props: [] })`, the output contains `tag: "w-x"` and `props: []`, and contains none of `description`, `emits`, `slots` or `"A thing"`.
  - `blanks description args`: given `prop.oneOf("dir", ["a","b"], "a", "Axis")`, the output is `prop.oneOf("dir", ["a","b"], "a", "")`.
  - `keeps defaults`: given `common.label("Carousel")`, the output is unchanged. Given `prop.string("placement", "Where it goes", "bottom")`, the output keeps `"bottom"` and drops `"Where it goes"`.
  - `blanks default description params`: given `const common = { open: (description = "Whether open") => 1 }` with a props.ts id, the output contains `description = ""`.
  - `blanks SLOT_DESCRIPTIONS values only`: given `export const SLOT_DESCRIPTIONS = { trigger: "Opens it", body: "Content" }`, the output keeps `trigger:` and `body:` and has no `"Opens it"`.
  - `throws on a non-literal description`: `prop.string("a", desc)` throws a message containing `non-literal description` and `:1`.
  - `ignores other files`: `stripApiMetadata(code, "/repo/src/core/cache.ts")` returns `null`.
- [ ] **Step 2: Run** `corepack pnpm test:unit -- src/manifest/strip.test.ts`. Expect FAIL, because the module is missing.
- [ ] **Step 3: Implement** `src/manifest/strip.ts`: walk the AST from `parseAst` (from `vite`) and edit with `MagicString`. Return `{ code: s.toString(), map: s.generateMap({ hires: true, source: id }) }`.
- [ ] **Step 4: Run** `corepack pnpm test:unit` (all pass) and `corepack pnpm exec tsc --noEmit` (clean).
- [ ] **Step 5: Commit**: `feat(build): add transform that strips API metadata`.

### Task 2: Wire it into the build and guard the bundle

**Files:**
- Create: `scripts/check-bundle-metadata.mjs`, `tests/dist-bundle.spec.ts`
- Modify: `vite.config.ts` (add the plugin), `package.json` (`build` script)

**Interfaces:**
- Consumes: `stripApiMetadata` from `src/manifest/strip.ts`.
- Produces: a plugin object inline in `vite.config.ts`: `{ name: "waria:strip-api-metadata", apply: "build", enforce: "post", transform: (code, id) => stripApiMetadata(code, id) }`.
- Produces: `node scripts/check-bundle-metadata.mjs`. It reads the root `custom-elements.json` and collects every non-empty `description` from declarations, attributes, members, events and slots. It searches `dist/index.js` and `dist/waria.iife.js` for each one, as a JSON-escaped string body. It exits 1 and lists every leaked description with the file it appeared in. Otherwise it prints the count checked and exits 0. If a short description legitimately matches unrelated runtime text, add it to a commented `ALLOW` list in the script, and name each entry in the report.

- [ ] **Step 1: Write** `scripts/check-bundle-metadata.mjs` as above. Append `&& node scripts/check-bundle-metadata.mjs` to the `build` script, after `vite build` and before the manifest `--dist` step.
- [ ] **Step 2: Run** `corepack pnpm build`. Expect FAIL: the check lists the leaked descriptions. This is the RED run. Record the count and the vite size lines, including base `dist/index.js` 136.12 kB / 37.06 kB gzip.
- [ ] **Step 3: Add the plugin** to `vite.config.ts`'s `plugins` array.
- [ ] **Step 4: Run** `corepack pnpm build`. Expect PASS, with the check reporting 0 leaks. Record the new size lines. Gzip should be near 32.5 kB.
- [ ] **Step 5: Verify no output changed.** Before Step 3, copy `dist/custom-elements.json`, `dist/types/`, `dist/web-types.json` and `dist/vscode.html-custom-data.json` to a temp folder, then diff them after Step 4. Expect them identical. Run `corepack pnpm manifest && git diff --exit-code custom-elements.json`.
- [ ] **Step 6: Add the bundle smoke test.** Create `tests/dist-bundle.spec.ts`, a Playwright test. Every existing e2e test runs from source through the dev server, so this is the only check that the stripped bundle still works. Skip it with `test.skip` when `dist/waria.iife.js` doesn't exist. It does the following:
  - opens `about:blank`
  - loads the bundle with `page.addScriptTag({ path: "dist/waria.iife.js" })`
  - starts the library the way the README's Usage section shows for script-tag use (check `src/index.ts` and `README.md` for the startup call)
  - asserts that `customElements.get(tag)` is defined for every tag in `custom-elements.json`
  - asserts that one component with a non-default prop default behaves correctly at runtime. For example, `<w-dialog>`'s `closeOnEscape` property is `true`.
- [ ] **Step 7: Run** `corepack pnpm exec tsc --noEmit`, `corepack pnpm test:unit`, `corepack pnpm test:types` and `corepack pnpm test`, which should now be 41 tests. All must pass.
- [ ] **Step 8: Commit**: `build: strip API metadata from the shipped bundle`.
