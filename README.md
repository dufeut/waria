# Waria

<div align="center">

  <img height="140px" src="https://raw.githubusercontent.com/dufeut/waria/main/docs/static/img/logo.webp" alt="logo"/>

**Framework-agnostic UI primitives via native Web Components (ESM).**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![ESM](https://img.shields.io/badge/ESM-Native-green.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
[![License](https://img.shields.io/badge/License-BSD--3--Clause-blue.svg)](LICENSE)
[![npm](https://img.shields.io/npm/v/@dufeut/waria)](https://www.npmjs.com/package/@dufeut/waria)

[Documentation](https://dufeut.github.io/waria/) |
[GitHub](https://github.com/dufeut/waria)

</div>

## Features

- **33 Accessible Components** - WCAG 2.1 Level AA compliant UI primitives
- **Zero Dependencies** - Pure vanilla JavaScript
- **Unstyled & Composable** - Bring your own styles, complete design freedom
- **Framework Agnostic** - Works with Vue, Svelte, React, Preact, Alpine.js, or vanilla JS
- **Native ESM** - Modern JavaScript modules, no build tools required
- **Accessibility First** - Full ARIA support, keyboard navigation, focus management
- **Performance Optimized** - Lightweight, efficient, and fast
- **TypeScript** - Full type safety and excellent DX
- **Web Standards** - Built on Web Components and modern web APIs

## Installation

```bash
npm install @dufeut/waria
```

## Usage

### ES Modules

```ts
import { App } from "@dufeut/waria";

App.start({
  hash: true, // Use hash-based routing
});
```

### IIFE (Script Tag)

```html
<script src="https://unpkg.com/@dufeut/waria/dist/waria.iife.js"></script>
<script>
  waria.App.start({ hash: true });
</script>
```

### Example: Tabs Component

```html
<w-tabs value="tab1">
  <w-slot list>
    <div>
      <w-slot tab name="tab1"><button>Tab 1</button></w-slot>
      <w-slot tab name="tab2"><button>Tab 2</button></w-slot>
    </div>
  </w-slot>
  <w-slot panels>
    <div>
      <w-slot panel name="tab1"><div>Content 1</div></w-slot>
      <w-slot panel name="tab2"><div>Content 2</div></w-slot>
    </div>
  </w-slot>
</w-tabs>
```

### Example: Dialog Component

**slots:**

- **`trigger`**
- **`body`**
- **`close`**

```html
<w-dialog id="dialog_one">
  <w-slot trigger><button>Open Dialog</button></w-slot>
  <w-slot body>
    <div>
      <h3>Dialog Title</h3>
      <p>
        This is a modal dialog. Press Escape or click the close button to close
        it.
      </p>
      <w-slot close><button>Close</button></w-slot>
    </div>
  </w-slot>
</w-dialog>
<script>
  const dialog = document.getElementById("dialog_one");
  dialog.addEventListener("open", () => console.log("opened"));
  dialog.addEventListener("close", () => console.log("closed"));
</script>
```

## Event Handlers

Use `w-*` attributes for inline event handling:

```html
<w-dialog w-open="console.log('opened')" w-close="console.log('closed')">
  ...
</w-dialog>

<w-menu w-select="handleSelect(event.detail)"> ... </w-menu>
```

Or use `addEventListener`:

```js
dialog.addEventListener("open", (e) => console.log("opened"));
```

## Editor & framework support

Waria ships a Custom Elements Manifest plus generated typings and editor data:

- **JSX** (Preact, React, Solid 1.x): put `import "@dufeut/waria/jsx";` in a `.d.ts` file such as `src/waria.d.ts`
- **Vue**: same, with `import "@dufeut/waria/vue";`
- **VS Code**: add `./node_modules/@dufeut/waria/dist/vscode.html-custom-data.json` to `html.customData`
- **JetBrains**: reads `web-types.json` automatically

The `jsx` and `vue` entries are types only: import them from a `.d.ts` file, never from runtime code.

See [TypeScript & Editors](https://dufeut.github.io/waria/concepts/typescript-and-editors) for details and limitations.

## AI coding agents

The package ships an [Agent Skill](https://agentskills.io) at `node_modules/@dufeut/waria/skills/waria/`. It teaches coding agents (Claude Code, Codex, Cursor, Copilot and others) the slot structure, styling hooks and a tested example for every component, matched to the version you installed.

- Copy the `skills/waria` folder into your agent's skills directory (for example `.claude/skills/` or `.agents/skills/`), or use a tool that links skills from `node_modules`, such as skillpm or npm-skills.
- Or add one line to your project's `AGENTS.md`: `For Waria components, read node_modules/@dufeut/waria/skills/waria/SKILL.md`.

## Components

| Category   | Components                                                                 |
| ---------- | -------------------------------------------------------------------------- |
| Navigation | Breadcrumb, Nav, Routing, Toolbar, View                                    |
| Layout     | Aspect Ratio, Avatar, Carousel, Link, Scrollbar, Separator, Split          |
| Disclosure | Accordion, Collapsible, Tabs, Tree                                         |
| Form       | Choice (Radio/Checkbox), Label, Range, Select, Spinbutton, Switch, Toggles |
| Overlay    | Context Menu, Dialog, Hover Card, Menu, Popover, Toast, Tooltip            |
| Feedback   | Feed, Progressbar                                                          |
| Data       | Grid, Treegrid                                                             |

## License

[BSD-3-Clause](LICENSE)

## References

- [ARIA Patterns](https://www.w3.org/WAI/ARIA/apg/patterns/)
- [ARIA Specification](https://www.w3.org/TR/wai-aria-1.2/)
- [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
