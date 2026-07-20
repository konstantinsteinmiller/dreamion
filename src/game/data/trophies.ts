import type { MonsterKind } from '@/dream/dungeonWorld'
import { playerStats, type SkillId } from '@/game/stats'
import { defineMobsi, mobsiState } from '@/game/systems/mobsi'

/**
 * MONSTER TROPHIES — what a hunter can harvest from a carcass.
 *
 * Modelled on Gothic 2's `B_GiveDeathInv.d`, which keys trophies off the
 * monster's species tag (`AIV_MM_REAL_ID`) and gates each trophy TYPE behind its
 * own talent (`PLAYER_TALENT_TAKEANIMALTROPHY[TROPHY_Fur]`, …). One Shadowbeast
 * there feeds four separate talents (teeth + claws + fur + horn). We keep that
 * granularity but invert the layout: instead of a two-level `if` nest, one table
 * keyed by `MonsterKind`.
 *
 * ── ADDING A TROPHY IS A ONE-LINE EDIT ──────────────────────────────────────
 * Find the monster's kind below (or add the key — the table is `Partial`, an
 * absent kind simply yields nothing) and drop a `{ item, count, talent }` in:
 *
 *     warg: [{ item: 'skin', count: 2, talent: 'skinning' }],
 *     //                          ^^ 3 for a fatter pelt   ^^ any SkillId
 *
 * `item` is any id from `@/game/data/items`; `count` is the stack size that
 * lands in the corpse; `talent` must be >= 1 on the player for the drop to
 * appear at all. A kind may list as many drops as you like, each with its own
 * talent — that is how e.g. the Thorny Bear pays out hide (skinning) AND a horn
 * (hornCutting) from the same carcass.
 *
 * ── WHICH MONSTERS HAVE HIDE ────────────────────────────────────────────────
 * Only creatures that genuinely wear skin or fur. This table is deliberately
 * the ONLY source of truth for skinnability: it replaces the old inference from
 * `MONSTER[kind].species === 'beast'` in DungeonScene, which was wrong — that
 * bucket is the AI/sprite selector and also contains golems, wraiths, undead,
 * fungal horrors and the Abyssal Titan, so a skinning player used to peel hide
 * off a stone golem.
 *
 * Excluded on purpose (no hide/fur): goblin, orc, harpy, gnome, dragonfly, all
 * golems (ice/swamp/molten), ember wraiths, undead (wight/revenant), the fungal
 * line (sporeling/myconid/sporeColossus), dreadKnight, the human raiders
 * (bandit/marauder) and the abyssalTitan. `magmaHound` is excluded too — unlike
 * its hellhound cousin it is a thing of molten rock, not a pelted animal.
 * Horned monsters still yield `monsterHorn` even when they have no hide.
 *
 * ── WHEN THIS IS EVALUATED ──────────────────────────────────────────────────
 * At LOOT time, not death time. Gothic 2 calls `B_GiveDeathInv` from
 * `ZS_Dead.d`, i.e. the instant the monster dies, so learning a trophy talent
 * afterwards leaves every corpse already on the ground permanently barren (G2
 * papers over this with a hack that retro-fills dragon corpses at learn time).
 * `DungeonScene.vue` instead resolves this table when the player plunders, so
 * learning skinning late still pays off on old kills.
 */

export interface TrophyDrop {
  /** Item id from `@/game/data/items` (e.g. `skin`, `fell`, `monsterHorn`). */
  item: string
  /** How many land in the corpse. */
  count: number
  /** Talent that must be >= 1 for this drop to appear. */
  talent: SkillId
}

