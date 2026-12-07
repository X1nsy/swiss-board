import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react'
import { useBoard } from '../store'
import type { Doc, Draft, Point, Rect, Shape, ShapeKind } from '../types'
import {
  MAX_ZOOM,
  MIN_ZOOM,
  alignSnap,
  arrowLength,
  arrowMidpoint,
  boundsOfPoints,
  clamp,
  elementBounds,
  rectFromPoints,
  rectsOverlap,
  snapPointToBoard,
  snapValue,
  unionRect,
} from '../lib/geometry'
import type { Guide } from '../lib/geometry'
import { thinPoints, uid } from '../lib/brush'
import { resetView } from '../lib/resetView'
import { Scene } from './Scene'
import { Overlay, type HandleId } from './Overlay'

type Gesture =
  | { kind: 'pan'; client: Point; pan: Point }
  | { kind: 'draw'; tool: ShapeKind; start: Point }
  | { kind: 'arrowDrag'; start: Point; points: Point[] }
  | { kind: 'arrowPoint'; id: string; index: number }
  | { kind: 'text'; start: Point }
  | { kind: 'erase' }
  | { kind: 'brush' }
  | { kind: 'marquee'; start: Point }
  | { kind: 'move'; start: Point; base: Doc; ids: string[] }
  | { kind: 'resize'; start: Point; base: Doc; shape: Shape; handle: HandleId }

type Editing =
  | { kind: 'shape'; id: string }
  | { kind: 'label'; id: string }
  | { kind: 'pin'; id: string }
  | { kind: 'arrow'; id: string }

interface CanvasProps {
  sceneRef: RefObject<SVGSVGElement | null>
}

