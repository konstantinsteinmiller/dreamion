import type { NpcSpot } from '@/dream/dreamisWorld'
import type { DamageType } from '@/game/defs/ItemDef'
import type { InvEntry } from '@/game/systems/inventory'
import { JOB_REAGENTS } from '@/game/data/items'

/**
 * NPC combat loadouts — every townsperson is armed according to their station.
 *
 * Gothic townsfolk are not helpless: struck, they draw whatever steel their
 * strength lets them swing and try to beat the aggressor down. Until now our
 * NPCs entered a fight WEAPONLESS, so the fight manager fell back on the
 * creature "bite" VFX (the monster attack). This module gives each NPC a
 * derived level / strength / dexterity and, from those, a real melee weapon
 * off the same item ladder the player uses (dagger → short sword → war sword →
 * battle axe). Higher station + strength = a better blade and a harder hit.
 *
 * The derivation is DETERMINISTIC per NPC id (a hashed jitter inside the
 * kind's band), so a given townsperson always spawns with the same gear across
 * reloads — no save state needed.
 */

export type NpcTacticId = 'rookie' | 'fighter' | 'master'

export interface NpcLoadout {
  level: number
  strength: number
  dexterity: number
  /** Item id off the melee ladder (data/items.ts) — the weapon they wield. */
  weaponItemId: string
  /** Raw damage a landed blow deals to the player (before the player's armor
   *  and block are applied in usePlayerCombat.damagePlayer). */
  damage: number
  hp: number
  /** Flat fallback armor (still read by anything not yet on the typed-resist
   *  path — see `resist` below, which is what actually resolves damage now). */
  armor: number
  /** Per-damage-type protection derived from `armor` — a 'humanoid'-family
   *  split (same weighting `DungeonScene.vue`'s `RESIST_WEIGHT.humanoid` uses
   *  for monster armor): armor best-fits `strike` (mail/leather turns blades
   *  best), blunt/pierce are proportionally softer, magic is 0 (mundane gear,
   *  no ward). */
  resist: Record<DamageType, number>
  /** The damage type THIS npc's own attacks deal — resolved against the
   *  PLAYER's `totalResist` in `damagePlayer`. Every blade tier (dagger/short/
   *  war sword/battle axe) is `strike`; archers are `pierce`. */
  dmgType: DamageType
  tacticId: NpcTacticId
  /** An ARCHER — carries a bow, holds at range and looses arrows instead of
   *  closing to melee. Some of the militia (deterministic per id) are archers. */
  ranged: boolean
}

/** FNV-1a → a stable 0..1 jitter per (id, salt). */
const hash = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 0xffffffff
}
const band = (id: string, salt: string, lo: number, hi: number): number =>
  Math.round(lo + hash(id + salt) * (hi - lo))

interface KindProfile {
  lvl: [number, number]
  str: [number, number]
  hp: [number, number]
  armor: number
  tactic: NpcTacticId
}

/** Per-station bands. Guards/officers are trained soldiers; commoners are not,
 *  but even a merchant keeps a dagger under the counter. */
const PROFILES: Record<NpcSpot['kind'], KindProfile> = {
  guard: { lvl: [8, 13], str: [34, 46], hp: [75, 90], armor: 12, tactic: 'master' },
  recruit: { lvl: [3, 6], str: [16, 26], hp: [50, 60], armor: 8, tactic: 'fighter' },
  noble: { lvl: [3, 6], str: [10, 16], hp: [40, 48], armor: 6, tactic: 'fighter' },
  artisan: { lvl: [2, 5], str: [13, 22], hp: [42, 50], armor: 5, tactic: 'rookie' },
  citizen: { lvl: [1, 4], str: [10, 18], hp: [38, 46], armor: 4, tactic: 'rookie' },
  merchant: { lvl: [1, 4], str: [9, 15], hp: [36, 44], armor: 4, tactic: 'rookie' },
  prisoner: { lvl: [1, 2], str: [8, 12], hp: [34, 40], armor: 2, tactic: 'rookie' }
}

/** Weapon tiers, gated by strength — mirrors the melee ladder's `cond` values
 *  in data/items.ts (dagger 5 / short 10 / war 40 / axe 50 STR) but softened at
 *  the top so a strong guard reaches the war sword without needing hero-tier
 *  strength. `hit` is the damage a blow lands on the player. */
const TIERS: Array<{ minStr: number; id: string; hit: number }> = [
  { minStr: 46, id: 'itmw_axeBattle', hit: 26 },
  { minStr: 34, id: 'itmw_swordWar', hit: 18 },
  { minStr: 12, id: 'itmw_swordShort', hit: 11 },
  { minStr: 0, id: 'itmw_dagger', hit: 5 }
]

