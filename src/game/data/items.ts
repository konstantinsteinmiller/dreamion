import type { ItemDef } from '../defs/ItemDef'
import { SPELLS, type SpellElement } from './spells'
import { WEAPONSMITH_ITEMS } from './weaponsmith'

/**
 * JOB-SYSTEM crafting REAGENTS that turn up as uncommon LOOT — in dungeon-floor
 * chests, in town storage chests, and (very rarely) on a downed humanoid raider
 * or knocked-out townsperson. `itmi_fat` is deliberately NOT here: it comes off
 * every molerat as guaranteed base loot (see `rollCorpseLoot`) rather than as a
 * rare find. Consumers pick one at random with their own RNG + rarity gate. */
export const JOB_REAGENTS = ['itmi_charcoal', 'itmi_sulfur', 'itmi_alcohol'] as const

/**
 * P1 starter item set — one or more items per C_ITEM category.
 *
 * Stats are taken from the ORIGINAL Daedalus sources in the modkit
 * (`Scripts\Content\Items\Tuning_*.d`, `IT_Potions.d`, `IT_Food.d`,
 * `IT_Ringe.d`) wherever a direct counterpart exists — e.g. the dagger's
 * 5 dmg / 50 range / 5 gold are ItMw_1h_Vlk_Dagger's literal values, the
 * healing potion's +50 HP is HP_Essenz, the apple's +3 HP is HP_Apple.
 * Where our starter set has no exact counterpart the values follow the
 * same balance curve.
 */

