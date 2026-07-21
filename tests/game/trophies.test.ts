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
 * without its bug — G2 resolves trophies at DEATH time, so learning a trophy
 * skill after a kill strands that carcass forever. We resolve at PLUNDER time.
 *
 * Trophy-taking is now split into ONE skill per trophy type (each taught + its
 * own how-to dialog): teethCutting, clawCutting, furCutting, wingCutting,
 * hideSkinning (hide/skin AND scales), hornCutting, hearthCutting (hearth + gem),
 * poisonMilking. A drop appears only when ITS OWN skill is >= 1.
 */

/** A talent sheet with everything at 0 except the named talents. */
const withTalents = (...ids: SkillId[]): Record<SkillId, number> =>
  Object.fromEntries(ids.map((id) => [id, 1])) as Record<SkillId, number>

/** Every trophy-taking skill. */
const TROPHY_SKILLS: SkillId[] = [
  'teethCutting', 'clawCutting', 'furCutting', 'wingCutting',
  'hideSkinning', 'hornCutting', 'hearthCutting', 'poisonMilking'
]
/** The four skills an ordinary pelted beast (bear/wolf) pays out. */
const BEAST_SKILLS: SkillId[] = ['hideSkinning', 'teethCutting', 'clawCutting', 'furCutting']
const learnBeast = (): void => BEAST_SKILLS.forEach((s) => setSkill(s, 1))

const NONE = {} as Record<SkillId, number>
const HUNTER = withTalents(...TROPHY_SKILLS) // a fully-trained trophy hunter

/** Item ids (with counts) a kind yields to the given talents. */
const yieldOf = (kind: MonsterKind, skills = HUNTER): Record<string, number> =>
  Object.fromEntries(trophiesFor(kind, skills).map((d) => [d.item, d.count]))

beforeEach(() => {
  __resetEpicState()
  __resetMobsi()
  __resetTrophies()
  clearInventory()
  for (const s of TROPHY_SKILLS) setSkill(s, 0)
})

describe('trophies — per-trophy talent gating', () => {
  it('an untrained player harvests NOTHING, however skinnable the beast', () => {
    for (const kind of Object.keys(MONSTER_TROPHIES) as MonsterKind[]) {
      expect(trophiesFor(kind, NONE)).toEqual([])
    }
  })

  it('each trophy skill unlocks ONLY its own trophy on the same carcass', () => {
    // thornyBear carries skin, teeth, claw, fur AND a horn
    expect(yieldOf('thornyBear', withTalents('teethCutting'))).toEqual({ ittr_teeth: 4 })
    expect(yieldOf('thornyBear', withTalents('clawCutting'))).toEqual({ ittr_claw: 2 })
    expect(yieldOf('thornyBear', withTalents('furCutting'))).toEqual({ ittr_fur: 1 })
    expect(yieldOf('thornyBear', withTalents('hideSkinning'))).toEqual({ itmi_skin: 3 })
    expect(yieldOf('thornyBear', withTalents('hornCutting'))).toEqual({ ittr_horn: 1 })
  })

  it('the hide/skin skill ALSO takes scales (saurian carries only scales)', () => {
    expect(yieldOf('saurian', withTalents('hideSkinning'))).toMatchObject({ ittr_scale: 2 })
    expect(yieldOf('saurian', withTalents('teethCutting'))).toEqual({ ittr_teeth: 2 }) // its teeth need teethCutting
  })

  it('the hearth skill ALSO cuts the gem out (both from a construct/giant body)', () => {
    expect(yieldOf('abyssalTitan', withTalents('hearthCutting'))).toEqual({ ittr_hearth: 1, itmi_gem: 1 })
    expect(yieldOf('abyssalTitan', withTalents('hornCutting'))).toEqual({ ittr_horn: 1 }) // horn stays on its own skill
  })

  it('a fully-trained hunter gets EVERY trophy on the carcass', () => {
    expect(yieldOf('thornyBear', HUNTER)).toEqual({ itmi_skin: 3, ittr_teeth: 4, ittr_claw: 2, ittr_fur: 1, ittr_horn: 1 })
  })

  it('a skill at 0 gates the drop; any positive tier opens it', () => {
    expect(trophiesFor('warg', NONE)).toEqual([])
    expect(trophiesFor('warg', withTalents('hideSkinning'))).toEqual([{ item: 'itmi_skin', count: 2, talent: 'hideSkinning' }])
  })
})

