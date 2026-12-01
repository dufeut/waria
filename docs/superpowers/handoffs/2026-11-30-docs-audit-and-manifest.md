# Handoff — docs audit, then Custom Elements Manifest

**Context:** Fix-only phase (since 2026-11-30, after v0.1.6): no new features,
only fixes, docs, tests and housekeeping. A docs audit on 2026-11-30 led to an
agreed post-freeze project.

**Status (2026-11-30): audit fixes shipped; manifest project planned, not
started.**

## Shipped on `main`

- 914b7fd: docs category "Core" renamed to **Disclosure** (`docs/docs/core/`
  → `docs/docs/disclosure/`, so `/docs/core/*` URLs now 404, no redirect).
  Sidebar order: Concepts, Navigation, Layout, Disclosure, Form, Overlay,
  Feedback, Data. Cheat sheet and README table follow it.
- c50b2c6: README lists Feed under Feedback (matches `feedback/feed.mdx`);
  cheat sheet adds `w-split`, links Routing (the `App` API, not an element),
  and says 33 components.
- cb831e0, 85f3dfb: `waria.d.ts` gains `w-split` (`direction`, `min`,
  `step`) and drops the nonexistent `w-select` `placement`.
- 0578d45: `tree.mdx` names the events `w-tree` really fires: `select`
  `{ value }` and `toggle` `{ item, expanded }`.

`src/components/index.ts` still says `// Core Components`, on purpose: that
group also holds Switch and Choice, and it is about import order, not the
docs category.

## Still open (fix-phase allowed)

Docs pages are missing API the components have. The manifest project's
Task 13 generates these tables, so either fix them by hand now or wait:

- Events: Treegrid `expand`, `collapse`, `select`, `selectionCleared` (page
  has no Events section); Toolbar `action`; Select and Context Menu `close`.
- Attributes: Avatar `shape`/`decorative`/`label`; Toast
  `dismissible`/`label`/`portal`; Context Menu `portal`; Tree `multiselect`
  (and `tree.mdx` lists a `label` prop that does not exist); Collapsible
  `disabled`; Choice `required`; Select `label`; Range and Spinbutton `name`.

## Next project (after the freeze)

Generate a standard `custom-elements.json` from the `defineComponent`
definitions, then typings (Preact, React 19, Solid, Vue), editor data and
docs tables from it; retire handwritten `waria.d.ts`. Shared helpers first
(DRY was the user's explicit requirement); emitted events are declared under
`emits` because `events` already means DOM delegation.

- Spec: `docs/superpowers/specs/2026-11-30-custom-elements-manifest-design.md`
- Plan: `docs/superpowers/plans/2026-11-30-custom-elements-manifest.md`
  (14 tasks, branch `feat/cem-manifest`; recommended execution:
  subagent-driven)

Confirm with the user that the fix-only phase has ended before starting.
