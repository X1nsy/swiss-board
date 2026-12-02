import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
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
  const themeId = useBoard((s) => s.settings.theme)
  const setSettings = useBoard((s) => s.setSettings)
  const [exportOpen, setExportOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const theme = themeById(themeId)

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
    <div ref={rootRef} className="fixed bottom-4 right-4 z-30">
      <div className="ui-pill">
        <span className="px-2 text-[12px] font-semibold tabular-nums tracking-[0.02em]" aria-live="polite">
          {Math.round(zoom * 100)}%
        </span>

        <AnimatePresence initial={false}>
          {Math.abs(zoom - 1) > 0.001 ? (
            <motion.button
              type="button"
              key="reset"
              initial={{ width: 0, opacity: 0, scale: 0.7 }}
              animate={{ width: 32, opacity: 1, scale: 1 }}
              exit={{ width: 0, opacity: 0, scale: 0.7 }}
              transition={{ type: 'spring', stiffness: 460, damping: 32 }}
              onClick={onReset}
              aria-label="Reset zoom to 100%"
              title="Reset zoom to 100%"
              className="grid h-8 overflow-hidden rounded-full text-[var(--text-primary)] hover:bg-[var(--surface-ui-2)]"
            >
              <RotateCcw size={15} strokeWidth={2} className="mx-auto" />
            </motion.button>
          ) : null}
        </AnimatePresence>

        <span className="mx-0.5 h-5 w-px bg-[color-mix(in_srgb,var(--surface-border)_22%,transparent)]" />

        <button
          type="button"
          onClick={cycleTheme}
          aria-label={`Theme: ${theme.label}. Switch theme.`}
          title={`Theme: ${theme.label}`}
          className="grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--surface-ui-2)]"
        >
          <Palette size={15} strokeWidth={2} />
        </button>

        <button
          type="button"
          onClick={() => setExportOpen((v) => !v)}
          aria-label="Export board"
          aria-expanded={exportOpen}
          title="Export"
          className="grid h-8 w-8 place-items-center rounded-full hover:bg-[var(--surface-ui-2)]"
          data-active={exportOpen}
          style={exportOpen ? { background: 'var(--accent-primary)', color: 'var(--accent-contrast)' } : undefined}
        >
          <Download size={15} strokeWidth={2} />
        </button>
      </div>

      <AnimatePresence>
        {exportOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
            className="absolute bottom-[calc(100%+10px)] right-0 w-[206px] rounded-[14px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1.5 shadow-[var(--ui-shadow-lg)]"
          >
            <div className="swiss-kicker px-2 pb-1 pt-1">Export</div>
            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setExportOpen(false)
                onExport('png')
              }}
              className="flex w-full items-center gap-2.5 rounded-[9px] px-2 py-2 text-left text-[13px] font-medium hover:bg-[var(--surface-ui-2)] disabled:opacity-50"
            >
              <FileImage size={16} strokeWidth={1.9} />
              <span className="flex-1">PNG image</span>
              <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">.png</span>
            </button>
            <button
              type="button"
              disabled={exporting}
              onClick={() => {
                setExportOpen(false)
                onExport('pdf')
              }}
              className="flex w-full items-center gap-2.5 rounded-[9px] px-2 py-2 text-left text-[13px] font-medium hover:bg-[var(--surface-ui-2)] disabled:opacity-50"
            >
              <FileText size={16} strokeWidth={1.9} />
              <span className="flex-1">PDF document</span>
              <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">.pdf</span>
            </button>
            <p className="px-2 pb-1 pt-1.5 text-[10px] leading-snug text-[var(--text-muted)]">
              {exporting ? 'Rendering your board…' : 'Auto-cropped to your layout, grid and theme included.'}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