describe('trophies — per-kind counts (the granularity)', () => {
  it('bears give the fattest pelts, 4 teeth and 2 claws each', () => {
    for (const bear of ['iceBear', 'shadowBear', 'thornyBear'] as MonsterKind[]) {
      expect(yieldOf(bear)).toMatchObject({ itmi_skin: 3, ittr_teeth: 4, ittr_claw: 2, ittr_fur: 1 })
    }
    const furGivers = (Object.keys(MONSTER_TROPHIES) as MonsterKind[])
      .filter((k) => MONSTER_TROPHIES[k]!.some((d) => d.item === 'ittr_fur'))
    // bears + the wolf-type canines + the mire's swamprat all carry fur
    expect(furGivers.sort()).toEqual(
      ['direWolf', 'guardian', 'hellhound', 'iceBear', 'iceWolf', 'shadowBear', 'stalker', 'swamprat', 'thornyBear', 'warg'].sort()
    )
  })

  it('ordinary canines give 2 skin, 2 teeth, 1 claw and 1 fur', () => {
    for (const dog of ['warg', 'iceWolf', 'hellhound', 'stalker'] as MonsterKind[]) {
      expect(yieldOf(dog)).toEqual({ itmi_skin: 2, ittr_teeth: 2, ittr_claw: 1, ittr_fur: 1 })
    }
  })

  it('the cave guardian gives hide, teeth, 2 claws, fur AND its horn', () => {
    expect(yieldOf('guardian')).toEqual({ itmi_skin: 2, ittr_teeth: 2, ittr_claw: 2, ittr_fur: 1, ittr_horn: 1 })
  })

  it('small vermin give teeth and a claw, no fur', () => {
    for (const rat of ['molerat', 'crawler', 'lurker'] as MonsterKind[]) {
      expect(yieldOf(rat)).toEqual({ ittr_teeth: 2, ittr_claw: 1 })
    }
  })

  it('`itmi_leather` is no longer a drop anywhere — it is crafted from skin', () => {
    const items = Object.values(MONSTER_TROPHIES).flat().map((d) => d.item)
    expect(items).not.toContain('itmi_leather')
    expect(items).toContain('itmi_skin')
  })
})

describe('trophies — the four newer categories (wing / scale / hearth / poison)', () => {
  it('dragonfly and harpy are the only wing-bearers today', () => {
    const wingGivers = (Object.keys(MONSTER_TROPHIES) as MonsterKind[])
      .filter((k) => MONSTER_TROPHIES[k]!.some((d) => d.item === 'ittr_wing'))
    expect(wingGivers.sort()).toEqual(['dragonfly', 'harpy'])
    expect(yieldOf('harpy', withTalents('wingCutting'))).toMatchObject({ ittr_wing: 1 })
  })

  it('only the scaled reptiles/dragons carry a scale trophy (saurian 2, hydra/dragon 4)', () => {
    const scaleGivers = (Object.keys(MONSTER_TROPHIES) as MonsterKind[])
      .filter((k) => MONSTER_TROPHIES[k]!.some((d) => d.item === 'ittr_scale'))
    expect(scaleGivers.sort()).toEqual(['dragon', 'hydra', 'saurian'])
    expect(yieldOf('saurian', withTalents('hideSkinning'))).toMatchObject({ ittr_scale: 2 })
    expect(yieldOf('hydra', withTalents('hideSkinning'))).toMatchObject({ ittr_scale: 4 })
    expect(yieldOf('dragon', withTalents('hideSkinning'))).toMatchObject({ ittr_scale: 4 })
  })

  it('constructs and giants always yield exactly one hearth', () => {
    for (const kind of ['iceGolem', 'swampGolem', 'moltenColossus', 'sporeColossus', 'abyssalTitan', 'cyclops', 'ogre', 'fungalMatriarch'] as MonsterKind[]) {
      expect(yieldOf(kind, withTalents('hearthCutting'))).toMatchObject({ ittr_hearth: 1 })
    }
  })

  it('poisonous monsters give a vial; poisonous bosses give four', () => {
    expect(yieldOf('sporeling', withTalents('poisonMilking'))).toEqual({ ittr_poison: 1 })
    expect(yieldOf('dragonfly', withTalents('poisonMilking'))).toEqual({ ittr_poison: 1 })
    expect(yieldOf('sporeColossus', withTalents('poisonMilking'))).toMatchObject({ ittr_poison: 4 })
    expect(yieldOf('fungalMatriarch', withTalents('poisonMilking'))).toMatchObject({ ittr_poison: 4 })
  })
})

