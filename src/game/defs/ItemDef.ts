/**
 * TypeScript port of Gothic's `C_ITEM` class (see `Gothic 2 game design.md`
 * and the original Daedalus sources in the modkit's
 * `Scripts\Content\Items\*.d`).
 *
 * Mapping notes:
 *  • `mainflag` (ITEM_KAT_*) → `category` union (same ten categories).
 *  • `cond_atr/cond_value` arrays → single `cond` object (G2 items in
 *    practice gate on one attribute).
 *  • `change_atr/change_value` + on_equip/on_unequip handlers → `equipBonus`
 *    (applied as *effective-stat* modifiers while equipped, never mutating
 *    the persisted base — same observable behavior as G2's
 *    Npc_ChangeAttribute pairs, but save-corruption-proof).
 *  • `on_state[0]` use handlers → declarative `use` effect.
 *  • `visual` mesh path → `icon` sprite key (`public/images/dream/item-*.png`).
 */

/** G2 `ITEM_KAT_*` order — tabs render in this order. */
export const ITEM_CATEGORIES = [
  'melee', // ITEM_KAT_NF
  'ranged', // ITEM_KAT_FF
  'ammo', // ITEM_KAT_MUN
  'armor', // ITEM_KAT_ARMOR
  'rune', // ITEM_KAT_RUNE
  'magic', // ITEM_KAT_MAGIC
  'potion', // ITEM_KAT_POTIONS
  'food', // ITEM_KAT_FOOD
  'docs', // ITEM_KAT_DOCS
  'misc' // ITEM_KAT_NONE
] as const
export type ItemCategory = (typeof ITEM_CATEGORIES)[number]

/**
 * The four Gothic-2 damage/protection types (see `Gothic 2 game design.md`):
 *   • `blunt`  — hammers/maces/fists/unarmed. Best vs sturdy/undead enemies
 *     (armor doesn't stop concussion; bone shatters, stone cracks).
 *   • `strike` — bladed weapons (swords, axes, daggers). Best vs humanoids
 *     (armor is CUT by an edge more easily than it deflects a bludgeon).
 *   • `pierce` — arrows, bolts, anything pointy hitting a single spot.
 *   • `magic`  — spells of every element (fire/ice/lightning all resolve as
 *     `magic` — there is no per-element resist, only one `magic` number).
 *     Most creatures have ~0 magic resist; only constructs/undead/wisps ward
 *     against it meaningfully.
 */
export type DamageType = 'blunt' | 'strike' | 'pierce' | 'magic'

export type BonusAttr = 'strength' | 'dexterity' | 'hpMax' | 'manaMax'

export type UseEffect =
  | { kind: 'restoreHp'; amount: number }
  | { kind: 'restoreMana'; amount: number }
  /**
   * Food nourishment. Any combination of flat and percentage-of-max restore —
   * a single item may replenish HP *and* mana (every mushroom does), which the
   * one-`amount` restoreHp/restoreMana kinds cannot express. Percentages are of
   * the EFFECTIVE max (equipment bonuses included) and STACK with the flat part;
   * both clamp to max. Potions keep using restoreHp/restoreMana.
   */
  | { kind: 'nourish'; hp?: number; mana?: number; hpPct?: number; manaPct?: number }
  /** Recipe scroll — teaches a cooking recipe, then is consumed. Consumed only
   *  on success: reading a recipe you already know leaves the scroll intact. */
  | { kind: 'learnRecipe'; recipeId: string }
  /**
   * A timed movement-speed buff (the sprint plant). `ms` is the duration and
   * `mult` the factor folded into `player.moveScale`. Not persisted — see
   * `systems/buffs.ts`. Re-using refreshes the timer rather than stacking.
   */
  | { kind: 'sprint'; ms: number; mult: number }
  /** Vera's battle draughts (buffs.ts): timed +strength/+dexterity, or timed
   *  flat resist vs every damage type. Re-drinking refreshes, never stacks. */
  | { kind: 'buffAttack'; ms: number; amount: number }
  | { kind: 'buffDefense'; ms: number; amount: number }
  | { kind: 'permStrength'; amount: number }
  | { kind: 'permDexterity'; amount: number }
  | { kind: 'permHpMax'; amount: number }
  | { kind: 'permManaMax'; amount: number }
  /**
   * PERCENTAGE permanent max-mana raise — unlike the flat `permManaMax`, this
   * lifts the base `manaMax` by a fraction of the player's CURRENT effective
   * pool (`amount` = 0.10 → +10%), rounded. Alchemist Vera's apprentice-only
   * "Elixir of the Arcane Well": the more mana you already command, the more it
   * grants, so it stays worthwhile deep into a caster build. Applied when DRUNK.
   */
  | { kind: 'permManaMaxPct'; amount: number }
  /**
   * PERCENTAGE permanent weapon-skill raise — adds `amount` of the full 0–100
   * skill scale (`amount` = 0.05 → +5 points) to EVERY weapon skill
   * (oneHand / twoHand / bow / crossbow), each capped at 100. Vera's
   * apprentice-only "Elixir of Mastery". Applied when DRUNK.
   */
  | { kind: 'permWeaponSkillsPct'; amount: number }
  | { kind: 'read' }
  /** Opens a parchment map overlay (the town or a dungeon floor). Never consumed. */
  | { kind: 'openMap'; mapId: string }
  /** Opens a book / message-scroll reader overlay. Never consumed. */
  | { kind: 'openBook'; bookId: string }
  | { kind: 'returnToDungeon' }
  /** A pouch/bag that, when used, spills its `contents` into the inventory and
   *  is consumed (a testing convenience — e.g. the spell-runes bag). */
  | { kind: 'unpackBag'; contents: Array<{ id: string; count: number }> }

