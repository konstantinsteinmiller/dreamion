import type { ItemDef } from '../defs/ItemDef'
import type { InvEntry } from '../systems/inventory'

/**
 * WEAPON-SMITHING TARGETS — Smith Gorlan's thirteen patterns (5 swords,
 * 5 axes & mauls, 3 lances), each spanning the full four-station chain:
 *
 *   forge       3× iron ore            → iron bar        (`forgeIronBar`)
 *   anvil       bars + fittings        → GLOWING weapon  (`smith<Key>` — the taught recipe)
 *   quench      glowing weapon         → BLUNT weapon    (`quench<Key>`)
 *   grindstone  blunt weapon           → the real weapon (`grind<Key>`, weapon-proficiency perk)
 *
 * This table is the single source: `items.ts` spreads the generated
 * intermediate items (glowing/blunt carry the final weapon's icon at reduced
 * value), `recipes/weaponsmith.ts` generates the 40 recipes, and
 * `trainers.ts` sells the anvil patterns via `SMITH_RECIPE_OFFERS`.
 * Tiers run common → legendary; per line the second-strongest costs 2 LP and
 * the strongest 3 LP, and both are reserved for Gorlan's committed apprentice.
 *
 * `value` mirrors the FINAL weapon's value in items.ts (kept in sync by
 * weaponsmith.test.ts) — the intermediates price off it (glowing 40%,
 * blunt 70%), so quitting the chain halfway still leaves something to sell.
 */

export type SmithLine = 'sword' | 'axe' | 'lance'
export type SmithTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary'

export interface SmithTarget {
  /** Final weapon item id (must exist in items.ts). */
  weaponId: string
  /** CamelCase id suffix shared by recipes + intermediates (`smith<Key>`, `itmi_forged<Key>`). */
  key: string
  line: SmithLine
  tier: SmithTier
  /** LP price of the anvil pattern. */
  cost: number
  /** Reserved for Gorlan's committed apprentice (the 2-LP and 3-LP patterns). */
  apprenticeOnly?: boolean
  /** Iron bars the anvil step consumes. */
  bars: number
  /** Fittings beyond the bars (grips, hafts, steel, trophies). */
  extras: InvEntry[]
  /** The final weapon's value + icon (mirrored from items.ts for the intermediates). */
  value: number
  icon: string
}

export const IRON_BAR_ID = 'itmi_ironBar'

