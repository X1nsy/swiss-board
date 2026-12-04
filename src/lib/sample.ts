import type { Doc } from '../types'
import { uid } from './brush'

export function sampleDoc(): Doc {
  const table = (cx: number, cy: number, n: string, id: string) => ({
    id,
    kind: 'circle' as const,
    x: cx - 28,
    y: cy - 28,
    w: 56,
    h: 56,
    label: `TABLE ${n}`,
  })

  return {
    shapes: [
      { id: uid('shape'), kind: 'rect', x: 80, y: 80, w: 640, h: 440, label: 'MAIN HALL' },
      { id: uid('shape'), kind: 'rect', x: 560, y: 180, w: 160, h: 180, label: 'STAGE' },
      { id: uid('shape'), kind: 'door', x: 150, y: 80, w: 76, h: 76, label: '' },
      { id: uid('shape'), kind: 'wall', x: 80, y: 300, w: 120, h: 10, label: '' },
      table(200, 200, '01', uid('shape')),
      table(350, 200, '02', uid('shape')),
      table(500, 200, '03', uid('shape')),
      table(200, 410, '04', uid('shape')),
      table(350, 410, '05', uid('shape')),
      table(500, 410, '06', uid('shape')),
    ],
    arrows: [
      {
        id: uid('arrow'),
        mode: 'curved',
        points: [
          { x: 36, y: 350 },
          { x: 150, y: 350 },
          { x: 280, y: 320 },
        ],
      },
      {
        id: uid('arrow'),
        mode: 'ortho',
        points: [
          { x: 430, y: 610 },
          { x: 430, y: 500 },
          { x: 430, y: 452 },
        ],
      },
      {
        id: uid('arrow'),
        mode: 'curved',
        points: [
          { x: 520, y: 610 },
          { x: 670, y: 610 },
          { x: 670, y: 500 },
          { x: 670, y: 392 },
        ],
      },
    ],
    pins: [
      { id: uid('pin'), n: 1, x: 150, y: 350, label: '' },
      { id: uid('pin'), n: 2, x: 430, y: 610, label: '' },
      { id: uid('pin'), n: 3, x: 520, y: 610, label: '' },
    ],
    strokes: [
      {
        id: uid('stroke'),
        points: [
          { x: 96, y: 560 },
          { x: 112, y: 552 },
          { x: 128, y: 545 },
        ],
        size: 6,
        kind: 'pen',
        color: '#E30613',
      },
    ],
    labels: [{ id: uid('label'), x: 84, y: 600, text: 'ENTRY / CHECK-IN', size: 20 }],
    nextPin: 4,
  }
}
