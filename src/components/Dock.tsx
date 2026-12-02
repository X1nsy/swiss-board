import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  Brush,
  Circle,
  DoorOpen,
  Eraser,
  GripVertical,
  MapPin,
  Minus,
  MousePointer2,
  Plus,
  SeparatorHorizontal,
  Spline,
  Square,
  Type,
  X,
} from 'lucide-react'
import { useBoard } from '../store'
import type { ShapeKind, Tool } from '../types'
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
  { id: 'brush', label: 'Calligraphy brush', shortcut: 'B', icon: Brush },
  { id: 'pin', label: 'Position pin', shortcut: 'P', icon: MapPin },
  { id: 'text', label: 'Text label', shortcut: 'T', icon: Type },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: Eraser },
]

const shapeIcon = (tool: Tool) => SHAPE_TOOLS.find((s) => s.id === tool)?.icon ?? Square

export function Dock() {
  const dock = useBoard((s) => s.ui.dock)
  const tool = useBoard((s) => s.tool)
  const setUi = useBoard((s) => s.setUi)

  const [pos, setPos] = useState(() => {
    const stored = useBoard.getState().ui.dockPos
    if (stored) return stored
    return { x: 22, y: Math.max(80, window.innerHeight - 100) }
  })
  const [open, setOpen] = useState(false)
  const [shapeMenu, setShapeMenu] = useState(false)
  const [snapSide, setSnapSide] = useState<'left' | 'right' | null>(null)

  const posRef = useRef(pos)
  useEffect(() => {
    posRef.current = pos
  }, [pos])
  const dragRef = useRef<{
    startX: number
    startY: number
    originX: number
    originY: number
    x: number
    y: number
    moved: boolean
  } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const cascade = useRef(0)

  /* keep the floating button inside the viewport when the window changes */
  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: clamp(p.x, 8, Math.max(8, window.innerWidth - 72)),
        y: clamp(p.y, 8, Math.max(8, window.innerHeight - 72)),
      }))
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  /* close menus on an outside click */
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

  const startUndock = useCallback(
    (event: ReactPointerEvent) => {
      event.preventDefault()
      event.stopPropagation()
      const side = useBoard.getState().ui.dock
      const startPos = {
        x: side === 'left' ? 18 : window.innerWidth - 82,
        y: clamp(event.clientY - 28, 8, Math.max(8, window.innerHeight - 72)),
      }
      setUi({ dock: null, dockPos: startPos })
      setPos(startPos)
      setOpen(false)
      setShapeMenu(false)
      dragRef.current = {
        startX: event.clientX,
        startY: event.clientY,
        originX: startPos.x,
        originY: startPos.y,
        x: startPos.x,
        y: startPos.y,
        moved: true,
      }
    },
    [setUi],
  )

  /* one set of window listeners drives both dragging and docking */
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current
      if (!drag) return
      const dx = event.clientX - drag.startX
      const dy = event.clientY - drag.startY
      if (!drag.moved && Math.hypot(dx, dy) > 4) drag.moved = true
      if (!drag.moved) return
      const x = clamp(drag.originX + dx, 8, Math.max(8, window.innerWidth - 72))
      const y = clamp(drag.originY + dy, 8, Math.max(8, window.innerHeight - 72))
      drag.x = x
      drag.y = y
      setPos({ x, y })
      setSnapSide(
        x < 56 ? 'left' : window.innerWidth - (x + 64) < 56 ? 'right' : null,
      )
    }

    const onUp = () => {
      const drag = dragRef.current
      dragRef.current = null
      setSnapSide(null)
      if (!drag) return
      if (!drag.moved) {
        setOpen((v) => !v)
        return
      }
      const nearLeft = drag.x < 56
      const nearRight = window.innerWidth - (drag.x + 64) < 56
      if (nearLeft) {
        setUi({ dock: 'left' })
        return
      }
      if (nearRight) {
        setUi({ dock: 'right' })
        return
      }
      setUi({ dock: null, dockPos: { x: drag.x, y: drag.y } })
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [setUi])

  const onFabPointerDown = (event: ReactPointerEvent) => {
    event.preventDefault()
    if (useBoard.getState().ui.dock) return
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: pos.x,
      originY: pos.y,
      x: pos.x,
      y: pos.y,
      moved: false,
    }
    setOpen(false)
    setShapeMenu(false)
  }

  const undock = () => {
    const current = posRef.current
    setUi({ dock: null, dockPos: current })
  }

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
    <div className="w-[190px] rounded-[14px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1.5 shadow-[var(--ui-shadow-lg)]">
      <div className="swiss-kicker px-2 pb-1 pt-1.5">Hollow shapes</div>
      {SHAPE_TOOLS.map((s) => {
        const Icon = s.icon
        return (
          <button
            key={s.id}
            className="flex w-full items-center gap-2.5 rounded-[9px] px-2 py-2 text-left text-[13px] font-medium hover:bg-[var(--surface-ui-2)]"
            data-active={tool === s.id}
            onClick={() => pickShape(s.id)}
          >
            <Icon size={17} strokeWidth={1.9} />
            <span className="flex-1">{s.label}</span>
            <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
              {tool === s.id ? 'active' : ''}
            </span>
          </button>
        )
      })}
    </div>
  )

  const renderQuickAdd = () => (
    <div className="w-[224px] rounded-[16px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-2 shadow-[var(--ui-shadow-lg)]">
      <div className="flex items-center justify-between px-1 pb-1.5 pt-1">
        <span className="swiss-kicker">Quick add</span>
        <button
          className="grid h-6 w-6 place-items-center rounded-full hover:bg-[var(--surface-ui-2)]"
          onClick={() => setOpen(false)}
          aria-label="Close quick add"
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
              className="flex flex-col items-center gap-1 rounded-[10px] px-1 py-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] hover:bg-[var(--surface-ui-2)] hover:text-[var(--text-primary)]"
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

  if (!dock) {
    return (
      <div ref={rootRef}>
        {snapSide ? (
          <div
            className="pointer-events-none fixed inset-y-6 z-30 w-[3px] rounded-full bg-[var(--accent-primary)] transition-opacity"
            style={{ left: snapSide === 'left' ? 8 : undefined, right: snapSide === 'right' ? 8 : undefined }}
          />
        ) : null}

        <motion.div layoutId="dock-surface" className="fixed z-40" style={{ left: pos.x, top: pos.y }}>
          <motion.button
            type="button"
            aria-label="Quick add — drag to the edge to dock tools"
            onPointerDown={onFabPointerDown}
            className="grid h-14 w-14 cursor-grab place-items-center rounded-[18px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] shadow-[var(--ui-shadow-lg)] active:cursor-grabbing"
            whileTap={{ scale: 0.94 }}
            animate={{ rotate: open ? 45 : 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 30 }}
          >
            <Plus size={26} strokeWidth={2.4} className="text-[var(--accent-primary)]" />
          </motion.button>
        </motion.div>

        <AnimatePresence>
          {open ? (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.97 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="fixed z-40"
              style={{ left: clamp(pos.x - 76, 10, Math.max(10, window.innerWidth - 236)), top: Math.max(10, pos.y - 214) }}
            >
              {renderQuickAdd()}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <div ref={rootRef}>
      <div
        className="pointer-events-none fixed inset-y-0 z-40 flex items-center"
        style={{ left: dock === 'left' ? 14 : undefined, right: dock === 'right' ? 14 : undefined }}
      >
        <motion.div
          layoutId="dock-surface"
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          className="rail pointer-events-auto relative flex flex-col items-center gap-0.5"
        >
          <button
            type="button"
            aria-label="Drag to undock the toolbar"
            title="Drag to undock"
            onPointerDown={startUndock}
            onDoubleClick={undock}
            className="grid h-7 w-full cursor-grab place-items-center rounded-[8px] text-[var(--text-muted)] hover:bg-[var(--surface-ui-2)] active:cursor-grabbing"
          >
            <GripVertical size={16} strokeWidth={1.8} />
          </button>

          <div className="my-1 h-px w-8 bg-[color-mix(in_srgb,var(--surface-border)_22%,transparent)]" />

          <button
            type="button"
            className="rail-btn"
            title="Quick add"
            aria-label="Quick add"
            onClick={() => setOpen((v) => !v)}
            data-active={open}
          >
            <Plus size={22} strokeWidth={2.3} className="text-[var(--accent-primary)]" />
          </button>

          {RAIL_TOOLS.map((item) => {
            const Icon = item.id === 'shapes' ? ShapesIcon : item.icon
            const active =
              item.id === 'shapes' ? shapeActive : tool === item.id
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
                  } else {
                    useBoard.getState().setTool(item.id)
                    setShapeMenu(false)
                    setOpen(false)
                  }
                }}
              >
                <Icon size={19} strokeWidth={1.9} />
              </button>
            )
          })}

          <div className="my-1 h-px w-8 bg-[color-mix(in_srgb,var(--surface-border)_22%,transparent)]" />

          <button
            type="button"
            className="rail-btn"
            title="Undock toolbar"
            aria-label="Undock toolbar"
            onClick={undock}
          >
            <X size={17} strokeWidth={1.9} />
          </button>

          <AnimatePresence>
            {shapeMenu ? (
              <motion.div
                initial={{ opacity: 0, x: dock === 'left' ? -8 : 8, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: dock === 'left' ? -6 : 6, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                className="absolute top-[74px]"
                style={dock === 'left' ? { left: '100%', marginLeft: 12 } : { right: '100%', marginRight: 12 }}
              >
                {renderShapeMenu()}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="fixed z-40"
            style={
              dock === 'left'
                ? { left: 92, top: '50%', y: '-50%' }
                : { right: 92, top: '50%', y: '-50%' }
            }
          >
            {renderQuickAdd()}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
