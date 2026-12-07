import { beforeEach, describe, expect, it } from 'vitest'
import { useBoard } from './store'

describe('contextual bar visibility flags', () => {
  beforeEach(() => {
    useBoard.setState({
      tool: 'select',
      ui: { ...useBoard.getState().ui, hideArrowBar: false, hideBrushBar: false },
    })
  })

  it('setTool resets the hidden flags so bars show again', () => {
    useBoard.setState({
      tool: 'select',
      ui: { ...useBoard.getState().ui, hideArrowBar: true, hideBrushBar: true },
    })
    useBoard.getState().setTool('arrow')
    expect(useBoard.getState().tool).toBe('arrow')
    expect(useBoard.getState().ui.hideArrowBar).toBe(false)
    expect(useBoard.getState().ui.hideBrushBar).toBe(false)
  })

  it('setTool keeps the ui reference when no flags are set', () => {
    const uiBefore = useBoard.getState().ui
    useBoard.getState().setTool('pin')
    expect(useBoard.getState().tool).toBe('pin')
    expect(useBoard.getState().ui).toBe(uiBefore)
  })

  it('dismissing via setUi sets only the matching flag', () => {
    useBoard.getState().setUi({ hideArrowBar: true })
    expect(useBoard.getState().ui.hideArrowBar).toBe(true)
    expect(useBoard.getState().ui.hideBrushBar).toBe(false)
  })

  it('minimize-style dismissal hides both bars at once', () => {
    useBoard.getState().setUi({ hideArrowBar: true, hideBrushBar: true })
    expect(useBoard.getState().ui.hideArrowBar).toBe(true)
    expect(useBoard.getState().ui.hideBrushBar).toBe(true)
    useBoard.getState().setTool('brush')
    expect(useBoard.getState().ui.hideArrowBar).toBe(false)
    expect(useBoard.getState().ui.hideBrushBar).toBe(false)
    expect(useBoard.getState().tool).toBe('brush')
  })
})