const defs: ItemDef[] = [
  // ── melee (ITEM_KAT_NF) ────────────────────────────────────────────────
  {
    id: 'itmw_dagger',
    nameKey: 'itmw_dagger',
    category: 'melee',
    value: 5, // ItMw_1h_Vlk_Dagger
    icon: 'dagger',
    damage: 5,
    damageType: 'strike',
    range: 50,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 5 }
  },
  {
    id: 'itmw_swordShort',
    nameKey: 'itmw_swordShort',
    category: 'melee',
    value: 250, // Militia short sword (Damage_ShortSword1)
    icon: 'sword-short',
    damage: 20,
    damageType: 'strike',
    range: 50,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 10 }
  },
  {
    id: 'itmw_swordWar',
    nameKey: 'itmw_swordWar',
    category: 'melee',
    value: 900,
    icon: 'sword-war',
    damage: 40,
    damageType: 'strike',
    range: 70,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 40 }
  },
  // fills the str-10 → str-40 gap between swordShort and swordWar
  {
    id: 'itmw_swordLong',
    nameKey: 'itmw_swordLong',
    category: 'melee',
    value: 480,
    icon: 'sword-long',
    damage: 28,
    damageType: 'strike',
    range: 60,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 20 }
  },
  {
    id: 'itmw_axeBattle',
    nameKey: 'itmw_axeBattle',
    category: 'melee',
    value: 1200,
    icon: 'axe-battle',
    damage: 55,
    damageType: 'strike',
    range: 80,
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 50 }
  },
  // a lighter one-handed hand-axe — the axe family's entry-level tier
  {
    id: 'itmw_axeHand',
    nameKey: 'itmw_axeHand',
    category: 'melee',
    value: 380,
    icon: 'axe-hand',
    damage: 30,
    damageType: 'strike',
    range: 55,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 20 }
  },
  // a bigger two-handed war axe above axeBattle
  {
    id: 'itmw_axeWar',
    nameKey: 'itmw_axeWar',
    category: 'melee',
    value: 1450,
    icon: 'axe-war',
    damage: 62,
    damageType: 'strike',
    range: 75,
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 55 }
  },
  // a BLUNT weapon — hammers/maces are the odd one out among the player's
  // melee options (every other weapon here is bladed/`strike`): strongest
  // against sturdy/undead/construct enemies (see MonsterFamily in
  // DungeonScene.vue), weakest against lightly-armored humanoids.
  {
    id: 'itmw_hammerWar',
    nameKey: 'itmw_hammerWar',
    category: 'melee',
    value: 950,
    icon: 'hammer-war',
    damage: 46,
    damageType: 'blunt',
    range: 60, // stubbier reach than a war sword — you trade range for the crush
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 45 }
  },
  // the cheapest starter blunt weapon — a crude knotted wooden club
  {
    id: 'itmw_clubWood',
    nameKey: 'itmw_clubWood',
    category: 'melee',
    value: 40,
    icon: 'club-wood',
    damage: 12,
    damageType: 'blunt',
    range: 45,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 8 }
  },
  // one-handed flanged steel mace
  {
    id: 'itmw_mace',
    nameKey: 'itmw_mace',
    category: 'melee',
    value: 520,
    icon: 'mace',
    damage: 32,
    damageType: 'blunt',
    range: 55,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 25 }
  },
  // one-handed rigid spiked mace head (a "morgenstern" club, not a swinging
  // chain-flail)
  {
    id: 'itmw_morningStar',
    nameKey: 'itmw_morningStar',
    category: 'melee',
    value: 780,
    icon: 'morning-star',
    damage: 38,
    damageType: 'blunt',
    range: 55,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 35 }
  },
  // a brand new PIERCE melee family — long iron-tipped lances, much longer
  // `range` than any sword, reflecting real reach
  {
    id: 'itmw_lanceIron',
    nameKey: 'itmw_lanceIron',
    category: 'melee',
    value: 1100,
    icon: 'lance-iron',
    damage: 44,
    damageType: 'pierce',
    range: 100,
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 38 }
  },
  // THE LEGENDARY WEAPON — an ornate cruciform lance head, gold filigree
  // binding, a ruby gem at the head's base
  {
    id: 'itmw_lanceDragonslayer',
    nameKey: 'itmw_lanceDragonslayer',
    category: 'melee',
    value: 6000,
    icon: 'lance-dragonslayer',
    damage: 95,
    damageType: 'pierce',
    range: 110,
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 65 }
  },
  // ══ EXPANDED WEAPON ROSTER — the historically-correct arms across the whole
  //    STR 10→150 progression, plus a DEXTERITY line. Each carries its own
  //    ultra-HD inventory icon (scripts/textures/weapon-icons.mjs); the drawn 3D
  //    avatar still shows a generic blade. Sold by the weapons specialist Bjoern
  //    (merchants.ts) — the whole ladder in one stall. ══

  // ── DEXTERITY blades: mostly-DEX gate (+ a little STR), +10% crit and a
  //    5–9% 1H-handling bonus — finesse weapons that live on criticals ──
  { id: 'itmw_foil', nameKey: 'itmw_foil', category: 'melee', value: 220, icon: 'foil', damage: 16, damageType: 'strike', range: 55, equipKind: 'melee', cond: { attr: 'dexterity', value: 15 }, cond2: { attr: 'strength', value: 8 }, critBonus: 10, handlingBonus: 6 },
  { id: 'itmw_sabre', nameKey: 'itmw_sabre', category: 'melee', value: 560, icon: 'sabre', damage: 26, damageType: 'strike', range: 60, equipKind: 'melee', cond: { attr: 'dexterity', value: 25 }, cond2: { attr: 'strength', value: 18 }, critBonus: 10, handlingBonus: 7 },
  { id: 'itmw_rapier', nameKey: 'itmw_rapier', category: 'melee', value: 720, icon: 'rapier', damage: 24, damageType: 'strike', range: 65, equipKind: 'melee', cond: { attr: 'dexterity', value: 30 }, cond2: { attr: 'strength', value: 15 }, critBonus: 10, handlingBonus: 8 },
  { id: 'itmw_scimitar', nameKey: 'itmw_scimitar', category: 'melee', value: 1050, icon: 'scimitar', damage: 32, damageType: 'strike', range: 62, equipKind: 'melee', cond: { attr: 'dexterity', value: 38 }, cond2: { attr: 'strength', value: 22 }, critBonus: 10, handlingBonus: 8 },
  { id: 'itmw_estoc', nameKey: 'itmw_estoc', category: 'melee', value: 1600, icon: 'estoc', damage: 40, damageType: 'strike', range: 70, equipKind: 'melee', cond: { attr: 'dexterity', value: 48 }, cond2: { attr: 'strength', value: 30 }, critBonus: 10, handlingBonus: 9 },

  // ── STRIKE swords: the strength ladder from broadsword up to a 150-STR great sword ──
  { id: 'itmw_broadsword', nameKey: 'itmw_broadsword', category: 'melee', value: 620, icon: 'broadsword', damage: 34, damageType: 'strike', range: 62, equipKind: 'melee', cond: { attr: 'strength', value: 30 } },
  { id: 'itmw_bastardSword', nameKey: 'itmw_bastardSword', category: 'melee', value: 1350, icon: 'bastard-sword', damage: 50, damageType: 'strike', range: 72, equipKind: 'melee', cond: { attr: 'strength', value: 45 } },
  { id: 'itmw_claymore', nameKey: 'itmw_claymore', category: 'melee', value: 2100, icon: 'claymore', damage: 72, damageType: 'strike', range: 85, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 60 } },
  { id: 'itmw_zweihander', nameKey: 'itmw_zweihander', category: 'melee', value: 3400, icon: 'zweihander', damage: 94, damageType: 'strike', range: 92, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 80 } },
  { id: 'itmw_flamberge', nameKey: 'itmw_flamberge', category: 'melee', value: 5200, icon: 'flamberge', damage: 122, damageType: 'strike', range: 95, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 105 } },
  { id: 'itmw_runeblade', nameKey: 'itmw_runeblade', category: 'melee', value: 11000, icon: 'runeblade', damage: 172, damageType: 'strike', range: 98, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 150 } },

  // ── BLUNT: fill the club→hammer gaps and extend to a 140-STR maul ──
  { id: 'itmw_spikedClub', nameKey: 'itmw_spikedClub', category: 'melee', value: 130, icon: 'spiked-club', damage: 18, damageType: 'blunt', range: 48, equipKind: 'melee', cond: { attr: 'strength', value: 15 } },
  { id: 'itmw_flail', nameKey: 'itmw_flail', category: 'melee', value: 860, icon: 'flail', damage: 44, damageType: 'blunt', range: 58, equipKind: 'melee', cond: { attr: 'strength', value: 40 } },
  { id: 'itmw_battleMace', nameKey: 'itmw_battleMace', category: 'melee', value: 1450, icon: 'battle-mace', damage: 54, damageType: 'blunt', range: 58, equipKind: 'melee', cond: { attr: 'strength', value: 52 } },
  { id: 'itmw_warMaul', nameKey: 'itmw_warMaul', category: 'melee', value: 2300, icon: 'war-maul', damage: 82, damageType: 'blunt', range: 65, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 70 } },
  { id: 'itmw_greatHammer', nameKey: 'itmw_greatHammer', category: 'melee', value: 4600, icon: 'great-hammer', damage: 116, damageType: 'blunt', range: 68, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 100 } },
  { id: 'itmw_titanMaul', nameKey: 'itmw_titanMaul', category: 'melee', value: 9000, icon: 'titan-maul', damage: 160, damageType: 'blunt', range: 70, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 140 } },

  // ── PIERCE polearms: reach weapons filling below/above the two lances ──
  { id: 'itmw_spear', nameKey: 'itmw_spear', category: 'melee', value: 360, icon: 'spear', damage: 32, damageType: 'pierce', range: 92, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 22 } },
  { id: 'itmw_halberd', nameKey: 'itmw_halberd', category: 'melee', value: 1650, icon: 'halberd', damage: 66, damageType: 'pierce', range: 96, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 55 } },
  { id: 'itmw_glaive', nameKey: 'itmw_glaive', category: 'melee', value: 2200, icon: 'glaive', damage: 80, damageType: 'pierce', range: 100, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 70 } },
  { id: 'itmw_warScythe', nameKey: 'itmw_warScythe', category: 'melee', value: 3600, icon: 'war-scythe', damage: 106, damageType: 'pierce', range: 102, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 95 } },
  { id: 'itmw_warPike', nameKey: 'itmw_warPike', category: 'melee', value: 6200, icon: 'war-pike', damage: 145, damageType: 'pierce', range: 122, twoHanded: true, equipKind: 'melee', cond: { attr: 'strength', value: 130 } },

  // ── ranged (ITEM_KAT_FF) ───────────────────────────────────────────────
  // BOWS — gate on DEXTERITY, fast sustained cadence, no armour penetration.
  // An 8-rung ladder from the DEX-10 starter to a DEX-130 / 150-dmg apex, built
  // for the long climb to floor 100. `usesAmmo: 'itmu_arrow'` is what marks a
  // weapon a BOW to the combat code (vs a bolt-firing crossbow); see the
  // `isBolt` split in usePlayerCombat (cadence/accuracy/armour-pen all key off it).
  {
    id: 'itrw_bowShort',
    nameKey: 'itrw_bowShort',
    category: 'ranged',
    value: 100, // Value_Kurzbogen
    icon: 'bow-short',
    damage: 15, // Damage_Kurzbogen
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 10 }, // Condition_Kurzbogen
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowLong',
    nameKey: 'itrw_bowLong',
    category: 'ranged',
    value: 520,
    icon: 'bow-long',
    damage: 30,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 25 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowHunter',
    nameKey: 'itrw_bowHunter',
    category: 'ranged',
    value: 900,
    icon: 'bow-hunter',
    damage: 48,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 40 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowRecurve',
    nameKey: 'itrw_bowRecurve',
    category: 'ranged',
    value: 1500,
    icon: 'bow-recurve',
    damage: 68,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 58 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowWar',
    nameKey: 'itrw_bowWar',
    category: 'ranged',
    value: 2400,
    icon: 'bow-war',
    damage: 90,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 76 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowHorn',
    nameKey: 'itrw_bowHorn',
    category: 'ranged',
    value: 3600,
    icon: 'bow-horn',
    damage: 112,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 95 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowElven',
    nameKey: 'itrw_bowElven',
    category: 'ranged',
    value: 5200,
    icon: 'bow-elven',
    damage: 132,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 114 },
    usesAmmo: 'itmu_arrow'
  },
  {
    id: 'itrw_bowDragon',
    nameKey: 'itrw_bowDragon',
    category: 'ranged',
    value: 7200,
    icon: 'bow-dragon',
    damage: 150,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 130 }, // the apex bow
    usesAmmo: 'itmu_arrow'
  },
  // CROSSBOWS — gate on STRENGTH (G2 convention). A long RELOAD (cadence) but a
  // near-instant loose, +30% tighter aim than a bow, and every bolt ignores 25%
  // of the target's PIERCE resist (the armour-pen that makes them the pick vs
  // armoured NPCs and bosses — see usePlayerCombat's isBolt branch + the hit
  // sites). Higher per-shot damage than a bow at the same rung offsets the slow
  // reload; the top rung out-hits the apex bow per shot but not per second.
  {
    id: 'itrw_crossbowLight',
    nameKey: 'itrw_crossbowLight',
    category: 'ranged',
    value: 450,
    icon: 'crossbow-light',
    damage: 45,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 30 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowHeavy',
    nameKey: 'itrw_crossbowHeavy',
    category: 'ranged',
    value: 1600,
    icon: 'crossbow-heavy',
    damage: 72,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 48 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowSiege',
    nameKey: 'itrw_crossbowSiege',
    category: 'ranged',
    value: 2800,
    icon: 'crossbow-siege',
    damage: 100,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 66 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowArbalest',
    nameKey: 'itrw_crossbowArbalest',
    category: 'ranged',
    value: 4200,
    icon: 'crossbow-arbalest',
    damage: 130,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 84 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowWindlass',
    nameKey: 'itrw_crossbowWindlass',
    category: 'ranged',
    value: 5800,
    icon: 'crossbow-windlass',
    damage: 160,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 100 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowSteel',
    nameKey: 'itrw_crossbowSteel',
    category: 'ranged',
    value: 7600,
    icon: 'crossbow-steel',
    damage: 190,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 114 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowBallista',
    nameKey: 'itrw_crossbowBallista',
    category: 'ranged',
    value: 9500,
    icon: 'crossbow-ballista',
    damage: 218,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 126 },
    usesAmmo: 'itmu_bolt'
  },
  {
    id: 'itrw_crossbowDread',
    nameKey: 'itrw_crossbowDread',
    category: 'ranged',
    value: 12000,
    icon: 'crossbow-dread',
    damage: 245,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 135 }, // the apex crossbow
    usesAmmo: 'itmu_bolt'
  },
  // ── ammo (ITEM_KAT_MUN) ────────────────────────────────────────────────
  {
    id: 'itmu_arrow',
    nameKey: 'itmu_arrow',
    category: 'ammo',
    value: 5,
    icon: 'arrow',
    stackable: true,
    damageType: 'pierce'
  },
  {
    // recovered from a cracked shaft — worthless to sell, but the arrowhead +
    // wood can be reforged into fresh arrows at a fletcher
    id: 'itmi_crackedArrow',
    nameKey: 'itmi_crackedArrow',
    category: 'misc',
    value: 0,
    icon: 'arrow',
    stackable: true
  },
  {
    id: 'itmu_bolt',
    nameKey: 'itmu_bolt',
    category: 'ammo',
    value: 3,
    icon: 'bolt',
    stackable: true,
    damageType: 'pierce'
  },
  // ── armor (ITEM_KAT_ARMOR) ─────────────────────────────────────────────
  // Every armor's total protection is split across the 4 damage types
  // instead of one flat number: leather-family pieces turn blades best
  // (0.5), do alright against arrows (0.35), and barely blunt a hammer's
  // blow (0.15) — mundane hide/leather grants 0 ward against magic. `armorGuard`
  // (metal-studded) is more balanced, trading some strike resist for real
  // blunt resist. See `DamageType` in `defs/ItemDef.ts` for the schema.
  {
    id: 'itar_armorLeather',
    nameKey: 'itar_armorLeather',
    category: 'armor',
    value: 350,
    icon: 'armor-leather',
    resist: { blunt: 2, strike: 8, pierce: 5, magic: 0 }, // IT_Armor.d low tier (total 15)
    equipKind: 'armor'
  },
  {
    id: 'itar_armorGuard',
    nameKey: 'itar_armorGuard',
    category: 'armor',
    value: 1600,
    icon: 'armor-guard',
    resist: { blunt: 10, strike: 18, pierce: 12, magic: 0 }, // IT_Armor.d mid tier (total 40)
    equipKind: 'armor'
  },
  // ── crafted leather armour: the armorCraft chain (light → medium → heavy).
  //    Made at the workbench from tanned `leather` / `hardenedLeather`; each
  //    tier needs one more armorCraft tier than the last.
  {
    id: 'itar_armorLeatherLight',
    nameKey: 'itar_armorLeatherLight',
    category: 'armor',
    value: 220,
    icon: 'armor-leather-light',
    resist: { blunt: 3, strike: 9, pierce: 6, magic: 0 }, // total 18
    equipKind: 'armor'
  },
  {
    id: 'itar_armorLeatherMedium',
    nameKey: 'itar_armorLeatherMedium',
    category: 'armor',
    value: 480,
    icon: 'armor-leather-medium',
    resist: { blunt: 4, strike: 14, pierce: 10, magic: 0 }, // total 28
    equipKind: 'armor'
  },
  {
    id: 'itar_armorLeatherHeavy',
    nameKey: 'itar_armorLeatherHeavy',
    category: 'armor',
    value: 900,
    icon: 'armor-leather-heavy',
    resist: { blunt: 6, strike: 19, pierce: 13, magic: 0 }, // total 38
    equipKind: 'armor'
  },
  // ── the ADVENTURER line (Dorn's forge recipes, mid game): hardened leather
  //    over a steel frame. First armours with any magic ward at all — a thin
  //    one, from the oiled fire-proofing of the hide. See armorer-job.md.
  {
    id: 'itar_armorAdventLight',
    nameKey: 'itar_armorAdventLight',
    category: 'armor',
    value: 1400,
    icon: 'armor-advent-light',
    resist: { blunt: 10, strike: 16, pierce: 14, magic: 4 }, // total 44
    equipKind: 'armor'
  },
  {
    id: 'itar_armorAdvent',
    nameKey: 'itar_armorAdvent',
    category: 'armor',
    value: 2200,
    icon: 'armor-advent',
    resist: { blunt: 13, strike: 20, pierce: 17, magic: 6 }, // total 56
    equipKind: 'armor'
  },
  {
    id: 'itar_armorAdventPro',
    nameKey: 'itar_armorAdventPro',
    category: 'armor',
    value: 3400,
    icon: 'armor-advent-pro',
    resist: { blunt: 16, strike: 24, pierce: 21, magic: 9 }, // total 70
    equipKind: 'armor'
  },
  // ── the HERO line (Dorn's masterworks, apprentice-taught): three peers of
  //    one tier split by CALLING, not by strength — the robe wards magic, the
  //    ranger leather turns arrows, the knight plate meets steel head-on.
  {
    id: 'itar_armorHeroRobe',
    nameKey: 'itar_armorHeroRobe',
    category: 'armor',
    value: 5200,
    icon: 'armor-hero-robe',
    resist: { blunt: 10, strike: 16, pierce: 14, magic: 40 }, // total 80 — THE magic ward
    equipKind: 'armor'
  },
  {
    id: 'itar_armorHeroLeather',
    nameKey: 'itar_armorHeroLeather',
    category: 'armor',
    value: 5600,
    icon: 'armor-hero-leather',
    resist: { blunt: 18, strike: 28, pierce: 30, magic: 10 }, // total 86 — the archer's pick
    equipKind: 'armor'
  },
  {
    id: 'itar_armorHeroKnight',
    nameKey: 'itar_armorHeroKnight',
    category: 'armor',
    value: 6400,
    icon: 'armor-hero-knight',
    resist: { blunt: 26, strike: 34, pierce: 28, magic: 6 }, // total 94 — the apex plate
    equipKind: 'armor'
  },
  // ── runes & scrolls (ITEM_KAT_RUNE) ────────────────────────────────────
  {
    id: 'itru_runeFire',
    nameKey: 'itru_runeFire',
    category: 'rune',
    value: 500,
    icon: 'rune-fire'
    // castable from P4 on — inventory item until then
  },
  {
    id: 'itsc_scrollFire',
    nameKey: 'itsc_scrollFire',
    category: 'rune',
    value: 80,
    icon: 'scroll-firebolt',
    stackable: true
  },
  {
    id: 'itru_runeIce',
    nameKey: 'itru_runeIce',
    category: 'rune',
    value: 750,
    icon: 'rune-ice'
  },
  {
    id: 'itsc_scrollFireball',
    nameKey: 'itsc_scrollFireball',
    category: 'rune',
    value: 150,
    icon: 'scroll-fireball',
    stackable: true
  },
  {
    id: 'itru_runeFireStorm',
    nameKey: 'itru_runeFireStorm',
    category: 'rune',
    value: 1200,
    icon: 'rune-storm'
  },
  {
    id: 'itsc_scrollFireStorm',
    nameKey: 'itsc_scrollFireStorm',
    category: 'rune',
    value: 300,
    icon: 'scroll-firestorm',
    stackable: true
  },
  // ── rune-magic expansion: one crafted rune per new spell ───────────────
  {
    id: 'itru_runeFireball',
    nameKey: 'itru_runeFireball',
    category: 'rune',
    value: 900,
    icon: 'rune-fireball'
  },
  {
    id: 'itru_runeIceLance',
    nameKey: 'itru_runeIceLance',
    category: 'rune',
    value: 900,
    icon: 'rune-icelance'
  },
  {
    id: 'itru_runeZap',
    nameKey: 'itru_runeZap',
    category: 'rune',
    value: 350,
    icon: 'rune-zap'
  },
  {
    id: 'itru_runeThunderbolt',
    nameKey: 'itru_runeThunderbolt',
    category: 'rune',
    value: 1100,
    icon: 'rune-thunderbolt'
  },
  {
    id: 'itru_runeHealLight',
    nameKey: 'itru_runeHealLight',
    category: 'rune',
    value: 400,
    icon: 'rune-heallight'
  },
  {
    id: 'itru_runeHeal',
    nameKey: 'itru_runeHeal',
    category: 'rune',
    value: 1000,
    icon: 'rune-heal'
  },
  {
    id: 'itru_runeSummonWolf',
    nameKey: 'itru_runeSummonWolf',
    category: 'rune',
    value: 700,
    icon: 'rune-summonwolf'
  },
  {
    id: 'itru_runeSummonIceGolem',
    nameKey: 'itru_runeSummonIceGolem',
    category: 'rune',
    value: 1400,
    icon: 'rune-summonicegolem'
  },
  {
    // the uncarved stone every runecraft recipe starts from — a plain craft
    // material (no use), bought or found, consumed at the runecraft table
    id: 'itmi_runeBlank',
    nameKey: 'itmi_runeBlank',
    category: 'misc',
    value: 50,
    icon: 'rune-blank',
    stackable: true
  },
  {
    // a blank vellum sheet — the base stock of scroll-writing. Worthless as a
    // spell (no `scrollItem`/`use`), it is only an INGREDIENT: Haynold's
    // scrollcraft recipes inscribe a spell onto it at the scroll desk. Priced
    // modestly (below the cheapest finished scroll, scrollFire at 80) so a
    // written scroll is worth more than its blank + reagents.
    id: 'itmi_scrollBlank',
    nameKey: 'itmi_scrollBlank',
    category: 'misc',
    value: 30,
    icon: 'scroll-blank',
    stackable: true
  },
  {
    // teleports the player back INTO the dungeon; without one you must walk out
    // the entrance portal (which returns to town, not the previous floor)
    id: 'itmi_scrollReturn',
    nameKey: 'itmi_scrollReturn',
    category: 'misc',
    value: 150,
    icon: 'scroll-return',
    stackable: true,
    use: { kind: 'returnToDungeon' },
    consumable: true
  },
  // ── magic accessories (ITEM_KAT_MAGIC) ─────────────────────────────────
  {
    id: 'itri_ringStr',
    nameKey: 'itri_ringStr',
    category: 'magic',
    value: 250,
    icon: 'ring-str',
    equipKind: 'ring',
    equipBonus: { strength: 5 } // ItRi_Str_01 pattern
  },
  {
    id: 'itri_ringDex',
    nameKey: 'itri_ringDex',
    category: 'magic',
    value: 250,
    icon: 'ring-dex',
    equipKind: 'ring',
    equipBonus: { dexterity: 5 }
  },
  {
    id: 'itam_amuletMana',
    nameKey: 'itam_amuletMana',
    category: 'magic',
    value: 450,
    icon: 'amulet-mana',
    equipKind: 'amulet',
    equipBonus: { manaMax: 10 }
  },
  {
    // the King's own signet — the unique final reward of the King's Proving
    // (DIA_KING). One ring carrying BOTH martial bonuses: above either shop
    // ring alone, priced so selling it would be a fool's trade.
    id: 'itri_kingsSignet',
    nameKey: 'itri_kingsSignet',
    category: 'magic',
    value: 1800,
    icon: 'ring-str',
    equipKind: 'ring',
    equipBonus: { strength: 6, dexterity: 6 }
  },
  // ── the goldsmith's two masterworks — the pinnacle of Isolde's craft, made
  //    only by her committed apprentice from the recipes she alone teaches. Far
  //    above the King's Signet: a full band of gems and gold is a boss-tier
  //    reward, strong across several stats but short of one-shot-everything.
  {
    // Sovereign's Solitaire — a ring set with a single flawless stone. The
    // martial masterwork: both fighting attributes AND a slab of extra life.
    id: 'itri_ringSovereign',
    nameKey: 'itri_ringSovereign',
    category: 'magic',
    value: 18000,
    icon: 'ring-str',
    equipKind: 'ring',
    equipBonus: { strength: 12, dexterity: 12, hpMax: 40 }
  },
  {
    // Heart of the Deep — an amulet strung with the gems of the ninth depth.
    // The arcane masterwork: a deep well of mana, a heart of extra life, and a
    // touch of strength to bear its weight.
    id: 'itam_amuletAbyssal',
    nameKey: 'itam_amuletAbyssal',
    category: 'magic',
    value: 24000,
    icon: 'amulet-mana',
    equipKind: 'amulet',
    equipBonus: { manaMax: 80, hpMax: 60, strength: 6 }
  },
  // ── potions (ITEM_KAT_POTIONS) ─────────────────────────────────────────
  {
    id: 'itpo_potionHp',
    nameKey: 'itpo_potionHp',
    category: 'potion',
    value: 25, // Value_HpEssenz
    icon: 'potion-hp',
    stackable: true,
    use: { kind: 'restoreHp', amount: 50 } // HP_Essenz
  },
  {
    id: 'itpo_potionMana',
    nameKey: 'itpo_potionMana',
    category: 'potion',
    value: 25, // Value_ManaEssenz
    icon: 'potion-mana',
    stackable: true,
    use: { kind: 'restoreMana', amount: 50 } // Mana_Essenz
  },
  // ── the EXTRACT tier (G2's Extrakt): double the essence, brewed not bought.
  //    Slim marked vials — Vera teaches the recipes for 1 LP each.
  {
    id: 'itpo_extractHp',
    nameKey: 'itpo_extractHp',
    category: 'potion',
    value: 60, // Value_HpExtrakt
    icon: 'potion-extract-hp',
    stackable: true,
    use: { kind: 'restoreHp', amount: 100 } // HP_Extrakt
  },
  {
    id: 'itpo_extractMana',
    nameKey: 'itpo_extractMana',
    category: 'potion',
    value: 60,
    icon: 'potion-extract-mana',
    stackable: true,
    use: { kind: 'restoreMana', amount: 100 }
  },
  // ── the BIG tier (G2's Elixier-strength restore): the round-bellied field
  //    flask that turns a lost fight. 2 LP recipes, root-tier plants.
  {
    id: 'itpo_potionHpBig',
    nameKey: 'itpo_potionHpBig',
    category: 'potion',
    value: 140,
    icon: 'potion-big-hp',
    stackable: true,
    use: { kind: 'restoreHp', amount: 200 }
  },
  {
    id: 'itpo_potionManaBig',
    nameKey: 'itpo_potionManaBig',
    category: 'potion',
    value: 140,
    icon: 'potion-big-mana',
    stackable: true,
    use: { kind: 'restoreMana', amount: 200 }
  },
  // ── Vera's BATTLE draughts — timed buffs (see buffs.ts; not persisted).
  //    Attack raises strength AND dexterity so every weapon school profits;
  //    defense is flat resist against all four damage types.
  {
    id: 'itpo_potionAttack',
    nameKey: 'itpo_potionAttack',
    category: 'potion',
    value: 120,
    icon: 'potion-boost-attack',
    stackable: true,
    use: { kind: 'buffAttack', ms: 120_000, amount: 15 }
  },
  {
    id: 'itpo_potionDefense',
    nameKey: 'itpo_potionDefense',
    category: 'potion',
    value: 120,
    icon: 'potion-boost-defense',
    stackable: true,
    use: { kind: 'buffDefense', ms: 120_000, amount: 15 }
  },
  // ── permanent STAT-BOOST potions — the payoff of the alchemy chain. Every
  //    one is brewed from a legendary King's Sorrel (see recipes.ts); none is
  //    sold. +5 to an attribute, +20 max HP (a pool point is worth less than
  //    an attribute point, which feeds damage tiers directly).
  {
    id: 'itpo_elixirStr',
    nameKey: 'itpo_elixirStr',
    category: 'potion',
    value: 800, // Value_StrElixier
    icon: 'potion-stat-str',
    stackable: true,
    use: { kind: 'permStrength', amount: 5 } // STR_Elixier
  },
  {
    id: 'itpo_elixirDex',
    nameKey: 'itpo_elixirDex',
    category: 'potion',
    value: 800, // mirrors elixirStr — G2 prices DEX_Elixier alongside it
    icon: 'potion-stat-dex',
    stackable: true,
    use: { kind: 'permDexterity', amount: 5 }
  },
  {
    id: 'itpo_elixirHp',
    nameKey: 'itpo_elixirHp',
    category: 'potion',
    value: 1000,
    icon: 'potion-stat-hp',
    stackable: true,
    // The ONLY source of max HP besides levelling (+12/level, progression.ts).
    // +20 ≈ a level and a half of pool — meaningful, still behind the curve.
    use: { kind: 'permHpMax', amount: 20 }
  },
  {
    id: 'itpo_elixirMana',
    nameKey: 'itpo_elixirMana',
    category: 'potion',
    value: 1000,
    icon: 'potion-stat-mana',
    stackable: true,
    // Mana max is otherwise LP-only (Konstantin, cap 120), so this is the one
    // way a non-caster ever widens the pool — and the one way a caster passes
    // that cap. +5 keeps it a supplement to training, not a bypass.
    use: { kind: 'permManaMax', amount: 5 }
  },
  // ── Alchemist Vera's TWO apprentice-only master elixirs. Brewed only from
  //    recipes she teaches her own apprentice (see recipes/alchemy.ts +
  //    trainers.ts); never merchant-stocked, so `isSelfSourcedItem` is true and
  //    her 70% job sell-rate applies. Priced above the flat elixirs — these are
  //    percentage-scaling perks, not fixed +3/+5 bumps.
  {
    id: 'itpo_elixirArcaneWell',
    nameKey: 'itpo_elixirArcaneWell',
    category: 'potion',
    value: 1500,
    icon: 'elixir-arcane',
    stackable: true,
    // Permanent +10% of current max mana (scales with the pool you already hold).
    use: { kind: 'permManaMaxPct', amount: 0.10 }
  },
  {
    id: 'itpo_elixirWarMastery',
    nameKey: 'itpo_elixirWarMastery',
    category: 'potion',
    value: 1500,
    icon: 'elixir-mastery',
    stackable: true,
    // Permanent +5 points to every weapon skill (1H/2H/bow/crossbow), capped at 100.
    use: { kind: 'permWeaponSkillsPct', amount: 0.05 }
  },
  // ── food (ITEM_KAT_FOOD) ───────────────────────────────────────────────
  {
    id: 'itfo_apple',
    nameKey: 'itfo_apple',
    category: 'food',
    value: 8, // Value_Apple
    icon: 'apple',
    stackable: true,
    use: { kind: 'nourish', hp: 3 } // HP_Apple
  },
  {
    id: 'itfo_bread',
    nameKey: 'itfo_bread',
    category: 'food',
    value: 20, // Value_Bread
    icon: 'bread',
    stackable: true,
    use: { kind: 'nourish', hp: 10 } // HP_Bread
  },
  {
    id: 'itfo_meat',
    nameKey: 'itfo_meat',
    category: 'food',
    value: 6, // Value_Meat
    icon: 'meat',
    stackable: true,
    use: { kind: 'nourish', hp: 12 } // HP_Meat
  },
  {
    id: 'itfo_grilledMeat',
    nameKey: 'itfo_grilledMeat',
    category: 'food',
    value: 12,
    icon: 'meat-grilled',
    stackable: true,
    use: { kind: 'nourish', hp: 26 } // cooked at a stove — heals far more than raw
  },
  {
    id: 'itfo_mushroom',
    nameKey: 'itfo_mushroom',
    category: 'food',
    value: 4,
    icon: 'mushroom',
    stackable: true,
    // foraged in caves/woods. The one item behind every forage kind
    // (mushroomBrown/Red/Cave all map here), so its small mana top-up is what
    // makes "all mushrooms replenish mana" true everywhere.
    use: { kind: 'nourish', hp: 8, mana: 3 }
  },
  {
    // raw grain — a recipe input only, never eaten as-is. Priced between
    // mushroom (4) and apple (8): a staple, cheaper than fruit.
    id: 'itfo_rice',
    nameKey: 'itfo_rice',
    category: 'food',
    value: 4,
    icon: 'rice',
    stackable: true
  },
  {
    // the second fruit beside `apple`, foraged from bushes. Sits just under
    // apple's 3 HP but carries a little mana, so fruit ≠ pure meat healing.
    id: 'itfo_berry',
    nameKey: 'itfo_berry',
    category: 'food',
    value: 5,
    icon: 'berry',
    stackable: true,
    use: { kind: 'nourish', hp: 2, mana: 2 }
  },
  // ── hunting trophies (harvested from beasts, gated on skinning/horn skills)
  //    `skin` is the raw drop; `fell`/`monsterHorn` are sellable trophies.
  { id: 'itmi_skin', nameKey: 'itmi_skin', category: 'misc', value: 6, icon: 'skin', stackable: true },
  // ── leather chain (crafted at the tanning rack, NOT dropped): skin → leather
  //    → hardened leather. `leather` used to be a beast drop; it is now the
  //    tanned product and the base input of the armour chain.
  { id: 'itmi_leather', nameKey: 'itmi_leather', category: 'misc', value: 14, icon: 'leather', stackable: true },
  { id: 'itmi_hardenedLeather', nameKey: 'itmi_hardenedLeather', category: 'misc', value: 40, icon: 'hardened-leather', stackable: true },
  { id: 'ittr_fur', nameKey: 'ittr_fur', category: 'misc', value: 35, icon: 'fell', stackable: true },
  { id: 'ittr_horn', nameKey: 'ittr_horn', category: 'misc', value: 45, icon: 'monster-horn', stackable: true },
  // ── expanded hunting trophies (see data/trophies.ts for the per-monster
  //    table). Icons are TEMPORARY reuses of the nearest existing sprite —
  //    dedicated art (teeth/claw/wing/scale/hearth/poison) is still owed via
  //    the ultra-high-fidelity-assets pipeline.
  { id: 'ittr_teeth', nameKey: 'ittr_teeth', category: 'misc', value: 12, icon: 'monster-horn', stackable: true },
  { id: 'ittr_claw', nameKey: 'ittr_claw', category: 'misc', value: 18, icon: 'monster-horn', stackable: true },
  { id: 'ittr_wing', nameKey: 'ittr_wing', category: 'misc', value: 22, icon: 'fell', stackable: true },
  { id: 'ittr_scale', nameKey: 'ittr_scale', category: 'misc', value: 30, icon: 'skin', stackable: true },
  { id: 'ittr_hearth', nameKey: 'ittr_hearth', category: 'misc', value: 90, icon: 'gem', stackable: true },
  { id: 'ittr_poison', nameKey: 'ittr_poison', category: 'misc', value: 25, icon: 'flask', stackable: true },
  // ── crafting reagents for the job system (alchemy/smithing/cooking recipes):
  //    charcoal + sulfur are the mineral bases, high-proof spirit the solvent, and
  //    `fat` (rendered tallow) the binder/fuel. `fat` drops off EVERY molerat kill
  //    (base loot, no skinning talent needed — see rollCorpseLoot); the other three
  //    are bought/found. All plain stackable misc reagents. ──
  { id: 'itmi_charcoal', nameKey: 'itmi_charcoal', category: 'misc', value: 4, icon: 'charcoal', stackable: true },
  { id: 'itmi_sulfur', nameKey: 'itmi_sulfur', category: 'misc', value: 6, icon: 'sulfur', stackable: true },
  { id: 'itmi_alcohol', nameKey: 'itmi_alcohol', category: 'misc', value: 12, icon: 'alcohol', stackable: true },
  { id: 'itmi_fat', nameKey: 'itmi_fat', category: 'misc', value: 5, icon: 'fat', stackable: true },
  // ── written documents (ITEM_KAT_DOCS) ──────────────────────────────────
  {
    id: 'itwr_map',
    nameKey: 'itwr_map',
    category: 'docs',
    value: 60,
    icon: 'map',
    use: { kind: 'openMap', mapId: 'town' },
    consumable: false
  },
  // dungeon floor maps — one per floor, bought from Bartok or found below. Priced
  // up with depth (a deeper survey is dearer). Reuse the `map` icon.
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `itwr_mapFloor${i + 1}`,
    nameKey: `itwr_mapFloor${i + 1}`,
    category: 'docs' as const,
    value: 40 + i * 20,
    icon: 'map',
    use: { kind: 'openMap' as const, mapId: `floor${i + 1}` },
    consumable: false
  })),
  // ── readable books & message scrolls (open a parchment reader; see books.ts) ──
  { id: 'itwr_bookFounding', nameKey: 'itwr_bookFounding', category: 'docs', value: 45, icon: 'book', use: { kind: 'openBook', bookId: 'bookFounding' }, consumable: false },
  { id: 'itwr_bookDescents', nameKey: 'itwr_bookDescents', category: 'docs', value: 45, icon: 'book', use: { kind: 'openBook', bookId: 'bookDescents' }, consumable: false },
  { id: 'itwr_noticeBounty', nameKey: 'itwr_noticeBounty', category: 'docs', value: 5, icon: 'note', use: { kind: 'openBook', bookId: 'noticeBounty' }, consumable: false },
  // the King's sealed writ (stage 3 of the King's Proving, DIA_KING) — carried
  // to Mayor Aldric strictly by night. Sealed: it cannot be read, only borne.
  // Worth nothing to a fence; worth everything to the crown.
  { id: 'itwr_royalWrit', nameKey: 'itwr_royalWrit', category: 'docs', value: 0, icon: 'note', consumable: false },
  {
    id: 'itwr_tabletDex',
    nameKey: 'itwr_tabletDex',
    category: 'docs',
    value: 450,
    icon: 'tablet-dex',
    use: { kind: 'permDexterity', amount: 2 } // Addon stone-plate pattern
  },
  // ── miscellaneous (ITEM_KAT_NONE) ──────────────────────────────────────
  {
    id: 'itmi_keyRusty',
    nameKey: 'itmi_keyRusty',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    // Floor 5 vault key — carried by the abyss boss (its "stomach" loot)
    id: 'itmi_keyAbyssVault',
    nameKey: 'itmi_keyAbyssVault',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    // Floor 8 vault key — carried by the ice golem boss
    id: 'itmi_keyGlacierVault',
    nameKey: 'itmi_keyGlacierVault',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    // Floor 3 bandit-cage key — carried by the camp's ringleader (a keyDrop).
    // Opens the hostage's cage. Worthless to sell — it's a quest key.
    id: 'itmi_cageKey',
    nameKey: 'itmi_cageKey',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    id: 'itmi_lockpick',
    nameKey: 'itmi_lockpick',
    category: 'misc',
    value: 10,
    icon: 'lockpick',
    stackable: true
  },
  {
    id: 'itmi_torch',
    nameKey: 'itmi_torch',
    category: 'misc',
    value: 5,
    icon: 'torch',
    stackable: true
  },
  {
    id: 'itmi_gold',
    nameKey: 'itmi_gold',
    category: 'misc',
    value: 1,
    icon: 'gold',
    stackable: true
  },
  // ── mining: tool + raw ores ──
  {
    // A TOOL, not a weapon: no equipKind (an equip slot would make it the
    // player's melee weapon), no `use`. Mining gates on countOf('pickaxe') > 0,
    // exactly like `lockpick` and `torch`.
    id: 'itmi_pickaxe',
    nameKey: 'itmi_pickaxe',
    category: 'misc',
    value: 25,
    icon: 'pickaxe'
  },
  {
    id: 'itmi_ironOre',
    nameKey: 'itmi_ironOre',
    category: 'misc',
    value: 8,
    icon: 'iron-ore',
    stackable: true
  },
  {
    id: 'itmi_goldOre',
    nameKey: 'itmi_goldOre',
    category: 'misc',
    value: 30,
    icon: 'gold-ore',
    stackable: true
  },
  {
    id: 'itmi_stoneChunk',
    nameKey: 'itmi_stoneChunk',
    category: 'misc',
    value: 2,
    icon: 'stone-chunk',
    stackable: true
  },
  {
    // A cut gemstone — the goldsmith's raw material. Never mined and never
    // shop-stocked: it is cut from the bodies of the deep's greatest monsters
    // (see data/trophies.ts, gated on the Armoury's `hornCutting`), which is why
    // it is `isSelfSourcedItem` and so sells at Isolde's elevated jeweller rate.
    // Priced dear — a raw material worth a small blade on its own.
    id: 'itmi_gem',
    nameKey: 'itmi_gem',
    category: 'misc',
    value: 240,
    icon: 'gem',
    stackable: true
  },
  // ── lumberjacking: tool + felled wood ──
  {
    // The mining `pickaxe`'s twin: a TOOL, not a weapon. No equipKind (an equip
    // slot would make it the player's melee axe — it is a woodcutter's tool, not
    // `axeBattle`), no `use`. Chopping gates on countOf('lumberAxe') > 0.
    id: 'itmi_lumberAxe',
    nameKey: 'itmi_lumberAxe',
    category: 'misc',
    value: 25, // the pickaxe's price — the same class of tool from the same shops
    icon: 'lumber-axe'
  },
  {
    // What a tree gives up per chop and the sole input of the woodworking bench.
    // Value 10: the highest-value raw gather, so PROCESSING it into sticks →
    // arrows/bolts (each sold at the 1-gold floor) is where the profit is, not
    // dumping raw stems on a trader (10/5 = 2 gold each).
    id: 'itmi_woodStem',
    nameKey: 'itmi_woodStem',
    category: 'misc',
    value: 10,
    icon: 'wood-stem',
    stackable: true
  },
  {
    // The bench splits one stem into 20 sticks — the shared shaft stock for
    // bolts, arrows and lockpicks. Priced so 20 sticks ≈ one stem (value 5).
    id: 'itmi_woodStick',
    nameKey: 'itmi_woodStick',
    category: 'misc',
    value: 1,
    icon: 'wood-stick',
    stackable: true
  },
  // ── crafting materials + intermediates (P11) ──
  {
    id: 'itmi_rawSteel',
    nameKey: 'itmi_rawSteel',
    category: 'misc',
    value: 20,
    icon: 'raw-steel',
    stackable: true
  },
  {
    id: 'itmi_heatedSteel',
    nameKey: 'itmi_heatedSteel',
    category: 'misc',
    value: 22,
    icon: 'heated-steel',
    stackable: true
  },
  {
    id: 'itmi_roughBlade',
    nameKey: 'itmi_roughBlade',
    category: 'misc',
    value: 60,
    icon: 'rough-blade',
    stackable: true
  },
  {
    id: 'itfo_herb',
    nameKey: 'itfo_herb',
    category: 'food',
    value: 8,
    icon: 'herb',
    stackable: true
  },
  // ── alchemy plants (ITEM_KAT_FOOD in G2 — eaten raw OR brewed) ──────────
  //    Values and restores are G2's verbatim (Constants.d:11-19,30). The tiers
  //    are deliberately shallow: a plant is a top-up you graze while walking,
  //    NOT a potion. Even the best root (30 HP) is under potionHp's flat 50,
  //    which is what keeps foraging a supplement rather than a replacement.
  //    `herb` above stays the generic alchemy/cooking filler these do not
  //    replace — several cooking recipes still take it. See alchemy-job.md.
  {
    id: 'itfo_healPlant', nameKey: 'itfo_healPlant', category: 'food',
    value: 20, icon: 'heal-plant', stackable: true,
    use: { kind: 'nourish', hp: 10 } // Value_Health_Herb_01 / HP_Health_Herb_01
  },
  {
    id: 'itfo_healHerb', nameKey: 'itfo_healHerb', category: 'food',
    value: 40, icon: 'heal-herb', stackable: true,
    use: { kind: 'nourish', hp: 20 } // Value_Health_Herb_02 / HP_Health_Herb_02
  },
  {
    id: 'itfo_healRoot', nameKey: 'itfo_healRoot', category: 'food',
    value: 60, icon: 'heal-root', stackable: true,
    use: { kind: 'nourish', hp: 30 } // Value_Health_Herb_03 / HP_Health_Herb_03
  },
  // the mana line is CHEAPER than the health line at every tier (10/20/40 vs
  // 20/40/60) but restores less — G2 prices mana low because a mana pool starts
  // at 10 and only a caster build ever grows it.
  {
    id: 'itfo_manaNettle', nameKey: 'itfo_manaNettle', category: 'food',
    value: 10, icon: 'mana-nettle', stackable: true,
    use: { kind: 'nourish', mana: 10 } // Value_Mana_Herb_01 / Mana_Mana_Herb_01
  },
  {
    id: 'itfo_manaHerb', nameKey: 'itfo_manaHerb', category: 'food',
    value: 20, icon: 'mana-herb', stackable: true,
    use: { kind: 'nourish', mana: 15 } // Value_Mana_Herb_02 / Mana_Mana_Herb_02
  },
  {
    id: 'itfo_manaRoot', nameKey: 'itfo_manaRoot', category: 'food',
    value: 40, icon: 'mana-root', stackable: true,
    use: { kind: 'nourish', mana: 20 } // Value_Mana_Herb_03 / Mana_Mana_Herb_03
  },
  {
    id: 'itfo_swiftLeaf', nameKey: 'itfo_swiftLeaf', category: 'food',
    value: 100, icon: 'swift-leaf', stackable: true,
    // G2's Snapperkraut: Use_Speed_Herb_01 applies a sprint overlay for
    // Speed_Boost = 15000 ms. The engine there swaps the run animation; we have
    // no MDS overlays, so the equivalent is a movement multiplier of the same
    // duration. 1.5 is a clear gain without outrunning the AI's pursuit speed.
    use: { kind: 'sprint', ms: 15000, mult: 1.5 }
  },
  {
    id: 'itfo_kingsSorrel', nameKey: 'itfo_kingsSorrel', category: 'food',
    value: 500, icon: 'kings-sorrel', stackable: true,
    // G2's Kronstöckel (Value_Perm_Herb = 500, HP_Perm_Herb = 5). Eating it is
    // a WASTE and is meant to be: 5 HP for 500 gold. Its worth is as the base of
    // every permanent elixir (see recipes.ts) — the trap is deliberate, and the
    // reason it is the only plant whose sale value dwarfs its use.
    use: { kind: 'nourish', hp: 5 }
  },
  {
    id: 'itmi_flask',
    nameKey: 'itmi_flask',
    category: 'misc',
    value: 10,
    icon: 'flask',
    stackable: true
  },
  {
    id: 'itfo_stew',
    nameKey: 'itfo_stew',
    category: 'food',
    value: 30,
    icon: 'stew',
    stackable: true,
    use: { kind: 'nourish', hp: 40 }
  },
  // ── cooked dishes (learned from recipe scrolls, made at the cauldron) ─────
  //    Calibrated onto the existing ladder: apple 3 → bread 10 → meat 12 →
  //    grilled 26 → stew 40, with potionHp/potionMana at a flat 50. Every dish
  //    is worth more than the sum of its inputs, or the recipe would be a loss.
  {
    // a baked staple: the bread you make yourself, so it beats plain bread (10)
    // without reaching the meat dishes.
    id: 'itfo_riceBread',
    nameKey: 'itfo_riceBread',
    category: 'food',
    value: 26, // inputs: rice ×2 (8) + herb (8) = 16
    icon: 'rice-bread',
    stackable: true,
    use: { kind: 'nourish', hp: 22 }
  },
  {
    // fruit-based, so it leans mana: a balanced pick-me-up rather than a heal.
    id: 'itfo_fruitSalad',
    nameKey: 'itfo_fruitSalad',
    category: 'food',
    value: 34, // inputs: apple ×2 (16) + berry ×2 (10) = 26
    icon: 'fruit-salad',
    stackable: true,
    use: { kind: 'nourish', hp: 12, mana: 12 }
  },
  {
    // the big meat cure — the best FLAT heal in the game, ahead of stew (40)
    // and even the healing potion (50), which is what pays for the meat ×3.
    id: 'itfo_meatHangover',
    nameKey: 'itfo_meatHangover',
    category: 'food',
    value: 55, // inputs: meat ×3 (18) + rice (4) + herb (8) = 30
    icon: 'meat-hangover',
    stackable: true,
    use: { kind: 'nourish', hp: 60 }
  },
  {
    // mushroom-based → mana, like its ingredient. Same total as stew (40),
    // split across both bars instead of all HP.
    id: 'itfo_mushroomStew',
    nameKey: 'itfo_mushroomStew',
    category: 'food',
    value: 40, // inputs: mushroom ×3 (12) + herb (8) = 20
    icon: 'mushroom-stew',
    stackable: true,
    use: { kind: 'nourish', hp: 25, mana: 15 }
  },
  // The two percentual dishes. They scale with the player's max, so they only
  // get stronger as the run goes on — kept deliberately rare and expensive
  // (value ≈ 3× a flat dish) so they stay a treat, not a staple.
  {
    id: 'itfo_heartyRoast',
    nameKey: 'itfo_heartyRoast',
    category: 'food',
    value: 120, // inputs: grilledMeat ×2 (24) + rice (4) + herb ×2 (16) = 44
    icon: 'hearty-roast',
    stackable: true,
    use: { kind: 'nourish', hpPct: 40 }
  },
  {
    // manaMax trains all the way to 120, so 60% is worth far more than the
    // mana potion's flat 50 late on — hence the highest food value in the set.
    id: 'itfo_arcaneBroth',
    nameKey: 'itfo_arcaneBroth',
    category: 'food',
    value: 140, // inputs: mushroom ×4 (16) + berry ×2 (10) + herb ×2 (16) = 42
    icon: 'arcane-broth',
    stackable: true,
    use: { kind: 'nourish', hp: 10, manaPct: 60 }
  },
  // ── recipe scrolls (ITEM_KAT_DOCS) ───────────────────────────────────────
  //    Bought from merchants or found as dungeon loot; reading one teaches the
  //    cooking recipe permanently, then the scroll is consumed. Each is priced
  //    well above a single serving of its dish — you buy the recipe once and
  //    cook it forever, so the scroll must never be the cheap way to one meal.
  //    All share the one `recipe` icon.
  {
    id: 'itwr_recipeRiceBread',
    nameKey: 'itwr_recipeRiceBread',
    category: 'docs',
    value: 60, // ≈ 2× a riceBread (26) — everyday, sold by the general trader
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'bakeRiceBread' }
  },
  {
    id: 'itwr_recipeFruitSalad',
    nameKey: 'itwr_recipeFruitSalad',
    category: 'docs',
    value: 70, // ≈ 2× a fruitSalad (34)
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'makeFruitSalad' }
  },
  {
    id: 'itwr_recipeMeatHangover',
    nameKey: 'itwr_recipeMeatHangover',
    category: 'docs',
    value: 90, // the best flat heal — dearest of the everyday recipes
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookMeatHangover' }
  },
  {
    id: 'itwr_recipeMushroomStew',
    nameKey: 'itwr_recipeMushroomStew',
    category: 'docs',
    value: 80, // ≈ 2× a mushroomStew (40)
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookMushroomStew' }
  },
  // The percentual pair — the payoff recipes. Priced out of impulse range so
  // that finding one in a deep chest still feels like the real reward.
  {
    id: 'itwr_recipeHeartyRoast',
    nameKey: 'itwr_recipeHeartyRoast',
    category: 'docs',
    value: 180,
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookHeartyRoast' }
  },
  {
    id: 'itwr_recipeArcaneBroth',
    nameKey: 'itwr_recipeArcaneBroth',
    category: 'docs',
    value: 200,
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'brewArcaneBroth' }
  },
  {
    // SCROLL-WRITING recipe scroll — reading it teaches the Fireball-scroll
    // recipe (the scroll desk's `learned` gate). Also taught by Haynold for LP;
    // priced ≈ 2× the finished scrollFireball (80) as a combat-grade craft.
    id: 'itwr_recipeScrollFireball',
    nameKey: 'itwr_recipeScrollFireball',
    category: 'docs',
    value: 160,
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'writeScrollFireball' }
  },

  // ── weapon-smithing chain items (GENERATED from data/weaponsmith.ts): the
  //    iron bar plus each pattern's glowing → blunt intermediates ──
  ...WEAPONSMITH_ITEMS
]

