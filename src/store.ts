import { create } from 'zustand'
import type { Doc, Settings, Tool, Ui } from './types'
import { sampleDoc } from './lib/sample'
import { clamp, contentBounds } from './lib/geometry'

const STORAGE_KEY = 'swiss-board/v1'
const HISTORY_LIMIT = 80

export const emptyDoc = (): Doc => ({
  shapes: [],
  arrows: [],
  pins: [],
  strokes: [],
  labels: [],
  nextPin: 1,
})

export const DEFAULT_SETTINGS: Settings = {
  theme: 'minimal',
  grid: 'dot',
  units: 'px',
  pxPerFoot: 10,
  snap: true,
  showDims: true,
  showArrowLength: false,
}

export const DEFAULT_UI: Ui = {
  arrowMode: 'free',
  arrowStyle: { width: 3, head: 18, dashed: false, double: false },
  brushSize: 4,
  brushKind: 'pen',
  brushColor: '#111111',
  hideArrowBar: false,
  hideBrushBar: false,
  uiVersion: 2,
  dock: null,
  dockPos: null,
  zoom: 1,
  pan: { x: 0, y: 0 },
}

interface BoardState {
  doc: Doc
  settings: Settings
  ui: Ui
  tool: Tool
  selection: string[]
  history: Doc[]
  future: Doc[]
  setTool: (tool: Tool) => void
  setSelection: (ids: string[]) => void
  begin: () => void
  update: (fn: (doc: Doc) => void) => void
  commit: (fn: (doc: Doc) => void) => void
  undo: () => void
  redo: () => void
  setSettings: (patch: Partial<Settings>) => void
  setUi: (patch: Partial<Ui>) => void
  clearDoc: () => void
  loadSample: () => void
  resetPinNumbering: () => void
}

const ARROW_MODES = ['free', 'curved', 'ortho', 'straight'] as const
const INK_KINDS = ['pen', 'highlighter'] as const

function normalizeDoc(doc: Doc): Doc {
  return {
    ...doc,
    arrows: doc.arrows
      .filter((arrow) => Array.isArray(arrow.points) && arrow.points.length >= 2)
      .map((arrow) => ({
        ...arrow,
        mode: ARROW_MODES.includes(arrow.mode as (typeof ARROW_MODES)[number]) ? arrow.mode : 'free',
        width: clamp(Number(arrow.width) || 3, 2, 8),
        head: clamp(Number(arrow.head) || 18, 10, 30),
        dashed: Boolean(arrow.dashed),
        double: Boolean(arrow.double),
        label: typeof arrow.label === 'string' ? arrow.label : '',
      })),
    strokes: (Array.isArray(doc.strokes) ? doc.strokes : [])
      .filter((stroke) => Array.isArray(stroke.points) && stroke.points.length >= 1)
      .map((stroke) => ({
        ...stroke,
        size: clamp(Number(stroke.size) || 4, 1, 48),
        kind: INK_KINDS.includes(stroke.kind as (typeof INK_KINDS)[number]) ? stroke.kind : 'pen',
        color: typeof stroke.color === 'string' ? stroke.color : '#111111',
      })),
  }
}

export function migrateUi(savedUi?: Partial<Ui>): Ui {
  const savedVersion = Number(savedUi?.uiVersion ?? 1)
  return {
    ...DEFAULT_UI,
    ...savedUi,
    arrowMode: savedVersion < 2 ? 'free' : (savedUi?.arrowMode ?? DEFAULT_UI.arrowMode),
    uiVersion: 2,
    arrowStyle: { ...DEFAULT_UI.arrowStyle, ...(savedUi?.arrowStyle ?? {}) },
  }
}

function hydrate() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { doc?: Doc; settings?: Settings; ui?: Ui }
    if (!parsed || typeof parsed !== 'object') return null
    const doc = { ...emptyDoc(), ...(parsed.doc ?? {}) }
    doc.shapes = Array.isArray(doc.shapes) ? doc.shapes : []
    doc.arrows = Array.isArray(doc.arrows) ? doc.arrows : []
    doc.pins = Array.isArray(doc.pins) ? doc.pins : []
    doc.strokes = Array.isArray(doc.strokes) ? doc.strokes : []
    doc.labels = Array.isArray(doc.labels) ? doc.labels : []
    return {
      doc: normalizeDoc(doc),
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      ui: migrateUi(parsed.ui),
    }
  } catch {
    return null
  }
}

const saved = typeof window === 'undefined' ? null : hydrate()
const clone = (doc: Doc): Doc => JSON.parse(JSON.stringify(doc)) as Doc
const initialDoc = saved?.doc ?? sampleDoc()