export function Canvas({ sceneRef }: CanvasProps) {
  const doc = useBoard((s) => s.doc)
  const settings = useBoard((s) => s.settings)
  const ui = useBoard((s) => s.ui)
  const tool = useBoard((s) => s.tool)
  const selection = useBoard((s) => s.selection)

  const containerRef = useRef<HTMLDivElement>(null)
  const gestureRef = useRef<Gesture | null>(null)
  const pointersRef = useRef(new Map<number, Point>())
  const pinchRef = useRef<{ dist: number; zoom: number; anchor: Point } | null>(null)
  const draftRef = useRef<Draft | null>(null)
  const eraseRef = useRef<{ begun: boolean; removed: Set<string>; last: Point } | null>(null)
  const labelEditorRef = useRef<HTMLTextAreaElement>(null)
  const labelOpenedAtRef = useRef(0)

  const [draft, setDraftState] = useState<Draft | null>(null)
  const [guides, setGuides] = useState<Guide[]>([])
  const [space, setSpace] = useState(false)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [arrowDraft, setArrowDraft] = useState<Point[] | null>(null)
  const [arrowHover, setArrowHover] = useState<Point | null>(null)
  const [snapPoint, setSnapPoint] = useState<Point | null>(null)
  const [panning, setPanning] = useState(false)

  const setDraft = useCallback((next: Draft | null) => {
    draftRef.current = next
    setDraftState(next)
  }, [])

  const capture = (event: ReactPointerEvent) => {
    try {
      containerRef.current?.setPointerCapture(event.pointerId)
    } catch {
      /* synthetic or already-released pointer */
    }
  }

  const worldAt = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect()
    const { zoom, pan } = useBoard.getState().ui
    return {
      x: (clientX - (rect?.left ?? 0) - pan.x) / zoom,
      y: (clientY - (rect?.top ?? 0) - pan.y) / zoom,
    }
  }, [])

  const zoomAt = useCallback((clientX: number, clientY: number, next: number) => {
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect) return
    const { zoom, pan } = useBoard.getState().ui
    const z = clamp(next, MIN_ZOOM, MAX_ZOOM)
    const px = clientX - rect.left
    const py = clientY - rect.top
    const wx = (px - pan.x) / zoom
    const wy = (py - pan.y) / zoom
    useBoard.getState().setUi({ zoom: z, pan: { x: px - wx * z, y: py - wy * z } })
  }, [])

  const snapArrowPoint = useCallback((point: Point) => {
    const state = useBoard.getState()
    return snapPointToBoard(point, state.doc, 14 / state.ui.zoom)
  }, [])

  /* --------------------------------- wheel --------------------------------- */

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const { zoom, pan } = useBoard.getState().ui
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * 0.0022)
        zoomAt(event.clientX, event.clientY, zoom * factor)
      } else {
        useBoard.getState().setUi({
          pan: { x: pan.x - event.deltaX, y: pan.y - event.deltaY },
        })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  /* -------------------------------- helpers -------------------------------- */

  const deleteElement = useCallback((id: string) => {
    const state = useBoard.getState()
    state.commit((d) => {
      d.shapes = d.shapes.filter((s) => s.id !== id)
      d.arrows = d.arrows.filter((a) => a.id !== id)
      d.pins = d.pins.filter((p) => p.id !== id)
      d.strokes = d.strokes.filter((s) => s.id !== id)
      d.labels = d.labels.filter((l) => l.id !== id)
    })
    state.setSelection(state.selection.filter((s) => s !== id))
  }, [])

  const eraseIds = useCallback((ids: string[]) => {
    const erase = eraseRef.current
    if (!erase) return
    const fresh = [...new Set(ids)].filter((id) => !erase.removed.has(id))
    if (!fresh.length) return
    const state = useBoard.getState()
    if (!erase.begun) {
      state.begin()
      erase.begun = true
    }
    for (const id of fresh) erase.removed.add(id)
    state.update((d) => {
      d.shapes = d.shapes.filter((s) => !fresh.includes(s.id))
      d.arrows = d.arrows.filter((a) => !fresh.includes(a.id))
      d.pins = d.pins.filter((p) => !fresh.includes(p.id))
      d.strokes = d.strokes.filter((s) => !fresh.includes(s.id))
      d.labels = d.labels.filter((l) => !fresh.includes(l.id))
    })
    state.setSelection(state.selection.filter((id) => !fresh.includes(id)))
  }, [])

  const eraseAtScreen = useCallback(
    (x: number, y: number) => {
      const node = document
        .elementsFromPoint(x, y)
        .map((el) => el.closest('[data-id]'))
        .find((el): el is Element => Boolean(el?.closest('.scene-svg')))
      const id = node?.getAttribute('data-id')
      if (id) eraseIds([id])
    },
    [eraseIds],
  )

  const eraseAlong = useCallback(
    (from: Point, to: Point) => {
      const erase = eraseRef.current
      if (!erase) return
      const dx = to.x - from.x
      const dy = to.y - from.y
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6))
      const ids: string[] = []
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        const node = document
          .elementsFromPoint(from.x + dx * t, from.y + dy * t)
          .map((el) => el.closest('[data-id]'))
          .find((el): el is Element => Boolean(el?.closest('.scene-svg')))
        const id = node?.getAttribute('data-id')
        if (id) ids.push(id)
      }
      erase.last = to
      eraseIds(ids)
    },
    [eraseIds],
  )

  const beginErase = useCallback(
    (event: ReactPointerEvent, id?: string) => {
      const state = useBoard.getState()
      state.setSelection([])
      eraseRef.current = {
        begun: false,
        removed: new Set(),
        last: { x: event.clientX, y: event.clientY },
      }
      gestureRef.current = { kind: 'erase' }
      try {
        containerRef.current?.setPointerCapture(event.pointerId)
      } catch {
        /* synthetic pointers cannot be captured */
      }
      if (id) eraseIds([id])
      else eraseAtScreen(event.clientX, event.clientY)
    },
    [eraseAtScreen, eraseIds],
  )

  const deleteSelection = useCallback(() => {
    const state = useBoard.getState()
    if (!state.selection.length) return
    const ids = state.selection
    state.commit((d) => {
      d.shapes = d.shapes.filter((s) => !ids.includes(s.id))
      d.arrows = d.arrows.filter((a) => !ids.includes(a.id))
      d.pins = d.pins.filter((p) => !ids.includes(p.id))
      d.strokes = d.strokes.filter((s) => !ids.includes(s.id))
      d.labels = d.labels.filter((l) => !ids.includes(l.id))
    })
    state.setSelection([])
  }, [])

  const commitArrow = useCallback((points: Point[]) => {
    const pts = points.filter(
      (p, i, arr) => i === 0 || Math.hypot(p.x - arr[i - 1].x, p.y - arr[i - 1].y) > 1,
    )
    if (pts.length < 2) return
    const state = useBoard.getState()
    state.commit((d) => {
      d.arrows = [
        ...d.arrows,
        {
          id: uid('arrow'),
          points: pts,
          mode: state.ui.arrowMode,
          ...state.ui.arrowStyle,
          label: '',
        },
      ]
    })
    setArrowDraft(null)
    setArrowHover(null)
    setSnapPoint(null)
  }, [])

  const commitShape = useCallback((rect: Rect, kind: ShapeKind) => {
    if (rect.w < 4 || rect.h < 4) return
    const state = useBoard.getState()
    state.commit((d) => {
      d.shapes = [
        ...d.shapes,
        { id: uid('shape'), kind, x: rect.x, y: rect.y, w: rect.w, h: rect.h, label: '' },
      ]
    })
  }, [])

  const createLabel = useCallback(
    (point: Point) => {
      const state = useBoard.getState()
      state.begin()
      const label = { id: uid('label'), x: point.x, y: point.y, text: '', size: 18 }
      state.update((d) => {
        d.labels = [...d.labels, label]
      })
      state.setSelection([label.id])
      labelOpenedAtRef.current = performance.now()
      setEditing({ kind: 'label', id: label.id })
    },
    [setEditing],
  )

  const finishEditing = useCallback(
    (force = false) => {
      if (editing?.kind === 'label') {
        const state = useBoard.getState()
        const label = state.doc.labels.find((l) => l.id === editing.id)
        if (label && !label.text.trim()) {
          if (!force && performance.now() - labelOpenedAtRef.current < 260) {
            labelEditorRef.current?.focus()
            return
          }
          state.update((d) => {
            d.labels = d.labels.filter((l) => l.id !== editing.id)
          })
          state.setSelection([])
        }
      }
      setEditing(null)
    },
    [editing, setEditing],
  )

  const beginMove = useCallback(
    (event: ReactPointerEvent, ids: string[]) => {
      const state = useBoard.getState()
      const base: Doc = JSON.parse(JSON.stringify(state.doc)) as Doc
      state.begin()
      gestureRef.current = { kind: 'move', start: worldAt(event.clientX, event.clientY), base, ids }
      capture(event)
    },
    [worldAt],
  )

  const onElementPointerDown = useCallback(
    (event: ReactPointerEvent, id: string) => {
      const state = useBoard.getState()
      if (event.button !== 0) return
      if (state.tool === 'eraser') {
        event.preventDefault()
        beginErase(event, id)
        return
      }
      if (state.tool !== 'select') return
      event.preventDefault()
      setEditing(null)

      const isSelected = state.selection.includes(id)
      let next = state.selection
      if (event.shiftKey) {
        next = isSelected ? state.selection.filter((s) => s !== id) : [...state.selection, id]
        state.setSelection(next)
        if (isSelected) return
      } else if (!isSelected) {
        next = [id]
        state.setSelection(next)
      }
      beginMove(event, next)
    },
    [beginErase, beginMove],
  )

  const onElementDoubleClick = useCallback((id: string) => {
    const state = useBoard.getState()
    if (state.doc.shapes.some((s) => s.id === id)) {
      state.begin()
      setEditing({ kind: 'shape', id })
    } else if (state.doc.labels.some((l) => l.id === id)) {
      state.begin()
      setEditing({ kind: 'label', id })
    } else if (state.doc.pins.some((p) => p.id === id)) {
      setEditing({ kind: 'pin', id })
    } else if (state.doc.arrows.some((a) => a.id === id)) {
      state.begin()
      setEditing({ kind: 'arrow', id })
    }
  }, [])

  const onArrowPointDown = useCallback((event: ReactPointerEvent, id: string, index: number) => {
    event.stopPropagation()
    event.preventDefault()
    const state = useBoard.getState()
    const arrow = state.doc.arrows.find((a) => a.id === id)
    if (!arrow) return
    if (event.altKey && arrow.points.length > 2) {
      state.commit((d) => {
        const target = d.arrows.find((a) => a.id === id)
        if (target) target.points = target.points.filter((_, i) => i !== index)
      })
      return
    }
    state.begin()
    gestureRef.current = { kind: 'arrowPoint', id, index }
    capture(event)
  }, [])

  const onArrowPointInsert = useCallback((event: ReactPointerEvent, id: string, index: number) => {
    event.stopPropagation()
    event.preventDefault()
    const state = useBoard.getState()
    const arrow = state.doc.arrows.find((a) => a.id === id)
    if (!arrow) return
    const a = arrow.points[index]
    const b = arrow.points[index + 1]
    if (!a || !b) return
    const dx = b.x - a.x
    const dy = b.y - a.y
    const mid =
      arrow.mode === 'ortho' && Math.abs(dx) > 0.5 && Math.abs(dy) > 0.5
        ? Math.abs(dx) >= Math.abs(dy)
          ? { x: b.x, y: a.y }
          : { x: a.x, y: b.y }
        : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    state.commit((d) => {
      const target = d.arrows.find((a) => a.id === id)
      if (!target) return
      target.points = [...target.points.slice(0, index + 1), mid, ...target.points.slice(index + 1)]
    })
    state.setSelection([id])
  }, [])

  const onResizeStart = useCallback(
    (event: ReactPointerEvent, handle: HandleId) => {
      event.stopPropagation()
      event.preventDefault()
      const state = useBoard.getState()
      const shape = state.doc.shapes.find((s) => s.id === state.selection[0])
      if (!shape) return
      state.begin()
      gestureRef.current = {
        kind: 'resize',
        start: worldAt(event.clientX, event.clientY),
        base: JSON.parse(JSON.stringify(state.doc)) as Doc,
        shape: { ...shape },
        handle,
      }
      capture(event)
    },
    [worldAt],
  )

  /* ------------------------------- pointer down ----------------------------- */

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button === 2) return
    if (editing) finishEditing(true)
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })

    const state = useBoard.getState()

    if (pointersRef.current.size === 2 && state.tool === 'select') {
      const [a, b] = [...pointersRef.current.values()]
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        zoom: state.ui.zoom,
        anchor: worldAt(mid.x, mid.y),
      }
      return
    }

    const point = worldAt(event.clientX, event.clientY)
    const tools: ShapeKind[] = ['rect', 'circle', 'door', 'wall']
    const isShapeTool = tools.includes(state.tool as ShapeKind)

    if (event.button === 1 || space || (event.pointerType === 'touch' && state.tool === 'select')) {
      gestureRef.current = {
        kind: 'pan',
        client: { x: event.clientX, y: event.clientY },
        pan: state.ui.pan,
      }
      setPanning(true)
      capture(event)
      return
    }
    if (event.button !== 0) return

    if (state.tool === 'arrow' && arrowDraft) {
      const snapped = snapArrowPoint(point)
      if (event.detail >= 2) {
        commitArrow([...arrowDraft, snapped.point])
      } else {
        setArrowDraft([...arrowDraft, snapped.point])
        setArrowHover(snapped.point)
        setSnapPoint(snapped.target ? snapped.point : null)
      }
      return
    }

    capture(event)

    if (state.tool === 'select') {
      state.setSelection([])
      gestureRef.current = { kind: 'marquee', start: point }
      setDraft({ kind: 'marquee', rect: { x: point.x, y: point.y, w: 0, h: 0 } })
      return
    }

    if (isShapeTool) {
      gestureRef.current = { kind: 'draw', tool: state.tool as ShapeKind, start: point }
      setDraft({ kind: 'shape', tool: state.tool as ShapeKind, rect: { x: point.x, y: point.y, w: 0, h: 0 } })
      return
    }

    if (state.tool === 'arrow') {
      const start = snapArrowPoint(point)
      setSnapPoint(start.target ? start.point : null)
      gestureRef.current = { kind: 'arrowDrag', start: start.point, points: [start.point] }
      setDraft({
        kind: 'arrow',
        points: [start.point],
        mode: state.ui.arrowMode,
        ...state.ui.arrowStyle,
      })
      return
    }

    if (state.tool === 'brush') {
      const ink = state.ui.brushKind
      const size = clamp(state.ui.brushSize, ink === 'highlighter' ? 12 : 1, ink === 'highlighter' ? 48 : 12)
      gestureRef.current = { kind: 'brush' }
      setDraft({
        kind: 'brush',
        points: [point],
        size,
        ink,
        color: state.ui.brushColor,
      })
      return
    }

    if (state.tool === 'pin') {
      const n = state.doc.nextPin
      state.commit((d) => {
        d.pins = [...d.pins, { id: uid('pin'), x: point.x, y: point.y, n, label: '' }]
        d.nextPin = n + 1
      })
      return
    }

    if (state.tool === 'text') {
      gestureRef.current = { kind: 'text', start: point }
      return
    }

    if (state.tool === 'eraser') {
      beginErase(event)
    }
  }

  /* ------------------------------- pointer move ----------------------------- */

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointersRef.current.has(event.pointerId)) {
      pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    }

    if (pinchRef.current && pointersRef.current.size >= 2) {
      const [a, b] = [...pointersRef.current.values()]
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      const rect = containerRef.current?.getBoundingClientRect()
      const pinch = pinchRef.current
      if (!rect) return
      const nextZoom = clamp(pinch.zoom * (dist / pinch.dist), MIN_ZOOM, MAX_ZOOM)
      useBoard.getState().setUi({
        zoom: nextZoom,
        pan: {
          x: mid.x - rect.left - pinch.anchor.x * nextZoom,
          y: mid.y - rect.top - pinch.anchor.y * nextZoom,
        },
      })
      return
    }

    const state = useBoard.getState()

    if (arrowDraft && !gestureRef.current) {
      const snapped = snapArrowPoint(worldAt(event.clientX, event.clientY))
      setArrowHover(snapped.point)
      setSnapPoint(snapped.target ? snapped.point : null)
      return
    }

    const gesture = gestureRef.current
    if (!gesture) return

    if (gesture.kind === 'erase') {
      const erase = eraseRef.current
      if (erase) eraseAlong(erase.last, { x: event.clientX, y: event.clientY })
      return
    }

    const point = worldAt(event.clientX, event.clientY)

    if (gesture.kind === 'pan') {
      state.setUi({
        pan: { x: gesture.pan.x + (event.clientX - gesture.client.x), y: gesture.pan.y + (event.clientY - gesture.client.y) },
      })
      return
    }

    if (gesture.kind === 'draw') {
      const square = gesture.tool === 'circle' || gesture.tool === 'door'
      const raw = rectFromPoints(gesture.start, point, square)
      let rect = raw
      if (state.settings.snap) {
        rect = {
          x: snapValue(raw.x, true),
          y: snapValue(raw.y, true),
          w: Math.max(4, snapValue(raw.w, true)),
          h: Math.max(4, snapValue(raw.h, true)),
        }
        if (square) {
          const size = Math.max(rect.w, rect.h)
          rect = { ...rect, w: size, h: size }
        }
      }
      setDraft({ kind: 'shape', tool: gesture.tool, rect })
      return
    }

    if (gesture.kind === 'arrowDrag') {
      if (state.ui.arrowMode === 'free') {
        const points = thinPoints([...gesture.points, point], 2 / state.ui.zoom)
        gesture.points = points
        setDraft({
          kind: 'arrow',
          points,
          mode: state.ui.arrowMode,
          ...state.ui.arrowStyle,
        })
      } else {
        setSnapPoint(null)
        setDraft({
          kind: 'arrow',
          points: [gesture.start, point],
          mode: state.ui.arrowMode,
          ...state.ui.arrowStyle,
        })
      }
      return
    }

    if (gesture.kind === 'arrowPoint') {
      const arrow = state.doc.arrows.find((a) => a.id === gesture.id)
      if (!arrow) return
      const endpoint = gesture.index === 0 || gesture.index === arrow.points.length - 1
      const snapped = endpoint ? snapArrowPoint(point) : { point, target: null }
      setSnapPoint(snapped.target ? snapped.point : null)
      state.update((d) => {
        const target = d.arrows.find((a) => a.id === gesture.id)
        if (target) target.points[gesture.index] = snapped.point
      })
      return
    }

    if (gesture.kind === 'brush') {
      const current = draftRef.current
      if (!current || current.kind !== 'brush') return
      const points = thinPoints([...current.points, point], 1.4 / state.ui.zoom)
      setDraft({ ...current, points })
      return
    }

    if (gesture.kind === 'marquee') {
      const rect = rectFromPoints(gesture.start, point)
      setDraft({ kind: 'marquee', rect })
      const ids = state.doc.shapes
        .filter((s) => rectsOverlap(rect, s))
        .map((s) => s.id)
      const pins = state.doc.pins.filter((p) => rectsOverlap(rect, { x: p.x - 4, y: p.y - 4, w: 8, h: 8 }))
      const arrows = state.doc.arrows.filter((a) => rectsOverlap(rect, boundsOfPoints(a.points)))
      state.setSelection([...ids, ...pins.map((p) => p.id), ...arrows.map((a) => a.id)])
      return
    }

    if (gesture.kind === 'move') {
      const bounds = gesture.ids
        .map((id) => elementBounds(gesture.base, id))
        .filter((b): b is Rect => Boolean(b))
        .reduce<Rect | null>((acc, b) => unionRect(acc, b), null)
      if (!bounds) return
      let dx = point.x - gesture.start.x
      let dy = point.y - gesture.start.y
      if (state.settings.snap) {
        dx = snapValue(bounds.x + dx, true) - bounds.x
        dy = snapValue(bounds.y + dy, true) - bounds.y
      }
      const others = gesture.base.shapes
        .filter((s) => !gesture.ids.includes(s.id))
        .map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
      const align = alignSnap({ ...bounds, x: bounds.x + dx, y: bounds.y + dy }, others, 6 / state.ui.zoom)
      dx += align.dx
      dy += align.dy
      setGuides(align.guides)
      state.update((d) => translateDoc(d, gesture.base, gesture.ids, dx, dy))
      return
    }

    if (gesture.kind === 'resize') {
      const uniform = gesture.shape.kind === 'circle' || gesture.shape.kind === 'door'
      const min = gesture.shape.kind === 'wall' ? 6 : 16
      const rect = resizeRect(
        gesture.shape,
        gesture.handle,
        point.x - gesture.start.x,
        point.y - gesture.start.y,
        uniform,
        state.settings.snap,
        min,
      )
      state.update((d) => {
        const target = d.shapes.find((s) => s.id === gesture.shape.id)
        if (target) Object.assign(target, rect)
      })
      const others = gesture.base.shapes
        .filter((s) => s.id !== gesture.shape.id)
        .map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h }))
      setGuides(alignSnap(rect, others, 6 / state.ui.zoom).guides)
    }
  }

  /* -------------------------------- pointer up ------------------------------ */

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pinchRef.current) {
      if (pointersRef.current.size < 2) pinchRef.current = null
      return
    }
    const gesture = gestureRef.current
    gestureRef.current = null
    setGuides([])
    setSnapPoint(null)
    setPanning(false)
    if (!gesture) return

    if (gesture.kind === 'erase') {
      eraseRef.current = null
      try {
        containerRef.current?.releasePointerCapture(event.pointerId)
      } catch {
        /* capture may already be gone */
      }
      setDraft(null)
      return
    }

    const state = useBoard.getState()
    const current = draftRef.current

    if (gesture.kind === 'draw' && current?.kind === 'shape') {
      commitShape(current.rect, gesture.tool)
    }

    if (gesture.kind === 'arrowDrag') {
      const end = snapArrowPoint(worldAt(event.clientX, event.clientY)).point
      const distance = Math.hypot(end.x - gesture.start.x, end.y - gesture.start.y)
      const travelled =
        state.ui.arrowMode === 'free'
          ? arrowLength([...gesture.points, end], 'free')
          : distance
      if (travelled > 8) {
        const points =
          state.ui.arrowMode === 'free'
            ? thinPoints([...gesture.points, end], 1.5 / state.ui.zoom)
            : [gesture.start, end]
        commitArrow(points)
      } else {
        setArrowDraft([gesture.start])
        setArrowHover(gesture.start)
      }
    }

    if (gesture.kind === 'text') {
      createLabel(worldAt(event.clientX, event.clientY))
    }

    if (gesture.kind === 'brush' && current?.kind === 'brush') {
      state.commit((d) => {
        d.strokes = [
          ...d.strokes,
          {
            id: uid('stroke'),
            points: current.points,
            size: current.size,
            kind: current.ink,
            color: current.color,
          },
        ]
      })
    }

    if (gesture.kind === 'marquee' && current?.kind === 'marquee') {
      const rect = current.rect
      if (rect.w < 3 && rect.h < 3) {
        state.setSelection([])
      }
    }

    setDraft(null)
  }

  /* -------------------------------- keyboard -------------------------------- */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable === true

      if (event.key === 'Escape') {
        if (arrowDraft) {
          setArrowDraft(null)
          setArrowHover(null)
          setSnapPoint(null)
        } else if (editing) {
          setEditing(null)
        } else {
          useBoard.getState().setSelection([])
        }
        return
      }
      if (typing) return

      const mod = event.ctrlKey || event.metaKey
      if (mod && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) useBoard.getState().redo()
        else useBoard.getState().undo()
        return
      }
      if (mod && event.key.toLowerCase() === 'y') {
        event.preventDefault()
        useBoard.getState().redo()
        return
      }
      if (mod) return

      if (event.key === ' ') {
        event.preventDefault()
        setSpace(true)
        return
      }
      if (event.key === 'Enter' && arrowDraft) {
        event.preventDefault()
        commitArrow(arrowDraft)
        return
      }
      if (event.key === 'Delete' || event.key === 'Backspace') {
        event.preventDefault()
        deleteSelection()
        return
      }

      const map: Record<string, () => void> = {
        v: () => useBoard.getState().setTool('select'),
        r: () => useBoard.getState().setTool('rect'),
        a: () => useBoard.getState().setTool('arrow'),
        b: () => useBoard.getState().setTool('brush'),
        p: () => useBoard.getState().setTool('pin'),
        t: () => useBoard.getState().setTool('text'),
        e: () => useBoard.getState().setTool('eraser'),
        0: () => resetView(),
      }
      const action = map[event.key.toLowerCase()]
      if (action) action()
    }

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key === ' ') setSpace(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [arrowDraft, commitArrow, deleteSelection, editing])

  /* --------------------------------- render --------------------------------- */

  const cursor =
    space || panning
      ? 'grab'
      : tool === 'select'
        ? 'default'
        : tool === 'text'
          ? 'text'
          : tool === 'eraser'
            ? 'cell'
            : 'crosshair'

  const displayDraft: Draft | null = arrowDraft
    ? {
        kind: 'arrow',
        points: [...arrowDraft, ...(arrowHover ? [arrowHover] : [])],
        mode: ui.arrowMode,
        ...ui.arrowStyle,
      }
    : draft

  const editingShape = editing?.kind === 'shape' ? doc.shapes.find((s) => s.id === editing.id) : undefined
  const editingLabel = editing?.kind === 'label' ? doc.labels.find((l) => l.id === editing.id) : undefined
  const editingPin = editing?.kind === 'pin' ? doc.pins.find((p) => p.id === editing.id) : undefined
  const editingArrow = editing?.kind === 'arrow' ? doc.arrows.find((a) => a.id === editing.id) : undefined
  const editingArrowAnchor = editingArrow ? arrowMidpoint(editingArrow.points, editingArrow.mode) : null

  const setShapeLabel = (id: string, value: string) => {
    useBoard.getState().update((d) => {
      const shape = d.shapes.find((s) => s.id === id)
      if (shape) shape.label = value
    })
  }

  const setLabelText = (id: string, value: string) => {
    useBoard.getState().update((d) => {
      const label = d.labels.find((l) => l.id === id)
      if (label) label.text = value
    })
  }

  const setArrowLabel = (id: string, value: string) => {
    useBoard.getState().update((d) => {
      const arrow = d.arrows.find((a) => a.id === id)
      if (arrow) arrow.label = value
    })
  }

  const gridStyle =
    settings.grid === 'blank'
      ? {}
      : settings.grid === 'dot'
        ? {
            backgroundImage: 'radial-gradient(circle, var(--grid-color) 1px, transparent 1.3px)',
            backgroundSize: `${24 * ui.zoom}px ${24 * ui.zoom}px`,
            backgroundPosition: `${ui.pan.x}px ${ui.pan.y}px`,
          }
        : {
            backgroundImage:
              'linear-gradient(to right, var(--grid-color) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-color) 1px, transparent 1px)',
            backgroundSize: `${24 * ui.zoom}px ${24 * ui.zoom}px`,
            backgroundPosition: `${ui.pan.x}px ${ui.pan.y}px`,
          }

  const labelEditorWidth = editingLabel
    ? Math.max(
        96,
        Math.min(
          window.innerWidth - 16,
          Math.max(140, editingLabel.text.length * editingLabel.size * 0.62 * ui.zoom + 24),
        ),
      )
    : 0
  const labelEditorHeight = editingLabel ? Math.max(24, editingLabel.size * ui.zoom * 1.35) : 0

  useEffect(() => {
    if (editing?.kind !== 'label') return
    const el = labelEditorRef.current
    if (!el) return
    const frame = requestAnimationFrame(() => {
      el.focus()
      el.select()
    })
    return () => cancelAnimationFrame(frame)
  }, [editing])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 select-none overflow-hidden"
      data-canvas="true"
      style={{ background: 'var(--bg-canvas)', cursor, touchAction: 'none', ...gridStyle }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => {
        if (gestureRef.current?.kind === 'erase') {
          gestureRef.current = null
          eraseRef.current = null
          setDraft(null)
        }
        setArrowHover(null)
        setSnapPoint(null)
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <Scene
        doc={doc}
        tool={tool}
        sceneRef={sceneRef}
        zoom={ui.zoom}
        pan={ui.pan}
        onElementPointerDown={onElementPointerDown}
        onElementDoubleClick={onElementDoubleClick}
      />

      <Overlay
        doc={doc}
        settings={settings}
        selection={selection}
        viewport={{ zoom: ui.zoom, pan: ui.pan }}
        draft={displayDraft}
        guides={guides}
        snapPoint={snapPoint}
        onResizeStart={onResizeStart}
        onArrowPointDown={onArrowPointDown}
        onArrowPointInsert={onArrowPointInsert}
      />

      {arrowDraft ? (
        <div className="pointer-events-none absolute left-1/2 top-5 z-20 -translate-x-1/2 border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          Click to add points · Enter to finish · Esc to cancel
        </div>
      ) : null}

      {editingShape ? (
        <textarea
          autoFocus
          value={editingShape.label}
          onChange={(e) => setShapeLabel(editingShape.id, e.target.value)}
          onBlur={() => finishEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              finishEditing(true)
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
          spellCheck={false}
          className="absolute z-20 resize-none overflow-hidden border-2 border-[var(--accent-primary)] bg-[var(--surface-ui)] text-center font-bold uppercase tracking-[0.04em] outline-none"
          style={{
            left: editingShape.x * ui.zoom + ui.pan.x + 6,
            top: editingShape.y * ui.zoom + ui.pan.y + 6,
            width: Math.max(40, editingShape.w * ui.zoom - 12),
            height: Math.max(28, editingShape.h * ui.zoom - 12),
            paddingTop: Math.max(
              0,
              (editingShape.h * ui.zoom - 12 - Math.min(30, Math.min(editingShape.w, editingShape.h) * 0.24) * ui.zoom * 1.2) / 2,
            ),
            fontSize: clamp(Math.min(editingShape.w, editingShape.h) * 0.24, 9, 30) * ui.zoom,
            color: 'var(--stroke-primary)',
            caretColor: 'var(--accent-primary)',
            lineHeight: 1.1,
          }}
        />
      ) : null}

      {editingLabel ? (
        <textarea
          ref={labelEditorRef}
          id="swiss-board-label-editor"
          name="label"
          aria-label="Label text"
          value={editingLabel.text}
          onChange={(e) => setLabelText(editingLabel.id, e.target.value)}
          onBlur={() => finishEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              finishEditing(true)
            }
            if (e.key === 'Escape') {
              e.preventDefault()
              finishEditing(true)
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="TYPE LABEL"
          spellCheck={false}
          className="absolute z-50 resize-none overflow-hidden border-2 border-[var(--accent-primary)] bg-[var(--surface-ui)] px-1 font-semibold outline-none placeholder:text-[var(--text-muted)]"
          style={{
            left: clamp(8, editingLabel.x * ui.zoom + ui.pan.x - 3, window.innerWidth - labelEditorWidth - 8),
            top: clamp(
              8,
              editingLabel.y * ui.zoom + ui.pan.y - editingLabel.size * ui.zoom * 1.15,
              window.innerHeight - labelEditorHeight - 8,
            ),
            width: labelEditorWidth,
            height: labelEditorHeight,
            fontSize: editingLabel.size * ui.zoom,
            color: 'var(--stroke-primary)',
            caretColor: 'var(--accent-primary)',
            lineHeight: 1.15,
            letterSpacing: '0.01em',
          }}
        />
      ) : null}

      {editingArrow && editingArrowAnchor ? (
        <textarea
          autoFocus
          id="swiss-board-arrow-label"
          name="route-label"
          aria-label="Route label"
          value={editingArrow.label ?? ''}
          onChange={(e) => setArrowLabel(editingArrow.id, e.target.value)}
          onBlur={() => finishEditing(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              finishEditing(true)
            }
          }}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="ROUTE LABEL"
          spellCheck={false}
          className="absolute z-50 resize-none overflow-hidden border-2 border-[var(--accent-primary)] bg-[var(--surface-ui)] px-3 py-1 text-center font-bold uppercase tracking-[0.06em] outline-none placeholder:text-[var(--text-muted)]"
          style={{
            left: Math.max(10, Math.min(window.innerWidth - 200, editingArrowAnchor.x * ui.zoom + ui.pan.x - 90)),
            top: clamp(8, editingArrowAnchor.y * ui.zoom + ui.pan.y - 42, window.innerHeight - 36),
            width: 180,
            height: 28,
            fontSize: clamp(11, 12 * ui.zoom, 18),
            color: 'var(--stroke-primary)',
            caretColor: 'var(--accent-primary)',
          }}
        />
      ) : null}

      {editingPin ? (
        <div
          className="pop-in absolute z-30 w-[216px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-3"
          style={{
            left: Math.max(8, Math.min(window.innerWidth - 224, editingPin.x * ui.zoom + ui.pan.x + 20)),
            top: clamp(8, editingPin.y * ui.zoom + ui.pan.y - 40, window.innerHeight - 224),
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="swiss-kicker mb-2">Position pin</div>
          <label className="mb-2 flex items-center gap-2 text-[12px]">
            <span className="w-14 text-[var(--text-muted)]">Number</span>
            <input
              type="number"
              min={1}
              value={editingPin.n}
              onChange={(e) => {
                const n = Number(e.target.value)
                useBoard.getState().update((d) => {
                  const pin = d.pins.find((p) => p.id === editingPin.id)
                  if (pin) pin.n = Number.isFinite(n) ? n : pin.n
                })
              }}
              className="w-16 border border-[color-mix(in_srgb,var(--surface-border)_40%,transparent)] bg-[var(--surface-ui-2)] px-2 py-1 text-[12px] outline-none"
            />
          </label>
          <label className="mb-3 flex items-center gap-2 text-[12px]">
            <span className="w-14 text-[var(--text-muted)]">Role</span>
            <input
              value={editingPin.label}
              onChange={(e) => {
                const value = e.target.value
                useBoard.getState().update((d) => {
                  const pin = d.pins.find((p) => p.id === editingPin.id)
                  if (pin) pin.label = value
                })
              }}
              className="min-w-0 flex-1 border border-[color-mix(in_srgb,var(--surface-border)_40%,transparent)] bg-[var(--surface-ui-2)] px-2 py-1 text-[12px] outline-none"
            />
          </label>
          <div className="flex justify-between">
            <button
              className="btn-quiet border border-[color-mix(in_srgb,var(--accent-primary)_45%,transparent)] px-2 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-primary)]"
              onClick={() => {
                deleteElement(editingPin.id)
                setEditing(null)
              }}
            >
              Delete
            </button>
            <button
              className="btn-quiet bg-[var(--accent-primary)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-contrast)]"
              onClick={() => setEditing(null)}
            >
              Done
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------- doc helpers ------------------------------- */

function translateDoc(doc: Doc, base: Doc, ids: string[], dx: number, dy: number) {
  for (const source of base.shapes) {
    if (!ids.includes(source.id)) continue
    const target = doc.shapes.find((s) => s.id === source.id)
    if (target) {
      target.x = source.x + dx
      target.y = source.y + dy
    }
  }
  for (const source of base.arrows) {
    if (!ids.includes(source.id)) continue
    const target = doc.arrows.find((a) => a.id === source.id)
    if (target) target.points = source.points.map((p) => ({ x: p.x + dx, y: p.y + dy }))
  }
  for (const source of base.strokes) {
    if (!ids.includes(source.id)) continue
    const target = doc.strokes.find((s) => s.id === source.id)
    if (target) target.points = source.points.map((p) => ({ x: p.x + dx, y: p.y + dy }))
  }
  for (const source of base.pins) {
    if (!ids.includes(source.id)) continue
    const target = doc.pins.find((p) => p.id === source.id)
    if (target) {
      target.x = source.x + dx
      target.y = source.y + dy
    }
  }
  for (const source of base.labels) {
    if (!ids.includes(source.id)) continue
    const target = doc.labels.find((l) => l.id === source.id)
    if (target) {
      target.x = source.x + dx
      target.y = source.y + dy
    }
  }
}

function resizeRect(
  origin: Rect,
  handle: HandleId,
  dx: number,
  dy: number,
  uniform: boolean,
  snap: boolean,
  min: number,
): Rect {
  let left = origin.x
  let top = origin.y
  let right = origin.x + origin.w
  let bottom = origin.y + origin.h

  if (handle.includes('w')) left = Math.min(origin.x + dx, right - min)
  if (handle.includes('e')) right = Math.max(origin.x + origin.w + dx, left + min)
  if (handle.includes('n')) top = Math.min(origin.y + dy, bottom - min)
  if (handle.includes('s')) bottom = Math.max(origin.y + origin.h + dy, top + min)

  if (snap) {
    left = snapValue(left, true)
    top = snapValue(top, true)
    right = snapValue(right, true)
    bottom = snapValue(bottom, true)
  }

  if (uniform) {
    const size = Math.max(right - left, bottom - top)
    if (handle.includes('w')) left = right - size
    else right = left + size
    if (handle.includes('n')) top = bottom - size
    else bottom = top + size
  }

  return { x: left, y: top, w: Math.max(min, right - left), h: Math.max(min, bottom - top) }
}
