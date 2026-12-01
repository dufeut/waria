# Changelog

Notes for each release. Before tagging, rename `Unreleased` to the version
(for example `## v0.1.7`): the release workflow puts that section at the top
of the GitHub Release, above the generated list of changes.

## Unreleased

### Breaking

- **`ctx.emit<T>(…)`: the type argument is now the event name, not the
  detail type.** Components that declare `emits` get a typed `ctx.emit`: the
  event name must be one of the declared events and the detail is checked
  against that event's declared shape. Code that passed the detail type
  explicitly must change:

  ```ts
  // Before
  ctx.emit<{ value: string }>("change", { value });
  // After: name the event, or leave the type argument out
  ctx.emit<"change">("change", { value });
  ctx.emit("change", { value });
  ```

  Components without `emits` are unaffected: `ctx.emit("x", detail)` still
  accepts any name and any detail.

- **The `@layer waria` sheet now ships only structural CSS.** Rules that set
  looks rather than behavior are gone; add them to your own CSS if you relied
  on them:
  - `w-avatar`: background, text color, font size, `border-radius` and size.
  - `w-link`: the `color`/`text-decoration: inherit` reset on the inner `<a>`
    and `opacity: 0.5` when disabled (it stays `pointer-events: none`).
  - `w-separator`: `background` and `opacity`. Thickness stays at 1px and can
    now be set with `--w-separator-size`.
  - `w-label[disabled] > label`: `color: #666`.
  - The default `gap` on `w-choice`, `w-toolbar`, `w-spinbutton`, the
    `w-carousel` dots and the `w-breadcrumb` list, plus the breadcrumb list's
    `margin`/`padding` reset.

- **Removed the look-only props `w-avatar` `size` and `shape`, and `w-link`
  `variant`.** They changed nothing but CSS, so they no longer appear in the
  types, the manifest or as reflected attributes. Use your own class or
  `data-*` attribute instead:

  ```html
  <!-- Before -->
  <w-avatar size="large" shape="rounded"></w-avatar>
  <!-- After -->
  <w-avatar data-size="large" data-shape="rounded"></w-avatar>
  ```

  ```css
  w-avatar[data-size="large"] { width: 3rem; height: 3rem; }
  ```

### Fixed

- A hidden component host or `w-slot` (`hidden` attribute) is now really
  hidden; waria's own `display` rules used to override the browser's
  `[hidden]` rule. Collapsed `w-treegrid` rows were visible unless the page
  added its own `[hidden] { display: none }`.
- `w-avatar` with `src` no longer reloads its image forever. Each load
  re-assigned the same `src`, which restarted the load (hundreds of
  thousands of `load` events a second), kept the CPU busy and stopped the
  page's `load` event from ever firing.
- `w-tabs` no longer moves focus to the selected tab on setup or when
  `value` changes from code. A page with tabs below the fold used to jump
  to them on load, and in scroll mode the URL and nav switched to that
  section. The selected tab is still the tab stop, and arrow keys still move
  focus between tabs.

### Added

- `custom-elements.json` (Custom Elements Manifest) generated from the
  component definitions, shipped in the package and exported as
  `@dufeut/waria/custom-elements.json`.
- Framework typings: `@dufeut/waria/jsx` (React 19, Preact, Solid 1.x) and
  `@dufeut/waria/vue`.
- Editor data: `@dufeut/waria/vscode.html-custom-data.json` for VS Code and
  `@dufeut/waria/web-types.json` for JetBrains IDEs.

### Changed

- The build uses no custom code transforms and terser's default options
  (no unsafe compression, no property mangling): `dist/index.js` is
  136.62 kB / 37.01 kB gzip.

### Fixed

- `w-choice` in checkbox mode no longer sets `aria-orientation`, which ARIA
  does not allow on `role="group"`. In radio mode it now also updates when
  `orientation` changes.