/**
 * Every spell (data/spells.ts) is cast from a RUNE (reusable) and/or a SCROLL
 * (single-use). Rather than hand-author two items per spell — and risk missing
 * one — the rune/scroll `ItemDef`s are DERIVED from the SPELLS table: any
 * spell whose rune/scroll id isn't already hand-defined above gets a generated
 * entry. Icons are per-element (a rune/scroll reads its tree at a glance; the
 * NAME + the in-play VFX identify the exact spell). Values scale with the
 * spell's magic circle.
 */
const RUNE_ICON: Record<SpellElement, string> = {
  fire: 'rune-fire', ice: 'rune-ice', magic: 'rune-fire'
}
/** Each spell scroll has its OWN icon (a parchment inked with that spell's glyph
 *  — see scripts/textures/scroll-icons.mjs), so a held/hotbarred scroll names the
 *  spell AND reads as a scroll (not a rune). `item-scroll-<spellId lowercased>`. */
const scrollIconFor = (spellId: string): string => `scroll-${spellId.toLowerCase()}`
const generatedSpellItems = (): ItemDef[] => {
  const have = new Set(defs.map((d) => d.id))
  const out: ItemDef[] = []
  for (const s of Object.values(SPELLS)) {
    if (s.runeItem && !have.has(s.runeItem)) {
      out.push({ id: s.runeItem, nameKey: s.runeItem, category: 'rune', value: 300 + s.circle * 300, icon: RUNE_ICON[s.element] })
      have.add(s.runeItem)
    }
    if (s.scrollItem && !have.has(s.scrollItem)) {
      out.push({ id: s.scrollItem, nameKey: s.scrollItem, category: 'rune', value: 50 + s.circle * 40, icon: scrollIconFor(s.id), stackable: true })
      have.add(s.scrollItem)
    }
  }
  return out
}

