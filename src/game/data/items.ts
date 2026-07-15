import type { ItemDef } from '../defs/ItemDef'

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
    id: 'dagger',
    nameKey: 'dagger',
    category: 'melee',
    value: 5, // ItMw_1h_Vlk_Dagger
    icon: 'dagger',
    damage: 5,
    damageType: 'edge',
    range: 50,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 5 }
  },
  {
    id: 'swordShort',
    nameKey: 'swordShort',
    category: 'melee',
    value: 250, // Militia short sword (Damage_ShortSword1)
    icon: 'sword-short',
    damage: 20,
    damageType: 'edge',
    range: 50,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 10 }
  },
  {
    id: 'swordWar',
    nameKey: 'swordWar',
    category: 'melee',
    value: 900,
    icon: 'sword-war',
    damage: 40,
    damageType: 'edge',
    range: 70,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 40 }
  },
  {
    id: 'axeBattle',
    nameKey: 'axeBattle',
    category: 'melee',
    value: 1200,
    icon: 'axe-battle',
    damage: 55,
    damageType: 'edge',
    range: 80,
    twoHanded: true,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 50 }
  },
  // ── ranged (ITEM_KAT_FF) ───────────────────────────────────────────────
  {
    id: 'bowShort',
    nameKey: 'bowShort',
    category: 'ranged',
    value: 100, // Value_Kurzbogen
    icon: 'bow-short',
    damage: 15, // Damage_Kurzbogen
    damageType: 'point',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 10 }, // Condition_Kurzbogen
    usesAmmo: 'arrow'
  },
  {
    id: 'crossbowLight',
    nameKey: 'crossbowLight',
    category: 'ranged',
    value: 450,
    icon: 'crossbow-light',
    damage: 45,
    damageType: 'point',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 30 }, // G2 crossbows gate on STR
    usesAmmo: 'bolt'
  },
  // ── ammo (ITEM_KAT_MUN) ────────────────────────────────────────────────
  {
    id: 'arrow',
    nameKey: 'arrow',
    category: 'ammo',
    value: 2,
    icon: 'arrow',
    stackable: true,
    damageType: 'point'
  },
  {
    // recovered from a cracked shaft — worthless to sell, but the arrowhead +
    // wood can be reforged into fresh arrows at a fletcher
    id: 'crackedArrow',
    nameKey: 'crackedArrow',
    category: 'misc',
    value: 0,
    icon: 'arrow',
    stackable: true
  },
  {
    id: 'bolt',
    nameKey: 'bolt',
    category: 'ammo',
    value: 3,
    icon: 'bolt',
    stackable: true,
    damageType: 'point'
  },
  // ── armor (ITEM_KAT_ARMOR) ─────────────────────────────────────────────
  {
    id: 'armorLeather',
    nameKey: 'armorLeather',
    category: 'armor',
    value: 350,
    icon: 'armor-leather',
    protection: 15, // IT_Armor.d low tier
    equipKind: 'armor'
  },
  {
    id: 'armorGuard',
    nameKey: 'armorGuard',
    category: 'armor',
    value: 1600,
    icon: 'armor-guard',
    protection: 40, // IT_Armor.d mid tier
    equipKind: 'armor'
  },
  // ── runes & scrolls (ITEM_KAT_RUNE) ────────────────────────────────────
  {
    id: 'runeFire',
    nameKey: 'runeFire',
    category: 'rune',
    value: 500,
    icon: 'rune-fire'
    // castable from P4 on — inventory item until then
  },
  {
    id: 'scrollFire',
    nameKey: 'scrollFire',
    category: 'rune',
    value: 80,
    icon: 'scroll-fire',
    stackable: true
  },
  {
    id: 'runeIce',
    nameKey: 'runeIce',
    category: 'rune',
    value: 750,
    icon: 'rune-ice'
  },
  {
    id: 'scrollFireball',
    nameKey: 'scrollFireball',
    category: 'rune',
    value: 150,
    icon: 'scroll-fireball',
    stackable: true
  },
  {
    id: 'runeFireStorm',
    nameKey: 'runeFireStorm',
    category: 'rune',
    value: 1200,
    icon: 'rune-storm'
  },
  {
    id: 'scrollFireStorm',
    nameKey: 'scrollFireStorm',
    category: 'rune',
    value: 300,
    icon: 'scroll-fireball',
    stackable: true
  },
  {
    // teleports the player back INTO the dungeon; without one you must walk out
    // the entrance portal (which returns to town, not the previous floor)
    id: 'scrollReturn',
    nameKey: 'scrollReturn',
    category: 'misc',
    value: 150,
    icon: 'scroll-return',
    stackable: true,
    use: { kind: 'returnToDungeon' },
    consumable: true
  },
  // ── magic accessories (ITEM_KAT_MAGIC) ─────────────────────────────────
  {
    id: 'ringStr',
    nameKey: 'ringStr',
    category: 'magic',
    value: 250,
    icon: 'ring-str',
    equipKind: 'ring',
    equipBonus: { strength: 5 } // ItRi_Str_01 pattern
  },
  {
    id: 'ringDex',
    nameKey: 'ringDex',
    category: 'magic',
    value: 250,
    icon: 'ring-dex',
    equipKind: 'ring',
    equipBonus: { dexterity: 5 }
  },
  {
    id: 'amuletMana',
    nameKey: 'amuletMana',
    category: 'magic',
    value: 450,
    icon: 'amulet-mana',
    equipKind: 'amulet',
    equipBonus: { manaMax: 10 }
  },
  // ── potions (ITEM_KAT_POTIONS) ─────────────────────────────────────────
  {
    id: 'potionHp',
    nameKey: 'potionHp',
    category: 'potion',
    value: 25, // Value_HpEssenz
    icon: 'potion-hp',
    stackable: true,
    use: { kind: 'restoreHp', amount: 50 } // HP_Essenz
  },
  {
    id: 'potionMana',
    nameKey: 'potionMana',
    category: 'potion',
    value: 25, // Value_ManaEssenz
    icon: 'potion-mana',
    stackable: true,
    use: { kind: 'restoreMana', amount: 50 } // Mana_Essenz
  },
  {
    id: 'elixirStr',
    nameKey: 'elixirStr',
    category: 'potion',
    value: 800, // Value_StrElixier
    icon: 'elixir-str',
    stackable: true,
    use: { kind: 'permStrength', amount: 3 } // STR_Elixier
  },
  // ── food (ITEM_KAT_FOOD) ───────────────────────────────────────────────
  {
    id: 'apple',
    nameKey: 'apple',
    category: 'food',
    value: 8, // Value_Apple
    icon: 'apple',
    stackable: true,
    use: { kind: 'restoreHp', amount: 3 } // HP_Apple
  },
  {
    id: 'bread',
    nameKey: 'bread',
    category: 'food',
    value: 20, // Value_Bread
    icon: 'bread',
    stackable: true,
    use: { kind: 'restoreHp', amount: 10 } // HP_Bread
  },
  {
    id: 'meat',
    nameKey: 'meat',
    category: 'food',
    value: 6, // Value_Meat
    icon: 'meat',
    stackable: true,
    use: { kind: 'restoreHp', amount: 12 } // HP_Meat
  },
  {
    id: 'grilledMeat',
    nameKey: 'grilledMeat',
    category: 'food',
    value: 12,
    icon: 'meat-grilled',
    stackable: true,
    use: { kind: 'restoreHp', amount: 26 } // cooked at a stove — heals far more than raw
  },
  {
    id: 'mushroom',
    nameKey: 'mushroom',
    category: 'food',
    value: 4,
    icon: 'mushroom',
    stackable: true,
    use: { kind: 'restoreHp', amount: 8 } // foraged in caves/woods
  },
  // ── hunting trophies (harvested from beasts, gated on skinning/horn skills)
  { id: 'leather', nameKey: 'leather', category: 'misc', value: 14, icon: 'leather', stackable: true },
  { id: 'fell', nameKey: 'fell', category: 'misc', value: 35, icon: 'fell', stackable: true },
  { id: 'monsterHorn', nameKey: 'monsterHorn', category: 'misc', value: 45, icon: 'monster-horn', stackable: true },
  // ── written documents (ITEM_KAT_DOCS) ──────────────────────────────────
  {
    id: 'map',
    nameKey: 'map',
    category: 'docs',
    value: 60,
    icon: 'map',
    use: { kind: 'read' },
    consumable: false
  },
  {
    id: 'tabletDex',
    nameKey: 'tabletDex',
    category: 'docs',
    value: 450,
    icon: 'tablet-dex',
    use: { kind: 'permDexterity', amount: 2 } // Addon stone-plate pattern
  },
  // ── miscellaneous (ITEM_KAT_NONE) ──────────────────────────────────────
  {
    id: 'keyRusty',
    nameKey: 'keyRusty',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    // Floor 5 vault key — carried by the abyss boss (its "stomach" loot)
    id: 'keyAbyssVault',
    nameKey: 'keyAbyssVault',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    // Floor 8 vault key — carried by the ice golem boss
    id: 'keyGlacierVault',
    nameKey: 'keyGlacierVault',
    category: 'misc',
    value: 1,
    icon: 'key-rusty'
  },
  {
    id: 'lockpick',
    nameKey: 'lockpick',
    category: 'misc',
    value: 10,
    icon: 'lockpick',
    stackable: true
  },
  {
    id: 'torch',
    nameKey: 'torch',
    category: 'misc',
    value: 5,
    icon: 'torch',
    stackable: true
  },
  {
    id: 'gold',
    nameKey: 'gold',
    category: 'misc',
    value: 1,
    icon: 'gold',
    stackable: true
  },
  // ── crafting materials + intermediates (P11) ──
  {
    id: 'rawSteel',
    nameKey: 'rawSteel',
    category: 'misc',
    value: 20,
    icon: 'raw-steel',
    stackable: true
  },
  {
    id: 'heatedSteel',
    nameKey: 'heatedSteel',
    category: 'misc',
    value: 22,
    icon: 'heated-steel',
    stackable: true
  },
  {
    id: 'roughBlade',
    nameKey: 'roughBlade',
    category: 'misc',
    value: 60,
    icon: 'rough-blade',
    stackable: true
  },
  {
    id: 'herb',
    nameKey: 'herb',
    category: 'food',
    value: 8,
    icon: 'herb',
    stackable: true
  },
  {
    id: 'flask',
    nameKey: 'flask',
    category: 'misc',
    value: 10,
    icon: 'flask',
    stackable: true
  },
  {
    id: 'stew',
    nameKey: 'stew',
    category: 'food',
    value: 30,
    icon: 'stew',
    stackable: true,
    use: { kind: 'restoreHp', amount: 40 }
  }
]

export const ITEMS: Readonly<Record<string, ItemDef>> = Object.fromEntries(
  defs.map((d) => [d.id, d])
)

export const itemDef = (id: string): ItemDef | undefined => ITEMS[id]

/** The one special currency item (G2: ItMi_Gold). */
export const GOLD_ID = 'gold'
