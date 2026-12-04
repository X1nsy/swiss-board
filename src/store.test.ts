import { describe, expect, it } from 'vitest'
import { DEFAULT_UI, migrateUi } from './store'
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
