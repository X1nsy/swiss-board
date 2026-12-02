import { motion } from 'motion/react'
import { CornerDownRight, Spline } from 'lucide-react'
import { useBoard } from '../store'
import type { ArrowMode } from '../types'

const OPTIONS: { id: ArrowMode; label: string; icon: typeof Spline }[] = [
  { id: 'curved', label: 'Curved', icon: Spline },
  { id: 'ortho', label: '90° route', icon: CornerDownRight },
]

export function ArrowBar() {
  const tool = useBoard((s) => s.tool)
  const arrowMode = useBoard((s) => s.ui.arrowMode)
  const setUi = useBoard((s) => s.setUi)

  if (tool !== 'arrow') return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
      className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 rounded-full border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-1 shadow-[var(--ui-shadow-lg)]"
    >
      <div className="flex items-center gap-1">
        <span className="swiss-kicker px-2.5">Route</span>
        {OPTIONS.map((option) => {
          const Icon = option.icon
          const active = arrowMode === option.id
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => setUi({ arrowMode: option.id })}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.08em] transition-colors"
              style={{
                background: active ? 'var(--accent-primary)' : 'transparent',
                color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
              }}
            >
              <Icon size={13} strokeWidth={2.1} />
              {option.label}
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}
