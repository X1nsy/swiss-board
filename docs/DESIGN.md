# Swiss Board — design notes

## Intent

A venue planner that feels like a draughtsman's board, not a slide editor: fast pointer
work, crisp monochrome geometry, one signal red, dimensions that read like annotations.
Freeform whiteboards are too loose; CAD is too heavy. Swiss Board sits between them.

Success looks like: open the tab, see a legible demo venue, drag a table, watch the
dimension update, route an entry arrow, switch to Blueprint, export a PNG that looks like a
printed plan.

## Experience principles

1. **The canvas is the product.** Chrome sits in corners and rails; nothing is permanently
   docked in the middle of the workspace.
2. **Swiss structure, expressive motion.** Zero-radius document geometry, uppercase labels,
   2 px rules; rounded floating controls that spring when they move. Motion explains state
   changes (dock morph, reset zoom entering the pill) and never decorates idle content.
3. **Direct manipulation.** Eight resize handles, live dimensions while dragging, alignment
   guides, double-click to name, click-to-add arrow points.
4. **Exports are first-class.** Export equals what is on the board, with the theme's grid
   and measurements, cropped to content with generous padding.

## Rendering model

- Scene elements are SVG in world coordinates, wrapped in a single
  `transform="translate(pan) scale(zoom)"` group.
- Overlays (selection, handles, guides, chips, drafts) render in screen coordinates so their
  stroke weight and type size stay constant at any zoom.
- The calligraphy nib is a filled polygon: the centreline is offset ±size/2 along the nib
  axis, then both edges are smoothed and closed. Apparent width therefore changes with
  direction, as a real chisel nib does.
- Dimension chips are HTML for crisp text, but exporters re-emit them as SVG in world units.

## State and history

One Zustand store holds `doc`, `settings`, `ui`, `tool` and `selection`. Snapshot history
stores whole documents (≤ 80), pushing on `begin()` and collapsing consecutive no-ops on
undo. The document, settings and viewport persist to `localStorage` under `swiss-board/v1`
with a 400 ms debounce plus pagehide flush.

## Theming

`theme.ts` is the single source of truth: six palettes of nine tokens each. `applyTheme`
writes CSS custom properties to `document.documentElement`, so canvas, grid, SVG strokes and
every control update in one frame. Theme cards in Settings render miniature diagrams from
the same objects, so previews cannot drift from the real palette.

## Export

1. Compute world bounds of all elements, pad by 64 px.
2. Clone the live scene SVG; reset the viewport transform.
3. Inject `:root` theme variables, a background rect, a grid pattern and dimension chips.
4. Serialise, load as an image, draw to a 2× canvas (capped at 4800 px on the long edge).
5. PNG → blob download; PDF → jsPDF page sized to the crop, embedding the raster.

## Deliberate trade-offs

- **No rotation or freeform polygons** — the brief is venue layout, not illustration.
- **Auto-crop export only** — "current viewport" export adds options without adding value
  for a plan that is usually the whole board.
- **Theme-changing existing brush ink** — strokes store their own hex so a red annotation
  stays red across themes, rather than shifting meaning when the palette changes.
- **SVG over canvas** — DOM hit-testing and crisp vector export beat a bespoke render loop
  for this element count.
