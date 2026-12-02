import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, X } from 'lucide-react'
import { useBoard } from '../store'
import { THEMES } from '../theme'
import type { GridMode, Units } from '../types'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

const GRID_OPTIONS: { id: GridMode; label: string }[] = [
  { id: 'dot', label: 'Dot grid' },
  { id: 'line', label: 'Grid line' },
  { id: 'blank', label: 'Blank' },
]

const UNIT_OPTIONS: { id: Units; label: string }[] = [
  { id: 'px', label: 'Pixels (px)' },
  { id: 'ft', label: 'Feet (ft)' },
  { id: 'm', label: 'Metres (m)' },
]

function ThemeCard({
  theme,
  active,
  onSelect,
}: {
  theme: (typeof THEMES)[number]
  active: boolean
  onSelect: () => void
}) {
  const patternId = `preview-${theme.id}`
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className="group relative overflow-hidden rounded-[12px] border-2 text-left transition-transform active:scale-[0.98]"
      style={{ borderColor: active ? theme.accent : 'color-mix(in srgb, var(--text-muted) 32%, transparent)' }}
    >
      <svg viewBox="0 0 132 66" className="block h-[64px] w-full" style={{ background: theme.bg }}>
        <defs>
          <pattern id={patternId} width="11" height="11" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill={theme.grid} />
          </pattern>
        </defs>
        <rect width="132" height="66" fill={`url(#${patternId})`} />
        <rect x="14" y="14" width="48" height="38" fill="none" stroke={theme.stroke} strokeWidth="1.6" />
        <ellipse cx="90" cy="30" rx="16" ry="16" fill="none" stroke={theme.stroke} strokeWidth="1.6" />
        <path d="M14 57 C 40 57 52 48 88 48" fill="none" stroke={theme.accent} strokeWidth="2.4" />
        <path d="M88 48 l -6 -4.6 1.6 5.6 -1.4 4.4 z" fill={theme.accent} />
      </svg>
      <div className="flex items-center gap-1.5 px-2 py-1.5">
        <span className="flex-1 truncate text-[10px] font-bold uppercase tracking-[0.07em]">{theme.label}</span>
        {active ? (
          <span
            className="grid h-4 w-4 place-items-center rounded-full"
            style={{ background: theme.accent, color: theme.accentContrast }}
          >
            <Check size={10} strokeWidth={3} />
          </span>
        ) : null}
      </div>
    </button>
  )
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  hint: string
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1.5">
      <div>
        <div className="text-[13px] font-semibold">{label}</div>
        <div className="text-[11px] text-[var(--text-muted)]">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="relative h-6 w-11 shrink-0 rounded-full border-2 transition-colors"
        style={{
          background: checked ? 'var(--accent-primary)' : 'color-mix(in srgb, var(--stroke-primary) 12%, transparent)',
          borderColor: checked ? 'var(--accent-primary)' : 'color-mix(in srgb, var(--stroke-primary) 22%, transparent)',
        }}
      >
        <span
          className="block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150"
          style={{ transform: checked ? 'translateX(21px)' : 'translateX(1px)' }}
        />
      </button>
    </div>
  )
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const settings = useBoard((s) => s.settings)
  const setSettings = useBoard((s) => s.setSettings)
  const clearDoc = useBoard((s) => s.clearDoc)
  const loadSample = useBoard((s) => s.loadSample)
  const [confirmClear, setConfirmClear] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmClear(false)
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    const timer = window.setTimeout(() => closeRef.current?.focus(), 60)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.clearTimeout(timer)
    }
  }, [open, onClose])

  useEffect(() => {
    if (!confirmClear) return
    const timer = window.setTimeout(() => setConfirmClear(false), 3200)
    return () => window.clearTimeout(timer)
  }, [confirmClear])

  const sectionClass = 'border-t border-[color-mix(in_srgb,var(--stroke-primary)_14%,transparent)] pt-4'

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 grid place-items-center bg-[rgb(8_8_8_/_0.38)] p-4 backdrop-blur-[3px]"
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) {
              setConfirmClear(false)
              onClose()
            }
          }}
        >
          <motion.div
            key="panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="max-h-[calc(100dvh-32px)] w-full max-w-[720px] overflow-y-auto rounded-[20px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-5 shadow-[var(--ui-shadow-lg)] sm:p-7"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="swiss-kicker mb-1">Swiss Board</div>
                <h2 id="settings-title" className="text-[26px] font-black uppercase leading-none tracking-[-0.02em]">
                  Settings
                </h2>
              </div>
              <button
                ref={closeRef}
                type="button"
                onClick={() => {
                  setConfirmClear(false)
                  onClose()
                }}
                aria-label="Close settings"                className="grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[var(--surface-border)] transition-transform active:scale-90"
              >
                <X size={16} strokeWidth={2.4} />
              </button>
            </div>

            <div className="space-y-5">
              <section>
                <div className="mb-2.5 flex items-baseline justify-between">
                  <h3 className="swiss-kicker">Theme</h3>
                  <span className="text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)]">
                    {THEMES.length} palettes
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {THEMES.map((theme) => (
                    <ThemeCard
                      key={theme.id}
                      theme={theme}
                      active={settings.theme === theme.id}
                      onSelect={() => setSettings({ theme: theme.id })}
                    />
                  ))}
                </div>
              </section>

              <div className="grid gap-x-7 gap-y-5 sm:grid-cols-2">
                <div className="space-y-5">
                  <section className={sectionClass}>
                    <h3 className="swiss-kicker mb-2.5">Canvas</h3>
                    <div className="grid grid-cols-3 gap-2">
                      {GRID_OPTIONS.map((option) => {
                        const active = settings.grid === option.id
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSettings({ grid: option.id })}
                            className="overflow-hidden rounded-[10px] border-2 text-left transition-transform active:scale-[0.98]"
                            style={{
                              borderColor: active
                                ? 'var(--accent-primary)'
                                : 'color-mix(in srgb, var(--text-muted) 32%, transparent)',
                            }}
                          >
                            <div
                              className="h-9 w-full"
                              style={{
                                background: 'var(--bg-canvas)',
                                backgroundImage:
                                  option.id === 'blank'
                                    ? undefined
                                    : option.id === 'dot'
                                      ? 'radial-gradient(circle, var(--grid-color) 1.1px, transparent 1.4px)'
                                      : 'linear-gradient(to right, var(--grid-color) 1px, transparent 1px), linear-gradient(to bottom, var(--grid-color) 1px, transparent 1px)',
                                backgroundSize: '12px 12px',
                              }}
                            />
                            <div className="px-2 py-1.5 text-[11px] font-semibold">{option.label}</div>
                          </button>
                        )
                      })}
                    </div>
                  </section>

                  <section className={sectionClass}>
                    <h3 className="swiss-kicker mb-1.5">Presets &amp; guides</h3>
                    <Toggle
                      checked={settings.snap}
                      onChange={(value) => setSettings({ snap: value })}
                      label="Snap to grid"
                      hint="Lock moves and resizes to the 24 px grid"
                    />
                    <Toggle
                      checked={settings.showDims}
                      onChange={(value) => setSettings({ showDims: value })}
                      label="Show live dimensions"
                      hint="Measure every shape as you draw and resize"
                    />
                  </section>
                </div>

                <div className="space-y-5">
                  <section className={sectionClass}>
                    <div className="mb-2.5 flex items-baseline justify-between">
                      <h3 className="swiss-kicker">Units &amp; scale</h3>
                      <span className="text-[10px] tabular-nums tracking-[0.06em] text-[var(--text-muted)]">
                        {settings.units === 'px' ? '1 px = 1 px' : `${settings.pxPerFoot} px = 1 ft`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {UNIT_OPTIONS.map((option) => {
                        const active = settings.units === option.id
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setSettings({ units: option.id })}
                            className="rounded-[10px] border-2 px-1.5 py-2.5 text-[11px] font-semibold transition-transform active:scale-[0.98]"
                            style={{
                              borderColor: active
                                ? 'var(--accent-primary)'
                                : 'color-mix(in srgb, var(--text-muted) 32%, transparent)',
                              background: active
                                ? 'color-mix(in srgb, var(--accent-primary) 8%, var(--surface-ui))'
                                : 'var(--surface-ui)',
                            }}
                          >
                            {option.label}
                          </button>
                        )
                      })}
                    </div>
                    {settings.units !== 'px' ? (
                      <label className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                        <span className="text-[var(--text-muted)]">Pixels per foot</span>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          step={1}
                          value={settings.pxPerFoot}
                          onChange={(event) => {
                            const value = Number(event.target.value)
                            if (Number.isFinite(value) && value > 0) setSettings({ pxPerFoot: value })
                          }}
                          className="w-16 rounded-[6px] border border-[color-mix(in_srgb,var(--surface-border)_35%,transparent)] bg-[var(--surface-ui-2)] px-2 py-1 text-[12px] tabular-nums outline-none"
                        />
                        <span className="text-[var(--text-muted)]">px = 1 ft</span>
                      </label>
                    ) : null}
                  </section>

                  <section className={sectionClass}>
                    <h3 className="swiss-kicker mb-2.5">Board</h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          loadSample()
                          setConfirmClear(false)
                          onClose()
                        }}
                        className="rounded-[9px] border-2 border-[var(--surface-border)] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] transition-transform active:scale-95"
                      >
                        Load sample venue
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!confirmClear) {
                            setConfirmClear(true)
                            return
                          }
                          clearDoc()
                          setConfirmClear(false)
                          onClose()
                        }}
                        className="rounded-[9px] border-2 px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] transition-transform active:scale-95"
                        style={{
                          borderColor: 'var(--accent-primary)',
                          color: confirmClear ? 'var(--accent-contrast)' : 'var(--accent-primary)',
                          background: confirmClear ? 'var(--accent-primary)' : 'transparent',
                        }}
                      >
                        {confirmClear ? 'Confirm clear canvas' : 'Clear canvas'}
                      </button>
                    </div>
                    <p className="mt-3 text-[10px] uppercase tracking-[0.09em] text-[var(--text-muted)]">
                      Saved locally in this browser · Undo with Ctrl/Cmd + Z
                    </p>
                  </section>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
