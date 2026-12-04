import type { InkKind, Point } from '../types'

let counter = 0

export function uid(prefix = 'el') {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`
}

/** Smooth centreline through sampled points, using midpoint quadratics. */
export function inkPath(points: Point[], kind: InkKind = 'pen'): string {
  if (!points.length) return ''
  const first = points[0]
  if (points.length === 1) {
    // A zero-length round-cap segment renders as a dot.
    return `M ${first.x} ${first.y} l 0.01 0`
  }
  let d = `M ${first.x} ${first.y}`
  if (points.length === 2) {
    d += ` L ${points[1].x} ${points[1].y}`
    return d
  }
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i]
    const next = points[i + 1]
    const mid = { x: (p.x + next.x) / 2, y: (p.y + next.y) / 2 }
    d += ` Q ${p.x} ${p.y} ${mid.x} ${mid.y}`
  }
  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return kind === 'highlighter' ? d : d
}

/** Keep points that advance at least `minDistance`, always retaining endpoints. */
export function thinPoints(points: Point[], minDistance: number): Point[] {
  if (points.length < 3) return points
  const out: Point[] = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const previous = out[out.length - 1]
    if (Math.hypot(points[i].x - previous.x, points[i].y - previous.y) >= minDistance) {
      out.push(points[i])
    }
  }
  out.push(points[points.length - 1])
  return out
}
