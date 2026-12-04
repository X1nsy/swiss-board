import type { PointerEvent as ReactPointerEvent } from 'react'
import type { ArrowMode, Doc, Draft, Settings, Viewport } from '../types'
import type { Guide } from '../lib/geometry'
import {
  arrowEndStub,
  arrowHeadPath,
  arrowLengthChips,
  arrowPath,
  arrowStartHeadPath,
  arrowStartStub,
  dimensionChips,
  elementBounds,
  formatDims,
  formatLength,
  hasArrowSpan,
} from '../lib/geometry'
import { inkPath } from '../lib/brush'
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
  snapPoint: { x: number; y: number } | null
  onResizeStart: (event: ReactPointerEvent, handle: HandleId) => void
  onArrowPointDown: (event: ReactPointerEvent, id: string, index: number) => void
  onArrowPointInsert: (event: ReactPointerEvent, id: string, index: number) => void
}

export function Overlay({
  doc,
  settings,
  selection,
  viewport,
  draft,
  guides,
  snapPoint,
  onResizeStart,
  onArrowPointDown,
  onArrowPointInsert,
}: OverlayProps) {
  const { zoom, pan } = viewport
  const sx = (x: number) => x * zoom + pan.x
  const sy = (y: number) => y * zoom + pan.y
  const selectedShape =
    selection.length === 1 ? doc.shapes.find((s) => s.id === selection[0]) : undefined
  const selectedArrow =
    selection.length === 1 ? doc.arrows.find((a) => a.id === selection[0]) : undefined

  const chips = settings.showDims && zoom >= 0.45 ? dimensionChips(doc.shapes, settings) : []
  const lengthChips =
    settings.showArrowLength && zoom >= 0.45 ? arrowLengthChips(doc.arrows, settings) : []
  const selectionBounds = selection
    .filter((id) => !doc.arrows.some((a) => a.id === id))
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

        {draftArrow && hasArrowSpan(draftArrow.points) ? (
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            <path
              d={arrowPath(draftArrow.points, draftArrow.mode as ArrowMode)}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth={draftArrow.width ?? 2.5}
              strokeDasharray="7 5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={arrowEndStub(
                draftArrow.points,
                draftArrow.mode as ArrowMode,
                Math.min(draftArrow.head ?? 12, 16) * 1.2,
              )}
              fill="none"
              stroke="var(--accent-primary)"
              strokeWidth={draftArrow.width ?? 2.5}
              strokeLinecap="round"
            />
            {draftArrow.double ? (
              <path
                d={arrowStartStub(
                  draftArrow.points,
                  draftArrow.mode as ArrowMode,
                  Math.min(draftArrow.head ?? 12, 16) * 1.2,
                )}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth={draftArrow.width ?? 2.5}
                strokeLinecap="round"
              />
            ) : null}
            <path
              d={arrowHeadPath(draftArrow.points, draftArrow.mode as ArrowMode, Math.min(draftArrow.head ?? 12, 16))}
              fill="var(--accent-primary)"
              opacity={0.7}
            />
            {draftArrow.double ? (
              <path
                d={arrowStartHeadPath(draftArrow.points, draftArrow.mode as ArrowMode, Math.min(draftArrow.head ?? 12, 16))}
                fill="var(--accent-primary)"
                opacity={0.7}
              />
            ) : null}
          </g>
        ) : null}

        {draftBrush ? (
          <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
            <path
              d={inkPath(draftBrush.points, draftBrush.ink)}
              fill="none"
              stroke={draftBrush.color}
              strokeWidth={draftBrush.size}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={draftBrush.ink === 'highlighter' ? 0.32 : 0.9}
            />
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

        {selectedArrow ? (
          <g>
            {selectedArrow.points.map((p, i) => {
              const endpoint = i === 0 || i === selectedArrow.points.length - 1
              const size = endpoint ? 10 : 8
              return (
                <rect
                  key={`arrow-point-${i}`}
                  x={sx(p.x) - size / 2}
                  y={sy(p.y) - size / 2}
                  width={size}
                  height={size}
                  rx={1.5}
                  fill="var(--surface-ui)"
                  stroke="var(--accent-primary)"
                  strokeWidth={1.7}
                  style={{ pointerEvents: 'auto', cursor: 'grab' }}
                  onPointerDown={(e) => onArrowPointDown(e, selectedArrow.id, i)}
                >
                  <title>{endpoint ? 'Drag route end' : 'Drag waypoint · Alt-click to remove'}</title>
                </rect>
              )
            })}
            {selectedArrow.points.slice(0, -1).map((p, i) => {
              const next = selectedArrow.points[i + 1]
              const dx = next.x - p.x
              const dy = next.y - p.y
              const orthoCorner =
                selectedArrow.mode === 'ortho' && Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5
                  ? Math.abs(dx) >= Math.abs(dy)
                    ? { x: next.x, y: p.y }
                    : { x: p.x, y: next.y }
                  : null
              const insert = orthoCorner ?? { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 }
              return (
                <circle
                  key={`arrow-insert-${i}`}
                  cx={sx(insert.x)}
                  cy={sy(insert.y)}
                  r={4.5}
                  fill="var(--surface-ui)"
                  stroke="var(--accent-primary)"
                  strokeWidth={1.3}
                  strokeDasharray="2 2"
                  opacity={0.85}
                  style={{ pointerEvents: 'auto', cursor: 'copy' }}
                  onPointerDown={(e) => onArrowPointInsert(e, selectedArrow.id, i)}
                >
                  <title>Insert waypoint</title>
                </circle>
              )
            })}
          </g>
        ) : null}

        {snapPoint ? (
          <g pointerEvents="none">
            <circle cx={sx(snapPoint.x)} cy={sy(snapPoint.y)} r={11} fill="none" stroke="var(--accent-primary)" strokeWidth={2} />
            <circle cx={sx(snapPoint.x)} cy={sy(snapPoint.y)} r={3.2} fill="var(--accent-primary)" />
          </g>
        ) : null}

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
            className="absolute whitespace-nowrap border border-[var(--hairline)] bg-[var(--surface-ui)] px-[7px] py-[2px] text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)]"
            style={
              chip.anchor === 'middle'
                ? { left: sx(chip.x), top: sy(chip.y), transform: 'translate(-50%, -100%)' }
                : { left: sx(chip.x), top: sy(chip.y), transform: 'translate(-100%, -50%)' }
            }
          >
            {chip.text}
          </div>
        ))}

        {lengthChips.map((chip) => (
          <div
            key={chip.key}
            className="absolute whitespace-nowrap bg-[var(--accent-primary)] px-[6px] py-[1px] text-[9.5px] font-semibold tracking-[0.05em] text-[var(--accent-contrast)]"
            style={{
              left: sx(chip.x),
              top: sy(chip.y),
              transform: 'translate(-50%, -50%)',
            }}
          >
            {chip.text}
          </div>
        ))}

        {draftShape ? (
          <div
            className="absolute whitespace-nowrap bg-[var(--accent-primary)] px-[7px] py-[2px] text-[10px] font-medium tracking-[0.04em] text-[var(--accent-contrast)]"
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
