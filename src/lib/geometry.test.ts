import { describe, expect, it } from 'vitest'
import {
  alignSnap,
  contentBounds,
  dimensionChips,
  formatDims,
  orthoPoints,
  rectFromPoints,
  roundedPolyline,
  snapValue,
} from './geometry'
import { brushPath, thinPoints } from './brush'
import type { Doc, Settings } from '../types'

const settings: Settings = {
  theme: 'minimal',
  grid: 'dot',
  units: 'px',
  pxPerFoot: 10,
  snap: true,
  showDims: true,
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

describe('calligraphy brush', () => {
  it('closes the swept nib shape', () => {
    const d = brushPath(
      [
        { x: 0, y: 0 },
        { x: 40, y: 10 },
        { x: 80, y: 0 },
      ],
      16,
      45,
    )
    expect(d.startsWith('M')).toBe(true)
    expect(d.trim().endsWith('Z')).toBe(true)
  })

  it('renders a dot for a single point', () => {
    expect(brushPath([{ x: 10, y: 10 }], 12, 0)).toContain('a 6 6')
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
