// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import {
  MONSTER_TROPHIES, trophiesFor, hasTrophies, harvestTrophies, resetTrophyGuard, __resetTrophies
} from '@/game/data/trophies'
import { defineMobsi, mobsiState, takeAllLoot, __resetMobsi } from '@/game/systems/mobsi'
import { setSkill, type SkillId } from '@/game/stats'
import { clearInventory, countOf } from '@/game/systems/inventory'
import type { MonsterKind } from '@/dream/dungeonWorld'

/**
 * Trophy acceptance: Gothic 2's per-species granularity (`B_GiveDeathInv.d`)
 * without its bug — G2 resolves trophies at DEATH time, so learning skinning
 * after a kill strands that carcass forever. We resolve at PLUNDER time.
 */

/** A talent sheet with everything at 0 except the named talents. */
const withTalents = (...ids: SkillId[]): Record<SkillId, number> =>
  Object.fromEntries(ids.map((id) => [id, 1])) as Record<SkillId, number>

const NONE = {} as Record<SkillId, number>
const HUNTER = withTalents('skinning', 'hornCutting')

/** Item ids (with counts) a kind yields to the given talents. */
const yieldOf = (kind: MonsterKind, skills = HUNTER): Record<string, number> =>
  Object.fromEntries(trophiesFor(kind, skills).map((d) => [d.item, d.count]))

beforeEach(() => {
  __resetEpicState()
  __resetMobsi()
  __resetTrophies()
  clearInventory()
  for (const s of ['skinning', 'hornCutting'] as SkillId[]) setSkill(s, 0)
})

describe('trophies — talent gating', () => {
  it('an untrained player harvests NOTHING, however skinnable the beast', () => {
    for (const kind of Object.keys(MONSTER_TROPHIES) as MonsterKind[]) {
      expect(trophiesFor(kind, NONE)).toEqual([])
    }
  })

  it('skinning alone yields the hide but never the horn', () => {
    expect(yieldOf('thornyBear', withTalents('skinning'))).toEqual({ skin: 3, fell: 1 })
  })

  it('hornCutting alone yields the horn but never the hide', () => {
    expect(yieldOf('thornyBear', withTalents('hornCutting'))).toEqual({ monsterHorn: 1 })
  })

  it('one carcass feeds BOTH talents independently (as G2’s shadowbeast does)', () => {
    expect(yieldOf('thornyBear', HUNTER)).toEqual({ skin: 3, fell: 1, monsterHorn: 1 })
  })

  it('a talent at 0 gates the drop; any positive tier opens it', () => {
    expect(trophiesFor('warg', { skinning: 0 } as Record<SkillId, number>)).toEqual([])
    expect(trophiesFor('warg', { skinning: 1 } as Record<SkillId, number>)).toHaveLength(1)
  })
})

describe('trophies — per-kind counts (the granularity)', () => {
  it('bears give the fattest pelts, and are the ONLY source of `fell`', () => {
    for (const bear of ['iceBear', 'shadowBear', 'thornyBear'] as MonsterKind[]) {
      expect(yieldOf(bear)).toMatchObject({ skin: 3, fell: 1 })
    }
    const fellGivers = (Object.keys(MONSTER_TROPHIES) as MonsterKind[])
      .filter((k) => MONSTER_TROPHIES[k]!.some((d) => d.item === 'fell'))
    expect(fellGivers.sort()).toEqual(['iceBear', 'shadowBear', 'thornyBear'])
  })

  it('canines give 2 skin', () => {
    for (const dog of ['warg', 'iceWolf', 'hellhound', 'stalker'] as MonsterKind[]) {
      expect(yieldOf(dog)).toEqual({ skin: 2 })
    }
  })

  it('the cave guardian gives 2 skin AND its horn', () => {
    expect(yieldOf('guardian')).toEqual({ skin: 2, monsterHorn: 1 })
  })

  it('small vermin give a single scrap of skin', () => {
    for (const rat of ['molerat', 'swamprat', 'crawler', 'lurker'] as MonsterKind[]) {
      expect(yieldOf(rat)).toEqual({ skin: 1 })
    }
  })

  it('`leather` is no longer a drop anywhere — it is crafted from skin', () => {
    const items = Object.values(MONSTER_TROPHIES).flat().map((d) => d.item)
    expect(items).not.toContain('leather')
    expect(items).toContain('skin')
  })
})

