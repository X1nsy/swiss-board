import { describe, expect, it } from 'vitest'
import {
  alignSnap,
  arrowEndAngle,
  arrowEndStub,
  arrowHeadPath,
  arrowLength,
  arrowMidpoint,
  arrowPath,
  arrowStartAngle,
  arrowStartHeadPath,
  arrowStartStub,
  contentBounds,
  dimensionChips,
  formatDims,
  orthoPoints,
  rectFromPoints,
  roundedPolyline,
  snapPointToBoard,
  snapValue,
} from './geometry'
import { inkPath, thinPoints } from './brush'
import type { Doc, Settings } from '../types'

const settings: Settings = {
  theme: 'minimal',
  grid: 'dot',
  units: 'px',
  pxPerFoot: 10,
  snap: true,
  showDims: true,
  showArrowLength: false,
}

const doc: Doc = {
  shapes: [
    { id: 'a', kind: 'rect', x: 0, y: 0, w: 480, h: 320, label: 'MAIN HALL' },
    { id: 'b', kind: 'circle', x: 200, y: 200, w: 56, h: 56, label: 'TABLE 01' },
    { id: 'c', kind: 'door', x: 0, y: 200, w: 80, h: 80, label: '' },
    { id: 'd', kind: 'wall', x: 40, y: 40, w: 120, h: 10, label: '' },
  ],
  arrows: [{ id: 'e', points: [{ x: 0, y: 0 }, { x: 100, y: 100 }], mode: 'curved' }],
  pins: [],
  strokes: [],
  labels: [],
  nextPin: 1,
}

describe('geometry', () => {
  it('snaps values to the 24px grid only when enabled', () => {
    expect(snapValue(35, true)).toBe(24)
    expect(snapValue(36, true)).toBe(48)
    expect(snapValue(35.4, false)).toBeCloseTo(35.4)
  })

  it('builds square rectangles for circles and doors', () => {
    expect(rectFromPoints({ x: 10, y: 10 }, { x: 90, y: 40 }, true)).toEqual({
      x: 10,
      y: 10,
      w: 80,
      h: 80,
    })
  })

  it('routes orthogonal paths with axis-aligned segments', () => {
    const points = orthoPoints([
      { x: 0, y: 0 },
      { x: 100, y: 60 },
    ])
    expect(points.length).toBeGreaterThan(2)
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]
      const b = points[i]
      expect(a.x === b.x || a.y === b.y).toBe(true)
    }
  })

  it('rounds corners of a polyline', () => {
    const d = roundedPolyline([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ])
    expect(d.startsWith('M 0 0')).toBe(true)
    expect(d).toContain('Q')
  })

  it('formats dimensions in px and feet', () => {
    expect(formatDims(480, 320, settings)).toBe('480 × 320 px')
    expect(formatDims(480, 320, { ...settings, units: 'ft' })).toBe('48.0 × 32.0 ft')
  })

  it('only measures rooms and circles', () => {
    const chips = dimensionChips(doc.shapes, settings)
    expect(chips.some((c) => c.key === 'a-w')).toBe(true)
    expect(chips.some((c) => c.key === 'b-d')).toBe(true)
    expect(chips.some((c) => c.key.startsWith('c-'))).toBe(false)
    expect(chips.some((c) => c.key.startsWith('d-'))).toBe(false)
  })

  it('snaps a moving rect to a neighbour edge and reports a guide', () => {
    const result = alignSnap(
      { x: 0, y: 0, w: 100, h: 100 },
      [{ x: 104, y: 0, w: 100, h: 100 }],
      6,
    )
    expect(result.dx).toBe(4)
    expect(result.guides.length).toBeGreaterThanOrEqual(1)
    expect(result.guides.some((g) => g.x1 === 104 && g.x2 === 104)).toBe(true)
  })

  it('computes a content bounding box across element types', () => {
    const bounds = contentBounds(doc)
    expect(bounds).not.toBeNull()
    expect(bounds?.x).toBeLessThanOrEqual(0)
    expect(bounds?.w).toBeGreaterThanOrEqual(480)
  })
})