describe('trophies — what has no hide (the species===beast bug)', () => {
  // `MONSTER[kind].species === 'beast'` used to imply skinnable, which peeled
  // hide off stone golems. The table is now the only source of truth.
  const HIDELESS: MonsterKind[] = [
    'goblin', 'gnome', // war-band / vermin with no beast trophies
    'iceGolem', 'swampGolem', 'moltenColossus', 'emberWraith', // golems / wraiths
    'wight', // undead
    'myconid', 'sporeling', 'sporeColossus', // fungal
    'dreadKnight', 'bandit', 'marauder', 'abyssalTitan', 'magmaHound'
  ]

  it('yields no skin or fur', () => {
    for (const kind of HIDELESS) {
      const items = Object.keys(yieldOf(kind))
      expect(items).not.toContain('itmi_skin')
      expect(items).not.toContain('ittr_fur')
    }
  })

  it('a goblin, a gnome and the undead are entirely untrophyable (golems now carry a hearth)', () => {
    for (const kind of ['wight', 'goblin', 'gnome', 'bandit'] as MonsterKind[]) {
      expect(trophiesFor(kind, HUNTER)).toEqual([])
      expect(hasTrophies(kind)).toBe(false)
    }
  })

  it('hideless monsters that are HORNED still give their horn', () => {
    for (const kind of ['orc', 'revenant'] as MonsterKind[]) {
      expect(yieldOf(kind)).toEqual({ ittr_horn: 1 })
    }
  })

  it('the deep colossi yield a GEM alongside their horn and hearth (the goldsmith\'s stone)', () => {
    // abyssalTitan / moltenColossus each carry a single gem, cut free with the
    // same hearthCutting that takes their hearth (data/trophies.ts). sporeColossus
    // is also a poisonous boss, so it carries an extra 4 poison vials.
    for (const kind of ['abyssalTitan', 'moltenColossus'] as MonsterKind[]) {
      expect(yieldOf(kind)).toEqual({ ittr_horn: 1, ittr_hearth: 1, itmi_gem: 1 })
    }
    expect(yieldOf('sporeColossus')).toEqual({ ittr_horn: 1, ittr_hearth: 1, itmi_gem: 1, ittr_poison: 4 })
  })

  it('hasTrophies reports the table, not the talents', () => {
    expect(hasTrophies('iceBear')).toBe(true) // even at skill 0 — the carcass stays plunderable
    expect(hasTrophies('goblin')).toBe(false)
  })
})