describe('trophies — what has no hide (the species===beast bug)', () => {
  // `MONSTER[kind].species === 'beast'` used to imply skinnable, which peeled
  // hide off stone golems. The table is now the only source of truth.
  const HIDELESS: MonsterKind[] = [
    'goblin', 'orc', 'harpy', 'gnome', 'dragonfly', // the user's explicit "not" list
    'iceGolem', 'swampGolem', 'moltenColossus', 'emberWraith', // golems / wraiths
    'wight', 'revenant', // undead
    'myconid', 'sporeling', 'sporeColossus', // fungal
    'dreadKnight', 'bandit', 'marauder', 'abyssalTitan', 'magmaHound'
  ]

  it('yields no skin or fell', () => {
    for (const kind of HIDELESS) {
      const items = Object.keys(yieldOf(kind))
      expect(items).not.toContain('skin')
      expect(items).not.toContain('fell')
    }
  })

  it('a golem, a goblin and a harpy are entirely untrophyable', () => {
    for (const kind of ['iceGolem', 'goblin', 'harpy', 'gnome', 'bandit'] as MonsterKind[]) {
      expect(trophiesFor(kind, HUNTER)).toEqual([])
      expect(hasTrophies(kind)).toBe(false)
    }
  })

  it('hideless monsters that are HORNED still give their horn', () => {
    for (const kind of ['orc', 'revenant', 'abyssalTitan', 'sporeColossus', 'moltenColossus'] as MonsterKind[]) {
      expect(yieldOf(kind)).toEqual({ monsterHorn: 1 })
    }
  })

  it('hasTrophies reports the table, not the talents', () => {
    expect(hasTrophies('iceBear')).toBe(true) // even at skinning 0 — the carcass stays plunderable
    expect(hasTrophies('goblin')).toBe(false)
  })
})

describe('trophies — resolved at PLUNDER time, not at death', () => {
  /** Kill a bear: the corpse mobsi is created with base loot only. */
  const killBear = (cid = 'corpse-m1') => {
    resetTrophyGuard(cid)
    defineMobsi({ id: cid, kind: 'chest', loot: [{ id: 'meat', count: 2 }] }, true)
    return cid
  }
  const lootIds = (cid: string) => (mobsiState(cid)?.loot ?? []).map((e) => e.id)

  it('an untrained hunter finds only meat', () => {
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    expect(lootIds(cid)).toEqual(['meat'])
  })

  it('THE BUG G2 HAS: learning skinning AFTER the kill still yields the hide', () => {
    const cid = killBear() // corpse is already on the ground, player is untrained
    harvestTrophies(cid, 'iceBear')
    expect(lootIds(cid)).toEqual(['meat']) // searched it, nothing to skin
    setSkill('skinning', 1) // ...then finds a teacher
    harvestTrophies(cid, 'iceBear') // and comes back to the same carcass
    expect(mobsiState(cid)?.loot).toEqual([
      { id: 'meat', count: 2 }, { id: 'skin', count: 3 }, { id: 'fell', count: 1 }
    ])
  })

  it('does not double-add: searching the same carcass twice yields one hide', () => {
    setSkill('skinning', 1)
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    harvestTrophies(cid, 'iceBear')
    harvestTrophies(cid, 'iceBear')
    expect(mobsiState(cid)?.loot).toEqual([
      { id: 'meat', count: 2 }, { id: 'skin', count: 3 }, { id: 'fell', count: 1 }
    ])
  })

  it('a NEW talent tops the carcass up without re-giving the old trophy', () => {
    setSkill('skinning', 1)
    const cid = killBear()
    harvestTrophies(cid, 'thornyBear')
    expect(lootIds(cid)).toEqual(['meat', 'skin', 'fell'])
    setSkill('hornCutting', 1)
    harvestTrophies(cid, 'thornyBear')
    expect(lootIds(cid)).toEqual(['meat', 'skin', 'fell', 'monsterHorn']) // one skin, one fell
  })

  it('already-TAKEN loot stays taken when the carcass is topped up', () => {
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    expect(takeAllLoot(cid)).toBe(1) // the player pockets the meat and walks off
    expect(countOf('meat')).toBe(2)
    setSkill('skinning', 1)
    harvestTrophies(cid, 'iceBear') // returns after learning to skin
    expect(lootIds(cid)).toEqual(['skin', 'fell']) // the meat is NOT resurrected
  })

  it('a fresh kill on a reused corpse id owes its trophies again', () => {
    setSkill('skinning', 1)
    const cid = killBear()
    harvestTrophies(cid, 'warg')
    takeAllLoot(cid)
    expect(lootIds(cid)).toEqual([])
    killBear(cid) // same spawn id, next visit to the floor — a brand new carcass
    harvestTrophies(cid, 'warg')
    expect(lootIds(cid)).toEqual(['meat', 'skin'])
  })

  it('an untrophyable corpse is left exactly as the death roll made it', () => {
    const cid = 'corpse-m9'
    resetTrophyGuard(cid)
    defineMobsi({ id: cid, kind: 'chest', loot: [{ id: 'gold', count: 7 }] }, true)
    setSkill('skinning', 1)
    setSkill('hornCutting', 1)
    harvestTrophies(cid, 'bandit')
    expect(mobsiState(cid)?.loot).toEqual([{ id: 'gold', count: 7 }])
  })
})
