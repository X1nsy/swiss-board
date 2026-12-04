import type { Arrow, ArrowMode, Doc, Point, Rect, Settings, Shape, Units } from '../types'

export const GRID = 24
export const MIN_ZOOM = 0.25
export const MAX_ZOOM = 4
export const PIN_RADIUS = 16

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export const round = (v: number, places = 2) => {
  const f = 10 ** places
  return Math.round(v * f) / f
}

export function snapValue(v: number, enabled: boolean, grid = GRID) {
  return enabled ? Math.round(v / grid) * grid : round(v)
}

export function rectFromPoints(a: Point, b: Point, square = false): Rect {
  let w = b.x - a.x
  let h = b.y - a.y
  if (square) {
    const size = Math.max(Math.abs(w), Math.abs(h))
    w = Math.sign(w || 1) * size
    h = Math.sign(h || 1) * size
  }
  return {
    x: Math.min(a.x, a.x + w),
    y: Math.min(a.y, a.y + h),
    w: Math.abs(w),
    h: Math.abs(h),
  }
}

export function normalizeRect(r: Rect): Rect {
  return {
    x: Math.min(r.x, r.x + r.w),
    y: Math.min(r.y, r.y + r.h),
    w: Math.abs(r.w),
    h: Math.abs(r.h),
  }
}

export function rectsOverlap(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

export function pointInRect(p: Point, r: Rect) {
  return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h
}

export function boundsOfPoints(points: Point[], pad = 0): Rect {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const x = Math.min(...xs) - pad
  const y = Math.min(...ys) - pad
  return { x, y, w: Math.max(...xs) - x + pad, h: Math.max(...ys) - y + pad }
}

export function unionRect(a: Rect | null, b: Rect | null): Rect | null {
  if (!a) return b
  if (!b) return a
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

export function elementBounds(doc: Doc, id: string): Rect | null {
  const shape = doc.shapes.find((s) => s.id === id)
  if (shape) return { x: shape.x, y: shape.y, w: shape.w, h: shape.h }
  const arrow = doc.arrows.find((a) => a.id === id)
  if (arrow) return boundsOfPoints(arrow.points, 4)
  const pin = doc.pins.find((p) => p.id === id)
  if (pin) return { x: pin.x - PIN_RADIUS, y: pin.y - PIN_RADIUS, w: PIN_RADIUS * 2, h: PIN_RADIUS * 2 }
  const stroke = doc.strokes.find((s) => s.id === id)
  if (stroke) return boundsOfPoints(stroke.points, stroke.size / 2)
  const label = doc.labels.find((l) => l.id === id)
  if (label) {
    return {
      x: label.x,
      y: label.y - label.size,
      w: Math.max(label.size * 2, label.text.length * label.size * 0.58),
      h: label.size * 1.4,
    }
  }
  return null
}

export function contentBounds(doc: Doc): Rect | null {
  let out: Rect | null = null
  for (const s of doc.shapes) out = unionRect(out, { x: s.x, y: s.y, w: s.w, h: s.h })
  for (const a of doc.arrows) out = unionRect(out, boundsOfPoints(a.points, 6))
  for (const p of doc.pins)
    out = unionRect(out, {
      x: p.x - PIN_RADIUS,
      y: p.y - PIN_RADIUS,
      w: PIN_RADIUS * 2,
      h: PIN_RADIUS * 2,
    })
  for (const s of doc.strokes) out = unionRect(out, boundsOfPoints(s.points, s.size))
  for (const l of doc.labels)
    out = unionRect(out, {
      x: l.x,
      y: l.y - l.size,
      w: Math.max(l.size * 2, l.text.length * l.size * 0.58),
      h: l.size * 1.4,
    })
  return out
}

/* ---------------------------------- units --------------------------------- */

export function convertLength(px: number, settings: Settings) {
  if (settings.units === 'ft') return px / settings.pxPerFoot
  if (settings.units === 'm') return px / (settings.pxPerFoot * 3.28084)
  return px
}

export function unitSuffix(units: Units) {
  return units === 'px' ? 'px' : units === 'ft' ? 'ft' : 'm'
}

export function formatLength(px: number, settings: Settings) {
  const value = convertLength(px, settings)
  if (settings.units === 'px') return `${Math.round(value)} px`
  return `${value.toFixed(1)} ${unitSuffix(settings.units)}`
}

export function formatDims(w: number, h: number, settings: Settings) {
  const a = convertLength(w, settings)
  const b = convertLength(h, settings)
  const num = (v: number) => (settings.units === 'px' ? String(Math.round(v)) : v.toFixed(1))
  return `${num(a)} × ${num(b)} ${unitSuffix(settings.units)}`
}

/* ---------------------------------- arrows -------------------------------- */

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)

export function dedupePoints(points: Point[], epsilon = 0.01) {
  const out: Point[] = []
  for (const p of points) {
    const last = out[out.length - 1]
    if (!last || Math.hypot(last.x - p.x, last.y - p.y) > epsilon) out.push(p)
  }
  return out
}

export function hasArrowSpan(points: Point[]) {
  return dedupePoints(points).length >= 2
}

/** A single clean elbow per segment: horizontal-first when dx dominates. */
export function orthoPoints(points: Point[]): Point[] {
  const src = dedupePoints(points)
  if (src.length < 2) return src
  const out: Point[] = [src[0]]
  for (let i = 1; i < src.length; i++) {
    const a = out[out.length - 1]
    const b = src[i]
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (Math.abs(dx) < 0.5 || Math.abs(dy) < 0.5) {
      out.push(b)
      continue
    }
    if (Math.abs(dx) >= Math.abs(dy)) out.push({ x: b.x, y: a.y }, b)
    else out.push({ x: a.x, y: b.y }, b)
  }
  return dedupePoints(out)
}

export function roundedPolyline(points: Point[], radius = 14): string {
  if (points.length < 2) return ''
  let d = `M ${round(points[0].x)} ${round(points[0].y)}`
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1]
    const p1 = points[i]
    const p2 = points[i + 1]
    const l1 = dist(p0, p1)
    const l2 = dist(p1, p2)
    if (l1 < 0.01 || l2 < 0.01) continue
    const r = Math.min(radius, l1 / 2, l2 / 2)
    const a = { x: p1.x + ((p0.x - p1.x) / l1) * r, y: p1.y + ((p0.y - p1.y) / l1) * r }
    const b = { x: p1.x + ((p2.x - p1.x) / l2) * r, y: p1.y + ((p2.y - p1.y) / l2) * r }
    d += ` L ${round(a.x)} ${round(a.y)} Q ${round(p1.x)} ${round(p1.y)} ${round(b.x)} ${round(b.y)}`
  }
  const last = points[points.length - 1]
  d += ` L ${round(last.x)} ${round(last.y)}`
  return d
}

