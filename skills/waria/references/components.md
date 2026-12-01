# Waria components

One working example per element. Every example here is rendered and checked
for accessibility violations in Waria's test suite, so copy the structure
exactly and change only the content.

For every attribute, event and slot of an element, see
`node_modules/@dufeut/waria/dist/custom-elements.json`.

Contents: navigation (`w-nav`, `w-view`, `w-breadcrumb`, `w-toolbar`,
`w-link`), disclosure (`w-accordion`, `w-collapsible`, `w-tabs`, `w-tree`),
overlays (`w-dialog`, `w-popover`, `w-menu`, `w-context-menu`, `w-tooltip`,
`w-hover-card`, `w-toast`), forms (`w-select`, `w-choice`, `w-toggles`,
`w-switch`, `w-range`, `w-spinbutton`, `w-label`), layout (`w-avatar`,
`w-carousel`, `w-separator`, `w-aspect-ratio`, `w-scrollbar`, `w-split`),
feedback (`w-progressbar`, `w-feed`), data (`w-grid`, `w-treegrid`).

## w-nav

Navigation links. Marks the link for the current route with `aria-current`.
Arrow keys move between links.

```html
<w-nav label="Main navigation">
  <w-slot item><a href="/">Home</a></w-slot>
  <w-slot item><a href="/about">About</a></w-slot>
  <w-slot item><a href="/contact">Contact</a></w-slot>
</w-nav>
```

Attributes: `label`, `orientation` (`horizontal` | `vertical`). The active
link gets `aria-current="page"`, or `aria-current="location"` with
`App.start({ scroll: true })`: style `w-nav [aria-current]` to cover both.

## w-view

A route's content. Shown when the URL matches `path`, hidden otherwise. Works
with `w-nav` and `App.start()`. With `App.start({ scroll: true })` all views
stay visible and the nav scrolls to them; give each a `label`.

```html
<w-view path="/" label="Home">
  <h1>Home</h1>
</w-view>
<w-view path="/about" label="About">
  <h1>About</h1>
</w-view>
```

Event: `view-change`.

## w-breadcrumb

The current page's location as a trail of links. Mark the current item with
the `current` attribute.

```html
<w-breadcrumb label="Breadcrumb">
  <w-slot list>
    <ol>
      <w-slot item><li><a href="/">Home</a></li></w-slot>
      <w-slot item><li><a href="/products">Products</a></li></w-slot>
      <w-slot item><li current>Widget</li></w-slot>
    </ol>
  </w-slot>
</w-breadcrumb>
```

Draw separators with CSS (for example `li:not(:last-child)::after`).

## w-toolbar

A group of controls with one tab stop; arrow keys move between them.

```html
<w-toolbar label="Text formatting">
  <w-slot item name="bold"><button>Bold</button></w-slot>
  <w-slot item name="italic"><button>Italic</button></w-slot>
  <w-slot sep><div></div></w-slot>
  <w-slot item name="link"><button>Link</button></w-slot>
</w-toolbar>
```

Event: `action` when an item is clicked (`event.detail.item` is its name). Attribute: `orientation`.

## w-link

A link with disabled and external states. External links open in a new tab
with safe `rel` values.

```html
<w-link href="/about">About us</w-link>
<w-link href="https://example.com" external>Example</w-link>
```

## w-accordion

Sections that expand and collapse. `value` holds the expanded item names.

```html
<w-accordion value="shipping">
  <w-slot item name="shipping">
    <div>
      <w-slot trigger><button>Shipping</button></w-slot>
      <w-slot body><div>Orders ship within two days.</div></w-slot>
    </div>
  </w-slot>
  <w-slot item name="returns">
    <div>
      <w-slot trigger><button>Returns</button></w-slot>
      <w-slot body><div>Return any item within 30 days.</div></w-slot>
    </div>
  </w-slot>
</w-accordion>
```

Attributes: `multiple` (several open at once, comma-separated `value`),
`collapsible`. Event: `change`.

## w-collapsible

One trigger that shows and hides one region.

```html
<w-collapsible>
  <w-slot trigger><button>Show details</button></w-slot>
  <w-slot body><div>The details.</div></w-slot>
</w-collapsible>
```

Attribute: `open`. Event: `toggle`.

