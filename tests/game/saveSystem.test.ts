import { describe, expect, it, beforeEach, afterAll } from 'vitest'

import { setState, getState, __resetEpicState } from '@/use/useEpicState'
import { __setSaveDriver, memoryDriver, slotIds, SAVE_SLOT_COUNT, type SaveRecord } from '@/game/saves/saveDb'
import {
  collectSaveData, isSavedStateKey, writeSave, getSave, deleteSave, listSaves,
  resolveContinueId, applySaveData, exportAllSaves, importSaves, resetProgressState,
  setScenePosProvider
} from '@/game/saves/saveSystem'
import { quickSave, restoreQuickInPlace } from '@/game/systems/persistence'
import { knowsRecipe, learnRecipe, __resetCookbook } from '@/game/systems/cookbook'
import { RECIPES } from '@/game/data/recipes'

/**
 * The Gothic-style save system: settings-filtered snapshots, the autosave
 * backup rotation, the Continue resolution order, stale-key cleanup on load,
 * and the export/import transfer format.
 */

const TEST_RECIPE = RECIPES[0].id

beforeEach(() => {
  __resetEpicState()
  __resetCookbook()
  __setSaveDriver(memoryDriver())
  setScenePosProvider(null)
})
afterAll(() => {
  __setSaveDriver(null)
  setScenePosProvider(null)
})

describe('save data filter', () => {
  it('captures progress keys but never settings/keybinds/editor content', () => {
    setState('g2_stats', { level: 3, gold: 50 })
    setState('dream_housing', { owned: ['h1'] })
    setState('spinner_user_music', 0.5)
    setState('dream_keybinds', { jump: 'Space' })
    setState('dream_detail_level', 'low')
    setState('dream_editor', { placements: [] })

    const data = collectSaveData()
    expect(data.g2_stats).toEqual({ level: 3, gold: 50 })
    expect(data.dream_housing).toEqual({ owned: ['h1'] })
    expect(data).not.toHaveProperty('spinner_user_music')
    expect(data).not.toHaveProperty('dream_keybinds')
    expect(data).not.toHaveProperty('dream_detail_level')
    expect(data).not.toHaveProperty('dream_editor')
  })

  it('classifies keys: every g2_* is saved, the legacy quicksave field is not', () => {
    expect(isSavedStateKey('g2_inventory')).toBe(true)
    expect(isSavedStateKey('dream_guild')).toBe(true)
    expect(isSavedStateKey('dream_quicksave')).toBe(false)
    expect(isSavedStateKey('spinner_user_language')).toBe(false)
  })

  it('snapshots are deep copies — later mutations do not leak in', () => {
    const inv = [{ id: 'itmi_sword', n: 1 }]
    setState('g2_inventory', inv)
    const data = collectSaveData()
    inv.push({ id: 'itmi_gold', n: 99 })
    expect((data.g2_inventory as unknown[]).length).toBe(1)
  })
})

describe('slots + autosave rotation', () => {
  it('writes, lists and deletes the 10 named slots', async () => {
    expect(slotIds().length).toBe(SAVE_SLOT_COUNT)
    setState('g2_stats', { level: 1 })
    await writeSave('slot3', 'My third save')
    const saves = await listSaves()
    expect(saves.get('slot3')?.title).toBe('My third save')
    await deleteSave('slot3')
    expect((await listSaves()).has('slot3')).toBe(false)
  })

  it('rotates the previous autosave into auto_bak BEFORE overwriting', async () => {
    setState('g2_stats', { level: 1 })
    await writeSave('auto', 'first')
    setState('g2_stats', { level: 2 })
    await writeSave('auto', 'second')

    const auto = await getSave('auto')
    const bak = await getSave('auto_bak')
    expect((auto?.data.g2_stats as { level: number }).level).toBe(2)
    expect((bak?.data.g2_stats as { level: number }).level).toBe(1)
    expect(bak?.title).toBe('first')
  })

  it('records the scene position when a provider is registered', async () => {
    setScenePosProvider(() => ({ route: 'dungeon', floor: 7, x: 1.5, z: -20, yaw: 0.3 }))
    const rec = await writeSave('slot1', 'volcano')
    expect(rec.pos).toEqual({ route: 'dungeon', floor: 7, x: 1.5, z: -20, yaw: 0.3 })
  })
})

describe('continue resolution order', () => {
  const rec = (id: string): [string, SaveRecord] => [id, { id, title: id, savedAt: 1, version: 1, meta: { day: 0, hour: 8, minute: 0, level: 0, chapter: 1 }, pos: null, data: {} } as SaveRecord]

  it('prefers auto, then quick, then the first filled slot, then the backup', () => {
    expect(resolveContinueId(new Map([rec('auto'), rec('quick'), rec('slot1')]))).toBe('auto')
    expect(resolveContinueId(new Map([rec('quick'), rec('slot4')]))).toBe('quick')
    expect(resolveContinueId(new Map([rec('slot9'), rec('slot2')]))).toBe('slot2')
    expect(resolveContinueId(new Map([rec('auto_bak')]))).toBe('auto_bak')
    expect(resolveContinueId(new Map())).toBe(null)
  })
})

describe('applying a save', () => {
  it('removes progress keys the save does not contain (no future leftovers)', () => {
    setState('g2_stats', { level: 9 })
    setState('dream_housing', { owned: ['villa'] }) // acquired AFTER the save
    setState('spinner_user_music', 0.7) // a setting — must survive

    applySaveData({ g2_stats: { level: 2 } })
    expect(getState('g2_stats', null)).toEqual({ level: 2 })
    expect(getState('dream_housing', null)).toBe(null)
    expect(getState('spinner_user_music', null)).toBe(0.7)
  })

  it('resetProgressState wipes progress but keeps settings', () => {
    setState('g2_stats', { level: 9 })
    setState('spinner_user_language', 'de')
    resetProgressState()
    expect(getState('g2_stats', null)).toBe(null)
    expect(getState('spinner_user_language', null)).toBe('de')
  })
})

describe('quick save (persistence wrappers)', () => {
  it('quick save + in-place restore rolls a system back to the snapshot', async () => {
    await quickSave()
    learnRecipe(TEST_RECIPE)
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
    expect(await restoreQuickInPlace()).toBe(true)
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
  })

  it('in-place restore reports false without a quick save', async () => {
    expect(await restoreQuickInPlace()).toBe(false)
  })
})

describe('export / import', () => {
  it('roundtrips through the JSON transfer format', async () => {
    setState('g2_stats', { level: 5 })
    await writeSave('slot2', 'travelling save')
    const box = await exportAllSaves()
    expect(box.format).toBe('dreamion-saves')

    __setSaveDriver(memoryDriver()) // a "different browser"
    expect(await importSaves(JSON.stringify(box))).toBe(1)
    expect((await getSave('slot2'))?.title).toBe('travelling save')
  })

  it('rejects foreign files and never downgrades a newer slot', async () => {
    await expect(importSaves('{"nope":true}')).rejects.toThrow()

    setState('g2_stats', { level: 5 })
    const newer = await writeSave('slot1', 'newer')
    const stale = { format: 'dreamion-saves', version: 1, exportedAt: 0, saves: [{ ...newer, title: 'older', savedAt: newer.savedAt - 1000 }] }
    expect(await importSaves(stale)).toBe(0)
    expect((await getSave('slot1'))?.title).toBe('newer')
  })
})
