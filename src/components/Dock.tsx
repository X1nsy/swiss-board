import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  Brush,
  Circle,
  DoorOpen,
  Eraser,
  LayoutGrid,
  MapPin,
  Minus,
  MousePointer2,
  SeparatorHorizontal,
  Spline,
  Square,
  Type,
  X,
} from 'lucide-react'
import { useBoard } from '../store'
import type { Point, ShapeKind, Tool } from '../types'
import { clamp } from '../lib/geometry'
import { uid } from '../lib/brush'

const SHAPE_TOOLS: { id: ShapeKind; label: string; icon: typeof Square }[] = [
  { id: 'rect', label: 'Rectangle', icon: Square },
  { id: 'circle', label: 'Circle', icon: Circle },
  { id: 'door', label: 'Door swing', icon: DoorOpen },
  { id: 'wall', label: 'Divider wall', icon: SeparatorHorizontal },
]

const RAIL_TOOLS: { id: Tool | 'shapes'; label: string; shortcut: string; icon: typeof Square }[] = [
  { id: 'select', label: 'Select / Move', shortcut: 'V', icon: MousePointer2 },
  { id: 'shapes', label: 'Hollow shapes', shortcut: 'R', icon: Square },
  { id: 'arrow', label: 'Arrow pathing', shortcut: 'A', icon: Spline },
  { id: 'brush', label: 'Ink pen / highlighter', shortcut: 'B', icon: Brush },
  { id: 'pin', label: 'Position pin', shortcut: 'P', icon: MapPin },
  { id: 'text', label: 'Text label', shortcut: 'T', icon: Type },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
]

const shapeIcon = (tool: Tool) => SHAPE_TOOLS.find((s) => s.id === tool)?.icon ?? Square

const FAB_SIZE = 56
const RAIL_W = 60
const RAIL_EST_H = 472
const EDGE_MAGNET = 24

type SnapTarget = 'left' | 'right' | 'bottom'

type Drag = {
  kind: 'fab' | 'grip'
  startX: number
  startY: number
  originX: number
  originY: number
  x: number
  y: number
  moved: boolean
}

