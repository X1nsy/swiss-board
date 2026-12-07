import { useEffect, useRef, useState } from 'react'
import { Download, FileImage, FileText, Palette, RotateCcw } from 'lucide-react'
import { useBoard } from '../store'
import { THEMES, themeById } from '../theme'

interface ZoomPillProps {
  onReset: () => void
  onExport: (format: 'png' | 'pdf') => void
  exporting: boolean
}

export function ZoomPill({ onReset, onExport, exporting }: ZoomPillProps) {
  const zoom = useBoard((s) => s.ui.zoom)
  const dock = useBoard((s) => s.ui.dock)
  const themeId = useBoard((s) => s.settings.theme)
  const setSettings = useBoard((s) => s.setSettings)
  const [exportOpen, setExportOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const theme = themeById(themeId)
  const canReset = Math.abs(zoom - 1) > 0.001

  useEffect(() => {
    if (!exportOpen) return
    const onDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setExportOpen(false)
    }
    window.addEventListener('pointerdown', onDown)
    return () => window.removeEventListener('pointerdown', onDown)
  }, [exportOpen])

  const cycleTheme = () => {
    const index = THEMES.findIndex((t) => t.id === themeId)
    const next = THEMES[(index + 1) % THEMES.length]
    setSettings({ theme: next.id })
  }

  return (
    <div
      ref={rootRef}
      className={`fixed right-4 z-30 ${dock === 'bottom' ? 'bottom-4 max-sm:bottom-[84px]' : 'bottom-4'}`}
    >
      <div className="ui-pill">
        <span aria-live="polite">
          <button
            type="button"
            onClick={onReset}
            aria-label={`Zoom ${Math.round(zoom * 100)}%. Reset zoom to 100%.`}
            title={`Zoom ${Math.round(zoom * 100)}% — click or press 0 to reset`}
            className="num px-2 py-1 text-[12px] font-bold tracking-[0.02em] transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)]"
          >
            {Math.round(zoom * 100)}%
          </button>
        </span>

        {canReset ? (
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset zoom to 100%"
            title="Reset zoom to 100% (or press 0)"
            className="ctl zoom-reset"
          >
            <RotateCcw size={15} strokeWidth={2} />
          </button>
        ) : null}

        <span className="mx-0.5 h-5 w-px bg-[var(--hairline)]" />

        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Theme: ${theme.label}. Switch theme.`}
          title={`Theme: ${theme.label}`}
          className="ctl"
        >
          <Palette size={15} strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={() => setExportOpen((v) => !v)}
          aria-label="Export board"
          aria-expanded={exportOpen}
          title="Export"
          className="ctl"
          data-active={exportOpen}
        >
          <Download size={15} strokeWidth={2} />
        </button>
      </div>

      {exportOpen ? (
        <div className="pop-in absolute bottom-[calc(100%+10px)] right-0 w-[224px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1.5">
          <div className="swiss-kicker px-2 pb-1 pt-1">Export</div>
          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setExportOpen(false)
              onExport('png')
            }}
            className="flex w-full items-center gap-2.5 px-2 py-2 text-left text-[13px] font-semibold transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)] disabled:opacity-50"
          >
            <FileImage size={16} strokeWidth={1.9} />
            <span className="flex-1">PNG image</span>
            <span className="text-[10px] uppercase tracking-[0.08em] opacity-55">.png</span>
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => {
              setExportOpen(false)
              onExport('pdf')
            }}
            className="flex w-full items-center gap-2.5 px-2 py-2 text-left text-[13px] font-semibold transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)] disabled:opacity-50"
          >
            <FileText size={16} strokeWidth={1.9} />
            <span className="flex-1">PDF document</span>
            <span className="text-[10px] uppercase tracking-[0.08em] opacity-55">.pdf</span>
          </button>
          <p className="px-2 pb-1 pt-1.5 text-[10px] leading-snug text-[var(--text-muted)]">
            {exporting ? 'Rendering your board…' : 'Auto-cropped to your layout, grid and theme included.'}
          </p>
        </div>
      ) : null}
    </div>
  )
}