/** Derive a stable combat loadout for a town NPC. */
export const npcLoadout = (kind: NpcSpot['kind'], id: string): NpcLoadout => {
  const p = PROFILES[kind] ?? PROFILES.citizen
  const level = band(id, ':lvl', p.lvl[0], p.lvl[1])
  const strength = band(id, ':str', p.str[0], p.str[1])
  const dexterity = Math.max(8, strength - band(id, ':dex', 0, 6))
  // some of the militia carry a bow instead — deterministic per id
  const ranged = (kind === 'guard' || kind === 'recruit') && hash(id + ':bow') < 0.45
  const tier = TIERS.find((t) => strength >= t.minStr) ?? TIERS[TIERS.length - 1]!
  // melee: a heavier arm hits harder with the same blade. archers: dexterity-
  // scaled arrow damage (kept modest — a volley from several stings, no one-shot).
  const damage = ranged
    ? 8 + Math.floor(dexterity / 6)
    : tier.hit + Math.floor(strength / 14) + Math.floor(level / 6)
  // humanoid split: armor best-fits strike (0.7 weight); blunt (0.4) and
  // pierce (0.5) scale proportionally down from that baseline, magic stays 0
  const resist: Record<DamageType, number> = {
    blunt: Math.round(p.armor * (0.4 / 0.7)),
    strike: p.armor,
    pierce: Math.round(p.armor * (0.5 / 0.7)),
    magic: 0
  }
  return {
    level,
    strength,
    dexterity,
    weaponItemId: ranged ? 'itrw_bowShort' : tier.id,
    damage,
    hp: band(id, ':hp', p.hp[0], p.hp[1]),
    armor: p.armor,
    resist,
    dmgType: ranged ? 'pierce' : 'strike',
    tacticId: p.tactic,
    ranged
  }
}

/** What a beaten NPC yields. `weapons` fall to the GROUND as pickups (his blade,
 *  and a possible SECOND weapon he never drew — a slung bow, or an archer's
 *  sidearm); `loot` is searched off the body in a plunder panel (purse, rations,
 *  the odd potion / ingredient, and arrows if he carried a bow). His WORN armour
 *  is never dropped — thugs take the purse, not the gambeson. */
export interface NpcDrops { weapons: string[]; loot: InvEntry[] }

/** Simple, spoken-plain provisions a townsman might carry. */
const FOODS = ['itfo_apple', 'itfo_bread', 'itfo_mushroom', 'itfo_meat', 'itfo_berry']
/** A single minor crafting scrap: a lesser herb, a blank scroll, a stick of wood. */
const INGREDIENTS = ['itfo_healHerb', 'itfo_herb', 'itfo_manaHerb', 'itmi_scrollBlank', 'itmi_woodStick', 'itmi_woodStem']

/** Deterministic per-NPC drops on defeat (KO or death) — stable across reloads,
 *  same hashed-band idiom as `npcLoadout`, so a body always holds what its owner
 *  carried. */
export const npcDrops = (lo: NpcLoadout, id: string): NpcDrops => {
  const weapons: string[] = [lo.weaponItemId]
  // a possible second weapon, carried but never drawn at the fight: a melee man
  // may have a bow slung on his back; an archer a sidearm blade at his hip
  if (hash(id + ':w2') < 0.4) {
    weapons.push(lo.ranged ? (lo.strength >= 12 ? 'itmw_swordShort' : 'itmw_dagger') : 'itrw_bowShort')
  }
  const loot: InvEntry[] = []
  const add = (itemId: string, count: number): void => {
    const e = loot.find((x) => x.id === itemId)
    if (e) e.count += count
    else loot.push({ id: itemId, count })
  }
  add('itmi_gold', band(id, ':gold', 15, 32)) // a small purse, 15–32 coins
  const nFood = band(id, ':nfood', 1, 3) // 1–3 provisions
  for (let i = 0; i < nFood; i++) add(FOODS[Math.floor(hash(id + ':food' + i) * FOODS.length)]!, 1)
  if (hash(id + ':pot') < 0.35) add('itpo_potionHp', 1) // up to one weak potion
  if (hash(id + ':ingr') < 0.6) add(INGREDIENTS[Math.floor(hash(id + ':ingrK') * INGREDIENTS.length)]!, 1) // up to one ingredient
  // a job-system crafting REAGENT, VERY rarely — a downed townsperson might be
  // carrying charcoal/sulfur/high-proof spirit (see JOB_REAGENTS)
  if (hash(id + ':reagent') < 0.04) add(JOB_REAGENTS[Math.floor(hash(id + ':reagentK') * JOB_REAGENTS.length)]!, 1)
  // arrows only when he actually carries a bow (primary OR the slung second one)
  if (weapons.some((w) => w === 'itrw_bowShort')) add('itmu_arrow', band(id, ':arr', 5, 14))
  return { weapons, loot }
}
