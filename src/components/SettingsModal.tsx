import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Check, RotateCcw, X } from 'lucide-react'
import { useBoard } from '../store'
import { THEMES } from '../theme'
import type { GridMode, Units } from '../types'

interface SettingsModalProps {
  open: boolean
  onClose: () => void
}

type TabId = 'theme' | 'canvas' | 'guides' | 'units' | 'board'

const TABS: { id: TabId; index: string; label: string }[] = [
  { id: 'theme', index: '01', label: 'Theme' },
  { id: 'canvas', index: '02', label: 'Canvas' },
  { id: 'guides', index: '03', label: 'Guides' },
  { id: 'units', index: '04', label: 'Units' },
  { id: 'board', index: '05', label: 'Board' },
]

const GRID_OPTIONS: { id: GridMode; label: string }[] = [
  { id: 'dot', label: 'Dot grid' },
  { id: 'line', label: 'Grid line' },
  { id: 'blank', label: 'Blank' },
]

const UNIT_OPTIONS: { id: Units; short: string; label: string }[] = [
  { id: 'px', short: 'PX', label: 'Pixels' },
  { id: 'ft', short: 'FT', label: 'Feet' },
  { id: 'm', short: 'M', label: 'Metres' },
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
      data-active={active}
      className="theme-card group relative overflow-hidden text-left"
      style={active ? { borderColor: theme.accent } : undefined}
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
      <div className="flex items-center gap-2 px-2 py-2">
        <span className="flex-1 truncate text-[10.5px] font-extrabold uppercase tracking-[0.08em]">
          {theme.label}
        </span>
        {active ? (
          <motion.span
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.12, ease: 'linear' }}
            className="grid h-4 w-4 shrink-0 place-items-center"
            style={{ background: theme.accent, color: theme.accentContrast }}
          >
            <Check size={10} strokeWidth={3} />
          </motion.span>
        ) : (
          <span className="h-4 w-4 shrink-0" aria-hidden="true" />
        )}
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
    <div className="flex items-center justify-between gap-6 border-t border-[var(--hairline)] py-4 first:border-t-0">
      <div>
        <div className="settings-label">{label}</div>
        <div className="settings-hint mt-1">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="grid h-8 w-8 shrink-0 place-items-center border-2 transition-colors duration-[120ms]"
        style={{
          background: checked ? 'var(--accent-primary)' : 'transparent',
          borderColor: checked ? 'var(--accent-primary)' : 'var(--text-primary)',
          color: checked ? 'var(--accent-contrast)' : 'var(--text-primary)',
        }}
      >
        {checked ? (
          <motion.span
            initial={{ opacity: 0, scale: 0.7 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.12, ease: 'linear' }}
            className="grid place-items-center"
          >
            <Check size={15} strokeWidth={3} />
          </motion.span>
        ) : null}
      </button>
    </div>
  )
}

