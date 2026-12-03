import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

interface BoardBoundaryProps {
  children: ReactNode
}

interface BoardBoundaryState {
  error: Error | null
}

/**
 * A render fault in the canvas should never blank the whole page: keep a
 * recoverable panel on screen and log the failure for investigation.
 */
export class BoardBoundary extends Component<BoardBoundaryProps, BoardBoundaryState> {
  state: BoardBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoardBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Swiss Board render error', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="grid h-dvh w-screen place-items-center bg-[var(--bg-canvas)] p-6 text-[var(--text-primary)]">
        <div className="w-full max-w-[430px] rounded-[18px] border-2 border-[var(--surface-border)] bg-[var(--surface-ui)] p-6 shadow-[var(--ui-shadow-lg)]">
          <div className="swiss-kicker mb-2">Board error</div>
          <h1 className="mb-2 text-[22px] font-black uppercase tracking-[-0.01em]">
            The canvas stopped
          </h1>
          <p className="mb-5 text-[13px] leading-relaxed text-[var(--text-muted)]">
            Your board is saved in this browser. Try rendering it again, or reload the page to
            start clean.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => this.setState({ error: null })}
              className="rounded-[10px] border-2 border-[var(--surface-border)] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] hover:bg-[var(--surface-ui-2)]"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-[10px] bg-[var(--accent-primary)] px-3 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-contrast)]"
            >
              Reload
            </button>
          </div>
          <pre className="mt-4 overflow-x-auto rounded-[8px] bg-[var(--surface-ui-2)] p-2 text-[10px] leading-snug text-[var(--text-muted)]">
            {this.state.error.message}
          </pre>
        </div>
      </div>
    )
  }
}
