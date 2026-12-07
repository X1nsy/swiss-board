import type { Tool } from '../types'
import type { ThemeDef } from '../theme'

/**
 * Theme-aware canvas cursors ("ink dot + halo"): a small filled ink dot at the
 * pointer tip inside a thin halo ring, rendered as an inline SVG data URI so the
 * OS moves it 1:1 with zero per-frame JS. Colors come from the active theme, so
 * the cursor adapts to all six palettes.
 *
 * The text tool keeps the native I-beam and the eraser gets a hollow square.
 * Fallbacks after each url() keep unsupported browsers on a sensible native cursor.
 */

const SIZE = 24
const HOTSPOT = 12

function svgCursor(svg: string, fallback: string): string {
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}") ${HOTSPOT} ${HOTSPOT}, ${fallback}`
}

function dotHaloSvg(theme: ThemeDef): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<circle cx="12" cy="12" r="9" fill="none" stroke="${theme.muted}" stroke-width="1"/>` +
    `<circle cx="12" cy="12" r="2" fill="${theme.text}"/>` +
    `</svg>`
  )
}

function eraserSvg(theme: ThemeDef): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<rect x="6.5" y="6.5" width="11" height="11" fill="none" stroke="${theme.text}" stroke-width="2"/>` +
    `</svg>`
  )
}

export function cursorFor(tool: Tool, theme: ThemeDef): string {
  if (tool === 'text') return 'text'
  if (tool === 'eraser') return svgCursor(eraserSvg(theme), 'cell')
  return svgCursor(dotHaloSvg(theme), 'crosshair')
}
