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

### Added

- `custom-elements.json` (Custom Elements Manifest) generated from the
  component definitions, shipped in the package and exported as
  `@dufeut/waria/custom-elements.json`.
- Framework typings: `@dufeut/waria/jsx` (React 19, Preact, Solid 1.x) and
  `@dufeut/waria/vue`.
- Editor data: `@dufeut/waria/vscode.html-custom-data.json` for VS Code and
  `@dufeut/waria/web-types.json` for JetBrains IDEs.

### Changed

- API descriptions are stripped from the shipped bundle:
  `dist/index.js` is 122.57 kB / 32.56 kB gzip.

### Fixed

- `w-choice` in checkbox mode no longer sets `aria-orientation`, which ARIA
  does not allow on `role="group"`. In radio mode it now also updates when
  `orientation` changes.