function straightPath(points: Point[]): string {
  if (points.length < 2) return ''
  let d = `M ${round(points[0].x)} ${round(points[0].y)}`
  for (let i = 1; i < points.length; i++) d += ` L ${round(points[i].x)} ${round(points[i].y)}`
  return d
}

interface Cubic {
  p0: Point
  c1: Point
  c2: Point
  p1: Point
}

function cubicSegments(points: Point[]): Cubic[] {
  const segments: Cubic[] = []
  if (points.length === 2) {
    const [a, b] = points
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (Math.abs(dx) >= Math.abs(dy)) {
      segments.push({
        p0: a,
        c1: { x: a.x + dx * 0.55, y: a.y },
        c2: { x: b.x - dx * 0.55, y: b.y },
        p1: b,
      })
    } else {
      segments.push({
        p0: a,
        c1: { x: a.x, y: a.y + dy * 0.55 },
        c2: { x: b.x, y: b.y - dy * 0.55 },
        p1: b,
      })
    }
    return segments
  }
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] ?? points[i + 1]
    segments.push({
      p0: p1,
      c1: { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
      c2: { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
      p1: p2,
    })
  }
  return segments
}

function cubicPoint({ p0, c1, c2, p1 }: Cubic, t: number): Point {
  const u = 1 - t
  const a = u * u * u
  const b = 3 * u * u * t
  const c = 3 * u * t * t
  const d = t * t * t
  return {
    x: a * p0.x + b * c1.x + c * c2.x + d * p1.x,
    y: a * p0.y + b * c1.y + c * c2.y + d * p1.y,
  }
}

function curvedPath(points: Point[]): string {
  if (points.length < 2) return ''
  let d = `M ${round(points[0].x)} ${round(points[0].y)}`
  for (const segment of cubicSegments(points)) {
    d += ` C ${round(segment.c1.x)} ${round(segment.c1.y)} ${round(segment.c2.x)} ${round(segment.c2.y)} ${round(segment.p1.x)} ${round(segment.p1.y)}`
  }
  return d
}