/**
 * Bags: a general EMPTY pouch, and a TESTING pouch that unpacks 1× of every
 * spell rune and 10× of every spell scroll (derived from SPELLS so it stays
 * complete). Using the spell bag spills the lot into the pack and consumes it.
 */
const bagItems = (): ItemDef[] => {
  const contents: Array<{ id: string; count: number }> = []
  for (const s of Object.values(SPELLS)) {
    if (s.runeItem) contents.push({ id: s.runeItem, count: 1 })
    if (s.scrollItem) contents.push({ id: s.scrollItem, count: 10 })
  }
  return [
    { id: 'itmi_bagEmpty', nameKey: 'itmi_bagEmpty', category: 'misc', value: 10, icon: 'bag', stackable: true },
    { id: 'itmi_bagSpells', nameKey: 'itmi_bagSpells', category: 'misc', value: 0, icon: 'bag-spells', consumable: true, use: { kind: 'unpackBag', contents } }
  ]
}

export const ITEMS: Readonly<Record<string, ItemDef>> = Object.fromEntries(
  [...defs, ...generatedSpellItems(), ...bagItems()].map((d) => [d.id, d])
)

// ─── Dynamic item registry (custom spellcraft — systems/spellcraft.ts) ──────
// Runtime-created items (custom-spell runes/scrolls) register here so
// `itemDef` resolves them everywhere (inventory validation, icons, trading).
// Static ITEMS always win on id collision. Re-registered from the persisted
// custom-spell list at module init so save/load survives a reload.
const DYNAMIC_ITEMS = new Map<string, ItemDef>()

