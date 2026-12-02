import { motion } from 'motion/react'
import { useBoard } from '../store'
import { themeById } from '../theme'

const FIXED_SWATCHES = ['#111111', '#d92626', '#1d4ed8', '#047857', '#b45309']

export function BrushBar() {
  const tool = useBoard((s) => s.tool)
  const ui = useBoard((s) => s.ui)
  const themeId = useBoard((s) => s.settings.theme)
  const setUi = useBoard((s) => s.setUi)
  const theme = themeById(themeId)

  if (tool !== 'brush') return null

  const swatches = [theme.accent, theme.stroke, ...FIXED_SWATCHES].filter(
    (color, index, all) => all.indexOf(color) === index,
  )

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className="fixed bottom-5 left-1/2 z-30 w-[min(560px,calc(100vw-24px))] -translate-x-1/2 rounded-[18px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] px-4 py-3 shadow-[var(--ui-shadow-lg)]"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-[140px] flex-1">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="swiss-kicker">Nib size</span>
            <span className="text-[11px] font-semibold tabular-nums">{ui.brushSize}px</span>
          </div>
          <input
            type="range"
            min={2}
            max={48}
            step={1}
            value={ui.brushSize}
            onChange={(e) => setUi({ brushSize: Number(e.target.value) })}
            aria-label="Brush size"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--stroke-primary)_18%,transparent)] accent-[var(--accent-primary)]"
            style={{ accentColor: 'var(--accent-primary)' }}
          />
        </div>

        <div className="min-w-[140px] flex-1">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="swiss-kicker">Nib angle</span>
            <span className="text-[11px] font-semibold tabular-nums">{ui.brushAngle}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={180}
            step={1}
            value={ui.brushAngle}
            onChange={(e) => setUi({ brushAngle: Number(e.target.value) })}
            aria-label="Brush angle"
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--stroke-primary)_18%,transparent)] accent-[var(--accent-primary)]"
            style={{ accentColor: 'var(--accent-primary)' }}
          />
        </div>

        <div>
          <div className="mb-1.5 swiss-kicker">Ink</div>
          <div className="flex items-center gap-1.5">
            {swatches.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Ink ${color}`}
                aria-pressed={ui.brushColor.toLowerCase() === color.toLowerCase()}
                onClick={() => setUi({ brushColor: color })}
                className="h-6 w-6 rounded-full border-2 transition-transform active:scale-90"
                style={{
                  background: color,
                  borderColor:
                    ui.brushColor.toLowerCase() === color.toLowerCase()
                      ? 'var(--text-primary)'
                      : 'transparent',
                  outline:
                    ui.brushColor.toLowerCase() === color.toLowerCase()
                      ? '1.5px solid var(--surface-ui)'
                      : 'none',
                  outlineOffset: -4,
                }}
              />
            ))}
            <label
              className="relative grid h-6 w-6 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-[color-mix(in_srgb,var(--stroke-primary)_25%,transparent)]"
              title="Custom ink colour"
              style={{
                background:
                  'conic-gradient(#d92626, #b45309, #047857, #1d4ed8, #6d28d9, #d92626)',
              }}
            >
              <span className="pointer-events-none absolute inset-[3px] rounded-full bg-[var(--surface-ui)]/15" />
              <input
                type="color"
                value={ui.brushColor}
                onChange={(e) => setUi({ brushColor: e.target.value })}
                className="absolute inset-0 cursor-pointer opacity-0"
                aria-label="Custom ink colour"
              />
            </label>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
