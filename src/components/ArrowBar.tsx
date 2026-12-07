import { ArrowLeftRight, ArrowRight, CornerDownRight, PenLine, Spline } from 'lucide-react'
import { useBoard } from '../store'
import type { ArrowStyle, ArrowMode } from '../types'

const ROUTES: { id: ArrowMode; label: string; icon: typeof Spline }[] = [
  { id: 'free', label: 'Free', icon: PenLine },
  { id: 'curved', label: 'Curved', icon: Spline },
  { id: 'ortho', label: '90°', icon: CornerDownRight },
  { id: 'straight', label: 'Straight', icon: ArrowRight },
]

export function ArrowBar() {
  const tool = useBoard((s) => s.tool)
  const selection = useBoard((s) => s.selection)
  const arrows = useBoard((s) => s.doc.arrows)
  const arrowMode = useBoard((s) => s.ui.arrowMode)
  const arrowStyle = useBoard((s) => s.ui.arrowStyle)
  const showLength = useBoard((s) => s.settings.showArrowLength)
  const dock = useBoard((s) => s.ui.dock)
  const hidden = useBoard((s) => s.ui.hideArrowBar)
  const setUi = useBoard((s) => s.setUi)
  const setSettings = useBoard((s) => s.setSettings)

  const targets = arrows.filter((arrow) => selection.includes(arrow.id))
  if (hidden || (tool !== 'arrow' && !(tool === 'select' && targets.length > 0))) return null

  const active = targets[0]
  const activeMode = active?.mode ?? arrowMode
  const style: ArrowStyle = active
    ? {
        width: active.width ?? arrowStyle.width,
        head: active.head ?? arrowStyle.head,
        dashed: active.dashed ?? false,
        double: active.double ?? false,
      }
    : arrowStyle

  const setMode = (mode: ArrowMode) => {
    setUi({ arrowMode: mode })
    if (!targets.length) return
    const ids = targets.map((arrow) => arrow.id)
    const state = useBoard.getState()
    state.begin()
    state.update((d) => {
      d.arrows.forEach((arrow) => {
        if (ids.includes(arrow.id)) arrow.mode = mode
      })
    })
  }

  const patchStyle = (patch: Partial<ArrowStyle>) => {
    setUi({ arrowStyle: { ...arrowStyle, ...patch } })
    if (!targets.length) return
    const ids = targets.map((arrow) => arrow.id)
    const state = useBoard.getState()
    state.begin()
    state.update((d) => {
      d.arrows.forEach((arrow) => {
        if (ids.includes(arrow.id)) Object.assign(arrow, patch)
      })
    })
  }

  const reverse = () => {
    if (!targets.length) return
    const ids = targets.map((arrow) => arrow.id)
    const state = useBoard.getState()
    state.begin()
    state.update((d) => {
      d.arrows.forEach((arrow) => {
        if (ids.includes(arrow.id)) arrow.points = [...arrow.points].reverse()
      })
    })
  }

  const toolButton =
    'seg-btn flex h-7 items-center gap-1.5 border border-[var(--surface-border)] px-2 text-[10px] font-bold uppercase tracking-[0.07em]'

  const dockClass =
    dock === 'left'
      ? 'max-sm:left-[86px] max-sm:right-2 max-sm:w-auto max-sm:max-w-none max-sm:translate-x-0'
      : dock === 'right'
        ? 'max-sm:left-2 max-sm:right-[86px] max-sm:w-auto max-sm:max-w-none max-sm:translate-x-0'
        : ''

  const bottomClass =
    dock === 'bottom' ? 'bottom-[88px] max-sm:bottom-[136px]' : 'bottom-4 max-sm:bottom-20'

  return (
    <div
      role="group"
      aria-label="Arrow controls"
      className={`pop-in fixed left-1/2 z-50 w-max max-w-[calc(100vw-20px)] -translate-x-1/2 border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1.5 ${bottomClass} ${dockClass}`}
    >
      <div className="flex flex-wrap items-center justify-center gap-1">
        <span className="swiss-kicker px-2">Route</span>
        <div className="flex border border-[var(--surface-border)]">
          {ROUTES.map((route, index) => {
            const Icon = route.icon
            const isActive = activeMode === route.id
            return (
              <button
                key={route.id}
                type="button"
                aria-pressed={isActive}
                data-active={isActive}
                onClick={() => setMode(route.id)}
                className="seg-btn flex h-7 items-center gap-1.5 px-2 text-[10px] font-bold uppercase tracking-[0.07em]"
                style={{
                  borderRight:
                    index < ROUTES.length - 1 ? '1px solid var(--surface-border)' : undefined,
                }}
              >
                <Icon size={13} strokeWidth={2.1} />
                {route.label}
              </button>
            )
          })}
        </div>

        <span className="mx-0.5 h-5 w-px bg-[color-mix(in_srgb,var(--surface-border)_28%,transparent)]" />

        <button
          type="button"
          aria-pressed={style.dashed}
          data-active={style.dashed}
          onClick={() => patchStyle({ dashed: !style.dashed })}
          className={toolButton}
          title="Dashed route"
        >
          Dash
        </button>
        <button
          type="button"
          aria-pressed={style.double}
          data-active={style.double}
          onClick={() => patchStyle({ double: !style.double })}
          className={toolButton}
          title="Heads at both ends"
        >
          2×
        </button>

        <label className="flex items-center gap-1.5 px-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          W
          <input
            type="range"
            min={2}
            max={8}
            step={0.5}
            value={style.width}
            onChange={(e) => patchStyle({ width: Number(e.target.value) })}
            className="h-1 w-14 cursor-pointer appearance-none bg-[color-mix(in_srgb,var(--stroke-primary)_18%,transparent)]"
            style={{ accentColor: 'var(--accent-primary)' }}
            aria-label="Route thickness"
          />
          <span className="num w-4 text-right text-[var(--text-primary)]">{style.width}</span>
        </label>

        <label className="flex items-center gap-1.5 px-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
          Head
          <input
            type="range"
            min={10}
            max={30}
            step={2}
            value={style.head}
            onChange={(e) => patchStyle({ head: Number(e.target.value) })}
            className="h-1 w-14 cursor-pointer appearance-none bg-[color-mix(in_srgb,var(--stroke-primary)_18%,transparent)]"
            style={{ accentColor: 'var(--accent-primary)' }}
            aria-label="Arrowhead size"
          />
          <span className="num w-4 text-right text-[var(--text-primary)]">{style.head}</span>
        </label>

        <button
          type="button"
          aria-pressed={showLength}
          data-active={showLength}
          onClick={() => setSettings({ showArrowLength: !showLength })}
          className={toolButton}
          title="Show measured route length"
        >
          Len
        </button>

        {targets.length ? (
          <button
            type="button"
            onClick={reverse}
            className={`${toolButton} border-transparent`}
            title="Reverse direction"
          >
            <ArrowLeftRight size={12} strokeWidth={2.1} />
            Flip
          </button>
        ) : null}
      </div>
    </div>
  )
}
