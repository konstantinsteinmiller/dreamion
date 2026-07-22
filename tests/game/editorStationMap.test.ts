import { describe, it, expect } from 'vitest'
import { STATION_PROP_KINDS } from '@/game/systems/levelEditor'
import { ALL_G2_PROPS } from '@/dream/g2props'
import { recipesForStation, type StationKind } from '@/game/data/recipes'

/**
 * The editor's prop→StationKind map is the bridge that turns a placed
 * crafting-station prop (forge/anvil/…) into a functional CraftPanel. It must
 * cover EXACTLY the crafting/kitchen station props that back a recipe station —
 * no decorative crafting props (bellows, smelter, quench trough…), and no
 * station kind left unbacked by recipes.
 */
describe('STATION_PROP_KINDS (editor-placed crafting stations)', () => {
  const EXPECTED: Record<string, StationKind> = {
    forge: 'forge',
    anvil: 'anvil',
    grindstone: 'grindstone',
    // the quenching trough backs the weapon chain's quench step
    quenchTrough: 'quench',
    alchemyBench: 'alchemy',
    cauldron: 'cauldron',
    // the masonry stove backs the same cooking station as the cauldron (see
    // buildStove in g2props/smithy.ts — grill/stew exactly like the guild hearth)
    stove: 'cauldron',
    workbench: 'workbench',
    woodworkBench: 'woodwork',
    tanningRack: 'tanningRack',
    writingTable: 'scrollDesk',
    orrery: 'runeShrine',
    // the crystal ball backs the SPELL-CREATION panel station (spellcraft.ts),
    // not a recipe list — a second deliberate 'decor' exception like the orrery
    crystalBall: 'spellCrystal'
  }

  it('maps exactly the expected station props to their kinds (no more, no less)', () => {
    expect(STATION_PROP_KINDS).toEqual(EXPECTED)
  })

  it('every mapped prop id is a real g2 prop in the crafting/kitchen category', () => {
    for (const propId of Object.keys(STATION_PROP_KINDS)) {
      const prop = ALL_G2_PROPS.find((p) => p.id === propId)
      expect(prop, `prop "${propId}" must exist in ALL_G2_PROPS`).toBeDefined()
      // the orrery and the crystal ball are the deliberate exceptions: 'decor'
      // showpieces whose placed forms are the RUNE SHRINE (runecraft.ts) and
      // the SPELL-CREATION station (systems/spellcraft.ts)
      if (propId !== 'orrery' && propId !== 'crystalBall') expect(['crafting', 'kitchen']).toContain(prop!.category)
    }
  })

  it('every mapped kind actually backs at least one recipe', () => {
    for (const kind of Object.values(STATION_PROP_KINDS)) {
      // 'spellCrystal' opens the SpellCraftPanel (custom spell composition),
      // not a recipe CraftPanel — it is the one recipe-less station by design
      if (kind === 'spellCrystal') continue
      expect(recipesForStation(kind).length, `station "${kind}" has no recipes`).toBeGreaterThan(0)
    }
  })

  it('covers every StationKind that has recipes (no functional station is unreachable)', () => {
    const kindsWithRecipes = new Set(
      (['forge', 'anvil', 'grindstone', 'alchemy', 'cauldron', 'tanningRack', 'workbench', 'woodwork', 'scrollDesk', 'runeShrine'] as StationKind[])
        .filter((k) => recipesForStation(k).length > 0)
    )
    const mappedKinds = new Set(Object.values(STATION_PROP_KINDS))
    for (const k of kindsWithRecipes) {
      expect(mappedKinds.has(k), `StationKind "${k}" backs recipes but no editor prop opens it`).toBe(true)
    }
  })
})