export interface ItemDef {
  id: string
  /** i18n key suffix — display name lives at `dream.items.<nameKey>`. */
  nameKey: string
  category: ItemCategory
  /** Trading value in gold (G2 `value`). */
  value: number
  /** ITEM_MULTI — identical items merge into one counted stack. */
  stackable?: boolean
  /** Sprite key: `item-<icon>` in public/images/dream/. */
  icon: string

  // ── weapons ──
  damage?: number
  damageType?: DamageType
  /** Physical reach in cm (G2 `range`). */
  range?: number
  twoHanded?: boolean
  /** Ranged weapon's ammo item id (bow → arrow, crossbow → bolt). */
  usesAmmo?: string

  // ── armor / wards ──
  /** Per-damage-type protection this item grants while equipped — summed
   *  across every equipped slot (see `equipment.ts#totalResist`), the same
   *  way `equipBonus` sums attribute bonuses. Replaces the old flat
   *  `protection: number`: a leather cuirass now turns blades well but does
   *  little against a warhammer, instead of blocking everything equally. */
  resist?: Partial<Record<DamageType, number>>

  // ── equipping ──
  equipKind?: 'melee' | 'ranged' | 'armor' | 'ring' | 'amulet'
  /** Attribute requirement (G2 cond_atr/cond_value). */
  cond?: { attr: 'strength' | 'dexterity'; value: number }
  /** A SECOND attribute requirement (G2 items may gate on two). Used by the
   *  DEXTERITY weapons — a rapier/sabre needs mostly DEX but also SOME strength,
   *  so `cond` carries the dexterity gate and `cond2` the smaller strength one. */
  cond2?: { attr: 'strength' | 'dexterity'; value: number }
  /** Effective-stat modifiers while equipped (G2 change_atr / on_equip). */
  equipBonus?: Partial<Record<BonusAttr, number>>
  /** FLAT extra critical-hit chance (percentage points) this weapon grants,
   *  added to the 1H/2H mastery crit roll. The DEX weapons carry +10 — a
   *  finesse blade finds the gaps a heavy weapon can't. */
  critBonus?: number
  /** Bonus to the wielder's ONE-HAND handling (mastery %) while this weapon is
   *  wielded — the DEX weapons' "equip bonus of 5–10% to 1H handling": since the
   *  1H mastery IS the crit chance in this ruleset, better handling reads as more
   *  criticals and cleaner attacks. Applied on top of `critBonus`. */
  handlingBonus?: number

  // ── consuming / reading ──
  use?: UseEffect
  /** Consumed on use (potions/food yes, maps no). Default true when `use`. */
  consumable?: boolean
}