function GripDots({ horizontal }: { horizontal: boolean }) {
  return (
    <span aria-hidden="true" className={`grid gap-[3px] ${horizontal ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {Array.from({ length: 6 }, (_, index) => (
        <span key={index} className="block h-[2px] w-[2px] bg-current" />
      ))}
    </span>
  )
}

export function Dock() {
  const dock = useBoard((s) => s.ui.dock)
  const tool = useBoard((s) => s.tool)
  const setUi = useBoard((s) => s.setUi)

  const [fab, setFab] = useState<Point>(() => {
    const state = useBoard.getState()
    if (!state.ui.dock && state.ui.dockPos) return state.ui.dockPos
    return { x: 22, y: Math.max(80, window.innerHeight - 100) }
  })
  const [railPos, setRailPos] = useState<Point>(() => {
    const state = useBoard.getState()
    if (state.ui.dock === 'free' && state.ui.dockPos) return state.ui.dockPos
    return { x: 22, y: Math.max(80, window.innerHeight - RAIL_EST_H - 24) }
  })
  const [anchorY, setAnchorY] = useState(() => {
    const state = useBoard.getState()
    if ((state.ui.dock === 'left' || state.ui.dock === 'right') && state.ui.dockPos) {
      return clamp(
        state.ui.dockPos.y,
        RAIL_EST_H / 2 + 8,
        Math.max(RAIL_EST_H / 2 + 8, window.innerHeight - RAIL_EST_H / 2 - 8),
      )
    }
    return window.innerHeight / 2
  })
  const [railH, setRailH] = useState(RAIL_EST_H)
  const [railW, setRailW] = useState(RAIL_W)
  const [open, setOpen] = useState(false)
  const [shapeMenu, setShapeMenu] = useState(false)
  const [snapTarget, setSnapTarget] = useState<SnapTarget | null>(null)
  const [dragging, setDragging] = useState(false)

  const dragRef = useRef<Drag | null>(null)
  const railRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const cascade = useRef(0)

  useLayoutEffect(() => {
    if (!dock) return
    const el = railRef.current
    if (!el) return
    const measure = () => {
      setRailH(el.offsetHeight)
      setRailW(el.offsetWidth)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [dock])

  useEffect(() => {
    const onResize = () => {
      setFab((p) => ({
        x: clamp(p.x, 8, Math.max(8, window.innerWidth - FAB_SIZE - 8)),
        y: clamp(p.y, 8, Math.max(8, window.innerHeight - FAB_SIZE - 8)),
      }))
      setRailPos((p) => ({
        x: clamp(p.x, 8, Math.max(8, window.innerWidth - RAIL_W - 8)),
        y: clamp(p.y, 8, Math.max(8, window.innerHeight - railH - 8)),
      }))
      setAnchorY((y) =>
        clamp(y, railH / 2 + 8, Math.max(railH / 2 + 8, window.innerHeight - railH / 2 - 8)),
      )
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [railH])

  useEffect(() => {
    if (!open && !shapeMenu) return
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setShapeMenu(false)
      }
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [open, shapeMenu])

  const openRail = useCallback(() => {
    const height = railRef.current?.offsetHeight ?? railH
    const w = window.innerWidth
    const h = window.innerHeight
    const x = clamp(fab.x, 8, Math.max(8, w - RAIL_W - 8))
    const below = fab.y + FAB_SIZE / 2 > h / 2
    const y = clamp(
      below ? fab.y + FAB_SIZE - height : fab.y,
      8,
      Math.max(8, h - height - 8),
    )
    setRailPos({ x, y })
    setUi({ dock: 'free', dockPos: { x, y } })
    setOpen(false)
    setShapeMenu(false)
  }, [fab, railH, setUi])

  const bottomZone = useCallback((x: number, y: number) => {
    const w = window.innerWidth
    const h = window.innerHeight
    return y > h * 0.45 && Math.abs(x - w / 2) < Math.min(260, w * 0.42)
  }, [])

  const dockBottom = useCallback(() => {
    setUi({
      dock: 'bottom',
      dockPos: { x: window.innerWidth / 2, y: window.innerHeight },
    })
    setOpen(false)
    setShapeMenu(false)
  }, [setUi])

  const dockEdge = useCallback(
    (side: 'left' | 'right', centerY: number) => {
      const height = railRef.current?.offsetHeight ?? railH
      const y = clamp(
        centerY,
        height / 2 + 8,
        Math.max(height / 2 + 8, window.innerHeight - height / 2 - 8),
      )
      setAnchorY(y)
      setUi({
        dock: side,
        dockPos: { x: side === 'left' ? 8 : window.innerWidth - RAIL_W - 8, y },
      })
      setOpen(false)
      setShapeMenu(false)
    },
    [railH, setUi],
  )

  const minimize = useCallback(() => {
    const rect = railRef.current?.getBoundingClientRect()
    const next = rect
      ? dock === 'bottom'
        ? {
            x: clamp(
              rect.left + rect.width / 2 - FAB_SIZE / 2,
              8,
              Math.max(8, window.innerWidth - FAB_SIZE - 8),
            ),
            y: clamp(
              rect.top - FAB_SIZE - 8,
              8,
              Math.max(8, window.innerHeight - FAB_SIZE - 8),
            ),
          }
        : {
            x: clamp(rect.left, 8, Math.max(8, window.innerWidth - FAB_SIZE - 8)),
            y: clamp(
              rect.top + rect.height / 2 - FAB_SIZE / 2,
              8,
              Math.max(8, window.innerHeight - FAB_SIZE - 8),
            ),
          }
      : fab
    setFab(next)
    setUi({ dock: null, dockPos: next, hideArrowBar: true, hideBrushBar: true })
    setOpen(false)
    setShapeMenu(false)
  }, [dock, fab, setUi])

  const startFabDrag = (event: ReactPointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    dragRef.current = {
      kind: 'fab',
      startX: event.clientX,
      startY: event.clientY,
      originX: fab.x,
      originY: fab.y,
      x: fab.x,
      y: fab.y,
      moved: false,
    }
    setOpen(false)
    setShapeMenu(false)
  }

  const startGripDrag = (event: ReactPointerEvent) => {
    event.preventDefault()
    event.stopPropagation()
    const rect = railRef.current?.getBoundingClientRect()
    if (!rect) return
    dragRef.current = {
      kind: 'grip',
      startX: event.clientX,
      startY: event.clientY,
      originX: rect.left,
      originY: rect.top,
      x: rect.left,
      y: rect.top,
      moved: false,
    }
  }

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!drag.moved) {
        if (Math.hypot(dx, dy) <= 4) return
        drag.moved = true
        setDragging(true)
      }

      if (drag.kind === 'fab') {
        const x = clamp(drag.originX + dx, 8, Math.max(8, window.innerWidth - FAB_SIZE - 8))
        const y = clamp(drag.originY + dy, 8, Math.max(8, window.innerHeight - FAB_SIZE - 8))
        drag.x = x
        drag.y = y
        setFab({ x, y })
        const cx = x + FAB_SIZE / 2
        const cy = y + FAB_SIZE / 2
        setSnapTarget(
          x <= EDGE_MAGNET
            ? 'left'
            : window.innerWidth - (x + FAB_SIZE) <= EDGE_MAGNET
              ? 'right'
              : bottomZone(cx, cy)
                ? 'bottom'
                : null,
        )
        return
      }

      if (useBoard.getState().ui.dock !== 'free') {
        if (useBoard.getState().ui.dock === 'bottom') {
          const nx = clamp(event.clientX - RAIL_W / 2, 8, Math.max(8, window.innerWidth - RAIL_W - 8))
          const ny = clamp(
            event.clientY - 22,
            8,
            Math.max(8, window.innerHeight - RAIL_EST_H - 8),
          )
          drag.startX = event.clientX
          drag.startY = event.clientY
          drag.originX = nx
          drag.originY = ny
          drag.x = nx
          drag.y = ny
          setUi({ dock: 'free', dockPos: { x: nx, y: ny } })
          setRailPos({ x: nx, y: ny })
          return
        }
        setUi({ dock: 'free', dockPos: { x: drag.originX, y: drag.originY } })
      }
      const x = clamp(drag.originX + dx, 8, Math.max(8, window.innerWidth - railW - 8))
      const y = clamp(drag.originY + dy, 8, Math.max(8, window.innerHeight - railH - 8))
      drag.x = x
      drag.y = y
      setRailPos({ x, y })
      const cx = x + railW / 2
      const cy = y + railH / 2
      setSnapTarget(
        x <= EDGE_MAGNET
          ? 'left'
          : window.innerWidth - (x + railW) <= EDGE_MAGNET
            ? 'right'
            : bottomZone(cx, cy)
              ? 'bottom'
              : null,
      )
    }

    const onUp = () => {
      const drag = dragRef.current
      dragRef.current = null
      setSnapTarget(null)
      setDragging(false)
      if (!drag) return
      if (!drag.moved) {
        if (drag.kind === 'fab') openRail()
        return
      }

      const width = drag.kind === 'fab' ? FAB_SIZE : (railRef.current?.offsetWidth ?? railW)
      const height = drag.kind === 'fab' ? FAB_SIZE : (railRef.current?.offsetHeight ?? railH)
      const centerX = drag.x + width / 2
      const centerY = drag.y + height / 2

      if (drag.x <= EDGE_MAGNET) {
        dockEdge('left', centerY)
        return
      }
      if (window.innerWidth - (drag.x + width) <= EDGE_MAGNET) {
        dockEdge('right', centerY)
        return
      }
      if (bottomZone(centerX, centerY)) {
        dockBottom()
        return
      }

      if (drag.kind === 'fab') {
        setFab({ x: drag.x, y: drag.y })
        setUi({ dock: null, dockPos: { x: drag.x, y: drag.y } })
      } else {
        setRailPos({ x: drag.x, y: drag.y })
        setUi({ dock: 'free', dockPos: { x: drag.x, y: drag.y } })
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [bottomZone, dockBottom, dockEdge, openRail, railH, railW, setUi])

  const insertPreset = (
    kind: 'rect' | 'circle' | 'door' | 'wall' | 'text' | 'pin',
    select = true,
  ) => {
    const { zoom, pan } = useBoard.getState().ui
    const step = cascade.current++ % 6
    const cx = (window.innerWidth / 2 - pan.x) / zoom + step * 18 - 45
    const cy = (window.innerHeight / 2 - pan.y) / zoom + step * 18 - 45
    const state = useBoard.getState()
    let newId = ''

    state.commit((d) => {
      if (kind === 'pin') {
        const n = d.nextPin
        newId = uid('pin')
        d.pins = [...d.pins, { id: newId, x: cx, y: cy, n, label: '' }]
        d.nextPin = n + 1
        return
      }
      if (kind === 'text') {
        newId = uid('label')
        d.labels = [...d.labels, { id: newId, x: cx - 70, y: cy, text: 'LABEL', size: 18 }]
        return
      }
      newId = uid('shape')
      const size =
        kind === 'rect'
          ? { w: 240, h: 160 }
          : kind === 'circle'
            ? { w: 160, h: 160 }
            : kind === 'door'
              ? { w: 80, h: 80 }
              : { w: 180, h: 10 }
      d.shapes = [
        ...d.shapes,
        {
          id: newId,
          kind,
          x: cx - size.w / 2,
          y: cy - size.h / 2,
          w: size.w,
          h: size.h,
          label: kind === 'rect' ? 'ROOM' : kind === 'circle' ? 'TABLE' : '',
        },
      ]
    })

    if (select) state.setSelection([newId])
    setOpen(false)
    setShapeMenu(false)
  }

  const pickShape = (kind: ShapeKind) => {
    useBoard.getState().setTool(kind)
    setShapeMenu(false)
  }

  const renderShapeMenu = () => (
    <div className="pop-in w-[200px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1.5">
      <div className="swiss-kicker px-2 pb-1 pt-1.5">Hollow shapes</div>
      {SHAPE_TOOLS.map((s) => {
        const Icon = s.icon
        return (
          <button
            key={s.id}
            type="button"
            className="flex h-9 w-full items-center gap-2.5 px-2 text-left text-[13px] font-medium transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)]"
            data-active={tool === s.id}
            onClick={() => pickShape(s.id)}
          >
            <Icon size={17} strokeWidth={1.9} />
            <span className="flex-1">{s.label}</span>
            <span className="text-[10px] uppercase tracking-[0.08em] opacity-50">
              {tool === s.id ? 'active' : ''}
            </span>
          </button>
        )
      })}
    </div>
  )

  const renderPresets = () => (
    <div className="pop-in w-[232px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-2">
      <div className="flex items-center justify-between px-1 pb-1.5 pt-1">
        <span className="swiss-kicker">Presets</span>
        <button
          type="button"
          className="grid h-6 w-6 place-items-center transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)]"
          onClick={() => setOpen(false)}
          aria-label="Close presets"
        >
          <X size={13} />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[
          { id: 'rect' as const, label: 'Room', icon: Square },
          { id: 'circle' as const, label: 'Table', icon: Circle },
          { id: 'door' as const, label: 'Door', icon: DoorOpen },
          { id: 'wall' as const, label: 'Wall', icon: Minus },
          { id: 'text' as const, label: 'Label', icon: Type },
          { id: 'pin' as const, label: 'Pin', icon: MapPin },
        ].map((item) => {
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              className="flex flex-col items-center gap-1 px-1 py-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)]"
              onClick={() => insertPreset(item.id)}
            >
              <Icon size={19} strokeWidth={1.9} />
              {item.label}
            </button>
          )
        })}
      </div>
    </div>
  )

  const ShapesIcon = shapeIcon(tool)
  const shapeActive = SHAPE_TOOLS.some((s) => s.id === tool)
  const horizontal = dock === 'bottom'
  const railLeft = clamp(railPos.x, 8, Math.max(8, window.innerWidth - railW - 8))
  const railTop = clamp(railPos.y, 8, Math.max(8, window.innerHeight - railH - 8))
  const shownAnchorY = clamp(
    anchorY,
    railH / 2 + 8,
    Math.max(railH / 2 + 8, window.innerHeight - railH / 2 - 8),
  )
  const flyoutLeft =
    !horizontal &&
    (dock === 'right' || (dock === 'free' && railLeft + railW + 252 > window.innerWidth))
  const separatorClass = horizontal
    ? 'mx-1 h-8 w-px bg-[var(--hairline)]'
    : 'my-1 h-px w-8 bg-[var(--hairline)]'

  return (
    <div ref={rootRef}>
      {snapTarget ? (
        snapTarget === 'bottom' ? (
          <div className="pointer-events-none fixed bottom-2 left-1/2 z-30 h-[2px] w-[min(420px,60vw)] -translate-x-1/2 bg-[var(--accent-primary)]" />
        ) : (
          <div
            className="pointer-events-none fixed inset-y-6 z-30 w-[2px] bg-[var(--accent-primary)]"
            style={{
              left: snapTarget === 'left' ? 6 : undefined,
              right: snapTarget === 'right' ? 6 : undefined,
            }}
          />
        )
      ) : null}

      {dock ? (
        <div
          ref={railRef}
          className={`rail pop-in pointer-events-auto fixed z-40 flex items-center ${
            horizontal ? 'max-w-[calc(100vw-24px)] flex-row' : 'flex-col'
          }`}
          data-dock={dock}
          data-dragging={dragging}
          style={
            horizontal
              ? { left: '50%', bottom: 14, transform: 'translateX(-50%)' }
              : dock === 'free'
                ? { left: railLeft, top: railTop }
                : dock === 'left'
                  ? { left: 14, top: shownAnchorY, transform: 'translateY(-50%)' }
                  : { right: 14, top: shownAnchorY, transform: 'translateY(-50%)' }
          }
        >
          <button
            type="button"
            aria-label="Drag toolbar"
            title="Drag to move · double-click to minimize"
            onPointerDown={startGripDrag}
            onDoubleClick={minimize}
            className={`dock-grip ${
              horizontal ? 'h-10 w-6' : 'h-7 w-full'
            }`}
          >
            {horizontal ? (
              <GripDots horizontal />
            ) : (
              <GripDots horizontal={false} />
            )}
          </button>

          <div className={separatorClass} />

          <button
            type="button"
            className="rail-btn"
            title="Presets — add a room, table, door, wall, label or pin"
            aria-label="Presets"
            onClick={() => {
              setOpen((v) => !v)
              setShapeMenu(false)
            }}
            data-active={open}
          >
            <LayoutGrid size={20} strokeWidth={1.9} />
          </button>

          {RAIL_TOOLS.map((item) => {
            const Icon = item.id === 'shapes' ? ShapesIcon : item.icon
            const active = item.id === 'shapes' ? shapeActive : tool === item.id
            return (
              <button
                key={item.id}
                type="button"
                className="rail-btn"
                title={`${item.label} (${item.shortcut})`}
                aria-label={item.label}
                aria-pressed={active}
                data-active={active}
                onClick={() => {
                  if (item.id === 'shapes') {
                    setShapeMenu((v) => !v)
                    setOpen(false)
                    return
                  }
                  const state = useBoard.getState()
                  const sameTool = state.tool === item.id
                  state.setTool(item.id)
                  if (item.id === 'arrow' && sameTool && !state.ui.hideArrowBar) {
                    state.setUi({ hideArrowBar: true })
                  } else if (item.id === 'brush' && sameTool && !state.ui.hideBrushBar) {
                    state.setUi({ hideBrushBar: true })
                  }
                  setShapeMenu(false)
                  setOpen(false)
                }}
              >
                <Icon size={19} strokeWidth={1.9} />
                <span className="rail-key" aria-hidden="true">
                  {item.shortcut}
                </span>
              </button>
            )
          })}

          <div className={separatorClass} />

          <button
            type="button"
            className="rail-btn"
            title="Minimize toolbar"
            aria-label="Minimize toolbar"
            onClick={minimize}
          >
            <X size={17} strokeWidth={1.9} />
          </button>

          {shapeMenu ? (
            <div
              className={`absolute ${
                horizontal
                  ? 'bottom-[calc(100%+12px)] left-1/2 -translate-x-1/2'
                  : 'top-[74px]'
              }`}
              style={
                horizontal
                  ? undefined
                  : flyoutLeft
                    ? { right: '100%', marginRight: 12 }
                    : { left: '100%', marginLeft: 12 }
              }
            >
              {renderShapeMenu()}
            </div>
          ) : null}

          {open ? (
            <div
              className={`absolute ${
                horizontal
                  ? 'bottom-[calc(100%+12px)] left-1/2 -translate-x-1/2'
                  : 'top-[66px]'
              }`}
              style={
                horizontal
                  ? undefined
                  : flyoutLeft
                    ? { right: '100%', marginRight: 12 }
                    : { left: '100%', marginLeft: 12 }
              }
            >
              {renderPresets()}
            </div>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          aria-label="Open tools"
          title="Open tools · drag to move"
          onPointerDown={startFabDrag}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              openRail()
            }
          }}
          className="group fixed z-40 grid h-14 w-14 cursor-grab place-items-center border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] text-[var(--accent-primary)] transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)] active:cursor-grabbing active:bg-[var(--accent-primary)] active:text-[var(--accent-contrast)]"
          style={{ left: fab.x, top: fab.y }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 4.5v15M4.5 12h15"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="square"
            />
          </svg>
        </button>
      )}
    </div>
  )
}
