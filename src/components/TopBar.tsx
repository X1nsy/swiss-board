import { useEffect, useState } from 'react'
import { Ellipsis, Maximize2, Minimize2 } from 'lucide-react'

export function TopBar({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [fullscreen, setFullscreen] = useState(false)

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      /* the browser can refuse without a user gesture — nothing to do */
    }
  }

  return (
    <>
      <div className="fixed left-4 top-4 z-30">
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open settings"
          title="Settings"
          className="ui-pill h-11 px-4 transition-colors duration-[120ms] hover:bg-[var(--text-primary)] hover:text-[var(--surface-ui)] active:bg-[var(--accent-primary)] active:text-[var(--accent-contrast)]"
        >
          <Ellipsis size={20} strokeWidth={2.2} />
        </button>
      </div>
      <div className="fixed right-4 top-4 z-30">
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          className="ui-square"
        >
          {fullscreen ? <Minimize2 size={19} strokeWidth={2} /> : <Maximize2 size={19} strokeWidth={2} />}
        </button>
      </div>
    </>
  )
}