## w-tabs

Tabbed panels. Tabs go inside a `list` container, panels inside a `panels`
container; a tab and its panel share a `name`.

```html
<w-tabs value="profile">
  <w-slot list>
    <div>
      <w-slot tab name="profile"><button>Profile</button></w-slot>
      <w-slot tab name="billing"><button>Billing</button></w-slot>
    </div>
  </w-slot>
  <w-slot panels>
    <div>
      <w-slot panel name="profile"><div>Profile settings</div></w-slot>
      <w-slot panel name="billing"><div>Billing settings</div></w-slot>
    </div>
  </w-slot>
</w-tabs>
```

Attributes: `orientation`, `activation` (`automatic` | `manual`). Event:
`change`. Tabs can be nested.

## w-tree

A hierarchical list. A parent item holds a `toggle` element (click target)
and a `role="group"` element with its children. `expanded` lists the open
items.

```html
<w-tree aria-label="Files" expanded="docs">
  <w-slot item name="docs">
    <div>
      <div toggle>Documents</div>
      <div role="group">
        <w-slot item name="report"><div>Report.pdf</div></w-slot>
        <w-slot item name="notes"><div>Notes.txt</div></w-slot>
      </div>
    </div>
  </w-slot>
  <w-slot item name="readme"><div>README.md</div></w-slot>
</w-tree>
```

Attributes: `value` (selected), `multiselect`. Events: `select`, `toggle`.

## w-dialog

A modal dialog with focus trapping, Escape to close and focus return.

```html
<w-dialog label="Delete file">
  <w-slot trigger><button>Delete</button></w-slot>
  <w-slot body>
    <div>
      <h2>Delete this file?</h2>
      <p>This cannot be undone.</p>
      <w-slot close><button>Cancel</button></w-slot>
    </div>
  </w-slot>
</w-dialog>
```

Attributes: `open`, `modal`, `persistent` (no outside-click or Escape close),
`close-on-escape`, `close-on-outside-click`, `return-focus`. Events: `open`,
`close`. Style the panel with `[role="dialog"]`.

## w-popover

Non-modal floating content anchored to a trigger.

```html
<w-popover label="Details">
  <w-slot trigger><button>More info</button></w-slot>
  <w-slot body>
    <div>
      <h3>Details</h3>
      <p>Extra information.</p>
    </div>
  </w-slot>
</w-popover>
```

Attributes: `open`, `placement`, `persistent`. Events: `open`, `close`.

## w-menu

An action menu. Items go inside the `body` container; nest a `sub` slot in an
item for a submenu.

```html
<w-menu>
  <w-slot trigger><button>Actions</button></w-slot>
  <w-slot body>
    <div>
      <w-slot item><button name="edit">Edit</button></w-slot>
      <w-slot item><button name="duplicate">Duplicate</button></w-slot>
      <w-slot item><button name="delete">Delete</button></w-slot>
    </div>
  </w-slot>
</w-menu>
```

Event: `select` with the item name in `event.detail.item`. Attributes: `open`,
`placement`, `close-on-select`.

## w-context-menu

A menu opened by right-click (or the context-menu key) on the trigger area.

```html
<w-context-menu>
  <w-slot trigger><div>Right-click here</div></w-slot>
  <w-slot body>
    <div>
      <w-slot item><button name="cut">Cut</button></w-slot>
      <w-slot item><button name="copy">Copy</button></w-slot>
      <w-slot item><button name="paste">Paste</button></w-slot>
    </div>
  </w-slot>
</w-context-menu>
```

Events: `open`, `close`, `select`.

## w-tooltip

A short text hint on hover and focus. The trigger must be focusable.

```html
<w-tooltip>
  <w-slot trigger><button>Save</button></w-slot>
  <w-slot body><div>Save your changes</div></w-slot>
</w-tooltip>
```

Attributes: `placement` (default `top`), `delay`, `close-delay`. Events:
`show`, `hide`. Style with `[role="tooltip"]`.

## w-hover-card

Rich preview content shown when hovering or focusing a link.

```html
<w-hover-card>
  <w-slot trigger><a href="/users/ada">@ada</a></w-slot>
  <w-slot body>
    <div>
      <strong>Ada Lovelace</strong>
      <p>Writes about analytical engines.</p>
    </div>
  </w-slot>
</w-hover-card>
```

