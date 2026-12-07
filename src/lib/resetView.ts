import { contentBounds } from './geometry'
import { useBoard } from '../store'

/**
 * Animate zoom back to 100% and centre the drawn content in the viewport.
 * Shared by the zoom-pill reset button and the `0` keyboard shortcut.
 */
export function resetView() {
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
}