function routePoints(points: Point[], mode: ArrowMode): Point[] {
  const pts = dedupePoints(points)
  if (pts.length < 2) return pts
  return mode === 'ortho' ? orthoPoints(pts) : pts
}

export function arrowPath(points: Point[], mode: ArrowMode): string {
  const pts = dedupePoints(points)
  if (pts.length < 2) return ''
  if (mode === 'ortho') return roundedPolyline(orthoPoints(pts), 16)
  if (mode === 'straight') return straightPath(pts)
  if (mode === 'free') return roundedPolyline(pts, 10)
  return curvedPath(pts)
}

export function arrowEndAngle(points: Point[], mode: ArrowMode): number {
  const route = routePoints(points, mode)
  if (route.length < 2) return 0
  const a = route[route.length - 2]
  const b = route[route.length - 1]
  if (mode === 'curved' && route.length === 2) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 0 : Math.PI
    return dy >= 0 ? Math.PI / 2 : -Math.PI / 2
  }
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  return Number.isFinite(angle) ? angle : 0
}

/** Direction a double-headed start cap should point, or null when degenerate. */
export function arrowStartAngle(points: Point[], mode: ArrowMode): number | null {
  const route = routePoints(points, mode)
  if (route.length < 2) return null
  const a = route[0]
  const b = route[1]
  if (mode === 'curved' && route.length === 2) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? Math.PI : 0
    return dy >= 0 ? -Math.PI / 2 : Math.PI / 2
  }
  return Math.atan2(a.y - b.y, a.x - b.x)
}

export function arrowHeadAt(tip: Point, angle: number, size = 18): string {
  const bx = tip.x - Math.cos(angle) * size
  const by = tip.y - Math.sin(angle) * size
  const nx = Math.cos(angle + Math.PI / 2)
  const ny = Math.sin(angle + Math.PI / 2)
  const w = size * 0.46
  return `M ${round(tip.x)} ${round(tip.y)} L ${round(bx + nx * w)} ${round(by + ny * w)} L ${round(bx - nx * w)} ${round(by - ny * w)} Z`
}

export function arrowHeadPath(points: Point[], mode: ArrowMode, size = 18): string {
  if (!hasArrowSpan(points)) return ''
  const route = routePoints(points, mode)
  if (route.length < 2) return ''
  return arrowHeadAt(route[route.length - 1], arrowEndAngle(points, mode), size)
}

export function arrowStartHeadPath(points: Point[], mode: ArrowMode, size = 18): string {
  if (!hasArrowSpan(points)) return ''
  const angle = arrowStartAngle(points, mode)
  if (angle === null) return ''
  return arrowHeadAt(dedupePoints(points)[0], angle, size)
}

function arrowStubAt(tip: Point, angle: number, length: number): string {
  if (!(length > 0)) return ''
  const dx = Math.cos(angle) * length
  const dy = Math.sin(angle) * length
  return `M ${round(tip.x - dx)} ${round(tip.y - dy)} L ${round(tip.x)} ${round(tip.y)}`
}

/** Solid terminal segment under a dashed arrowhead so the shaft always meets the head. */
export function arrowEndStub(points: Point[], mode: ArrowMode, length: number): string {
  const route = routePoints(points, mode)
  if (route.length < 2) return ''
  const total = arrowLength(points, mode)
  return arrowStubAt(route[route.length - 1], arrowEndAngle(points, mode), Math.min(length, total))
}

/** Solid leading segment under a dashed start arrowhead. */
export function arrowStartStub(points: Point[], mode: ArrowMode, length: number): string {
  const angle = arrowStartAngle(points, mode)
  if (angle === null) return ''
  const total = arrowLength(points, mode)
  return arrowStubAt(dedupePoints(points)[0], angle, Math.min(length, total))
}

function polylineLength(points: Point[]) {
  let total = 0
  for (let i = 1; i < points.length; i++) total += dist(points[i - 1], points[i])
  return total
}

export function arrowLength(points: Point[], mode: ArrowMode): number {
  const route = routePoints(points, mode)
  if (route.length < 2) return 0
  if (mode !== 'curved') return polylineLength(route)
  let total = 0
  for (const segment of cubicSegments(route)) {
    let previous = cubicPoint(segment, 0)
    for (let i = 1; i <= 20; i++) {
      const next = cubicPoint(segment, i / 20)
      total += dist(previous, next)
      previous = next
    }
  }
  return total
}