describe('arrow routing', () => {
  it('survives a zero-length ortho draft instead of throwing', () => {
    const point = { x: 40, y: 40 }
    expect(() => arrowEndAngle([point, point], 'ortho')).not.toThrow()
    expect(arrowEndAngle([point, point], 'ortho')).toBe(0)
    expect(arrowHeadPath([point, point], 'ortho')).toBe('')
    expect(arrowPath([point, point], 'ortho')).toBe('')
  })

  it('uses one clean elbow per segment, horizontal-first when dx dominates', () => {
    expect(
      orthoPoints([
        { x: 0, y: 0 },
        { x: 100, y: 60 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 60 },
    ])
    expect(
      orthoPoints([
        { x: 0, y: 0 },
        { x: 60, y: 100 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 100 },
      { x: 60, y: 100 },
    ])
    expect(
      orthoPoints([
        { x: 100, y: 100 },
        { x: 0, y: 0 },
      ]),
    ).toEqual([
      { x: 100, y: 100 },
      { x: 0, y: 100 },
      { x: 0, y: 0 },
    ])
    expect(arrowEndAngle([{ x: 100, y: 100 }, { x: 0, y: 100 }], 'ortho')).toBeCloseTo(Math.PI)
  })

  it('draws straight routes as a plain polyline', () => {
    const d = arrowPath(
      [
        { x: 0, y: 0 },
        { x: 50, y: 50 },
        { x: 100, y: 0 },
      ],
      'straight',
    )
    expect(d).toBe('M 0 0 L 50 50 L 100 0')
    expect(d).not.toContain('C')
  })

  it('measures a curve as longer than the straight chord', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 100 },
    ]
    expect(arrowLength(points, 'straight')).toBeCloseTo(Math.SQRT2 * 100)
    expect(arrowLength(points, 'curved')).toBeGreaterThan(Math.SQRT2 * 100)
  })

  it('anchors labels at the route midpoint', () => {
    const midpoint = arrowMidpoint(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
      ],
      'straight',
    )
    expect(midpoint.x).toBeCloseTo(50)
    expect(midpoint.y).toBeCloseTo(0)
  })

  it('points a double head away from the route', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]
    expect(arrowStartAngle(points, 'straight')).toBeCloseTo(Math.PI)
    expect(arrowStartHeadPath(points, 'straight')).not.toBe('')
  })

  it('traces a freehand route through every pointer sample', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 20, y: 10 },
      { x: 40, y: 0 },
      { x: 60, y: 20 },
    ]
    const d = arrowPath(points, 'free')
    expect(d.startsWith('M 0 0')).toBe(true)
    expect(d).toContain('Q')
    expect(d).not.toContain('C')
    expect(arrowEndAngle(points, 'free')).toBeCloseTo(Math.atan2(20, 20))
    expect(arrowLength(points, 'free')).toBeGreaterThan(60)
  })

  it('handles a degenerate freehand draft', () => {
    const point = { x: 12, y: 8 }
    expect(arrowPath([point], 'free')).toBe('')
    expect(arrowEndAngle([point], 'free')).toBe(0)
    expect(arrowHeadPath([point], 'free')).toBe('')
  })

  it('keeps every arrowhead tip on the route endpoint', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]
    for (const mode of ['free', 'curved', 'straight', 'ortho'] as const) {
      const tip = arrowHeadPath(points, mode).match(/^M ([\d.-]+) ([\d.-]+)/)
      expect(tip?.[1]).toBe('100')
      expect(tip?.[2]).toBe('0')
    }
  })

  it('builds solid stubs that meet dashed arrowheads', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]
    expect(arrowEndStub(points, 'straight', 18)).toBe('M 82 0 L 100 0')
    expect(arrowStartStub(points, 'straight', 18)).toBe('M 18 0 L 0 0')
    expect(arrowEndStub([{ x: 0, y: 0 }, { x: 10, y: 0 }], 'free', 18)).toBe('M 0 0 L 10 0')
    expect(arrowEndStub([{ x: 4, y: 4 }], 'free', 18)).toBe('')
  })
})

describe('arrow snapping', () => {
  it('snaps to the nearest rectangle edge', () => {
    const result = snapPointToBoard({ x: 490, y: 100 }, doc, 20)
    expect(result.target?.id).toBe('a')
    expect(result.point.x).toBeCloseTo(480)
    expect(result.point.y).toBeCloseTo(100)
  })

  it('snaps to a circle rim', () => {
    const result = snapPointToBoard({ x: 228, y: 181 }, doc, 20)
    expect(result.target?.id).toBe('b')
    expect(result.point.x).toBeCloseTo(228)
    expect(result.point.y).toBeCloseTo(200)
  })

  it('leaves a distant point alone', () => {
    const point = { x: 900, y: 700 }
    const result = snapPointToBoard(point, doc, 12)
    expect(result.target).toBeNull()
    expect(result.point).toEqual(point)
  })
})

describe('technical ink', () => {
  it('smooths a sampled stroke with quadratics', () => {
    const d = inkPath(
      [
        { x: 0, y: 0 },
        { x: 40, y: 10 },
        { x: 80, y: 0 },
      ],
      'pen',
    )
    expect(d.startsWith('M 0 0')).toBe(true)
    expect(d).toContain('Q')
    expect(d.endsWith('L 80 0')).toBe(true)
  })

  it('draws a line between two points', () => {
    expect(inkPath([{ x: 0, y: 0 }, { x: 20, y: 10 }], 'pen')).toBe('M 0 0 L 20 10')
  })

  it('renders a dot for a single point', () => {
    expect(inkPath([{ x: 10, y: 10 }], 'highlighter')).toBe('M 10 10 l 0.01 0')
  })

  it('thins dense pointer samples while keeping the endpoint', () => {
    const thinned = thinPoints(
      [
        { x: 0, y: 0 },
        { x: 0.3, y: 0 },
        { x: 10, y: 0 },
      ],
      2,
    )
    expect(thinned).toHaveLength(2)
    expect(thinned[1]).toEqual({ x: 10, y: 0 })
  })
})
