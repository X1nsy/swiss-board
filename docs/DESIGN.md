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
2. **Swiss structure, functional motion.** Zero-radius chrome, 2 px rules, no shadows, one
   signal accent per theme, uppercase display type. Interaction is 120 ms linear: hover
   inverts ink and paper, press changes colour only, popovers clip/fade, and nothing scales
   or springs. Motion confirms state; it never decorates idle content.
3. **The toolbar follows the pointer.** Clicking the `+` opens the full rail where it sits.
   The rail is freely draggable and stays where released. Releasing within 24 px of a side
   docks it vertically; releasing in the lower centre docks it as a horizontal bottom bar.
4. **Direct manipulation.** Eight resize handles, live dimensions while dragging, alignment
   guides, double-click to name, freehand arrow tracing, click-to-add waypoints, and a drag
   eraser that keeps removing elements under the pointer until release.
5. **Exports are first-class.** Export equals what is on the board, with the theme's grid
   and measurements, cropped to content with generous padding.

## Rendering model

- Scene elements are SVG in world coordinates, wrapped in a single
  `transform="translate(pan) scale(zoom)"` group.
- Selection, handles, guides, and chips render in screen coordinates so their stroke weight and
  type size stay constant at any zoom. Draft shapes, arrows, and ink are transformed into world
  space so they track the scene while drawing.
- Ink is a stroked path with round caps and joins. The pen is solid at the selected width
  (1–12 px); the highlighter uses the same centreline at 0.32 opacity and 12–48 px. Both
  store their own colour, so annotations keep their meaning when the theme changes.
- Arrows have four route modes. Freehand samples the pointer path, thins and smooths it, and
  ends with a head at the cursor. Curved, 90° and straight use the waypoint route exactly.
  Dashed arrows draw a solid terminal stub beneath each head so the dash pattern never
  detaches the head from the shaft.
- Dimension chips are HTML for crisp text, but exporters re-emit them as SVG in world units,
  with square corners to match the chrome.

## State and history

One Zustand store holds `doc`, `settings`, `ui`, `tool` and `selection`. Snapshot history
stores whole documents (≤ 80), pushing on `begin()` and collapsing consecutive no-ops on
undo. The document, settings and viewport persist to `localStorage` under `swiss-board/v1`
with a 400 ms debounce plus pagehide flush.

## Theming

`theme.ts` is the single source of truth: six palettes of ten tokens each. `applyTheme`
writes CSS custom properties to `document.documentElement`, so canvas, grid, SVG strokes and
every control update in one frame. Theme cards in Settings render miniature diagrams from
the same objects, so previews cannot drift from the real palette.

## Export

1. Compute world bounds of all elements, pad by 64 px.
2. Clone the live scene SVG; reset the viewport transform.
3. Inject `:root` theme variables, a background rect, a grid pattern, square dimension chips
   and arrow-length chips.
4. Serialise, load as an image, draw to a 2× canvas (capped at 4800 px on the long edge).
5. PNG → blob download; PDF → jsPDF page sized to the crop, embedding the raster.

## Deliberate trade-offs

- **No rotation or freeform polygons** — the brief is venue layout, not illustration.
- **Auto-crop export only** — "current viewport" export adds options without adding value
  for a plan that is usually the whole board.
- **Theme-changing existing ink** — strokes store their own hex so a red annotation stays
  red across themes, rather than shifting meaning when the palette changes.
- **SVG over canvas** — DOM hit-testing and crisp vector export beat a bespoke render loop
  for this element count.