Attributes: `placement`, `open-delay`, `close-delay`. Events: `show`, `hide`.

## w-toast

A notification announced to screen readers. Show it by setting `open`.

```html
<w-toast open variant="success" label="Saved">
  <w-slot msg><span>Your changes were saved.</span></w-slot>
  <w-slot close><button>Dismiss</button></w-slot>
</w-toast>
```

Attributes: `variant` (`info`, `success`, `warning`, `error`), `duration`
(milliseconds; `0` stays until dismissed). Warning and error toasts are
announced assertively. Events: `open`,
`close`.

## w-select

A dropdown listbox. Options use `value="..."` on the option element (not
`name`). Waria does not rewrite the trigger's text: update it in a `change`
listener.

```html
<w-select value="apple" label="Fruit">
  <w-slot trigger><button>Apple</button></w-slot>
  <w-slot menu>
    <div>
      <w-slot opt><div value="apple">Apple</div></w-slot>
      <w-slot opt><div value="banana">Banana</div></w-slot>
      <w-slot opt><div value="cherry">Cherry</div></w-slot>
    </div>
  </w-slot>
</w-select>
```

Events: `change` (`event.detail.value`), `open`, `close`. The keyboard
highlight is marked with `[data-highlighted]`.

## w-choice

A radio group, or a checkbox group with `mode="checkbox"`. Option names are
the values.

```html
<w-choice value="standard" label="Shipping speed">
  <w-slot opt><div name="standard">Standard</div></w-slot>
  <w-slot opt><div name="express">Express</div></w-slot>
  <w-slot opt><div name="overnight">Overnight</div></w-slot>
</w-choice>
```

Attributes: `mode` (`radio` | `checkbox`; checkbox `value` is
comma-separated), `orientation`, `required`, `disabled`. Event: `change`.
Style the selection with `[aria-checked="true"]`.

## w-toggles

A group of toggle buttons. Single selection by default; add `multiple` for
several.

```html
<w-toggles value="left" label="Text alignment">
  <w-slot item><button name="left">Left</button></w-slot>
  <w-slot item><button name="center">Center</button></w-slot>
  <w-slot item><button name="right">Right</button></w-slot>
</w-toggles>
```

Event: `change`. Style with `[aria-pressed="true"]`.

## w-switch

An on/off switch. The trigger button holds whatever track and thumb markup
you want to style.

```html
<w-switch label="Dark mode">
  <w-slot trigger><button><span class="thumb"></span></button></w-slot>
</w-switch>
```

Attributes: `pressed`, `disabled`. Event: `change`. Style the on state with
`w-switch[pressed]` or `[aria-pressed="true"]`.

## w-range

A slider. `fill` goes inside the `rail` container; `knob` is a sibling of
`rail`. Waria positions both with `--w-fill` and `--w-knob`.

```html
<w-range value="50" min="0" max="100" label="Volume">
  <w-slot rail>
    <div>
      <w-slot fill><div></div></w-slot>
    </div>
  </w-slot>
  <w-slot knob><div></div></w-slot>
</w-range>
```

Attributes: `step`, `orientation`, `name` (form field name), `disabled`.
Events: `input` while dragging, `change` when done. Give the rail, fill and
knob a size and background in your CSS.

## w-spinbutton

A number stepper with decrement and increment buttons.

```html
<w-spinbutton value="1" min="1" max="10" label="Quantity">
  <w-slot down><button>-</button></w-slot>
  <w-slot input><input type="text" /></w-slot>
  <w-slot up><button>+</button></w-slot>
</w-spinbutton>
```

Attributes: `step`, `page-step`, `wrap`, `name`, `disabled`. Events: `input`,
`change`.

## w-label

A label that associates with the next focusable field automatically,
including the focusable part of Waria controls. Set `for` only when the field
is not the next sibling.

```html
<w-label>Email</w-label>
<input type="email" />
```

Attributes: `for`, `required`, `disabled`.

## w-avatar

A profile picture that falls back to initials when the image is missing or
fails to load.

```html
<w-avatar src="/img/ada.jpg" label="Ada Lovelace" fallback="AL"></w-avatar>
```

