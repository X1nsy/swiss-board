# Swiss Board

A fast, tactile venue and floor-plan whiteboard for the browser. Size up a room, drop hollow
shapes with live dimensions, route foot-traffic arrows, pin positions, and annotate with a
technical pen or highlighter — then export a clean PNG or PDF in any of six themes.

Built with React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Zustand and an SVG scene.

![Swiss Board on the Minimal Swiss theme](docs/preview.png)

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # geometry, arrows and ink unit tests
npm run build      # type-check and produce dist/
npm run preview    # serve the production build
```

## What is in the box

- **Infinite canvas** — dot / line / blank grids, cursor-anchored zoom (Ctrl/Cmd + wheel,
  pinch), pan with Space-drag, middle-drag, trackpad two-finger scroll or one-finger touch.
- **Hollow shapes** — rectangles, circles, door swings and divider walls. Resize from eight
  handles (four on circles and doors), snap to a 24 px grid, and see dimension chips along
  the edges. Double-click any shape to label it.
- **Smart guides** — dashed alignment lines appear when edges or centres line up with
  other shapes while moving.
- **Units** — pixels, feet or metres, with a configurable `px per foot` ratio (default 10).
- **Arrows** — freehand by default: drag to trace the route under your cursor, and the
  preview follows the traced path. Curved, 90° and straight routes remain exact modes.
  Click to place waypoints, then edit, insert or Alt-click to remove points. Dash, thickness,
  head size, double heads, reverse, endpoint snapping to rooms and pins, and optional
  measured lengths.
- **Ink** — a solid technical pen (1–12 px) and a translucent highlighter (12–48 px) share
  one tool, with theme-aware ink swatches and a custom colour picker.
- **Position pins** - auto-numbered badges; double-click to edit number and role. Reset the next
  pin number to 1 from Settings → Board.
- **Text labels**, drag eraser for continuous removal, multi-select with Shift, marquee selection.
- **History** — Ctrl/Cmd + Z, Ctrl/Cmd + Shift + Z (or Ctrl + Y).
- **Six themes** — Minimal Swiss, Dark Mode, Blueprint, Cyberpunk, Vellum Draft, Sage
  Botanical. Everything — canvas, grid, strokes, arrows, toolbars — switches instantly.
- **Tabbed settings** - one 44 px icon opens a Swiss panel split into Theme, Canvas,
  Guides, Units and Board tabs. Arrow keys move between tabs; every change saves locally.
  The Board tab also resets the next position-pin number to 1.
- **Floating-to-docked toolbar** — click the `+` to open the full rail at that spot, or
  drag the `+` and release within 24 px of either side to dock. Drop it in the lower centre
  and it snaps into a horizontal bar along the bottom edge. Drag the rail grip to move it
  anywhere; it stays where you drop it. The grip double-click or `×` minimizes it back to a
  FAB at the rail's current position. Presets live in their own rail button.
- **Export** — auto-cropped PNG (2×) or PDF with the active theme, grid, dimensions, arrow
  labels and measured route lengths.
- **Local-first** — the board and preferences persist in `localStorage`.

## Keyboard

| Key | Action |
| --- | --- |
| `V` | Select / move |
| `R` | Hollow shapes (rectangle, then pick others in the rail flyout) |
| `A` | Arrow |
| `B` | Ink pen / highlighter |
| `P` | Position pin |
| `T` | Text label |
| `E` | Eraser |
| `Delete` / `Backspace` | Delete selection |
| `Ctrl/Cmd + Z` / `Ctrl/Cmd + Shift + Z` | Undo / redo |
| `Space` + drag | Pan |
| `Enter` | Finish a multi-point arrow |
| `Esc` | Cancel draft / close editor / clear selection |

## Architecture

```
src/
  App.tsx                 shell, theme application, export orchestration, toast
  store.ts                Zustand document + settings + UI state, history, persistence
  theme.ts                six palettes, single source of truth for CSS variables
  types.ts                document model
  index.css               Tailwind theme mapping, Swiss UI primitives
  lib/geometry.ts         snapping, guides, arrows, bounds, units, dimension chips
  lib/brush.ts            pen / highlighter path, point thinning, ids
  lib/sample.ts           starter venue
  lib/export.ts           SVG clone → standalone doc → canvas → PNG/PDF
  components/Scene.tsx    all diagram elements (pure SVG)
  components/Overlay.tsx  screen-space selection handles, guides, chips, drafts
  components/Canvas.tsx   pointer/keyboard gestures, viewport, inline editing
  components/Dock.tsx     floating FAB ↔ free rail, presets, shape flyout
  components/SettingsModal.tsx
  components/{TopBar,ZoomPill,BrushBar,ArrowBar}.tsx
```

Rendering is all SVG, transformed by `translate(pan) scale(zoom)`. Selection handles,
alignment guides and dimension chips live in a **screen-space overlay** so they stay a
constant size and never appear in exports. Export clones the live scene, drops the viewport
transform, injects the theme's CSS variables, grid pattern and dimension chips into a
standalone SVG, rasterises it through an `<img>` and a 2× canvas, then downloads PNG or
wraps the raster in a jsPDF page.

## Deployment

The repository ships `.github/workflows/deploy.yml`: every push to `master` runs tests,
builds with `base: './'`, and publishes `dist/` to GitHub Pages.

Live site: **https://x1nsy.github.io/swiss-board/**

Manual fallback:

```bash
npm run build
# publish dist/ to the gh-pages branch, then point Pages at it
```

`public/.nojekyll` is included so Pages serves every asset untouched.