describe('trophies — resolved at PLUNDER time, not at death', () => {
  /** Kill a bear: the corpse mobsi is created with base loot only. */
  const killBear = (cid = 'corpse-m1') => {
    resetTrophyGuard(cid)
    defineMobsi({ id: cid, kind: 'chest', loot: [{ id: 'itfo_meat', count: 2 }] }, true)
    return cid
  }
  const lootIds = (cid: string) => (mobsiState(cid)?.loot ?? []).map((e) => e.id)

  it('an untrained hunter finds only meat', () => {
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    expect(lootIds(cid)).toEqual(['itfo_meat'])
  })

  it('THE BUG G2 HAS: learning to skin AFTER the kill still yields the hide', () => {
    const cid = killBear() // corpse is already on the ground, player is untrained
    harvestTrophies(cid, 'iceBear')
    expect(lootIds(cid)).toEqual(['itfo_meat']) // searched it, nothing to skin
    learnBeast() // ...then finds a teacher
    harvestTrophies(cid, 'iceBear') // and comes back to the same carcass
    expect(mobsiState(cid)?.loot).toEqual([
      { id: 'itfo_meat', count: 2 }, { id: 'itmi_skin', count: 3 }, { id: 'ittr_teeth', count: 4 },
      { id: 'ittr_claw', count: 2 }, { id: 'ittr_fur', count: 1 }
    ])
  })

  it('does not double-add: searching the same carcass twice yields one hide', () => {
    learnBeast()
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    harvestTrophies(cid, 'iceBear')
    harvestTrophies(cid, 'iceBear')
    expect(mobsiState(cid)?.loot).toEqual([
      { id: 'itfo_meat', count: 2 }, { id: 'itmi_skin', count: 3 }, { id: 'ittr_teeth', count: 4 },
      { id: 'ittr_claw', count: 2 }, { id: 'ittr_fur', count: 1 }
    ])
  })

  it('a NEW talent tops the carcass up without re-giving the old trophy', () => {
    learnBeast()
    const cid = killBear()
    harvestTrophies(cid, 'thornyBear')
    expect(lootIds(cid)).toEqual(['itfo_meat', 'itmi_skin', 'ittr_teeth', 'ittr_claw', 'ittr_fur'])
    setSkill('hornCutting', 1) // later learns to cut horns too
    harvestTrophies(cid, 'thornyBear')
    expect(lootIds(cid)).toEqual(['itfo_meat', 'itmi_skin', 'ittr_teeth', 'ittr_claw', 'ittr_fur', 'ittr_horn']) // one of each, not re-given
  })

  it('already-TAKEN loot stays taken when the carcass is topped up', () => {
    const cid = killBear()
    harvestTrophies(cid, 'iceBear')
    expect(takeAllLoot(cid)).toBe(1) // the player pockets the meat and walks off
    expect(countOf('itfo_meat')).toBe(2)
    learnBeast()
    harvestTrophies(cid, 'iceBear') // returns after learning to skin
    expect(lootIds(cid)).toEqual(['itmi_skin', 'ittr_teeth', 'ittr_claw', 'ittr_fur']) // the meat is NOT resurrected
  })

  it('a fresh kill on a reused corpse id owes its trophies again', () => {
    learnBeast()
    const cid = killBear()
    harvestTrophies(cid, 'warg')
    takeAllLoot(cid)
    expect(lootIds(cid)).toEqual([])
    killBear(cid) // same spawn id, next visit to the floor — a brand new carcass
    harvestTrophies(cid, 'warg')
    expect(lootIds(cid)).toEqual(['itfo_meat', 'itmi_skin', 'ittr_teeth', 'ittr_claw', 'ittr_fur'])
  })

  it('an untrophyable corpse is left exactly as the death roll made it', () => {
    const cid = 'corpse-m9'
    resetTrophyGuard(cid)
    defineMobsi({ id: cid, kind: 'chest', loot: [{ id: 'itmi_gold', count: 7 }] }, true)
    for (const s of TROPHY_SKILLS) setSkill(s, 1)
    harvestTrophies(cid, 'bandit')
    expect(mobsiState(cid)?.loot).toEqual([{ id: 'itmi_gold', count: 7 }])
  })
})