/** Point halfway along the drawn route, used to anchor labels and length chips. */
export function arrowMidpoint(points: Point[], mode: ArrowMode): Point {
  const route = routePoints(points, mode)
  if (route.length < 2) return points[0] ?? { x: 0, y: 0 }
  if (mode === 'curved') {
    const segments = cubicSegments(route)
    const samples: Point[] = [cubicPoint(segments[0], 0)]
    for (const segment of segments) {
      for (let i = 1; i <= 20; i++) samples.push(cubicPoint(segment, i / 20))
    }
    const half = polylineLength(samples) / 2
    let walked = 0
    for (let i = 1; i < samples.length; i++) {
      const step = dist(samples[i - 1], samples[i])
      if (walked + step >= half) {
        const t = step < 0.01 ? 0 : (half - walked) / step
        return {
          x: samples[i - 1].x + (samples[i].x - samples[i - 1].x) * t,
          y: samples[i - 1].y + (samples[i].y - samples[i - 1].y) * t,
        }
      }
      walked += step
    }
    return samples[samples.length - 1]
  }
  const half = polylineLength(route) / 2
  let walked = 0
  for (let i = 1; i < route.length; i++) {
    const step = dist(route[i - 1], route[i])
    if (walked + step >= half) {
      const t = step < 0.01 ? 0 : (half - walked) / step
      return {
        x: route[i - 1].x + (route[i].x - route[i - 1].x) * t,
        y: route[i - 1].y + (route[i].y - route[i - 1].y) * t,
      }
    }
    walked += step
  }
  return route[route.length - 1]
}

/* -------------------------------- snapping -------------------------------- */

export interface SnapTarget {
  id: string
  kind: 'shape' | 'pin'
  x: number
  y: number
}

export interface SnapResult {
  point: Point
  target: SnapTarget | null
}

function nearestOnRect(p: Point, r: Rect): Point {
  const x = clamp(p.x, r.x, r.x + r.w)
  const y = clamp(p.y, r.y, r.y + r.h)
  const inside = p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h
  if (!inside) return { x, y }
  const edges = [
    { x: r.x, y, d: Math.abs(p.x - r.x) },
    { x: r.x + r.w, y, d: Math.abs(p.x - (r.x + r.w)) },
    { x, y: r.y, d: Math.abs(p.y - r.y) },
    { x, y: r.y + r.h, d: Math.abs(p.y - (r.y + r.h)) },
  ]
  edges.sort((a, b) => a.d - b.d)
  return { x: edges[0].x, y: edges[0].y }
}

function nearestOnEllipse(p: Point, cx: number, cy: number, rx: number, ry: number): Point {
  const dx = p.x - cx
  const dy = p.y - cy
  if (Math.hypot(dx, dy) < 0.01 || rx < 0.01 || ry < 0.01) return { x: cx + rx, y: cy }
  const angle = Math.atan2(dy / ry, dx / rx)
  return { x: cx + Math.cos(angle) * rx, y: cy + Math.sin(angle) * ry }
}

/** Snap an arrow endpoint to the nearest shape edge or pin rim. */
export function snapPointToBoard(
  point: Point,
  doc: Doc,
  threshold: number,
  excludeIds: string[] = [],
): SnapResult {
  let best: SnapTarget | null = null
  let bestDistance = threshold
  const consider = (target: SnapTarget) => {
    const d = dist(point, target)
    if (d <= bestDistance) {
      bestDistance = d
      best = target
    }
  }

  for (const shape of doc.shapes) {
    if (excludeIds.includes(shape.id) || shape.kind === 'door') continue
    const hit =
      shape.kind === 'circle'
        ? nearestOnEllipse(point, shape.x + shape.w / 2, shape.y + shape.h / 2, shape.w / 2, shape.h / 2)
        : nearestOnRect(point, shape)
    consider({ id: shape.id, kind: 'shape', x: hit.x, y: hit.y })
  }
  for (const pin of doc.pins) {
    if (excludeIds.includes(pin.id)) continue
    const hit = nearestOnEllipse(point, pin.x, pin.y, PIN_RADIUS, PIN_RADIUS)
    consider({ id: pin.id, kind: 'pin', x: hit.x, y: hit.y })
  }

  const target = best as SnapTarget | null
  return { point: target ? { x: target.x, y: target.y } : point, target }
}

