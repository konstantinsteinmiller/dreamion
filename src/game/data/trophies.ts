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
 * ── THE EIGHT TROPHY CATEGORIES (ittr_ items, data/items.ts) ────────────────
 * `ittr_teeth`, `ittr_claw`, `ittr_fur`, `ittr_horn`, `ittr_wing`, `ittr_scale`,
 * `ittr_hearth`, `ittr_poison` — one item per CATEGORY, not one per species: a
 * wolf's fur and a bear's fur are the same `ittr_fur` stack, just different
 * COUNTS per kill. `itmi_skin` (tanning-chain hide) and `itmi_gem` (jeweller's
 * stone) stay separate, older systems — see items.ts's id-prefix scheme.
 *
 * ── ADDING A TROPHY IS A ONE-LINE EDIT ──────────────────────────────────────
 * Find the monster's kind below (or add the key — the table is `Partial`, an
 * absent kind simply yields nothing) and drop a `{ item, count, talent }` in,
 * or use the small helpers declared just above the table:
 *
 *     warg: [skin(2), teeth(2), claw(1), fur],
 *
 * `item` is any id from `@/game/data/items`; `count` is the stack size that
 * lands in the corpse; `talent` must be >= 1 on the player for the drop to
 * appear at all. A kind may list as many drops as you like, each with its own
 * talent — that is how e.g. a Thorny Bear pays out teeth + claws + fur AND a
 * horn from the same carcass.
 *
 * ── TALENT SPLIT ─────────────────────────────────────────────────────────────
 * `skinning`    — teeth, claws, fur, wings, scales, and the tanning-chain `skin`.
 * `hornCutting` — horns, hearths (a construct/giant's magic core) and poison
 *                 (milking a venom sac is precision work, same steady hand).
 *
 * ── COUNT CONVENTIONS ────────────────────────────────────────────────────────
 * teeth  — 2 for an ordinary predator, 4 for a "chunky"/big one (direWolf, ogre,
 *          the bear line).
 * claws  — 1 for wolf-type predators, 2 for bears/ogre/the cave guardian.
 * fur    — always 1 (a pelt is a pelt; rarity is priced into the item, not the
 *          count). `magmaHound` is excluded — it is molten rock, not a pelted
 *          animal, unlike its `hellhound` cousin (hellfire over a real body).
 * horn   — 1, except the Cyclops (2, matching its two cracked tusks).
 * wing   — 1 (dragonfly, harpy — the game's only flying beasts today).
 * scale  — the scaled reptiles: 2 for the Marsh Saurian, 4 for the scaled
 *          BOSSES (the Hydra and the Dragon). `ittr_scale` was reserved for
 *          exactly these the day an alligator-type / dragon was added.
 * hearth — 1, for every construct/giant-class monster: the golems, the boss
 *          colossi, the Abyssal Titan, the Cyclops, Ogre (named explicitly
 *          despite its more modest HP), and the set-piece bosses (Slime King's
 *          pulsing core, the Hydra, the Dragon's furnace-heart).
 * poison — 1 for an ordinary poisonous monster, 4 for a poisonous BOSS
 *          (sporeColossus, fungalMatriarch).
 *
 * ── WHICH MONSTERS HAVE HIDE ────────────────────────────────────────────────
 * Only creatures that genuinely wear skin or fur. This table is deliberately
 * the ONLY source of truth for skinnability: it replaces the old inference from
 * `MONSTER[kind].species === 'beast'` in DungeonScene, which was wrong — that
 * bucket is the AI/sprite selector and also contains golems, wraiths, undead,
 * fungal horrors and the Abyssal Titan, so a skinning player used to peel hide
 * off a stone golem.
 *
 * Excluded on purpose (no physical trophies at all): the human raiders
 * (bandit/marauder), dreadKnight, wight, emberWraith — undead/ghostly or fully
 * armored humans, nothing to harvest. gnome/goblin/goblinWarrior/goblinElite —
 * humanoid war-band, no beast trophies (see orc/orcScout/orcShaman for the one
 * thing that family DOES carry: a horn).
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
  /** Item id from `@/game/data/items` (e.g. `itmi_skin`, `ittr_fur`, `ittr_horn`). */
  item: string
  /** How many land in the corpse. */
  count: number
  /** Talent that must be >= 1 for this drop to appear. */
  talent: SkillId
}

// Each trophy type now gates on its OWN per-trophy skill (split out of the old
// `skinning`/`hornCutting`). The hide/skin skill also covers scales; the hearth
// skill also covers the rare gem (both are cut from the same construct/giant body).
const skin = (count: number): TrophyDrop => ({ item: 'itmi_skin', count, talent: 'hideSkinning' })
const teeth = (count: 2 | 4): TrophyDrop => ({ item: 'ittr_teeth', count, talent: 'teethCutting' })
const claw = (count: 1 | 2): TrophyDrop => ({ item: 'ittr_claw', count, talent: 'clawCutting' })
const fur: TrophyDrop = { item: 'ittr_fur', count: 1, talent: 'furCutting' }
const horn = (count: 1 | 2 = 1): TrophyDrop => ({ item: 'ittr_horn', count, talent: 'hornCutting' })
const wing: TrophyDrop = { item: 'ittr_wing', count: 1, talent: 'wingCutting' }
const scale = (count: number): TrophyDrop => ({ item: 'ittr_scale', count, talent: 'hideSkinning' })
const hearth: TrophyDrop = { item: 'ittr_hearth', count: 1, talent: 'hearthCutting' }
const poison = (count: 1 | 4 = 1): TrophyDrop => ({ item: 'ittr_poison', count, talent: 'poisonMilking' })
const gem: TrophyDrop = { item: 'itmi_gem', count: 1, talent: 'hearthCutting' }

/** Per-monster trophy table — add entries here to give a monster new trophies. */
export const MONSTER_TROPHIES: Partial<Record<MonsterKind, TrophyDrop[]>> = {
  // ── small vermin: teeth + claw, no fur ──
  crawler: [teeth(2), claw(1)],
  lurker: [teeth(2), claw(1)],
  molerat: [teeth(2), claw(1)],
  // ── the rotting mire's rat: teeth + claw + a thin pelt, AND poisonous ──
  swamprat: [teeth(2), claw(1), fur, poison()],
  // ── canines: teeth + claw + a decent pelt ──
  warg: [skin(2), teeth(2), claw(1), fur],
  stalker: [skin(2), teeth(2), claw(1), fur], // the forest stalker
  hellhound: [skin(2), teeth(2), claw(1), fur],
  iceWolf: [skin(2), teeth(2), claw(1), fur],
  direWolf: [skin(3), teeth(4), claw(1), fur], // bigger wolf: chunky teeth, bigger pelt
  // magmaHound: teeth + claw only — molten rock, not a pelted animal (unlike hellhound)
  magmaHound: [teeth(2), claw(1)],
  // ── big hided brutes ──
  guardian: [ // the cave guardian — thick plated hide, claws AND a horn
    skin(2), teeth(2), claw(2), fur, horn()
  ],
  ogre: [ // "chunky/big": 4 teeth, 2 claws, a horn AND a hearth (named explicitly)
    skin(2), teeth(4), claw(2), horn(), hearth
  ],
  // ── bears: the richest pelts in the game ──
  iceBear: [skin(3), teeth(4), claw(2), fur],
  shadowBear: [skin(3), teeth(4), claw(2), fur],
  thornyBear: [skin(3), teeth(4), claw(2), fur, horn()],
  // ── flyers: wings ──
  dragonfly: [wing, poison()], // the poison-bolt skirmisher
  harpy: [wing, claw(1)], // talons, not paws
  // ── no hide, but horned: the horn only ──
  orc: [horn()],
  orcScout: [horn()],
  orcShaman: [horn()],
  revenant: [horn()],
  // ── the fungal line: every spore-touched thing is poisonous ──
  sporeling: [poison()],
  myconid: [poison()],
  sporeCrawler: [poison()],
  sporeBat: [poison()],
  gasbagFungus: [poison()],
  myconiteKnight: [poison()], // fungus-fused knight — armored, no teeth/claw/fur
  fungalMatriarch: [poison(4), hearth], // floor-11 boss: 4 vials + a hearth (gigantic)
  // ── constructs & giants: always exactly 1 hearth. The deep's GREATEST bodies
  //    also carry a GEM (the goldsmith's raw stone) — gated to only these rare,
  //    deep-floor monsters (and one per body), so a gem stays genuinely scarce. ──
  iceGolem: [hearth],
  swampGolem: [hearth],
  abyssalTitan: [horn(), hearth, gem],
  sporeColossus: [horn(), hearth, gem, poison(4)], // spore-born colossus: also a poisonous boss
  moltenColossus: [horn(), hearth, gem],
  // the Cyclops wears real (giant) hide, cracked tusks worth cutting, a gem
  // lodged in its brow, AND a hearth (named explicitly among the giants)
  cyclops: [skin(4), horn(2), gem, hearth],
  // ── the mire's armored reptile: bony scutes, teeth, a claw AND a venom sac ──
  saurian: [scale(2), teeth(2), claw(1), poison()],
  // ── set-piece bosses ──
  // Slime King: no hide/bone — just its glowing core (a hearth) and the treasure
  // it swallowed (a gem)
  slimeKing: [hearth, gem],
  // Bog Hydra: sheets of serpent scale, four vials of its potent venom, a hearth
  hydra: [scale(4), poison(4), hearth],
  // the Dragon — the richest carcass in the deep: scales, both horns, a
  // furnace-heart hearth AND a gem
  dragon: [scale(4), horn(2), hearth, gem]
  // (the skeleton trio yields nothing — bare bone fits no trophy category, same
  //  as the wight/emberWraith undead)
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
