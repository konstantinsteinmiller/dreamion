import type { ItemDef } from '../defs/ItemDef'
import { SPELLS, type SpellElement } from './spells'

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
    damageType: 'strike',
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
    damageType: 'strike',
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
    damageType: 'strike',
    range: 70,
    equipKind: 'melee',
    cond: { attr: 'strength', value: 40 }
  },
  // fills the str-10 → str-40 gap between swordShort and swordWar
  {
    id: 'swordLong',
    nameKey: 'swordLong',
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
    id: 'axeBattle',
    nameKey: 'axeBattle',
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
    id: 'axeHand',
    nameKey: 'axeHand',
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
    id: 'axeWar',
    nameKey: 'axeWar',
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
    id: 'hammerWar',
    nameKey: 'hammerWar',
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
    id: 'clubWood',
    nameKey: 'clubWood',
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
    id: 'mace',
    nameKey: 'mace',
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
    id: 'morningStar',
    nameKey: 'morningStar',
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
    id: 'lanceIron',
    nameKey: 'lanceIron',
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
    id: 'lanceDragonslayer',
    nameKey: 'lanceDragonslayer',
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
  // ── ranged (ITEM_KAT_FF) ───────────────────────────────────────────────
  {
    id: 'bowShort',
    nameKey: 'bowShort',
    category: 'ranged',
    value: 100, // Value_Kurzbogen
    icon: 'bow-short',
    damage: 15, // Damage_Kurzbogen
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 10 }, // Condition_Kurzbogen
    usesAmmo: 'arrow'
  },
  // a taller, more powerful bow above bowShort
  {
    id: 'bowLong',
    nameKey: 'bowLong',
    category: 'ranged',
    value: 520,
    icon: 'bow-long',
    damage: 30,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'dexterity', value: 25 },
    usesAmmo: 'arrow'
  },
  {
    id: 'crossbowLight',
    nameKey: 'crossbowLight',
    category: 'ranged',
    value: 450,
    icon: 'crossbow-light',
    damage: 45,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 30 }, // G2 crossbows gate on STR
    usesAmmo: 'bolt'
  },
  // a heavier tier above crossbowLight
  {
    id: 'crossbowHeavy',
    nameKey: 'crossbowHeavy',
    category: 'ranged',
    value: 1600,
    icon: 'crossbow-heavy',
    damage: 72,
    damageType: 'pierce',
    equipKind: 'ranged',
    cond: { attr: 'strength', value: 48 },
    usesAmmo: 'bolt'
  },
  // ── ammo (ITEM_KAT_MUN) ────────────────────────────────────────────────
  {
    id: 'arrow',
    nameKey: 'arrow',
    category: 'ammo',
    value: 5,
    icon: 'arrow',
    stackable: true,
    damageType: 'pierce'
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
    id: 'armorLeather',
    nameKey: 'armorLeather',
    category: 'armor',
    value: 350,
    icon: 'armor-leather',
    resist: { blunt: 2, strike: 8, pierce: 5, magic: 0 }, // IT_Armor.d low tier (total 15)
    equipKind: 'armor'
  },
  {
    id: 'armorGuard',
    nameKey: 'armorGuard',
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
    id: 'armorLeatherLight',
    nameKey: 'armorLeatherLight',
    category: 'armor',
    value: 220,
    icon: 'armor-leather-light',
    resist: { blunt: 3, strike: 9, pierce: 6, magic: 0 }, // total 18
    equipKind: 'armor'
  },
  {
    id: 'armorLeatherMedium',
    nameKey: 'armorLeatherMedium',
    category: 'armor',
    value: 480,
    icon: 'armor-leather-medium',
    resist: { blunt: 4, strike: 14, pierce: 10, magic: 0 }, // total 28
    equipKind: 'armor'
  },
  {
    id: 'armorLeatherHeavy',
    nameKey: 'armorLeatherHeavy',
    category: 'armor',
    value: 900,
    icon: 'armor-leather-heavy',
    resist: { blunt: 6, strike: 19, pierce: 13, magic: 0 }, // total 38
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
    icon: 'scroll-firebolt',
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
    icon: 'scroll-firestorm',
    stackable: true
  },
  // ── rune-magic expansion: one crafted rune per new spell ───────────────
  {
    id: 'runeFireball',
    nameKey: 'runeFireball',
    category: 'rune',
    value: 900,
    icon: 'rune-fireball'
  },
  {
    id: 'runeIceLance',
    nameKey: 'runeIceLance',
    category: 'rune',
    value: 900,
    icon: 'rune-icelance'
  },
  {
    id: 'runeZap',
    nameKey: 'runeZap',
    category: 'rune',
    value: 350,
    icon: 'rune-zap'
  },
  {
    id: 'runeThunderbolt',
    nameKey: 'runeThunderbolt',
    category: 'rune',
    value: 1100,
    icon: 'rune-thunderbolt'
  },
  {
    id: 'runeHealLight',
    nameKey: 'runeHealLight',
    category: 'rune',
    value: 400,
    icon: 'rune-heallight'
  },
  {
    id: 'runeHeal',
    nameKey: 'runeHeal',
    category: 'rune',
    value: 1000,
    icon: 'rune-heal'
  },
  {
    id: 'runeSummonWolf',
    nameKey: 'runeSummonWolf',
    category: 'rune',
    value: 700,
    icon: 'rune-summonwolf'
  },
  {
    id: 'runeSummonIceGolem',
    nameKey: 'runeSummonIceGolem',
    category: 'rune',
    value: 1400,
    icon: 'rune-summonicegolem'
  },
  {
    // the uncarved stone every runecraft recipe starts from — a plain craft
    // material (no use), bought or found, consumed at the runecraft table
    id: 'runeBlank',
    nameKey: 'runeBlank',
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
    id: 'scrollBlank',
    nameKey: 'scrollBlank',
    category: 'misc',
    value: 30,
    icon: 'scroll-blank',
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
  {
    // the King's own signet — the unique final reward of the King's Proving
    // (DIA_KING). One ring carrying BOTH martial bonuses: above either shop
    // ring alone, priced so selling it would be a fool's trade.
    id: 'kingsSignet',
    nameKey: 'kingsSignet',
    category: 'magic',
    value: 1800,
    icon: 'ring-str',
    equipKind: 'ring',
    equipBonus: { strength: 6, dexterity: 6 }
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
  // ── permanent elixirs — the payoff of the alchemy chain. Every one is brewed
  //    from King's Sorrel (see recipes.ts); none is sold. The +3 / +5 split is
  //    G2's: an attribute point is worth more than a point of max pool, and
  //    strength/dexterity feed damage tiers directly.
  {
    id: 'elixirStr',
    nameKey: 'elixirStr',
    category: 'potion',
    value: 800, // Value_StrElixier
    icon: 'elixir-str',
    stackable: true,
    use: { kind: 'permStrength', amount: 3 } // STR_Elixier
  },
  {
    id: 'elixirDex',
    nameKey: 'elixirDex',
    category: 'potion',
    value: 800, // mirrors elixirStr — G2 prices DEX_Elixier alongside it
    icon: 'elixir-dex',
    stackable: true,
    use: { kind: 'permDexterity', amount: 3 }
  },
  {
    id: 'elixirHp',
    nameKey: 'elixirHp',
    category: 'potion',
    value: 1000,
    icon: 'elixir-hp',
    stackable: true,
    // The ONLY source of max HP besides levelling (+12/level, progression.ts).
    // Deliberately small: a brewable stat has to stay behind the level curve or
    // it becomes the only thing worth doing.
    use: { kind: 'permHpMax', amount: 5 }
  },
  {
    id: 'elixirMana',
    nameKey: 'elixirMana',
    category: 'potion',
    value: 1000,
    icon: 'elixir-mana',
    stackable: true,
    // Mana max is otherwise LP-only (Konstantin, cap 120), so this is the one
    // way a non-caster ever widens the pool — and the one way a caster passes
    // that cap. +5 keeps it a supplement to training, not a bypass.
    use: { kind: 'permManaMax', amount: 5 }
  },
  // ── food (ITEM_KAT_FOOD) ───────────────────────────────────────────────
  {
    id: 'apple',
    nameKey: 'apple',
    category: 'food',
    value: 8, // Value_Apple
    icon: 'apple',
    stackable: true,
    use: { kind: 'nourish', hp: 3 } // HP_Apple
  },
  {
    id: 'bread',
    nameKey: 'bread',
    category: 'food',
    value: 20, // Value_Bread
    icon: 'bread',
    stackable: true,
    use: { kind: 'nourish', hp: 10 } // HP_Bread
  },
  {
    id: 'meat',
    nameKey: 'meat',
    category: 'food',
    value: 6, // Value_Meat
    icon: 'meat',
    stackable: true,
    use: { kind: 'nourish', hp: 12 } // HP_Meat
  },
  {
    id: 'grilledMeat',
    nameKey: 'grilledMeat',
    category: 'food',
    value: 12,
    icon: 'meat-grilled',
    stackable: true,
    use: { kind: 'nourish', hp: 26 } // cooked at a stove — heals far more than raw
  },
  {
    id: 'mushroom',
    nameKey: 'mushroom',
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
    id: 'rice',
    nameKey: 'rice',
    category: 'food',
    value: 4,
    icon: 'rice',
    stackable: true
  },
  {
    // the second fruit beside `apple`, foraged from bushes. Sits just under
    // apple's 3 HP but carries a little mana, so fruit ≠ pure meat healing.
    id: 'berry',
    nameKey: 'berry',
    category: 'food',
    value: 5,
    icon: 'berry',
    stackable: true,
    use: { kind: 'nourish', hp: 2, mana: 2 }
  },
  // ── hunting trophies (harvested from beasts, gated on skinning/horn skills)
  //    `skin` is the raw drop; `fell`/`monsterHorn` are sellable trophies.
  { id: 'skin', nameKey: 'skin', category: 'misc', value: 6, icon: 'skin', stackable: true },
  // ── leather chain (crafted at the tanning rack, NOT dropped): skin → leather
  //    → hardened leather. `leather` used to be a beast drop; it is now the
  //    tanned product and the base input of the armour chain.
  { id: 'leather', nameKey: 'leather', category: 'misc', value: 14, icon: 'leather', stackable: true },
  { id: 'hardenedLeather', nameKey: 'hardenedLeather', category: 'misc', value: 40, icon: 'hardened-leather', stackable: true },
  { id: 'fell', nameKey: 'fell', category: 'misc', value: 35, icon: 'fell', stackable: true },
  { id: 'monsterHorn', nameKey: 'monsterHorn', category: 'misc', value: 45, icon: 'monster-horn', stackable: true },
  // ── written documents (ITEM_KAT_DOCS) ──────────────────────────────────
  {
    id: 'map',
    nameKey: 'map',
    category: 'docs',
    value: 60,
    icon: 'map',
    use: { kind: 'openMap', mapId: 'town' },
    consumable: false
  },
  // dungeon floor maps — one per floor, bought from Bartok or found below. Priced
  // up with depth (a deeper survey is dearer). Reuse the `map` icon.
  ...Array.from({ length: 9 }, (_, i) => ({
    id: `mapFloor${i + 1}`,
    nameKey: `mapFloor${i + 1}`,
    category: 'docs' as const,
    value: 40 + i * 20,
    icon: 'map',
    use: { kind: 'openMap' as const, mapId: `floor${i + 1}` },
    consumable: false
  })),
  // ── readable books & message scrolls (open a parchment reader; see books.ts) ──
  { id: 'bookFounding', nameKey: 'bookFounding', category: 'docs', value: 45, icon: 'book', use: { kind: 'openBook', bookId: 'bookFounding' }, consumable: false },
  { id: 'bookDescents', nameKey: 'bookDescents', category: 'docs', value: 45, icon: 'book', use: { kind: 'openBook', bookId: 'bookDescents' }, consumable: false },
  { id: 'noticeBounty', nameKey: 'noticeBounty', category: 'docs', value: 5, icon: 'note', use: { kind: 'openBook', bookId: 'noticeBounty' }, consumable: false },
  // the King's sealed writ (stage 3 of the King's Proving, DIA_KING) — carried
  // to Mayor Aldric strictly by night. Sealed: it cannot be read, only borne.
  // Worth nothing to a fence; worth everything to the crown.
  { id: 'royalWrit', nameKey: 'royalWrit', category: 'docs', value: 0, icon: 'note', consumable: false },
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
    // Floor 3 bandit-cage key — carried by the camp's ringleader (a keyDrop).
    // Opens the hostage's cage. Worthless to sell — it's a quest key.
    id: 'cageKey',
    nameKey: 'cageKey',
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
  // ── mining: tool + raw ores ──
  {
    // A TOOL, not a weapon: no equipKind (an equip slot would make it the
    // player's melee weapon), no `use`. Mining gates on countOf('pickaxe') > 0,
    // exactly like `lockpick` and `torch`.
    id: 'pickaxe',
    nameKey: 'pickaxe',
    category: 'misc',
    value: 25,
    icon: 'pickaxe'
  },
  {
    id: 'ironOre',
    nameKey: 'ironOre',
    category: 'misc',
    value: 8,
    icon: 'iron-ore',
    stackable: true
  },
  {
    id: 'goldOre',
    nameKey: 'goldOre',
    category: 'misc',
    value: 30,
    icon: 'gold-ore',
    stackable: true
  },
  {
    id: 'stoneChunk',
    nameKey: 'stoneChunk',
    category: 'misc',
    value: 2,
    icon: 'stone-chunk',
    stackable: true
  },
  // ── lumberjacking: tool + felled wood ──
  {
    // The mining `pickaxe`'s twin: a TOOL, not a weapon. No equipKind (an equip
    // slot would make it the player's melee axe — it is a woodcutter's tool, not
    // `axeBattle`), no `use`. Chopping gates on countOf('lumberAxe') > 0.
    id: 'lumberAxe',
    nameKey: 'lumberAxe',
    category: 'misc',
    value: 25, // the pickaxe's price — the same class of tool from the same shops
    icon: 'lumber-axe'
  },
  {
    // What a tree gives up per chop and the sole input of the woodworking bench.
    // Value 10: the highest-value raw gather, so PROCESSING it into sticks →
    // arrows/bolts (each sold at the 1-gold floor) is where the profit is, not
    // dumping raw stems on a trader (10/5 = 2 gold each).
    id: 'woodStem',
    nameKey: 'woodStem',
    category: 'misc',
    value: 10,
    icon: 'wood-stem',
    stackable: true
  },
  {
    // The bench splits one stem into 20 sticks — the shared shaft stock for
    // bolts, arrows and lockpicks. Priced so 20 sticks ≈ one stem (value 5).
    id: 'woodStick',
    nameKey: 'woodStick',
    category: 'misc',
    value: 1,
    icon: 'wood-stick',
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
  // ── alchemy plants (ITEM_KAT_FOOD in G2 — eaten raw OR brewed) ──────────
  //    Values and restores are G2's verbatim (Constants.d:11-19,30). The tiers
  //    are deliberately shallow: a plant is a top-up you graze while walking,
  //    NOT a potion. Even the best root (30 HP) is under potionHp's flat 50,
  //    which is what keeps foraging a supplement rather than a replacement.
  //    `herb` above stays the generic alchemy/cooking filler these do not
  //    replace — several cooking recipes still take it. See alchemy-job.md.
  {
    id: 'healPlant', nameKey: 'healPlant', category: 'food',
    value: 20, icon: 'heal-plant', stackable: true,
    use: { kind: 'nourish', hp: 10 } // Value_Health_Herb_01 / HP_Health_Herb_01
  },
  {
    id: 'healHerb', nameKey: 'healHerb', category: 'food',
    value: 40, icon: 'heal-herb', stackable: true,
    use: { kind: 'nourish', hp: 20 } // Value_Health_Herb_02 / HP_Health_Herb_02
  },
  {
    id: 'healRoot', nameKey: 'healRoot', category: 'food',
    value: 60, icon: 'heal-root', stackable: true,
    use: { kind: 'nourish', hp: 30 } // Value_Health_Herb_03 / HP_Health_Herb_03
  },
  // the mana line is CHEAPER than the health line at every tier (10/20/40 vs
  // 20/40/60) but restores less — G2 prices mana low because a mana pool starts
  // at 10 and only a caster build ever grows it.
  {
    id: 'manaNettle', nameKey: 'manaNettle', category: 'food',
    value: 10, icon: 'mana-nettle', stackable: true,
    use: { kind: 'nourish', mana: 10 } // Value_Mana_Herb_01 / Mana_Mana_Herb_01
  },
  {
    id: 'manaHerb', nameKey: 'manaHerb', category: 'food',
    value: 20, icon: 'mana-herb', stackable: true,
    use: { kind: 'nourish', mana: 15 } // Value_Mana_Herb_02 / Mana_Mana_Herb_02
  },
  {
    id: 'manaRoot', nameKey: 'manaRoot', category: 'food',
    value: 40, icon: 'mana-root', stackable: true,
    use: { kind: 'nourish', mana: 20 } // Value_Mana_Herb_03 / Mana_Mana_Herb_03
  },
  {
    id: 'swiftLeaf', nameKey: 'swiftLeaf', category: 'food',
    value: 100, icon: 'swift-leaf', stackable: true,
    // G2's Snapperkraut: Use_Speed_Herb_01 applies a sprint overlay for
    // Speed_Boost = 15000 ms. The engine there swaps the run animation; we have
    // no MDS overlays, so the equivalent is a movement multiplier of the same
    // duration. 1.5 is a clear gain without outrunning the AI's pursuit speed.
    use: { kind: 'sprint', ms: 15000, mult: 1.5 }
  },
  {
    id: 'kingsSorrel', nameKey: 'kingsSorrel', category: 'food',
    value: 500, icon: 'kings-sorrel', stackable: true,
    // G2's Kronstöckel (Value_Perm_Herb = 500, HP_Perm_Herb = 5). Eating it is
    // a WASTE and is meant to be: 5 HP for 500 gold. Its worth is as the base of
    // every permanent elixir (see recipes.ts) — the trap is deliberate, and the
    // reason it is the only plant whose sale value dwarfs its use.
    use: { kind: 'nourish', hp: 5 }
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
    use: { kind: 'nourish', hp: 40 }
  },
  // ── cooked dishes (learned from recipe scrolls, made at the cauldron) ─────
  //    Calibrated onto the existing ladder: apple 3 → bread 10 → meat 12 →
  //    grilled 26 → stew 40, with potionHp/potionMana at a flat 50. Every dish
  //    is worth more than the sum of its inputs, or the recipe would be a loss.
  {
    // a baked staple: the bread you make yourself, so it beats plain bread (10)
    // without reaching the meat dishes.
    id: 'riceBread',
    nameKey: 'riceBread',
    category: 'food',
    value: 26, // inputs: rice ×2 (8) + herb (8) = 16
    icon: 'rice-bread',
    stackable: true,
    use: { kind: 'nourish', hp: 22 }
  },
  {
    // fruit-based, so it leans mana: a balanced pick-me-up rather than a heal.
    id: 'fruitSalad',
    nameKey: 'fruitSalad',
    category: 'food',
    value: 34, // inputs: apple ×2 (16) + berry ×2 (10) = 26
    icon: 'fruit-salad',
    stackable: true,
    use: { kind: 'nourish', hp: 12, mana: 12 }
  },
  {
    // the big meat cure — the best FLAT heal in the game, ahead of stew (40)
    // and even the healing potion (50), which is what pays for the meat ×3.
    id: 'meatHangover',
    nameKey: 'meatHangover',
    category: 'food',
    value: 55, // inputs: meat ×3 (18) + rice (4) + herb (8) = 30
    icon: 'meat-hangover',
    stackable: true,
    use: { kind: 'nourish', hp: 60 }
  },
  {
    // mushroom-based → mana, like its ingredient. Same total as stew (40),
    // split across both bars instead of all HP.
    id: 'mushroomStew',
    nameKey: 'mushroomStew',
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
    id: 'heartyRoast',
    nameKey: 'heartyRoast',
    category: 'food',
    value: 120, // inputs: grilledMeat ×2 (24) + rice (4) + herb ×2 (16) = 44
    icon: 'hearty-roast',
    stackable: true,
    use: { kind: 'nourish', hpPct: 40 }
  },
  {
    // manaMax trains all the way to 120, so 60% is worth far more than the
    // mana potion's flat 50 late on — hence the highest food value in the set.
    id: 'arcaneBroth',
    nameKey: 'arcaneBroth',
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
    id: 'recipeRiceBread',
    nameKey: 'recipeRiceBread',
    category: 'docs',
    value: 60, // ≈ 2× a riceBread (26) — everyday, sold by the general trader
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'bakeRiceBread' }
  },
  {
    id: 'recipeFruitSalad',
    nameKey: 'recipeFruitSalad',
    category: 'docs',
    value: 70, // ≈ 2× a fruitSalad (34)
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'makeFruitSalad' }
  },
  {
    id: 'recipeMeatHangover',
    nameKey: 'recipeMeatHangover',
    category: 'docs',
    value: 90, // the best flat heal — dearest of the everyday recipes
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookMeatHangover' }
  },
  {
    id: 'recipeMushroomStew',
    nameKey: 'recipeMushroomStew',
    category: 'docs',
    value: 80, // ≈ 2× a mushroomStew (40)
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookMushroomStew' }
  },
  // The percentual pair — the payoff recipes. Priced out of impulse range so
  // that finding one in a deep chest still feels like the real reward.
  {
    id: 'recipeHeartyRoast',
    nameKey: 'recipeHeartyRoast',
    category: 'docs',
    value: 180,
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'cookHeartyRoast' }
  },
  {
    id: 'recipeArcaneBroth',
    nameKey: 'recipeArcaneBroth',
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
    id: 'recipeScrollFireball',
    nameKey: 'recipeScrollFireball',
    category: 'docs',
    value: 160,
    icon: 'recipe',
    stackable: true,
    use: { kind: 'learnRecipe', recipeId: 'writeScrollFireball' }
  }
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
    { id: 'bagEmpty', nameKey: 'bagEmpty', category: 'misc', value: 10, icon: 'bag', stackable: true },
    { id: 'bagSpells', nameKey: 'bagSpells', category: 'misc', value: 0, icon: 'bag-spells', consumable: true, use: { kind: 'unpackBag', contents } }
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

/** The one special currency item (G2: ItMi_Gold). */
export const GOLD_ID = 'gold'