export const SMITH_TARGETS: readonly SmithTarget[] = [
  // ── swords: bars + leather grips, steel from `rare` up ──
  { weaponId: 'itmw_swordLong', key: 'SwordLong', line: 'sword', tier: 'common', cost: 1, bars: 2, value: 480, icon: 'sword-long', extras: [{ id: 'itmi_leather', count: 1 }, { id: 'itmi_woodStick', count: 1 }] },
  { weaponId: 'itmw_broadsword', key: 'Broadsword', line: 'sword', tier: 'uncommon', cost: 1, bars: 3, value: 620, icon: 'broadsword', extras: [{ id: 'itmi_leather', count: 1 }] },
  { weaponId: 'itmw_bastardSword', key: 'BastardSword', line: 'sword', tier: 'rare', cost: 1, bars: 4, value: 1350, icon: 'bastard-sword', extras: [{ id: 'itmi_rawSteel', count: 1 }, { id: 'itmi_leather', count: 2 }] },
  { weaponId: 'itmw_claymore', key: 'Claymore', line: 'sword', tier: 'epic', cost: 2, apprenticeOnly: true, bars: 5, value: 2100, icon: 'claymore', extras: [{ id: 'itmi_heatedSteel', count: 2 }, { id: 'itmi_hardenedLeather', count: 2 }] },
  { weaponId: 'itmw_zweihander', key: 'Zweihander', line: 'sword', tier: 'legendary', cost: 3, apprenticeOnly: true, bars: 6, value: 3400, icon: 'zweihander', extras: [{ id: 'itmi_heatedSteel', count: 3 }, { id: 'itmi_hardenedLeather', count: 2 }, { id: 'itmi_gem', count: 1 }] },
  // ── axes & mauls: bars + wooden hafts, horn on the masterwork ──
  { weaponId: 'itmw_axeHand', key: 'AxeHand', line: 'axe', tier: 'common', cost: 1, bars: 2, value: 380, icon: 'axe-hand', extras: [{ id: 'itmi_woodStick', count: 2 }] },
  { weaponId: 'itmw_morningStar', key: 'MorningStar', line: 'axe', tier: 'uncommon', cost: 1, bars: 3, value: 780, icon: 'morning-star', extras: [{ id: 'itmi_woodStick', count: 2 }, { id: 'itmi_leather', count: 1 }] },
  { weaponId: 'itmw_axeBattle', key: 'AxeBattle', line: 'axe', tier: 'rare', cost: 1, bars: 4, value: 1200, icon: 'axe-battle', extras: [{ id: 'itmi_rawSteel', count: 1 }, { id: 'itmi_woodStick', count: 2 }] },
  { weaponId: 'itmw_axeWar', key: 'AxeWar', line: 'axe', tier: 'epic', cost: 2, apprenticeOnly: true, bars: 5, value: 1450, icon: 'axe-war', extras: [{ id: 'itmi_heatedSteel', count: 2 }, { id: 'itmi_hardenedLeather', count: 1 }, { id: 'itmi_woodStick', count: 2 }] },
  { weaponId: 'itmw_warMaul', key: 'WarMaul', line: 'axe', tier: 'legendary', cost: 3, apprenticeOnly: true, bars: 6, value: 2300, icon: 'war-maul', extras: [{ id: 'itmi_heatedSteel', count: 3 }, { id: 'ittr_horn', count: 4 }, { id: 'itmi_woodStem', count: 1 }] },
  // ── lances: bars + felled stems for the long hafts, claws on the masterwork ──
  { weaponId: 'itmw_lanceIron', key: 'LanceIron', line: 'lance', tier: 'common', cost: 1, bars: 2, value: 1100, icon: 'lance-iron', extras: [{ id: 'itmi_woodStem', count: 1 }, { id: 'itmi_leather', count: 1 }] },
  { weaponId: 'itmw_halberd', key: 'Halberd', line: 'lance', tier: 'rare', cost: 2, apprenticeOnly: true, bars: 4, value: 1650, icon: 'halberd', extras: [{ id: 'itmi_heatedSteel', count: 1 }, { id: 'itmi_woodStem', count: 1 }, { id: 'itmi_leather', count: 1 }] },
  { weaponId: 'itmw_warPike', key: 'WarPike', line: 'lance', tier: 'legendary', cost: 3, apprenticeOnly: true, bars: 5, value: 6200, icon: 'war-pike', extras: [{ id: 'itmi_heatedSteel', count: 2 }, { id: 'itmi_woodStem', count: 2 }, { id: 'ittr_claw', count: 4 }] }
]

/** Intermediate item ids for one target. */
export const forgedId = (t: SmithTarget): string => `itmi_forged${t.key}`
export const bluntId = (t: SmithTarget): string => `itmi_blunt${t.key}`

/** The iron bar + the 26 chain intermediates, generated for items.ts. The
 *  intermediates reuse the FINAL weapon's icon — in the bag they read as the
 *  weapon they will become; the name ("Glowing: …" / "Unsharpened: …") carries
 *  the state. Not equippable (category 'misc', no equipKind). */
export const WEAPONSMITH_ITEMS: ItemDef[] = [
  { id: IRON_BAR_ID, nameKey: IRON_BAR_ID, category: 'misc', value: 55, icon: 'iron-bar', stackable: true },
  ...SMITH_TARGETS.flatMap((t): ItemDef[] => [
    { id: forgedId(t), nameKey: forgedId(t), category: 'misc', value: Math.round(t.value * 0.4), icon: t.icon },
    { id: bluntId(t), nameKey: bluntId(t), category: 'misc', value: Math.round(t.value * 0.7), icon: t.icon }
  ])
]

/** Gorlan's teach list for `TRAINERS.smith` — the anvil pattern of each target. */
export const SMITH_RECIPE_OFFERS: Array<{ recipeId: string; cost: number; apprenticeOnly?: boolean }> =
  SMITH_TARGETS.map((t) => ({ recipeId: `smith${t.key}`, cost: t.cost, apprenticeOnly: t.apprenticeOnly }))