Attributes: `decorative` (hide from screen readers when a name is shown next
to it). The generated fallback is `.w-avatar-fallback`.

## w-carousel

A slide show. Slides go inside the `body` container. Dot buttons are generated
inside `dots`; the active dot gets the `active` class.

```html
<w-carousel label="Featured products">
  <w-slot prev><button>Previous</button></w-slot>
  <w-slot body>
    <div>
      <w-slot item><div>Slide 1</div></w-slot>
      <w-slot item><div>Slide 2</div></w-slot>
      <w-slot item><div>Slide 3</div></w-slot>
    </div>
  </w-slot>
  <w-slot next><button>Next</button></w-slot>
  <w-slot dots><div></div></w-slot>
</w-carousel>
```

Attributes: `autoplay`, `interval`, `loop`, `current`. Event: `change`.

## w-separator

A horizontal or vertical divider. Set `--w-separator-size` to change its
thickness.

```html
<w-separator></w-separator>
<w-separator orientation="vertical"></w-separator>
```

Attribute: `decorative` (hidden from screen readers).

## w-aspect-ratio

Keeps its content at a fixed ratio.

```html
<w-aspect-ratio ratio="16/9">
  <img src="/img/cover.jpg" alt="Product photo" />
</w-aspect-ratio>
```

## w-scrollbar

A native scroll area that you style with CSS scrollbar properties. Give it a
height (vertical) or width (horizontal).

```html
<w-scrollbar orientation="vertical" style="height: 12rem">
  <p>Long content...</p>
</w-scrollbar>
```

## w-split

Resizable panes with keyboard-operable drag handles.

```html
<w-split direction="horizontal">
  <w-slot item name="sidebar"><div>Sidebar</div></w-slot>
  <w-slot item name="main"><div>Main content</div></w-slot>
</w-split>
```

Attributes: `min` (smallest pane, pixels), `step` (keyboard step, pixels). Event:
`resize` (`event.detail.sizes`). Style the handle with `.w-split-resizer`.

## w-progressbar

A progress indicator. The `dot` element is sized with `--w-fill`. Omit
`value` and add `indeterminate` when progress is unknown.

```html
<w-progressbar value="60" label="Upload progress">
  <w-slot dot><div></div></w-slot>
</w-progressbar>
```

Attributes: `min`, `max`, `indeterminate`.

## w-feed

A list of articles that grows as the reader scrolls (infinite scroll), with
keyboard navigation between articles.

```html
<w-feed label="News">
  <w-slot item>
    <article>
      <h2>First story</h2>
      <p>Summary.</p>
    </article>
  </w-slot>
  <w-slot item>
    <article>
      <h2>Second story</h2>
      <p>Summary.</p>
    </article>
  </w-slot>
</w-feed>
```

Attributes: `busy` or `loading` while you append more items.

## w-grid

An interactive data grid with arrow-key cell navigation and selection.

```html
<w-grid label="Inventory">
  <w-slot row>
    <div>
      <w-slot cell><div>Product</div></w-slot>
      <w-slot cell><div>Stock</div></w-slot>
    </div>
  </w-slot>
  <w-slot row>
    <div>
      <w-slot cell><div>Widget</div></w-slot>
      <w-slot cell><div>142</div></w-slot>
    </div>
  </w-slot>
</w-grid>
```

Attributes: `selection-mode` (`cell` | `row` | `none`), `multi-select`, `height`.
Events: `select`, `selectAll`, `selectionCleared`. For plain tabular data that
needs no keyboard interaction, use a native `<table>` instead.

## w-treegrid

A grid whose rows nest. Set `data-level` on each row element (1 for top
level).

```html
<w-treegrid label="Files">
  <w-slot row>
    <div data-level="1">
      <w-slot cell><div>Documents</div></w-slot>
      <w-slot cell><div>Folder</div></w-slot>
    </div>
  </w-slot>
  <w-slot row>
    <div data-level="2">
      <w-slot cell><div>Report.pdf</div></w-slot>
      <w-slot cell><div>File</div></w-slot>
    </div>
  </w-slot>
</w-treegrid>
```

Events: `expand`, `collapse`, `select`, `selectionCleared`.
