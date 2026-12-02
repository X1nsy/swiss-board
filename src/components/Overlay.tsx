import type { PointerEvent as ReactPointerEvent } from 'react'
import type { ArrowMode, Doc, Draft, Settings, Viewport } from '../types'
import type { Guide } from '../lib/geometry'
import { arrowHeadPath, arrowPath, dimensionChips, elementBounds, formatDims, formatLength } from '../lib/geometry'
import { brushPath } from '../lib/brush'
import { PIN_RADIUS } from '../lib/geometry'

export type HandleId = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

const HANDLE_CURSOR: Record<HandleId, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
}

interface OverlayProps {
  doc: Doc
  settings: Settings
  selection: string[]
  viewport: Viewport
  draft: Draft | null
  guides: Guide[]
  onResizeStart: (event: ReactPointerEvent, handle: HandleId) => void
}

export function Overlay({ doc, settings, selection, viewport, draft, guides, onResizeStart }: OverlayProps) {
  const { zoom, pan } = viewport
  const sx = (x: number) => x * zoom + pan.x
  const sy = (y: number) => y * zoom + pan.y
  const selectedShape =
    selection.length === 1 ? doc.shapes.find((s) => s.id === selection[0]) : undefined

  const chips = settings.showDims && zoom >= 0.45 ? dimensionChips(doc.shapes, settings) : []
  const selectionBounds = selection
    .map((id) => elementBounds(doc, id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b))

  const handles: { id: HandleId; x: number; y: number }[] = []
  if (selectedShape) {
    const { x, y, w, h } = selectedShape
    const corners: [HandleId, number, number][] = [
      ['nw', x, y],
      ['ne', x + w, y],
      ['se', x + w, y + h],
      ['sw', x, y + h],
    ]
    for (const [id, hx, hy] of corners) handles.push({ id, x: sx(hx), y: sy(hy) })
    if (selectedShape.kind === 'rect' || selectedShape.kind === 'wall') {
      handles.push({ id: 'n', x: sx(x + w / 2), y: sy(y) })
      handles.push({ id: 's', x: sx(x + w / 2), y: sy(y + h) })
      handles.push({ id: 'e', x: sx(x + w), y: sy(y + h / 2) })
      handles.push({ id: 'w', x: sx(x), y: sy(y + h / 2) })
    }
  }

  const draftShape = draft?.kind === 'shape' ? draft : null
  const draftArrow = draft?.kind === 'arrow' ? draft : null
  const draftBrush = draft?.kind === 'brush' ? draft : null
  const marquee = draft?.kind === 'marquee' ? draft.rect : null

  return (
    <>
      <svg className="overlay-svg">
        {guides.map((g, i) => (
          <line
            key={i}
            x1={sx(g.x1)}
            y1={sy(g.y1)}
            x2={sx(g.x2)}
            y2={sy(g.y2)}
            stroke="var(--accent-primary)"
            strokeWidth={1}
            strokeDasharray="5 4"
            opacity={0.85}
          />
        ))}

        {selectionBounds.map((b, i) => (
          <rect
            key={i}
            x={sx(b.x) - 3}
            y={sy(b.y) - 3}
            width={b.w * zoom + 6}
            height={b.h * zoom + 6}
            fill="none"
            stroke="var(--accent-primary)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        ))}

        {draftShape ? (
          <g>
            <rect
              x={sx(draftShape.rect.x)}
              y={sy(draftShape.rect.y)}
              width={Math.max(draftShape.rect.w * zoom, 1)}
              height={Math.max(draftShape.rect.h * zoom, 1)}
              fill="var(--accent-primary)"
              fillOpacity={0.07}
              stroke="var(--accent-primary)"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          </g>
        ) : null}

        {draftArrow ? (
          <g>
            <path
              d={arrowPath(draftArrow.points, draftArrow.mode as ArrowMode)}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth={2.5}
              strokeDasharray="7 5"
            />
            <path d={arrowHeadPath(draftArrow.points, draftArrow.mode as ArrowMode, 12)} fill="var(--accent-primary)" opacity={0.7} />
          </g>
        ) : null}

        {draftBrush ? (
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            <path d={brushPath(draftBrush.points, draftBrush.size, draftBrush.angle)} fill={draftBrush.color} opacity={0.9} />
          </g>
        ) : null}

        {marquee ? (
          <rect
            x={sx(marquee.x)}
            y={sy(marquee.y)}
            width={marquee.w * zoom}
            height={marquee.h * zoom}
            fill="var(--accent-primary)"
            fillOpacity={0.06}
            stroke="var(--accent-primary)"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        ) : null}

        {handles.map((h) => (
          <rect
            key={h.id}
            x={h.x - 5}
            y={h.y - 5}
            width={10}
            height={10}
            rx={1.5}
            fill="var(--surface-ui)"
            stroke="var(--accent-primary)"
            strokeWidth={1.5}
            style={{ pointerEvents: 'auto', cursor: HANDLE_CURSOR[h.id] }}
            onPointerDown={(e) => onResizeStart(e, h.id)}
          />
        ))}

        {draftShape ? (
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`} opacity={0.55}>
            <circle cx={draftShape.rect.x} cy={draftShape.rect.y} r={PIN_RADIUS * 0.28} fill="none" stroke="var(--accent-primary)" strokeWidth={1.5} />
          </g>
        ) : null}
      </svg>

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {chips.map((chip) => (
          <div
            key={chip.key}
            className="absolute whitespace-nowrap rounded-full border border-[color-mix(in_srgb,var(--stroke-primary)_14%,transparent)] bg-[var(--surface-ui)] px-[7px] py-[2px] text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)] shadow-[0_2px_6px_rgb(0_0_0_/_0.08)]"
            style={
              chip.anchor === 'middle'
                ? { left: sx(chip.x), top: sy(chip.y), transform: 'translate(-50%, -100%)' }
                : { left: sx(chip.x), top: sy(chip.y), transform: 'translate(-100%, -50%)' }
            }
          >
            {chip.text}
          </div>
        ))}

        {draftShape ? (
          <div
            className="absolute whitespace-nowrap rounded-full bg-[var(--accent-primary)] px-[7px] py-[2px] text-[10px] font-medium tracking-[0.04em] text-[var(--accent-contrast)] shadow-[0_2px_6px_rgb(0_0_0_/_0.15)]"
            style={{
              left: sx(draftShape.rect.x + draftShape.rect.w / 2),
              top: sy(draftShape.rect.y) - 8,
              transform: 'translate(-50%, -100%)',
            }}
          >
            {draftShape.tool === 'circle'
              ? `Ø ${formatLength(draftShape.rect.w, settings)}`
              : formatDims(draftShape.rect.w, draftShape.rect.h, settings)}
          </div>
        ) : null}
      </div>
    </>
  )
}
