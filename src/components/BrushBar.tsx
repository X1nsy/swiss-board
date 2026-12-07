import { useBoard } from '../store'
import { themeById } from '../theme'
import type { InkKind } from '../types'

const FIXED_SWATCHES = ['#111111', '#E30613', '#1d4ed8', '#047857', '#b45309']

const INKS: {
  id: InkKind
  label: string
  defaultSize: number
  min: number
  max: number
}[] = [
  { id: 'pen', label: 'Pen', defaultSize: 4, min: 1, max: 12 },
  { id: 'highlighter', label: 'Highlighter', defaultSize: 24, min: 12, max: 48 },
]

export function BrushBar() {
  const tool = useBoard((s) => s.tool)
  const ui = useBoard((s) => s.ui)
  const dock = useBoard((s) => s.ui.dock)
  const hidden = useBoard((s) => s.ui.hideBrushBar)
  const themeId = useBoard((s) => s.settings.theme)
  const setUi = useBoard((s) => s.setUi)
  const theme = themeById(themeId)

  if (tool !== 'brush' || hidden) return null

  const ink = INKS.find((entry) => entry.id === ui.brushKind) ?? INKS[0]
  const size = Math.min(ink.max, Math.max(ink.min, ui.brushSize))
  const swatches = [theme.stroke, theme.accent, ...FIXED_SWATCHES].filter(
    (color, index, all) =>
      all.findIndex((entry) => entry.toLowerCase() === color.toLowerCase()) === index,
  )

  const pickInk = (kind: InkKind) => {
    const next = INKS.find((entry) => entry.id === kind) ?? INKS[0]
    setUi({
      brushKind: kind,
      brushSize:
        kind === ui.brushKind
          ? ui.brushSize
          : Math.min(next.max, Math.max(next.min, next.defaultSize)),
    })
  }

  return (
    <div
      role="group"
      aria-label="Ink controls"
      className={`pop-in fixed left-1/2 z-50 w-[min(620px,calc(100vw-24px))] -translate-x-1/2 border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-3 ${
        dock === 'bottom' ? 'bottom-[88px] max-sm:bottom-[136px]' : 'bottom-4 max-sm:bottom-20'
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="swiss-kicker">Ink</span>
          <div className="flex border border-[var(--surface-border)]">
            {INKS.map((entry) => {
              const active = entry.id === ui.brushKind
              return (
                <button
                  key={entry.id}
                  type="button"
                  aria-pressed={active}
                  data-active={active}
                  onClick={() => pickInk(entry.id)}
                  className="seg-btn h-7 px-2.5 text-[10px] font-bold uppercase tracking-[0.07em]"
                  style={{
                    borderRight:
                      entry.id === 'pen' ? '1px solid var(--surface-border)' : undefined,
                  }}
                >
                  {entry.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="min-w-[150px] flex-1">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="swiss-kicker">Weight</span>
            <span className="num text-[11px] font-semibold">
              {size}
              <span className="text-[var(--text-muted)]"> px</span>
            </span>
          </div>
          <input
            type="range"
            min={ink.min}
            max={ink.max}
            step={1}
            value={size}
            onChange={(e) => setUi({ brushSize: Number(e.target.value) })}
            aria-label={`${ink.label} weight`}
            className="h-1 w-full cursor-pointer appearance-none bg-[color-mix(in_srgb,var(--stroke-primary)_18%,transparent)]"
            style={{ accentColor: 'var(--accent-primary)' }}
          />
        </div>

        <div>
          <div className="swiss-kicker mb-1.5">Colour</div>
          <div className="flex items-center gap-1.5">
            {swatches.map((color) => {
              const active = ui.brushColor.toLowerCase() === color.toLowerCase()
              return (
                <button
                  key={color}
                  type="button"
                  aria-label={`Ink ${color}`}
                  aria-pressed={active}
                  onClick={() => setUi({ brushColor: color })}
                  className="h-6 w-6 border-2 transition-[outline-color] duration-[120ms]"
                  style={{
                    background: color,
                    borderColor: active ? 'var(--text-primary)' : 'var(--surface-border)',
                    outline: active ? '1px solid var(--accent-primary)' : '1px solid transparent',
                    outlineOffset: '2px',
                  }}
                />
              )
            })}
            <label
              className="relative grid h-6 w-6 cursor-pointer place-items-center border border-[var(--surface-border)] bg-[var(--surface-ui)]"
              title="Custom ink colour"
            >
              <span
                className="pointer-events-none h-3.5 w-3.5 border border-[var(--text-primary)]"
                style={{ background: ui.brushColor }}
              />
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
    </div>
  )
}
