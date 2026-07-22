import { RANKS } from '../systems/guild'

/**
 * THE FIVE ADVENTURERS — recruitable party companions who idle and chat on
 * the Adventurers' Guild mezzanine (y 3.9) until hired. Gothic-2 party rules:
 *
 *   • unlock: guild rank E (rankIdx ≥ 1) + that companion's personal quest
 *   • party cap 3; they follow 1.5 m behind the player's walked path, through
 *     every dungeon portal, and fight anything that attacks the party or
 *     stands within 15 m of it
 *   • XP and found gold split evenly across the party (see systems/party.ts)
 *   • KO one or pick his pocket and he is gone for good — no fine mends trust
 *
 * They are "beginner" adventurers who grow WITH the player: combat stats
 * scale from the player's level and the GUILD RANK — a higher rank reads as
 * better gear (tank armor, sharper blades) and, for the casters, higher-circle
 * spells (bigger bolt damage). See `companionStats`.
 */

export type CompanionRole = 'mage' | 'tank' | 'archer' | 'thief' | 'healer'

export interface CompanionDef {
  id: string
  name: string
  role: CompanionRole
  /** Idle spot on the guild mezzanine (all stand at y 3.9). */
  spot: { x: number; z: number }
  /** Fixed villager-look variant (npc-v<N>) + a role tint so the five read apart. */
  look: number
  tint: number
  /** The personal proving quest that unlocks recruiting. */
  quest: { id: string; itemId: string; count: number; xp: number; nameKey: string }
  /** Fights at range (archer arrows / mage & healer casts). */
  ranged?: boolean
}

export const COMPANION_MEZZ_Y = 3.9

export const COMPANIONS: readonly CompanionDef[] = [
  // attack-mage: a walking siege engine in threadbare robes
  { id: 'comp-sylvie', name: 'Sylvie', role: 'mage', spot: { x: 11, z: -51 }, look: 7, tint: 0xb08ae0, ranged: true,
    quest: { id: 'q_comp_sylvie', itemId: 'itfo_manaHerb', count: 5, xp: 120, nameKey: 'compSylvie' } },
  // tank: a wall of iron who could not hit a barn from inside it
  { id: 'comp-borgar', name: 'Borgar', role: 'tank', spot: { x: 14, z: -50.2 }, look: 9, tint: 0x9aa3ad,
    quest: { id: 'q_comp_borgar', itemId: 'itmi_ironOre', count: 10, xp: 120, nameKey: 'compBorgar' } },
  // archer: counts his arrows, and his kills, out loud
  { id: 'comp-fenn', name: 'Fenn', role: 'archer', spot: { x: 17, z: -51 }, look: 4, tint: 0x7a9c5a, ranged: true,
    quest: { id: 'q_comp_fenn', itemId: 'itmu_arrow', count: 15, xp: 120, nameKey: 'compFenn' } },
  // thief: dexterity blades, quick fingers, quicker exits
  { id: 'comp-lix', name: 'Lix', role: 'thief', spot: { x: 12, z: -53 }, look: 12, tint: 0x707a8c,
    quest: { id: 'q_comp_lix', itemId: 'itmi_lockpick', count: 3, xp: 120, nameKey: 'compLix' } },
  // healer + summoner: mends the party, calls ONE companion beast at a time
  { id: 'comp-mirael', name: 'Mirael', role: 'healer', spot: { x: 16, z: -53 }, look: 2, tint: 0xe0c46a, ranged: true,
    quest: { id: 'q_comp_mirael', itemId: 'itfo_healHerb', count: 5, xp: 120, nameKey: 'compMirael' } }
]

export const companionDef = (id: string): CompanionDef | undefined => COMPANIONS.find((c) => c.id === id)
export const isCompanionId = (id: string): boolean => COMPANIONS.some((c) => c.id === id)

/** Combat stats scaled by guild rank (gear tier) + player level (they train
 *  together). Role split per the design: the mage hits hardest and folds
 *  fastest, the tank soaks and taps, the healer never attacks at all. */
export interface CompanionStats {
  hp: number
  armor: number
  damage: number
  /** ranged attackers keep this distance and shoot (fightManager). */
  shootRange?: number
  tactic: 'brute' | 'skirmisher' | 'guard'
}

export const companionStats = (id: string, rankIdx: number, playerLevel: number): CompanionStats => {
  const def = companionDef(id)
  const gear = 1 + rankIdx * 0.35 // the rank = the gear tier on their backs
  const lvl = Math.max(1, playerLevel)
  switch (def?.role) {
    case 'mage': // high circles at high rank — damage scales the steepest
      return { hp: 45 + lvl * 6, armor: 2 + rankIdx * 2, damage: Math.round((16 + lvl * 2.4) * gear), shootRange: 11, tactic: 'skirmisher' }
    case 'tank': // plate first, blade… eventually
      return { hp: 90 + lvl * 12, armor: 10 + rankIdx * 6, damage: Math.round((7 + lvl * 1.0) * gear), tactic: 'guard' }
    case 'archer':
      return { hp: 55 + lvl * 7, armor: 4 + rankIdx * 3, damage: Math.round((12 + lvl * 1.8) * gear), shootRange: 13, tactic: 'skirmisher' }
    case 'thief': // fast dex blades — solid damage, thin jerkin
      return { hp: 60 + lvl * 8, armor: 3 + rankIdx * 3, damage: Math.round((13 + lvl * 2.0) * gear), tactic: 'brute' }
    case 'healer': // she mends and calls; she does not swing (damage 0 = never engages)
    default:
      return { hp: 60 + lvl * 8, armor: 3 + rankIdx * 3, damage: 0, tactic: 'guard' }
  }
}

/** Melee companions show a drawn-blade sprite rig; rank flavor only (the
 *  numbers above carry the actual scaling). */
export const companionWeapon = (id: string): string | undefined => {
  const role = companionDef(id)?.role
  return role === 'tank' || role === 'thief' ? 'weapon-sword' : undefined
}

/** Guild-rank display for dialogue flavor. */
export const rankName = (rankIdx: number): string => RANKS[Math.max(0, Math.min(RANKS.length - 1, rankIdx))]!