/** Per-monster trophy table — add entries here to give a monster new trophies. */
export const MONSTER_TROPHIES: Partial<Record<MonsterKind, TrophyDrop[]>> = {
  // ── small vermin: a scrap of hide ──
  crawler: [{ item: 'skin', count: 1, talent: 'skinning' }],
  lurker: [{ item: 'skin', count: 1, talent: 'skinning' }],
  molerat: [{ item: 'skin', count: 1, talent: 'skinning' }],
  swamprat: [{ item: 'skin', count: 1, talent: 'skinning' }],
  // ── canines: a decent pelt ──
  warg: [{ item: 'skin', count: 2, talent: 'skinning' }],
  stalker: [{ item: 'skin', count: 2, talent: 'skinning' }],
  hellhound: [{ item: 'skin', count: 2, talent: 'skinning' }],
  iceWolf: [{ item: 'skin', count: 2, talent: 'skinning' }],
  direWolf: [{ item: 'skin', count: 3, talent: 'skinning' }], // bigger wolf, bigger pelt
  // ── big hided brutes ──
  guardian: [ // the cave guardian — thick plated hide AND a horn
    { item: 'skin', count: 2, talent: 'skinning' },
    { item: 'monsterHorn', count: 1, talent: 'hornCutting' }
  ],
  ogre: [
    { item: 'skin', count: 2, talent: 'skinning' },
    { item: 'monsterHorn', count: 1, talent: 'hornCutting' }
  ],
  // ── bears: the richest pelts in the game, and the only source of `fell` ──
  iceBear: [
    { item: 'skin', count: 3, talent: 'skinning' },
    { item: 'fell', count: 1, talent: 'skinning' }
  ],
  shadowBear: [
    { item: 'skin', count: 3, talent: 'skinning' },
    { item: 'fell', count: 1, talent: 'skinning' }
  ],
  thornyBear: [
    { item: 'skin', count: 3, talent: 'skinning' },
    { item: 'fell', count: 1, talent: 'skinning' },
    { item: 'monsterHorn', count: 1, talent: 'hornCutting' }
  ],
  // ── no hide, but horned: the horn only ──
  orc: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  orcScout: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  orcShaman: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  revenant: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  abyssalTitan: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  sporeColossus: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  moltenColossus: [{ item: 'monsterHorn', count: 1, talent: 'hornCutting' }],
  // the Cyclops wears real (giant) hide AND cracked tusks worth cutting
  cyclops: [
    { item: 'skin', count: 4, talent: 'skinning' },
    { item: 'monsterHorn', count: 2, talent: 'hornCutting' }
  ]
}

/** The trophies `kind` yields to a hunter with these talents (empty if none). */
export const trophiesFor = (kind: MonsterKind, skills: Record<SkillId, number>): TrophyDrop[] =>
  (MONSTER_TROPHIES[kind] ?? []).filter((d) => (skills[d.talent] ?? 0) > 0)

/** Whether `kind` has ANY harvestable trophy at all, talents aside. The scene
 *  uses this to keep a skinnable carcass plunderable even when its base loot
 *  came out empty. */
export const hasTrophies = (kind: MonsterKind): boolean => (MONSTER_TROPHIES[kind]?.length ?? 0) > 0

/** Trophy item ids already harvested per corpse — Gothic 2's `AIV_DeathInvGiven`
 *  guard, but tracked per ITEM rather than per corpse, so a hunter who plunders
 *  a bear and only THEN learns hornCutting still gets the horn on the next
 *  search, and never a second hide. */
const harvested = new Map<string, Set<string>>()

/** Forget what `corpseId` has already given up — call when the carcass is
 *  (re)created, since corpse ids are reused across kills. */
export const resetTrophyGuard = (corpseId: string): void => {
  harvested.delete(corpseId)
}

/**
 * Harvest `kind`'s trophies into the corpse's loot, each trophy exactly once.
 *
 * Called when the player PLUNDERS, never when the monster dies. Gothic 2 calls
 * its equivalent from `ZS_Dead.d` at the moment of death, which permanently
 * strands every carcass killed before the talent was learned; we resolve
 * against the talents the player holds right now instead.
 *
 * Tops the corpse up through the public mobsi API: whatever loot is LEFT is
 * carried over (so already-taken items stay taken) and re-materialized together
 * with the newly unlocked trophies.
 */
export const harvestTrophies = (corpseId: string, kind: MonsterKind): void => {
  const given = harvested.get(corpseId) ?? new Set<string>()
  const fresh = trophiesFor(kind, playerStats.value.skills).filter((d) => !given.has(d.item))
  if (fresh.length === 0) return
  const loot = [...(mobsiState(corpseId)?.loot ?? []), ...fresh.map((d) => ({ id: d.item, count: d.count }))]
  defineMobsi({ id: corpseId, kind: 'chest', loot }, true)
  for (const d of fresh) given.add(d.item)
  harvested.set(corpseId, given)
}

/** Test helper — drop every corpse's harvest guard. */
export const __resetTrophies = (): void => {
  harvested.clear()
}
