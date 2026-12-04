import { describe, expect, it } from 'vitest'
import { DEFAULT_UI, migrateUi, useBoard } from './store'
import type { Ui } from './types'

describe('migrateUi', () => {
  it('defaults to freehand arrows for unsaved UI', () => {
    const ui = migrateUi(undefined)
    expect(ui.arrowMode).toBe('free')
    expect(ui.uiVersion).toBe(2)
    expect(ui.arrowStyle).toEqual(DEFAULT_UI.arrowStyle)
  })

  it('migrates a legacy route mode to freehand once', () => {
    const ui = migrateUi({ arrowMode: 'straight', uiVersion: 1, brushSize: 9 })
    expect(ui.arrowMode).toBe('free')
    expect(ui.uiVersion).toBe(2)
    expect(ui.brushSize).toBe(9)
  })

  it('keeps an explicit route mode chosen after the migration', () => {
    expect(migrateUi({ arrowMode: 'ortho', uiVersion: 2 }).arrowMode).toBe('ortho')
  })

  it('merges partial arrow style over the defaults', () => {
    const ui = migrateUi({ uiVersion: 2, arrowStyle: { width: 6 } } as Partial<Ui>)
    expect(ui.arrowStyle).toEqual({ ...DEFAULT_UI.arrowStyle, width: 6 })
  })
})

describe('resetPinNumbering', () => {
  it('rewinds the next pin number to one and records history', () => {
    const store = useBoard.getState()
    store.loadSample()
    store.update((doc) => {
      doc.nextPin = 7
    })
    const before = useBoard.getState().history.length
    store.resetPinNumbering()
    expect(useBoard.getState().doc.nextPin).toBe(1)
    expect(useBoard.getState().history.length).toBe(before + 1)
  })
})
