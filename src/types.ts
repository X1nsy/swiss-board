export type Tool =
  | 'select'
  | 'rect'
  | 'circle'
  | 'door'
  | 'wall'
  | 'arrow'
  | 'brush'
  | 'pin'
  | 'text'
  | 'eraser'

export type GridMode = 'dot' | 'line' | 'blank'
export type Units = 'px' | 'ft' | 'm'
export type ThemeId = 'minimal' | 'dark' | 'blueprint' | 'cyberpunk' | 'vellum' | 'sage'
export type ShapeKind = 'rect' | 'circle' | 'door' | 'wall'
export type ArrowMode = 'free' | 'curved' | 'ortho' | 'straight'
export type DockSide = 'left' | 'right' | 'bottom' | 'free' | null
export type InkKind = 'pen' | 'highlighter'

export interface ArrowStyle {
  width: number
  head: number
  dashed: boolean
  double: boolean
}

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Shape extends Rect {
  id: string
  kind: ShapeKind
  label: string
}

export interface Arrow {
  id: string
  points: Point[]
  mode: ArrowMode
  label?: string
  width?: number
  head?: number
  dashed?: boolean
  double?: boolean
}

export interface Pin {
  id: string
  x: number
  y: number
  n: number
  label: string
}

export interface Stroke {
  id: string
  points: Point[]
  size: number
  kind: InkKind
  color: string
  angle?: number
}

export interface Label {
  id: string
  x: number
  y: number
  text: string
  size: number
}

export interface Doc {
  shapes: Shape[]
  arrows: Arrow[]
  pins: Pin[]
  strokes: Stroke[]
  labels: Label[]
  nextPin: number
}

export interface Settings {
  theme: ThemeId
  grid: GridMode
  units: Units
  pxPerFoot: number
  snap: boolean
  showDims: boolean
  showArrowLength: boolean
}

export interface Ui {
  arrowMode: ArrowMode
  arrowStyle: ArrowStyle
  brushSize: number
  brushKind: InkKind
  brushColor: string
  hideArrowBar: boolean
  hideBrushBar: boolean
  uiVersion: number
  dock: DockSide
  dockPos: Point | null
  zoom: number
  pan: Point
}

export interface Viewport {
  zoom: number
  pan: Point
}

export type Draft =
  | { kind: 'shape'; tool: 'rect' | 'circle' | 'door' | 'wall'; rect: Rect }
  | {
      kind: 'arrow'
      points: Point[]
      mode: ArrowMode
      width?: number
      head?: number
      dashed?: boolean
      double?: boolean
    }
  | { kind: 'brush'; points: Point[]; size: number; ink: InkKind; color: string }
  | { kind: 'marquee'; rect: Rect }

export type ElementKind = 'shape' | 'arrow' | 'pin' | 'stroke' | 'label'

export interface HandleRect {
  id: string
  x: number
  y: number
  w: number
  h: number
}
