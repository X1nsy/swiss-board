import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Canvas } from './components/Canvas'
import { Dock } from './components/Dock'
import { TopBar } from './components/TopBar'
import { ZoomPill } from './components/ZoomPill'
import { BrushBar } from './components/BrushBar'
import { ArrowBar } from './components/ArrowBar'
import { BoardBoundary } from './components/BoardBoundary'
import { SettingsModal } from './components/SettingsModal'
import { useBoard } from './store'
import { applyTheme } from './theme'
import { contentBounds } from './lib/geometry'
import { exportBoard } from './lib/export'

export default function App() {
  const theme = useBoard((s) => s.settings.theme)
  const sceneRef = useRef<SVGSVGElement | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<number | undefined>(undefined)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const showToast = useCallback((message: string) => {
    setToast(message)
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
    }
  }, [])

  const resetView = useCallback(() => {
    const start = useBoard.getState().ui
    const bounds = contentBounds(useBoard.getState().doc)
    const targetZoom = 1
    const targetPan = bounds
      ? {
          x: window.innerWidth / 2 - (bounds.x + bounds.w / 2),
          y: window.innerHeight / 2 - (bounds.y + bounds.h / 2),
        }
      : start.pan
    const startedAt = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - startedAt) / 420)
      const eased = 1 - Math.pow(1 - t, 3)
      useBoard.getState().setUi({
        zoom: start.zoom + (targetZoom - start.zoom) * eased,
        pan: {
          x: start.pan.x + (targetPan.x - start.pan.x) * eased,
          y: start.pan.y + (targetPan.y - start.pan.y) * eased,
        },
      })
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [])

  const handleExport = useCallback(
    async (format: 'png' | 'pdf') => {
      const scene = sceneRef.current
      if (!scene) return
      setExporting(true)
      try {
        const state = useBoard.getState()
        await exportBoard({
          scene,
          doc: state.doc,
          settings: state.settings,
          viewport: { zoom: state.ui.zoom, pan: state.ui.pan },
          viewportSize: { w: window.innerWidth, h: window.innerHeight },
          format,
          filename: `swiss-board-layout.${format}`,
        })
        showToast(format === 'png' ? 'PNG exported' : 'PDF exported')
      } catch {
        showToast('Export failed — please try again')
      } finally {
        setExporting(false)
      }
    },
    [showToast],
  )

  return (
    <BoardBoundary>
      <MotionConfig reducedMotion="user">
        <div className="relative h-dvh w-screen overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        <Canvas sceneRef={sceneRef} />
        <TopBar onOpenSettings={() => setSettingsOpen(true)} />
        <ZoomPill onReset={resetView} onExport={handleExport} exporting={exporting} />
        <BrushBar />
        <ArrowBar />
        <Dock />
        <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />

        <AnimatePresence>
          {toast ? (
            <motion.div
              key="toast"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-none fixed bottom-20 left-1/2 z-[60] -translate-x-1/2 rounded-full border border-[var(--surface-border)] bg-[var(--surface-ui)] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.09em] shadow-[var(--ui-shadow)]"
              role="status"
            >
              {toast}
            </motion.div>
          ) : null}
        </AnimatePresence>
        </div>
      </MotionConfig>
    </BoardBoundary>
  )
}