function TabHeader({
  index,
  kicker,
  title,
  lede,
}: {
  index: string
  kicker: string
  title: string
  lede: string
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 border-b border-[var(--hairline)] pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-8">
      <div className="min-w-0">
        <div className="swiss-kicker mb-1.5">
          {index} / {kicker}
        </div>
        <h3 className="type-title">{title}</h3>
      </div>
      <p className="settings-lede sm:max-w-[36ch]">{lede}</p>
    </div>
  )
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const settings = useBoard((s) => s.settings)
  const setSettings = useBoard((s) => s.setSettings)
  const clearDoc = useBoard((s) => s.clearDoc)
  const loadSample = useBoard((s) => s.loadSample)
  const resetPinNumbering = useBoard((s) => s.resetPinNumbering)
  const nextPin = useBoard((s) => s.doc.nextPin)
  const [confirmClear, setConfirmClear] = useState(false)
  const [activeTab, setActiveTab] = useState<TabId>('theme')
  const closeRef = useRef<HTMLButtonElement>(null)
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({})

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

  const selectTab = (id: TabId) => {
    setActiveTab(id)
    setConfirmClear(false)
  }

  const onTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, position: number) => {
    let next = position
    if (event.key === 'ArrowRight') next = (position + 1) % TABS.length
    else if (event.key === 'ArrowLeft') next = (position - 1 + TABS.length) % TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = TABS.length - 1
    else return
    event.preventDefault()
    const id = TABS[next].id
    selectTab(id)
    window.requestAnimationFrame(() => tabRefs.current[id]?.focus())
  }

  const unit = settings.units === 'px' ? null : settings.units
  const ratio =
    unit === 'ft'
      ? `${settings.pxPerFoot} px = 1 ft`
      : unit === 'm'
        ? `${(settings.pxPerFoot * 3.28084).toFixed(1)} px = 1 m`
        : '1 px = 1 px'

  const panel = (() => {
    if (activeTab === 'theme') {
      return (
        <>
          <TabHeader
            index="01"
            kicker="Appearance"
            title="Palette"
            lede="Six complete palettes recolor the canvas, grid, strokes, arrows and chrome instantly."
          />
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
          <p className="settings-hint mt-4">The current board updates the moment a palette is chosen.</p>
        </>
      )
    }

    if (activeTab === 'canvas') {
      return (
        <>
          <TabHeader
            index="02"
            kicker="Surface"
            title="Canvas grid"
            lede="Choose the background lattice. Spacing follows the 24 px board unit."
          />
          <div className="grid grid-cols-3 gap-2">
            {GRID_OPTIONS.map((option) => {
              const active = settings.grid === option.id
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={active}
                  data-active={active}
                  onClick={() => setSettings({ grid: option.id })}
                  className="pick-card group relative overflow-hidden text-left"
                >
                  <div
                    className="h-24 w-full"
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
                  <div className="flex items-center justify-between gap-2 px-2 py-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.08em]">{option.label}</span>
                    {active ? (
                      <span
                        className="grid h-4 w-4 shrink-0 place-items-center bg-[var(--accent-primary)] text-[var(--accent-contrast)]"
                        aria-hidden="true"
                      >
                        <Check size={10} strokeWidth={3} />
                      </span>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
          <p className="settings-hint mt-4">Dot and line grids sit behind every element and are included in exports.</p>
        </>
      )
    }

    if (activeTab === 'guides') {
      return (
        <>
          <TabHeader
            index="03"
            kicker="Precision"
            title="Guides & snapping"
            lede="Control how shapes lock to the grid and when live measurements appear."
          />
          <div>
            <Toggle
              checked={settings.snap}
              onChange={(value) => setSettings({ snap: value })}
              label="Snap to grid"
              hint="Lock moves and resizes to the 24 px grid."
            />
            <Toggle
              checked={settings.showDims}
              onChange={(value) => setSettings({ showDims: value })}
              label="Show live dimensions"
              hint="Measure every shape as you draw and resize."
            />
          </div>
          <p className="settings-hint mt-4 border-t border-[var(--hairline)] pt-4">
            Alignment guides still appear when edges or centres line up, even with snapping off.
          </p>
        </>
      )
    }

    if (activeTab === 'units') {
      return (
        <>
          <TabHeader
            index="04"
            kicker="Measurement"
            title="Units & scale"
            lede="Work in pixels or map the board to a real-world venue scale."
          />
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <span className="settings-label">Display units</span>
            <span className="num text-[11px] font-bold tracking-[0.04em] text-[var(--text-muted)]">
              {ratio}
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
                  data-active={active}
                  onClick={() => setSettings({ units: option.id })}
                  className="pick-card flex flex-col items-start gap-1 px-3 py-3 text-left"
                >
                  <span className="text-[22px] font-black leading-none tracking-[-0.03em]">{option.short}</span>
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.1em] text-[var(--text-muted)]">
                    {option.label}
                  </span>
                </button>
              )
            })}
          </div>
          {unit ? (
            <label className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--hairline)] pt-4">
              <span className="settings-label">Pixels per foot</span>
              <span className="flex items-center border-2 border-[var(--hairline)] bg-[var(--surface-ui-2)]">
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
                  className="num w-16 bg-transparent px-2 py-1.5 text-[13px] font-semibold outline-none"
                />
                <span className="border-l border-[var(--hairline)] px-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                  px
                </span>
              </span>
              <span className="settings-hint">px = 1 ft</span>
              {unit === 'm' ? (
                <span className="settings-hint basis-full">1 m = 3.281 ft. Scale is stored as pixels per foot.</span>
              ) : null}
            </label>
          ) : (
            <p className="settings-hint mt-4 border-t border-[var(--hairline)] pt-4">
              Switch to feet or metres to set a real-world scale for dimensions and exports.
            </p>
          )}
        </>
      )
    }

    return (
      <>
        <TabHeader
          index="05"
          kicker="Storage"
          title="Board data"
          lede="Start from the sample venue or clear the board. Everything stays in this browser."
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => {
              loadSample()
              setConfirmClear(false)
              onClose()
            }}
            className="btn-quiet flex flex-col items-start gap-1.5 border-2 border-[var(--surface-border)] p-3 text-left"
          >
            <span className="settings-label">Load sample venue</span>
            <span className="settings-hint">Rooms, tables, routes and pins to start from.</span>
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
            className={`btn-quiet flex flex-col items-start gap-1.5 border-2 p-3 text-left ${
              confirmClear
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-contrast)]'
                : 'border-[var(--accent-primary)] text-[var(--accent-primary)]'
            }`}
          >
            <span className="settings-label">{confirmClear ? 'Confirm clear canvas' : 'Clear canvas'}</span>
            <span className={confirmClear ? 'text-[11.5px] leading-[1.4]' : 'settings-hint'}>
              {confirmClear ? 'Click again to remove every element. This cannot be undone.' : 'Remove every element and start blank.'}
            </span>
          </button>
        </div>
        <div className="mt-2 flex flex-col items-start justify-between gap-3 border-2 border-[var(--surface-border)] p-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="settings-label">Pin numbering</div>
            <p className="settings-hint mt-1">
              Next person pin:{' '}
              <span className="num font-bold text-[var(--text-primary)]">
                {String(nextPin).padStart(2, '0')}
              </span>
              . Reset to 1 without changing placed pins.
            </p>
          </div>
          <button
            type="button"
            onClick={resetPinNumbering}
            className="btn-quiet flex shrink-0 items-center gap-2 border-2 border-[var(--surface-border)] px-3 py-2"
          >
            <RotateCcw size={13} strokeWidth={2.4} />
            <span className="text-[10px] font-extrabold uppercase tracking-[0.08em]">Reset to 1</span>
          </button>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--hairline)] pt-4">
          <span className="settings-hint">Saved locally in this browser.</span>
          <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Undo · Ctrl/Cmd + Z
          </span>
        </div>
      </>
    )
  })()

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: 'linear' }}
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
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16, ease: 'linear' }}
            className="scroll-thin max-h-[calc(100dvh-32px)] w-full max-w-[720px] overflow-y-auto border-2 border-[var(--surface-border)] bg-[var(--surface-ui)]"
          >
            <div className="flex items-start justify-between gap-4 p-5 pb-4 sm:p-7 sm:pb-5">
              <div className="min-w-0">
                <div className="swiss-kicker mb-1.5">Swiss Board / Configuration</div>
                <h2 id="settings-title" className="settings-title">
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
                aria-label="Close settings"
                className="ui-square shrink-0"
              >
                <X size={17} strokeWidth={2.4} />
              </button>
            </div>

            <div role="tablist" aria-label="Settings sections" className="grid grid-cols-5 border-y-2 border-[var(--surface-border)]">
              {TABS.map((tab, position) => {
                const active = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    ref={(node) => {
                      tabRefs.current[tab.id] = node
                    }}
                    type="button"
                    role="tab"
                    id={`settings-tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls={`settings-panel-${tab.id}`}
                    tabIndex={active ? 0 : -1}
                    onClick={() => selectTab(tab.id)}
                    onKeyDown={(event) => onTabKeyDown(event, position)}
                    className="settings-tab relative flex min-w-0 flex-col items-start justify-center gap-1 border-l border-[var(--hairline)] px-2 py-2.5 text-left transition-colors duration-[120ms] first:border-l-0 sm:px-3"
                  >
                    {active ? (
                      <motion.span
                        layoutId="settings-tab-surface"
                        className="absolute inset-0 bg-[var(--accent-primary)]"
                        transition={{ duration: 0.14, ease: 'linear' }}
                      />
                    ) : null}
                    <span className="relative z-10 text-[8px] font-bold tracking-[0.16em] opacity-60 sm:text-[9px]">
                      {tab.index}
                    </span>
                    <span className="relative z-10 max-w-full truncate text-[10px] font-extrabold uppercase tracking-[0.12em] max-sm:text-[9px] max-sm:tracking-[0.06em]">
                      {tab.label}
                    </span>
                  </button>
                )
              })}
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeTab}
                id={`settings-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`settings-tab-${activeTab}`}
                tabIndex={0}
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14, ease: 'linear' }}
                className="min-h-[330px] p-5 focus-visible:outline-offset-[-4px] sm:min-h-[340px] sm:p-7"
              >
                {panel}
              </motion.div>
            </AnimatePresence>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--hairline)] px-5 py-3 sm:px-7">
              <span className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-[var(--text-muted)]">
                Settings save automatically
              </span>
              <span className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-[var(--text-muted)]">
                Esc to close
              </span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}