export interface ArrowLengthChip {
  key: string
  x: number
  y: number
  text: string
}

export function arrowLengthChips(arrows: Arrow[], settings: Settings): ArrowLengthChip[] {
  return arrows
    .filter((arrow) => hasArrowSpan(arrow.points))
    .map((arrow) => {
      const anchor = arrowMidpoint(arrow.points, arrow.mode)
      return {
        key: `alen-${arrow.id}`,
        x: anchor.x,
        y: anchor.y + 13,
        text: formatLength(arrowLength(arrow.points, arrow.mode), settings),
      }
    })
}


/* --------------------------------- snapping ------------------------------- */

export interface Guide {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface AlignResult {
  dx: number
  dy: number
  guides: Guide[]
}

export function alignSnap(moving: Rect, others: Rect[], tol = 6): AlignResult {
  const mxs = [moving.x, moving.x + moving.w / 2, moving.x + moving.w]
  const mys = [moving.y, moving.y + moving.h / 2, moving.y + moving.h]
  let bestX: { delta: number; coord: number } | null = null
  let bestY: { delta: number; coord: number } | null = null

  for (const o of others) {
    for (const ox of [o.x, o.x + o.w / 2, o.x + o.w]) {
      for (const mx of mxs) {
        const delta = ox - mx
        if (Math.abs(delta) <= tol && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) {
          bestX = { delta, coord: ox }
        }
      }
    }
    for (const oy of [o.y, o.y + o.h / 2, o.y + o.h]) {
      for (const my of mys) {
        const delta = oy - my
        if (Math.abs(delta) <= tol && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) {
          bestY = { delta, coord: oy }
        }
      }
    }
  }

  const dx = bestX?.delta ?? 0
  const dy = bestY?.delta ?? 0
  const snapped = { ...moving, x: moving.x + dx, y: moving.y + dy }
  const guides: Guide[] = []

  if (bestX) {
    const x = round(bestX.coord)
    const tops = [snapped.y]
    const bottoms = [snapped.y + snapped.h]
    for (const o of others) {
      if ([o.x, o.x + o.w / 2, o.x + o.w].some((v) => Math.abs(v - x) < 0.5)) {
        tops.push(o.y)
        bottoms.push(o.y + o.h)
      }
    }
    guides.push({ x1: x, y1: Math.min(...tops), x2: x, y2: Math.max(...bottoms) })
  }

  if (bestY) {
    const y = round(bestY.coord)
    const lefts = [snapped.x]
    const rights = [snapped.x + snapped.w]
    for (const o of others) {
      if ([o.y, o.y + o.h / 2, o.y + o.h].some((v) => Math.abs(v - y) < 0.5)) {
        lefts.push(o.x)
        rights.push(o.x + o.w)
      }
    }
    guides.push({ x1: Math.min(...lefts), y1: y, x2: Math.max(...rights), y2: y })
  }

  return { dx, dy, guides }
}

/* ---------------------------------- labels -------------------------------- */

export function shapeLabelSize(shape: Shape) {
  const base = Math.min(shape.w, shape.h)
  if (shape.kind === 'circle') return clamp(base * 0.19, 8, 24)
  return clamp(base * 0.22, 9, 30)
}

export interface DimChip {
  key: string
  x: number
  y: number
  text: string
  anchor: 'middle' | 'end'
}

export function dimensionChips(shapes: Shape[], settings: Settings): DimChip[] {
  const chips: DimChip[] = []
  for (const s of shapes) {
    if (s.kind === 'door' || s.kind === 'wall') continue
    if (s.kind === 'circle') {
      chips.push({
        key: `${s.id}-d`,
        x: s.x + s.w / 2,
        y: s.y - 10,
        text: `Ø ${formatLength(s.w, settings)}`,
        anchor: 'middle',
      })
      continue
    }
    chips.push({
      key: `${s.id}-w`,
      x: s.x + s.w / 2,
      y: s.y - 10,
      text: formatDims(s.w, s.h, settings),
      anchor: 'middle',
    })
    if (s.h >= 120) {
      chips.push({
        key: `${s.id}-h`,
        x: s.x - 10,
        y: s.y + s.h / 2,
        text: formatLength(s.h, settings),
        anchor: 'end',
      })
    }
  }
  return chips
}
