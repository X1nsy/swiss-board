import { describe, expect, it } from 'vitest'
import { cursorFor } from './cursor'
import { themeById } from '../theme'

const minimal = themeById('minimal')
const dark = themeById('dark')

describe('cursorFor', () => {
  it('builds an svg data-uri cursor with a centered hotspot', () => {
    const cursor = cursorFor('select', minimal)
    expect(cursor.startsWith('url("data:image/svg+xml;charset=utf-8,')).toBe(true)
    expect(cursor).toContain('12 12')
    expect(cursor.endsWith(', crosshair')).toBe(true)
  })

  it('colors the ink dot and halo from the active theme', () => {
    const lightCursor = cursorFor('select', minimal)
    // #111111 and #6b7280 url-encoded
    expect(lightCursor).toContain('%23111111')
    expect(lightCursor).toContain('%236b7280')

    const darkCursor = cursorFor('select', dark)
    expect(darkCursor).toContain('%23f1f3f5')
  })

  it('gives shape, arrow, brush, and pin tools the dot cursor', () => {
    for (const tool of ['rect', 'circle', 'door', 'wall', 'arrow', 'brush', 'pin'] as const) {
      expect(cursorFor(tool, minimal).endsWith(', crosshair')).toBe(true)
    }
  })

  it('gives the eraser a hollow square with a cell fallback', () => {
    const cursor = cursorFor('eraser', minimal)
    expect(cursor.endsWith(', cell')).toBe(true)
    expect(cursor).toContain('%3Crect')
    expect(cursor).not.toContain('%3Ccircle')
  })

  it('keeps the native I-beam for the text tool', () => {
    expect(cursorFor('text', minimal)).toBe('text')
  })
})