export const registerDynamicItem = (def: ItemDef): void => {
  DYNAMIC_ITEMS.set(def.id, def)
}

export const unregisterDynamicItem = (id: string): void => {
  DYNAMIC_ITEMS.delete(id)
}

export const itemDef = (id: string): ItemDef | undefined => ITEMS[id] ?? DYNAMIC_ITEMS.get(id)

/**
 * LEGACY-ID MIGRATION. Every item was given an `it??_` category prefix
 * (`runeFire` → `itru_runeFire`, `swordShort` → `itmw_swordShort`, …). Saves
 * written BEFORE that rename hold the old, un-prefixed ids; loaders drop any id
 * with no `itemDef`, so those items — runes, scrolls, weapons, everything —
 * silently vanished on load (and spell-hotbar slots pointed at dead ids: the
 * "magic rune/spell equipment stopped working" report). This maps an old id
 * forward to its current one. Built once from the table by stripping the prefix
 * (suffix → full new id); ids that already resolve pass through untouched. */
const LEGACY_ID_MAP: Record<string, string> = (() => {
  const m: Record<string, string> = {}
  for (const id of Object.keys(ITEMS)) {
    const suffix = id.replace(/^it[a-z]{2}_/, '')
    if (suffix !== id && !(suffix in m) && !ITEMS[suffix]) m[suffix] = id
  }
  // two SEMANTIC renames the generic suffix-strip above can't derive — the old
  // id isn't merely un-prefixed, it was renamed outright as part of the new
  // trophy-category system (see data/trophies.ts): `fell` (a bear pelt) folded
  // into the generic `ittr_fur` category, `monsterHorn` into `ittr_horn`.
  m.fell = 'ittr_fur'
  m.monsterHorn = 'ittr_horn'
  return m
})()

/** Map a (possibly legacy) item id to the current one — a no-op for ids that
 *  already resolve, the prefixed id for a known legacy id, else unchanged.
 *  Custom-spellcraft rune/scroll ids (`rune_<spellId>` / `scroll_<spellId>`)
 *  are NOT in the static `ITEMS` table (they're runtime-registered), so
 *  `LEGACY_ID_MAP` can't derive them — handled with a direct prefix check
 *  instead, matching the same `itru_`/`itsc_` rename spellcraft.ts's
 *  `runeItemIdFor`/`scrollItemIdFor` went through. */
export const migrateItemId = (id: string): string => {
  if (itemDef(id)) return id
  if (LEGACY_ID_MAP[id]) return LEGACY_ID_MAP[id]
  if (id.startsWith('rune_')) return `itru_${id}`
  if (id.startsWith('scroll_')) return `itsc_${id}`
  return id
}

/** The one special currency item (G2: ItMi_Gold). */
export const GOLD_ID = 'itmi_gold'