function fitView(doc: Doc): Ui {
  if (typeof window === 'undefined') return DEFAULT_UI
  const bounds = contentBounds(doc)
  if (!bounds || bounds.w < 1 || bounds.h < 1) return DEFAULT_UI
  const pad = clamp(Math.min(window.innerWidth, window.innerHeight) * 0.12, 40, 120)
  const zoom = clamp(
    Math.min(
      (window.innerWidth - pad * 2) / bounds.w,
      (window.innerHeight - pad * 2) / bounds.h,
      1,
    ),
    0.3,
    1,
  )
  return {
    ...DEFAULT_UI,
    zoom,
    pan: {
      x: window.innerWidth / 2 - (bounds.x + bounds.w / 2) * zoom,
      y: window.innerHeight / 2 - (bounds.y + bounds.h / 2) * zoom,
    },
  }
}

function pruneSelection(doc: Doc, ids: string[]): string[] {
  return ids.filter((id) =>
    [
      ...doc.shapes,
      ...doc.arrows,
      ...doc.pins,
      ...doc.strokes,
      ...doc.labels,
    ].some((el) => el.id === id),
  )
}

export const useBoard = create<BoardState>((set, get) => ({
  doc: initialDoc,
  settings: saved?.settings ?? DEFAULT_SETTINGS,
  ui: saved?.ui ?? fitView(initialDoc),
  tool: 'select',
  selection: [],
  history: [],
  future: [],

  setTool: (tool) =>
    set((s) =>
      s.ui.hideArrowBar || s.ui.hideBrushBar
        ? { tool, ui: { ...s.ui, hideArrowBar: false, hideBrushBar: false } }
        : { tool },
    ),

  setSelection: (ids) => set({ selection: ids }),

  begin: () =>
    set((state) => ({
      history: [...state.history, clone(state.doc)].slice(-HISTORY_LIMIT),
      future: [],
    })),

  update: (fn) =>
    set((state) => {
      const doc = clone(state.doc)
      fn(doc)
      return { doc }
    }),

  commit: (fn) => {
    get().begin()
    get().update(fn)
  },

  undo: () =>
    set((state) => {
      if (!state.history.length) return state
      const history = [...state.history]
      const current = JSON.stringify(state.doc)
      let previous = history.pop() as Doc
      while (history.length && JSON.stringify(previous) === current) {
        previous = history.pop() as Doc
      }
      if (JSON.stringify(previous) === current) return { history: [], future: state.future }
      return {
        doc: previous,
        history,
        future: [clone(state.doc), ...state.future].slice(0, HISTORY_LIMIT),
        selection: pruneSelection(previous, state.selection),
      }
    }),

  redo: () =>
    set((state) => {
      if (!state.future.length) return state
      const [next, ...future] = state.future
      return {
        doc: next,
        future,
        history: [...state.history, clone(state.doc)].slice(-HISTORY_LIMIT),
        selection: pruneSelection(next, state.selection),
      }
    }),

  setSettings: (patch) => set((state) => ({ settings: { ...state.settings, ...patch } })),

  setUi: (patch) => set((state) => ({ ui: { ...state.ui, ...patch } })),

  clearDoc: () =>
    set((state) => ({
      doc: emptyDoc(),
      selection: [],
      history: [...state.history, clone(state.doc)].slice(-HISTORY_LIMIT),
      future: [],
    })),

  loadSample: () =>
    set((state) => ({
      doc: sampleDoc(),
      selection: [],
      history: [...state.history, clone(state.doc)].slice(-HISTORY_LIMIT),
      future: [],
      ui: { ...state.ui, zoom: 1, pan: { x: 40, y: 40 } },
    })),

  resetPinNumbering: () => {
    if (get().doc.nextPin === 1) return
    get().commit((doc) => {
      doc.nextPin = 1
    })
  },
}))

/* ------------------------------ persistence ------------------------------- */

if (typeof window !== 'undefined') {
  let timer: number | undefined
  const flush = () => {
    const { doc, settings, ui } = useBoard.getState()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ doc, settings, ui }))
    } catch {
      /* storage full or blocked — the board still works in memory */
    }
  }
  const schedule = () => {
    if (timer !== undefined) window.clearTimeout(timer)
    timer = window.setTimeout(flush, 400)
  }
  useBoard.subscribe((state, previous) => {
    if (state.doc !== previous.doc || state.settings !== previous.settings || state.ui !== previous.ui) {
      schedule()
    }
  })
  window.addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush()
  })
}
