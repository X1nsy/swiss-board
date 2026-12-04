import type { Doc, Settings, Viewport } from '../types'
import { contentBounds, dimensionChips, arrowLengthChips, GRID } from './geometry'
import { themeById } from '../theme'

const XMLNS = 'http://www.w3.org/2000/svg'

export interface ExportOptions {
  scene: SVGSVGElement
  doc: Doc
  settings: Settings
  viewport: Viewport
  viewportSize: { w: number; h: number }
  format: 'png' | 'pdf'
  filename: string
}

function el<K extends keyof SVGElementTagNameMap>(tag: K) {
  return document.createElementNS(XMLNS, tag)
}

function estimateChipWidth(text: string) {
  return text.length * 6.1 + 14
}

export async function exportBoard(options: ExportOptions) {
  const { scene, doc, settings, viewport, viewportSize, format, filename } = options
  const theme = themeById(settings.theme)
  const content = contentBounds(doc)

  const pad = 64
  let box: { x: number; y: number; w: number; h: number }
  if (content) {
    box = {
      x: content.x - pad,
      y: content.y - pad,
      w: content.w + pad * 2,
      h: content.h + pad * 2,
    }
  } else {
    box = {
      x: -viewport.pan.x / viewport.zoom,
      y: -viewport.pan.y / viewport.zoom,
      w: viewportSize.w / viewport.zoom,
      h: viewportSize.h / viewport.zoom,
    }
  }

  const clone = scene.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', XMLNS)
  clone.setAttribute('viewBox', `${box.x} ${box.y} ${box.w} ${box.h}`)
  clone.setAttribute('width', `${box.w}`)
  clone.setAttribute('height', `${box.h}`)
  clone.removeAttribute('class')
  clone.removeAttribute('style')

  const root = clone.querySelector('.scene-root')
  if (root) {
    root.setAttribute('transform', '')
    ;(root as SVGGElement).style.pointerEvents = 'none'
  }

  const style = el('style')
  style.textContent = `
    :root {
      --bg-canvas: ${theme.bg};
      --grid-color: ${theme.grid};
      --stroke-primary: ${theme.stroke};
      --accent-primary: ${theme.accent};
      --accent-contrast: ${theme.accentContrast};
      --surface-ui: ${theme.surface};
      --surface-ui-2: ${theme.surface2};
      --surface-border: ${theme.border};
      --text-primary: ${theme.text};
      --text-muted: ${theme.muted};
    }
    text { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; }
  `
  clone.insertBefore(style, clone.firstChild)

  const background = el('rect')
  background.setAttribute('x', `${box.x}`)
  background.setAttribute('y', `${box.y}`)
  background.setAttribute('width', `${box.w}`)
  background.setAttribute('height', `${box.h}`)
  background.setAttribute('fill', theme.bg)
  clone.insertBefore(background, style.nextSibling)

  if (settings.grid !== 'blank') {
    const defs = el('defs')
    const pattern = el('pattern')
    const patternId = 'swiss-board-export-grid'
    pattern.setAttribute('id', patternId)
    pattern.setAttribute('width', `${GRID}`)
    pattern.setAttribute('height', `${GRID}`)
    pattern.setAttribute('patternUnits', 'userSpaceOnUse')
    if (settings.grid === 'dot') {
      const dot = el('circle')
      dot.setAttribute('cx', '1')
      dot.setAttribute('cy', '1')
      dot.setAttribute('r', '1')
      dot.setAttribute('fill', theme.grid)
      pattern.appendChild(dot)
    } else {
      const path = el('path')
      path.setAttribute('d', `M ${GRID} 0 H 0 V ${GRID}`)
      path.setAttribute('fill', 'none')
      path.setAttribute('stroke', theme.grid)
      path.setAttribute('stroke-width', '1')
      pattern.appendChild(path)
    }
    defs.appendChild(pattern)
    clone.insertBefore(defs, style.nextSibling)

    const grid = el('rect')
    grid.setAttribute('x', `${box.x}`)
    grid.setAttribute('y', `${box.y}`)
    grid.setAttribute('width', `${box.w}`)
    grid.setAttribute('height', `${box.h}`)
    grid.setAttribute('fill', `url(#${patternId})`)
    clone.insertBefore(grid, defs.nextSibling)
  }

  if (settings.showDims) {
    const group = el('g')
    group.setAttribute('font-family', '"Helvetica Neue", Helvetica, Arial, sans-serif')
    for (const chip of dimensionChips(doc.shapes, settings)) {
      const width = estimateChipWidth(chip.text)
      const wasRight = chip.anchor === 'end'
      const rectX = wasRight ? chip.x - width : chip.x - width / 2
      const rectY = wasRight ? chip.y - 9 : chip.y - 24

      const rect = el('rect')
      rect.setAttribute('x', `${rectX}`)
      rect.setAttribute('y', `${rectY}`)
      rect.setAttribute('width', `${width}`)
      rect.setAttribute('height', '18')
      rect.setAttribute('rx', '0')
      rect.setAttribute('fill', theme.surface)
      rect.setAttribute('stroke', theme.stroke)
      rect.setAttribute('stroke-opacity', '0.14')
      group.appendChild(rect)

      const text = el('text')
      text.setAttribute('x', wasRight ? `${chip.x - 7}` : `${chip.x}`)
      text.setAttribute('y', `${rectY + 12.5}`)
      text.setAttribute('text-anchor', wasRight ? 'end' : 'middle')
      text.setAttribute('font-size', '10.5')
      text.setAttribute('font-weight', '500')
      text.setAttribute('letter-spacing', '0.03em')
      text.setAttribute('fill', theme.muted)
      text.textContent = chip.text
      group.appendChild(text)
    }
    clone.appendChild(group)
  }

  if (settings.showArrowLength) {
    const group = el('g')
    group.setAttribute('font-family', '"Helvetica Neue", Helvetica, Arial, sans-serif')
    for (const chip of arrowLengthChips(doc.arrows, settings)) {
      const width = estimateChipWidth(chip.text)
      const rectX = chip.x - width / 2
      const rectY = chip.y - 9

      const rect = el('rect')
      rect.setAttribute('x', `${rectX}`)
      rect.setAttribute('y', `${rectY}`)
      rect.setAttribute('width', `${width}`)
      rect.setAttribute('height', '18')
      rect.setAttribute('rx', '0')
      rect.setAttribute('fill', theme.accent)
      group.appendChild(rect)

      const text = el('text')
      text.setAttribute('x', `${chip.x}`)
      text.setAttribute('y', `${rectY + 12.5}`)
      text.setAttribute('text-anchor', 'middle')
      text.setAttribute('font-size', '10')
      text.setAttribute('font-weight', '600')
      text.setAttribute('letter-spacing', '0.04em')
      text.setAttribute('fill', theme.accentContrast)
      text.textContent = chip.text
      group.appendChild(text)
    }
    clone.appendChild(group)
  }

  const svgText = new XMLSerializer().serializeToString(clone)
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  try {
    const img = new Image()
    img.decoding = 'sync'
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not rasterise the board'))
      img.src = url
    })

    const maxSide = 4800
    const scale = Math.max(1, Math.min(2, maxSide / Math.max(box.w, box.h)))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(box.w * scale))
    canvas.height = Math.max(1, Math.round(box.h * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas not available')
    ctx.fillStyle = theme.bg
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    if (format === 'png') {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
      if (!blob) throw new Error('Could not create PNG')
      downloadBlob(blob, filename)
      return
    }

    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({
      orientation: box.w >= box.h ? 'landscape' : 'portrait',
      unit: 'px',
      format: [box.w, box.h],
      compress: true,
    })
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, box.w, box.h)
    downloadBlob(pdf.output('blob'), filename)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(href), 5000)
}
