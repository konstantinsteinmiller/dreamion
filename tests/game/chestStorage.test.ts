// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  chestMobsiId, defineMobsi, mobsiState, depositLoot, withdrawLoot, setChestContents, __resetMobsi
} from '@/game/systems/mobsi'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import {
  placementLine, type Placement,
  bindEditor, registerContainerLootBase, containerLootFor, setContainerLoot, buildSceneOverride
} from '@/game/systems/levelEditor'
import { setState } from '@/use/useEpicState'
import { DREAM_EDITOR_CONTAINERS_KEY } from '@/keys'
import type { DreamEngine } from '@/dream/engine'

/**
 * Placed-chest STORAGE + FILL. The chest's stored items must survive reloads
 * (keyed by a position-stable id, not the throwaway placement runtime id), the
 * deposit/withdraw transfer must only ever relocate owned items, and a chest
 * filled in the LevelEditor must serialize its `loot` into the exported source
 * so it ships to every browser.
 */

beforeEach(() => {
  __resetMobsi()
  clearInventory()
})

describe('chest storage', () => {
  it('chestMobsiId is position-stable and unique', () => {
    expect(chestMobsiId('chest', 4, -13)).toBe(chestMobsiId('chest', 4.0, -13.0))
    expect(chestMobsiId('chest', 4, -13)).not.toBe(chestMobsiId('chest', 5, -13))
    expect(chestMobsiId('chest', 4, -13)).not.toBe(chestMobsiId('dresser', 4, -13))
  })

  it('deposit only relocates owned items; withdraw is partial', () => {
    const id = chestMobsiId('chest', 1, 1)
    defineMobsi({ id, kind: 'chest', loot: [] })
    addItem('itfo_apple', 5)

    // cannot deposit more than you hold — clamps to what you own
    expect(depositLoot(id, 'itfo_apple', 99)).toBe(true)
    expect(countOf('itfo_apple')).toBe(0)
    expect(mobsiState(id)?.loot).toEqual([{ id: 'itfo_apple', count: 5 }])

    // depositing an item you don't hold fails, conjures nothing
    expect(depositLoot(id, 'itmi_gold', 10)).toBe(false)

    // withdraw a partial stack back into the bag
    expect(withdrawLoot(id, 'itfo_apple', 2)).toBe(true)
    expect(countOf('itfo_apple')).toBe(2)
    expect(mobsiState(id)?.loot).toEqual([{ id: 'itfo_apple', count: 3 }])

    // withdraw the rest → stack removed
    expect(withdrawLoot(id, 'itfo_apple', 999)).toBe(true)
    expect(countOf('itfo_apple')).toBe(5)
    expect(mobsiState(id)?.loot).toEqual([])
  })

  it('stores + retrieves GOLD like any item (the death-safe purse stash)', () => {
    const id = chestMobsiId('chest', 3, 3)
    defineMobsi({ id, kind: 'chest', loot: [] })
    addItem('itmi_gold', 250)
    // the whole purse goes into the chest (⤓ "store all") — carried gold is now 0
    expect(depositLoot(id, 'itmi_gold', 250)).toBe(true)
    expect(countOf('itmi_gold')).toBe(0)
    expect(mobsiState(id)?.loot).toEqual([{ id: 'itmi_gold', count: 250 }])
    // withdraw part, then the rest — coins come back to the purse intact
    expect(withdrawLoot(id, 'itmi_gold', 100)).toBe(true)
    expect(countOf('itmi_gold')).toBe(100)
    expect(withdrawLoot(id, 'itmi_gold', 999)).toBe(true)
    expect(countOf('itmi_gold')).toBe(250)
    expect(mobsiState(id)?.loot).toEqual([])
  })

  it('setChestContents overwrites runtime loot (the fill tool)', () => {
    const id = chestMobsiId('chest', 2, 2)
    defineMobsi({ id, kind: 'chest', loot: [{ id: 'itfo_bread', count: 1 }] })
    setChestContents(id, [{ id: 'itpo_potionHp', count: 3 }])
    expect(mobsiState(id)?.loot).toEqual([{ id: 'itpo_potionHp', count: 3 }])
  })

  it('a filled chest serializes its loot into the exported source', () => {
    const pl: Placement = { propId: 'chest', x: 4, z: -13, rot: 0, seedId: 'ed-chest-1', loot: [{ id: 'itpo_potionHp', count: 3 }, { id: 'itfo_bread', count: 5 }] }
    const line = placementLine(pl)
    expect(line).toContain("propId: 'chest'")
    expect(line).toContain("loot: [{ id: 'itpo_potionHp', count: 3 }, { id: 'itfo_bread', count: 5 }]")
    // a chest with loot must NOT collapse to the p() short form (which drops loot)
    expect(line.startsWith('p(')).toBe(false)
  })

  it('an empty chest uses the short p() form (no loot noise)', () => {
    const pl: Placement = { propId: 'chest', x: 0, z: 0, rot: 0, seedId: 'ed-chest-2' }
    expect(placementLine(pl).startsWith('p(')).toBe(true)
  })
})

describe('hard-built world container loot (LevelEditor override)', () => {
  beforeEach(() => {
    __resetMobsi()
    setState(DREAM_EDITOR_CONTAINERS_KEY, {}) // isolate the persisted override store
    bindEditor({} as unknown as DreamEngine, 'world')
    registerContainerLootBase('world', { 'loot-crate-0': [{ id: 'itmi_gold', count: 5 }] })
  })

  it('containerLootFor returns the shipped base, then the live edit wins', () => {
    expect(containerLootFor('loot-crate-0')).toEqual([{ id: 'itmi_gold', count: 5 }])
    expect(containerLootFor('loot-crate-9')).toBeUndefined() // no override → rollLoot

    setContainerLoot('loot-crate-0', [{ id: 'itfo_apple', count: 2 }])
    expect(containerLootFor('loot-crate-0')).toEqual([{ id: 'itfo_apple', count: 2 }])
  })

  it('buildSceneOverride carries containerLoot (base ∪ live) for Save to code', () => {
    setContainerLoot('loot-barrel-1', [{ id: 'itpo_potionHp', count: 1 }])
    const payload = buildSceneOverride()
    expect(payload?.scene).toBe('world')
    expect(payload?.override.containerLoot).toMatchObject({
      'loot-crate-0': [{ id: 'itmi_gold', count: 5 }],       // shipped base
      'loot-barrel-1': [{ id: 'itpo_potionHp', count: 1 }]   // live edit
    })
  })
})
