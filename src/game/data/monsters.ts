import type { MonsterKind } from '@/dream/dungeonWorld'
import type { DamageType } from '@/game/defs/ItemDef'
import { TACTICS } from '@/game/ai/fightManager'
import { CYCLOPS_W, CYCLOPS_H } from '@/dream/cyclopsRig'

/**
 * THE BESTIARY DATA — every monster kind's stats, sprite config and derived
 * classification sets. Extracted from `DungeonScene.vue` so non-scene consumers
 * (the `/beastiary` arena board, tests, balance tooling) read the same single
 * source of truth the dungeon fights with.
 */

export const BEAST_KINDS = new Set<MonsterKind>(['crawler', 'lurker', 'guardian', 'warg', 'ogre', 'stalker', 'wight', 'revenant', 'hellhound', 'abyssalTitan', 'sporeling', 'myconid', 'sporeColossus', 'magmaHound', 'emberWraith', 'moltenColossus', 'iceWolf', 'iceBear', 'iceGolem', 'goblin', 'gnome', 'molerat', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swamprat', 'harpy', 'swampGolem', 'cyclops', 'direWolf', 'goblinWarrior', 'goblinElite', 'orcScout', 'orcShaman', 'sporeCrawler', 'sporeBat', 'gasbagFungus', 'myconiteKnight', 'fungalMatriarch', 'skeleton', 'skeletonMage', 'skeletonWolf', 'saurian', 'hydra', 'dragon', 'slimeKing'])
export const BIG_BEASTS = new Set<MonsterKind>(['ogre', 'guardian', 'revenant', 'abyssalTitan', 'myconid', 'sporeColossus', 'emberWraith', 'moltenColossus', 'iceBear', 'iceGolem', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swampGolem', 'cyclops', 'orcScout', 'orcShaman', 'myconiteKnight', 'fungalMatriarch', 'saurian', 'slimeKing', 'hydra', 'dragon'])
// (which monsters yield a horn now lives in the MONSTER_TROPHIES table)
export const BOSS_KINDS = new Set<MonsterKind>(['abyssalTitan', 'sporeColossus', 'moltenColossus', 'iceGolem', 'cyclops', 'fungalMatriarch', 'slimeKing', 'hydra', 'dragon'])
// heavy predators that ALWAYS lunge (leap into a +50% heavy hit) the moment they
// are in range while approaching — not only to punish kiting (see fightManager)
export const LUNGERS = new Set<MonsterKind>(['thornyBear', 'shadowBear', 'warg', 'direWolf', 'hellhound'])
// HUMANOID enemies are the ONLY monsters that own a purse + provisions: they carry
// gold, 1–2 food items and an occasional weak potion. Beasts carry nothing but meat
// + harvestable trophies. Orcs/goblins/gnomes count as humanoid; only TRUE humans
// (species 'human' — bandits/marauders/dread knights) ever carry a lockpick.
export const HUMANOID_KINDS = new Set<MonsterKind>(['bandit', 'marauder', 'dreadKnight', 'orc', 'goblin', 'gnome', 'goblinWarrior', 'goblinElite', 'orcScout', 'orcShaman', 'myconiteKnight'])

/**
 * MONSTER FAMILY — drives DEFENSIVE resistance (independent of `species`,
 * which only picks the sprite/loot fallback). Matches the 4-damage-type
 * schema in `defs/ItemDef.ts`:
 *   • beast     — hide, no armor: falls to blades fastest, arrows go in easy.
 *   • humanoid  — wears real armor: turns blades best, so-so vs blunt/pierce.
 *   • undead    — no vital organs: blades/arrows barely register; blunt still
 *     shatters bone, and old grave-magic offers a little ward.
 *   • construct — stone/ice/fungal-mass giants: shrugs off blades/arrows
 *     almost entirely; only a hammer or real magic hurts it.
 * `RESIST_WEIGHT[family][type]` × the monster's own LEVEL gives its flat
 * resist for that type (rounded) — see `resistFor` below.
 */
export type MonsterFamily = 'beast' | 'humanoid' | 'undead' | 'construct'
export const RESIST_WEIGHT: Record<MonsterFamily, Record<DamageType, number>> = {
  beast: { blunt: 0.3, strike: 0.5, pierce: 0.2, magic: 0 },
  humanoid: { blunt: 0.4, strike: 0.7, pierce: 0.5, magic: 0 },
  undead: { blunt: 0.2, strike: 0.9, pierce: 0.9, magic: 0.3 },
  construct: { blunt: 0.2, strike: 1.1, pierce: 1.1, magic: 0.6 }
}
export const resistFor = (family: MonsterFamily, level: number): Record<DamageType, number> => {
  const w = RESIST_WEIGHT[family]
  return { blunt: Math.round(w.blunt * level), strike: Math.round(w.strike * level), pierce: Math.round(w.pierce * level), magic: Math.round(w.magic * level) }
}

export interface MonsterDef {
  hp: number
  dmg: number
  /** Monster LEVEL — the single "how strong is this" number: drives kill XP
   *  (`10 × level`, see `applyMonsterVisual`) and, via `resistFor`, its
   *  defenses. Roughly `floor × 1.4` for a floor's regular fodder; a boss
   *  runs well ahead of its own floor's fodder level. */
  level: number
  species: 'wolf' | 'beast' | 'human'
  /** Defensive family (see `MonsterFamily` above) — independent of `species`. */
  family: MonsterFamily
  /** The damage type THIS monster's own attacks deal — resolved against the
   *  PLAYER's `totalResist` in `damagePlayer` (chargeMonster/tickHarpies/
   *  tickCyclops/etc. all pass it through). */
  dmgType: DamageType
  tactic: keyof typeof TACTICS
  nameKey: string
}

/**
 * Every monster kind's stats, rebalanced around a level curve built for a much
 * longer floor run (the game targets ~100 floors; floors 1-10 are the first
 * slice of it):
 *
 *   hpForLevel(L)  = 11 + 9.3·L   (a floor-10 "regular" monster, level ≈14, → ~150 hp)
 *   dmgForLevel(L) = 2 + 1.5·L
 *
 * with a per-role multiplier (weak/standard/tough/elite/ranged/boss) applied
 * on top and hand-rounded. A BOSS runs several levels ahead of its own
 * floor's fodder (not just a bigger multiplier) so it reads as a real step
 * up rather than a reskinned regular. This fixed the floor-5 Abyssal Titan
 * (620→~330 hp) and floor-10 Cyclops (1500→500 hp) spikes the old flat table
 * had — see `monsterBalance.md` for the full worked table.
 *
 * `resist` fields are omitted here and computed once below via `resistFor`
 * (family × level) rather than hand-duplicated per kind.
 */
export const MONSTER_BASE: Record<MonsterKind, MonsterDef> = {
  // ── floor 1 — weak cave beasts (headline level ≈2-3) ──
  crawler: { hp: 15, dmg: 3, level: 1, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monCrawler' },
  molerat: { hp: 15, dmg: 3, level: 1, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monMolerat' },
  gnome: { hp: 15, dmg: 3, level: 1, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monGnome' },
  lurker: { hp: 30, dmg: 5, level: 2, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monLurker' },
  goblin: { hp: 41, dmg: 8, level: 2, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblin' },
  guardian: { hp: 55, dmg: 8, level: 3, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monGuardian' },
  goblinWarrior: { hp: 55, dmg: 9, level: 3, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblinWarrior' },
  // ── floor 2 — mountain (headline level ≈3-4) ──
  warg: { hp: 39, dmg: 7, level: 3, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monWarg' },
  ogre: { hp: 67, dmg: 9, level: 4, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monOgre' },
  // ── floor 3 — forest, smarter (headline level ≈4-6) ──
  stalker: { hp: 48, dmg: 8, level: 4, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monStalker' },
  bandit: { hp: 48, dmg: 8, level: 4, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'fighter', nameKey: 'monBandit' },
  // ranged now (was melee) — a ~10 m poison-bolt skirmisher, see tickDragonflies
  dragonfly: { hp: 41, dmg: 10, level: 4, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monDragonfly' },
  marauder: { hp: 67, dmg: 13, level: 5, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'master', nameKey: 'monMarauder' },
  thornyBear: { hp: 81, dmg: 12, level: 5, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monThornyBear' },
  goblinElite: { hp: 77, dmg: 14, level: 6, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblinElite' },
  // ── floor 4 — crypt undead (headline level ≈6-7) ──
  wight: { hp: 94, dmg: 13, level: 6, species: 'beast', family: 'undead', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monWight' },
  revenant: { hp: 106, dmg: 15, level: 7, species: 'beast', family: 'undead', dmgType: 'pierce', tactic: 'fighter', nameKey: 'monRevenant' },
  // ── floor 5 — the abyss + its BOSS (headline level ≈7-8, boss 13) ──
  hellhound: { hp: 106, dmg: 14, level: 7, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monHellhound' },
  dreadKnight: { hp: 98, dmg: 18, level: 8, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'master', nameKey: 'monDreadKnight' },
  shadowBear: { hp: 120, dmg: 16, level: 8, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'master', nameKey: 'monShadowBear' },
  abyssalTitan: { hp: 330, dmg: 35, level: 13, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monAbyssalTitan' },
  // ── floor 6 — the Mycelium Deeps + its spore BOSS (headline level ≈8-9, boss 14) ──
  sporeling: { hp: 85, dmg: 14, level: 8, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monSporeling' },
  myconid: { hp: 133, dmg: 18, level: 9, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'fighter', nameKey: 'monMyconid' },
  sporeColossus: { hp: 353, dmg: 37, level: 14, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monSporeColossus' },
  // ── floor 7 — the Caldera + its molten BOSS (headline level ≈10-11, boss 16) ──
  magmaHound: { hp: 104, dmg: 17, level: 10, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monMagmaHound' },
  orcScout: { hp: 104, dmg: 17, level: 10, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monOrcScout' },
  emberWraith: { hp: 158, dmg: 22, level: 11, species: 'beast', family: 'undead', dmgType: 'magic', tactic: 'master', nameKey: 'monEmberWraith' },
  orcShaman: { hp: 96, dmg: 20, level: 11, species: 'beast', family: 'humanoid', dmgType: 'magic', tactic: 'wolf', nameKey: 'monOrcShaman' },
  moltenColossus: { hp: 400, dmg: 42, level: 16, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monMoltenColossus' },
  // ── floor 8 — the Frozen Waste + its Ice Golem BOSS (headline level ≈11-12, boss 17) ──
  iceWolf: { hp: 113, dmg: 19, level: 11, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monIceWolf' },
  iceBear: { hp: 172, dmg: 23, level: 12, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monIceBear' },
  iceGolem: { hp: 423, dmg: 45, level: 17, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monIceGolem' },
  // ── new bestiary — orc/thornyBear/shadowBear ALSO reused on floor 10 as-is
  //    (deliberate: not every spawn on a floor needs to be at its peak level —
  //    familiar weaker foes mixed with the new ones read as natural pacing) ──
  orc: { hp: 198, dmg: 26, level: 14, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'fighter', nameKey: 'monOrc' },
  // a bigger, darker warg — the game's first "same sprite, higher stats"
  // reuse (see MonsterKind's comment): no new art, just size + tint + a
  // proper floor-10 level.
  direWolf: { hp: 141, dmg: 23, level: 14, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monDireWolf' },
  // ── floor 9 — the rotting mire (headline level ≈13, "boss" is construct-tier) ──
  swamprat: { hp: 132, dmg: 22, level: 13, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSwamprat' },
  harpy: { hp: 112, dmg: 24, level: 13, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monHarpy' }, // ranged — shoots bio-arcane bolts
  swampGolem: { hp: 270, dmg: 30, level: 15, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monSwampGolem' },
  // ── floor 10 — the Cyclops Highlands BOSS (bespoke AI in tickCyclops: AOE club
  //    slam up close, predicted boulder tosses at range, throw-RAGE when kited) ──
  cyclops: { hp: 500, dmg: 50, level: 20, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monCyclops' },
  // ── floor 11 — the Hollow Bloom + its Matriarch BOSS (headline level ≈15-17, boss 22) ──
  sporeCrawler: { hp: 118, dmg: 20, level: 15, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSporeCrawler' },
  sporeBat: { hp: 108, dmg: 19, level: 15, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'flanker', nameKey: 'monSporeBat' },
  // stationary spore-cloud lobber — never melee-charges, see tickGasbagFungus
  gasbagFungus: { hp: 150, dmg: 24, level: 16, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monGasbagFungus' },
  myconiteKnight: { hp: 210, dmg: 30, level: 17, species: 'beast', family: 'humanoid', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monMyconiteKnight' },
  fungalMatriarch: { hp: 560, dmg: 56, level: 22, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monFungalMatriarch' },
  // ── undead crypt trio (crypt floors 4-5): a sword-and-board risen warrior, a
  //    staff-caster necromancer, and a bony wolf skirmisher ──
  skeleton: { hp: 90, dmg: 13, level: 6, species: 'beast', family: 'undead', dmgType: 'strike', tactic: 'fighter', nameKey: 'monSkeleton' },
  skeletonWolf: { hp: 85, dmg: 13, level: 6, species: 'wolf', family: 'undead', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSkeletonWolf' },
  skeletonMage: { hp: 80, dmg: 16, level: 7, species: 'beast', family: 'undead', dmgType: 'magic', tactic: 'wolf', nameKey: 'monSkeletonMage' },
  // ── the mire's armored reptile (floor 9): a battering-ram gator, scaled + venomous ──
  saurian: { hp: 135, dmg: 23, level: 13, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'fighter', nameKey: 'monSaurian' },
  // ── SET-PIECE BOSSES — run well ahead of their floor's fodder (per monsterBalance.md).
  //    The Dragon is the game's new apex (past the Matriarch's 560/level-22). ──
  slimeKing: { hp: 360, dmg: 34, level: 14, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monSlimeKing' },
  hydra: { hp: 460, dmg: 46, level: 18, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monHydra' },
  dragon: { hp: 640, dmg: 62, level: 24, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monDragon' }
}
/** The bestiary consumers actually read: `MONSTER_BASE` + each kind's derived
 *  `resist` (family × level, see `resistFor`) folded in once here. */
export const MONSTER: Record<MonsterKind, MonsterDef & { resist: Record<DamageType, number> }> =
  Object.fromEntries(
    (Object.entries(MONSTER_BASE) as Array<[MonsterKind, MonsterDef]>).map(([k, d]) => [k, { ...d, resist: resistFor(d.family, d.level) }])
  ) as Record<MonsterKind, MonsterDef & { resist: Record<DamageType, number> }>
/** Per-kind sprite override (dedicated art) — falls back to the species sprite.
 *  w/h are the world-space slab size in metres (aspect ≈ the sprite's). */
export const MONSTER_SPRITE: Partial<Record<MonsterKind, { tex: string; walk: string; back?: string; w: number; h: number }>> = {
  // ── dedicated art for the former species-fallback kinds (2026-07: every
  //    monster has its OWN design now — no more shared wolf/beast bodies) ──
  crawler: { tex: 'monster-crawler', walk: 'monster-crawler-walk', back: 'monster-crawler-back', w: 1.35, h: 0.85 },
  warg: { tex: 'monster-warg', walk: 'monster-warg-walk', back: 'monster-warg-back', w: 1.7, h: 1.15 },
  stalker: { tex: 'monster-stalker', walk: 'monster-stalker-walk', back: 'monster-stalker-back', w: 1.65, h: 1.0 },
  hellhound: { tex: 'monster-hellhound', walk: 'monster-hellhound-walk', back: 'monster-hellhound-back', w: 1.7, h: 1.2 },
  magmaHound: { tex: 'monster-magmahound', walk: 'monster-magmahound-walk', back: 'monster-magmahound-back', w: 1.7, h: 1.2 },
  sporeling: { tex: 'monster-sporeling', walk: 'monster-sporeling-walk', back: 'monster-sporeling-back', w: 1.1, h: 0.9 },
  guardian: { tex: 'monster-guardian', walk: 'monster-guardian-walk', back: 'monster-guardian-back', w: 1.9, h: 1.35 },
  wight: { tex: 'monster-wight', walk: 'monster-wight-walk', back: 'monster-wight-back', w: 1.15, h: 1.6 },
  revenant: { tex: 'monster-revenant', walk: 'monster-revenant-walk', back: 'monster-revenant-back', w: 1.3, h: 1.8 },
  emberWraith: { tex: 'monster-emberwraith', walk: 'monster-emberwraith-walk', back: 'monster-emberwraith-back', w: 1.5, h: 1.95 },
  myconid: { tex: 'monster-myconid', walk: 'monster-myconid-walk', back: 'monster-myconid-back', w: 1.6, h: 1.8 },
  abyssalTitan: { tex: 'monster-abyssaltitan', walk: 'monster-abyssaltitan-walk', back: 'monster-abyssaltitan-back', w: 3.4, h: 2.9 },
  sporeColossus: { tex: 'monster-sporecolossus', walk: 'monster-sporecolossus-walk', back: 'monster-sporecolossus-back', w: 3.5, h: 3.0 },
  moltenColossus: { tex: 'monster-moltencolossus', walk: 'monster-moltencolossus-walk', back: 'monster-moltencolossus-back', w: 3.5, h: 3.0 },
  iceGolem: { tex: 'monster-icegolem', walk: 'monster-icegolem-walk', back: 'monster-icegolem-back', w: 3.1, h: 2.75 },
  iceWolf: { tex: 'monster-icewolf', walk: 'monster-icewolf-walk', back: 'monster-icewolf-back', w: 1.6, h: 1.0 },
  iceBear: { tex: 'monster-icebear', walk: 'monster-icebear-walk', back: 'monster-icebear-back', w: 2.5, h: 1.7 },
  lurker: { tex: 'monster-lurker', walk: 'monster-lurker-walk', back: 'monster-lurker-back', w: 1.4, h: 1.8 },
  goblin: { tex: 'monster-goblin', walk: 'monster-goblin-walk', back: 'monster-goblin-back', w: 1.0, h: 1.3 },
  gnome: { tex: 'monster-gnome', walk: 'monster-gnome-walk', back: 'monster-gnome-back', w: 0.8, h: 1.1 },
  molerat: { tex: 'monster-molerat', walk: 'monster-molerat-walk', back: 'monster-molerat-back', w: 1.4, h: 0.85 },
  orc: { tex: 'monster-orc', walk: 'monster-orc-walk', back: 'monster-orc-back', w: 1.8, h: 2.5 },
  thornyBear: { tex: 'monster-thornybear', walk: 'monster-thornybear-walk', back: 'monster-thornybear-back', w: 2.4, h: 1.65 },
  shadowBear: { tex: 'monster-shadowbear', walk: 'monster-shadowbear-walk', back: 'monster-shadowbear-back', w: 2.4, h: 1.65 },
  dragonfly: { tex: 'monster-dragonfly', walk: 'monster-dragonfly-walk', back: 'monster-dragonfly-back', w: 2.6, h: 1.8 },
  swamprat: { tex: 'monster-swamprat', walk: 'monster-swamprat-walk', back: 'monster-swamprat-back', w: 1.5, h: 1.0 },
  harpy: { tex: 'monster-harpy', walk: 'monster-harpy-walk', back: 'monster-harpy-back', w: 1.9, h: 1.75 },
  swampGolem: { tex: 'monster-swampgolem', walk: 'monster-swampgolem-walk', back: 'monster-swampgolem-back', w: 2.7, h: 2.2 },
  cyclops: { tex: 'monster-cyclops', walk: 'monster-cyclops-walk', back: 'monster-cyclops-back', w: CYCLOPS_W, h: CYCLOPS_H },
  goblinWarrior: { tex: 'monster-goblinwarrior', walk: 'monster-goblinwarrior-walk', back: 'monster-goblinwarrior-back', w: 1.0, h: 1.3 },
  goblinElite: { tex: 'monster-goblinelite', walk: 'monster-goblinelite-walk', back: 'monster-goblinelite-back', w: 1.05, h: 1.35 },
  orcScout: { tex: 'monster-orcscout', walk: 'monster-orcscout-walk', back: 'monster-orcscout-back', w: 1.7, h: 2.4 },
  orcShaman: { tex: 'monster-orcshaman', walk: 'monster-orcshaman-walk', back: 'monster-orcshaman-back', w: 1.9, h: 2.6 },
  // ── the three human RAIDERS (floor 3 ambush, floor 5 abyss, and every guild
  //    rank-up challenge). Each now has its OWN design so they read apart at a
  //    glance instead of sharing the tinted town-npc body: a scruffy leather
  //    brigand, a bare-armed bronzed marauder, and a black-plate dread knight.
  //    The swinging sword rig + hip sheath are composited on top (species 'human'). ──
  bandit: { tex: 'monster-bandit', walk: 'monster-bandit-walk', back: 'monster-bandit-back', w: 0.95, h: 1.6 },
  marauder: { tex: 'monster-marauder', walk: 'monster-marauder-walk', back: 'monster-marauder-back', w: 1.05, h: 1.75 },
  dreadKnight: { tex: 'monster-dreadknight', walk: 'monster-dreadknight-walk', back: 'monster-dreadknight-back', w: 1.1, h: 1.95 },
  // no dedicated art — the plain wolf sprite, tinted darker and scaled up
  // (see spawnOneMonster's direWolf tint): the "reuse a monster, bigger
  // stats" pattern the floor-10+ roster leans on going forward.
  direWolf: { tex: 'wolf', walk: 'wolf-walk', w: 1.75, h: 1.1 },
  // ── floor 11 — the Hollow Bloom's fungal bestiary ──
  sporeCrawler: { tex: 'monster-sporecrawler', walk: 'monster-sporecrawler-walk', back: 'monster-sporecrawler-back', w: 1.2, h: 0.9 },
  sporeBat: { tex: 'monster-sporebat', walk: 'monster-sporebat-walk', back: 'monster-sporebat-back', w: 1.5, h: 1.1 },
  gasbagFungus: { tex: 'monster-gasbagfungus', walk: 'monster-gasbagfungus-walk', back: 'monster-gasbagfungus-back', w: 1.7, h: 1.7 },
  myconiteKnight: { tex: 'monster-myconiteknight', walk: 'monster-myconiteknight-walk', back: 'monster-myconiteknight-back', w: 1.9, h: 2.3 },
  fungalMatriarch: { tex: 'monster-fungalmatriarch', walk: 'monster-fungalmatriarch-walk', back: 'monster-fungalmatriarch-back', w: 3.6, h: 3.2 },
  // ── dedicated art for the Crag Ogre (was falling back to the plain beast sprite) ──
  ogre: { tex: 'monster-ogre', walk: 'monster-ogre-walk', back: 'monster-ogre-back', w: 1.9, h: 2.35 },
  // ── undead crypt trio ──
  skeleton: { tex: 'monster-skeleton', walk: 'monster-skeleton-walk', back: 'monster-skeleton-back', w: 1.0, h: 1.4 },
  skeletonMage: { tex: 'monster-skeletonmage', walk: 'monster-skeletonmage-walk', back: 'monster-skeletonmage-back', w: 1.1, h: 1.55 },
  skeletonWolf: { tex: 'monster-skeletonwolf', walk: 'monster-skeletonwolf-walk', back: 'monster-skeletonwolf-back', w: 1.7, h: 1.2 },
  // ── the mire reptile ──
  saurian: { tex: 'monster-saurian', walk: 'monster-saurian-walk', back: 'monster-saurian-back', w: 2.2, h: 1.25 },
  // ── set-piece bosses (big slabs) ──
  slimeKing: { tex: 'monster-slimeking', walk: 'monster-slimeking-walk', back: 'monster-slimeking-back', w: 3.6, h: 3.1 },
  hydra: { tex: 'monster-hydra', walk: 'monster-hydra-walk', back: 'monster-hydra-back', w: 4.2, h: 3.7 },
  dragon: { tex: 'monster-dragon', walk: 'monster-dragon-walk', back: 'monster-dragon-back', w: 5.3, h: 4.2 }
}

/** The sprite config a kind actually renders with — the dedicated `MONSTER_SPRITE`
 *  art when it exists, else the species fallback (mirrors `spawnOneMonster`). */
export const spriteFor = (kind: MonsterKind): { tex: string; walk: string; back?: string; w: number; h: number } => {
  const ov = MONSTER_SPRITE[kind]
  if (ov) return ov
  const def = MONSTER_BASE[kind]
  const boss = BOSS_KINDS.has(kind)
  return def.species === 'wolf'
    ? { tex: 'wolf', walk: 'wolf-walk', w: 1.3, h: 0.85 }
    : def.species === 'beast'
      ? { tex: 'beast', walk: 'beast', w: boss ? 4.0 : 2.0, h: boss ? 2.8 : 1.3 }
      : { tex: 'npc', walk: 'npc-walk', w: 0.95, h: 1.55, back: 'npc-back' }
}

/** Ranged/bespoke attack per kind — the special-ability tick that drives it
 *  lives in DungeonScene (tickHarpies/tickDragonflies/…); this table only
 *  names it for the arena board's ability list. Values are i18n suffixes
 *  under `dream.beastiary.*`. */
export const SPECIAL_ATTACK: Partial<Record<MonsterKind, string>> = {
  harpy: 'abilityBolts',
  dragonfly: 'abilityPoisonBolts',
  orcShaman: 'abilityFireballs',
  gasbagFungus: 'abilitySporeClouds',
  cyclops: 'abilityCyclops'
}

/** ARENA REWARD (the `/beastiary` fight pit) — paid on top of the normal kill
 *  XP + corpse loot, scaled to the fight's difficulty (level) and the kind's
 *  rarity (a boss is the rare, set-piece tier → double gold + potions). */
export const arenaReward = (kind: MonsterKind): { gold: number; potions: number } => {
  const md = MONSTER_BASE[kind]
  const boss = BOSS_KINDS.has(kind)
  return { gold: md.level * (boss ? 25 : 12), potions: boss ? 2 : md.level >= 10 ? 1 : 0 }
}
