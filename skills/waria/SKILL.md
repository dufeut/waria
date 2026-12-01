---
name: waria
description: Build accessible UI with Waria (@dufeut/waria), a library of unstyled, framework-agnostic web components (w-tabs, w-dialog, w-menu, w-select, w-accordion and 28 more). Use when writing or editing markup that uses w-* elements, when adding interactive widgets to a page that has @dufeut/waria installed, or when styling Waria components.
---

# Waria

Waria provides behavior and accessibility (ARIA roles and states, keyboard
support, focus management) for markup you write. It ships no visual styles.
Your job is to write the correct slot structure; the component does the rest.

Correct markup for every component is in
[references/components.md](references/components.md). Read the entry for a
component before writing it: the slot structure differs per component and is
easy to guess wrong.

## Setup

```ts
import { App } from "@dufeut/waria";

App.start(); // registers every w-* element; call once
```

Without a bundler:

```html
<script src="https://unpkg.com/@dufeut/waria/dist/waria.iife.js"></script>
<script>waria.App.start();</script>
```

`App.start()` also runs the client-side router used by `w-nav` and `w-view`.
Options: `{ hash: true }` for `#/path` URLs on static hosting,
`{ native: true }` for server-rendered sites where links do full page loads,
`{ hash: true, scroll: true }` for a single long page with sections.

## The slot pattern

These rules apply to every component. Most mistakes break one of them.

1. **Slots are `<w-slot>` elements with a boolean attribute naming the slot:**
   `<w-slot trigger>`, `<w-slot body>`, `<w-slot item>`. Never use the native
   `slot="..."` attribute; Waria ignores it.
2. **Each `<w-slot>` wraps exactly one element, and that element gets the
   behavior.** Waria puts roles, ARIA state and focus on the wrapped child
   (`w-slot[trigger] > *`), not on the `w-slot`. Wrap a real element:
   `<w-slot trigger><button>Open</button></w-slot>`, never bare text.
3. **Use the right native element inside.** Triggers, tabs, menu items and
   toggle buttons should be `<button>`; links should be `<a>` or `<w-link>`;
   spinbutton input should be `<input>`.
4. **Container slots wrap one container element that holds the child slots.**
   Tabs: `<w-slot list><div>...tabs...</div></w-slot>` and
   `<w-slot panels><div>...panels...</div></w-slot>`. Menus and selects work
   the same way with `body` and `menu`. Do not put child slots directly inside
   a container slot without the wrapper element.
5. **Names link related parts.** Put `name="..."` on the `w-slot` or on its
   child (both work). A tab and its panel share a name; the component's
   `value` attribute holds the selected name(s), comma-separated when several
   can be selected.
6. **Exception: `w-select` options use `value="..."` on the option element**,
   not `name`.

## State and attributes

- Attributes are the API: `<w-dialog open>`, `<w-tabs value="settings">`,
  `<w-switch pressed>`. The same names are properties
  (`el.open = true`, `el.value = "settings"`). Multi-word attributes are
  kebab-case (`close-on-escape`) and camelCase as properties (`closeOnEscape`).
- To open or close any overlay (dialog, popover, menu, select, toast,
  tooltip, hover-card, context-menu) from code, set `el.open = true / false`.
- Components keep their attributes in sync, so read `el.value` or
  `el.open` for current state.

## Events

Components dispatch plain DOM events: `change`, `open`, `close`, `select`,
`toggle`, and a few component-specific ones. Data is on `event.detail`.

```js
document.querySelector("w-tabs").addEventListener("change", (e) => {
  console.log(e.detail.value);
});
```

Inline handlers use a `w-` prefix, with `event` in scope:
`<w-menu w-select="run(event.detail)">`.

Frameworks: Vue `@change="..."`, Svelte `on:change={...}`, React 19
`onchange={...}`. In React 18 attach listeners with a ref and
`addEventListener`.

## Styling

Waria puts only the CSS it needs to function (positioning, show/hide,
orientation layout) in `@layer waria`. Any CSS you write outside a layer wins
without `!important`. You own colors, spacing, typography, borders and
transitions.

Style state through the attributes Waria sets, not through classes you toggle
yourself:

```css
w-tabs w-slot[tab] > [aria-selected="true"] { font-weight: 600; }
w-accordion w-slot[trigger] > [aria-expanded="true"] { background: #eef; }
w-toggles w-slot[item] > [aria-pressed="true"] { background: #6366f1; }
w-choice w-slot[opt] > [aria-checked="true"] { border-color: #6366f1; }
w-nav [aria-current] { text-decoration: underline; } /* "page", or "location" in scroll mode */
w-dialog[open] { /* host reflects state attributes */ }
```

Target slotted content with `w-component w-slot[name] > *`. Utility classes
(Tailwind and similar) go on the elements inside the slots.

Overlays (dialog, popover, menu, select, tooltip, hover-card, context-menu,
toast) move their content to a container at the end of `<body>` while open,
so selectors scoped to the host stop matching. Style overlay content by role
or by your own class on the slotted element:
`[role="dialog"]`, `[role="menu"]`, `[role="tooltip"]`, `[role="listbox"]`.

Continuous values are exposed as custom properties on the host:
`--w-knob` and `--w-fill` on `w-range`, `--w-fill` on `w-progressbar`.

## Accessibility

- Give every widget an accessible name: the `label` attribute where the
  component has one (`w-dialog`, `w-nav`, `w-range`, `w-switch`, ...), or
  `aria-label` otherwise (`w-tree`).
- Do not add `role`, `aria-*` state or `tabindex` to slotted elements
  yourself. Waria manages them and will overwrite or conflict with yours.
- Keep main content and links in plain HTML. Waria components need
  JavaScript to work, so content that must be readable without it, or
  before scripts run, should not live only inside overlays or hidden panels.

## TypeScript and editors

- JSX (React 19, Preact, Solid 1.x): add `import "@dufeut/waria/jsx";` to a
  `.d.ts` file. Vue: `import "@dufeut/waria/vue";` in a `.d.ts` file. Both are
  types only; never import them from runtime code.
- VS Code: add
  `"html.customData": ["./node_modules/@dufeut/waria/dist/vscode.html-custom-data.json"]`
  to `.vscode/settings.json`.
- Full attribute, event and slot reference for every element:
  `node_modules/@dufeut/waria/dist/custom-elements.json`. Its `slots` entries
  are written as `<w-slot name>` children.

## Common mistakes

| Wrong | Right |
| --- | --- |
| `<button slot="trigger">` | `<w-slot trigger><button>...</button></w-slot>` |
| `<w-slot trigger>Open</w-slot>` | `<w-slot trigger><button>Open</button></w-slot>` |
| Tabs and panels directly inside `w-tabs` | Inside `<w-slot list><div>` and `<w-slot panels><div>` |
| `data-value="x"` on a choice or toggle option | `name="x"` |
| `name="x"` on a `w-select` option | `value="x"` on the option element |
| Toggling an `.active` class for state | Style `[aria-selected]`, `[aria-expanded]`, `[aria-pressed]` |
| Styling overlay content via `w-dialog .panel` | `[role="dialog"]` or a class on the slotted element |
| Adding `role="tab"` or `aria-selected` yourself | Leave ARIA to Waria |
