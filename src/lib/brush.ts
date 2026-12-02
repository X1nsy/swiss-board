import type { Point } from '../types'

let counter = 0

export function uid(prefix = 'el') {
  counter += 1
  return `${prefix}-${Date.now().toString(36)}-${counter.toString(36)}`
}

function smooth(points: Point[]) {
  if (points.length === 0) return ''
  if (points.length === 1) return `L ${points[0].x} ${points[0].y}`
  let d = `L ${points[0].x} ${points[0].y}`
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2
    const my = (points[i].y + points[i + 1].y) / 2
    d += ` Q ${points[i].x} ${points[i].y} ${mx} ${my}`
  }
  const last = points[points.length - 1]
  d += ` L ${last.x} ${last.y}`
  return d
}

/**
 * A chisel nib sweeps a segment of `size` at a fixed angle. Offsetting the
 * centreline by ±size/2 along the nib axis and closing the two edges produces
 * the swept shape, so apparent stroke width varies with direction — which is
 * exactly what a calligraphy nib does.
 */
export function brushPath(points: Point[], size: number, angleDeg: number): string {
  if (points.length === 0) return ''
  const r = size / 2
  if (points.length === 1) {
    const p = points[0]
    return `M ${p.x - r} ${p.y} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0`
  }
  const a = (angleDeg * Math.PI) / 180
  const ux = Math.cos(a)
  const uy = Math.sin(a)
  const left = points.map((p) => ({ x: p.x + ux * r, y: p.y + uy * r }))
  const right = points.map((p) => ({ x: p.x - ux * r, y: p.y - uy * r }))
  const rev = [...right].reverse()
  return `M ${left[0].x} ${left[0].y} ${smooth(left)} L ${rev[0].x} ${rev[0].y} ${smooth(rev)} Z`
}

export function thinPoints(points: Point[], minDistance: number): Point[] {
  if (points.length < 2) return points
  const out: Point[] = [points[0]]
  for (const p of points.slice(1)) {
    const last = out[out.length - 1]
    if (Math.hypot(p.x - last.x, p.y - last.y) >= minDistance) out.push(p)
  }
  const end = points[points.length - 1]
  const last = out[out.length - 1]
  if (last.x !== end.x || last.y !== end.y) out.push(end)
  return out
}
