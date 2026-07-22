import { computed, ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_EQUIPMENT_KEY } from '@/keys'
import { itemDef, migrateItemId } from '../data/items'
import type { BonusAttr, DamageType } from '../defs/ItemDef'
import { playerStats } from '../stats'
import { countOf } from './inventory'
import { buffAttrBonus, buffResistBonus } from './buffs'

/**
 * Equipment slots — Gothic's skeletal attachment slots reduced to their
 * gameplay meaning (visual bone attachments follow in P3 when weapons are
 * drawn): one melee weapon, one ranged weapon, one armor, two rings, one
 * amulet.
 *
 * Equip conditions check EFFECTIVE attributes (base + equip bonuses), and
 * bonuses never mutate the persisted base stats — same observable behavior
 * as G2's paired Npc_ChangeAttribute equip/unequip handlers without their
 * save-corruption failure mode.
 */

export const EQUIP_SLOTS = ['melee', 'ranged', 'armor', 'ring1', 'ring2', 'amulet'] as const
export type EquipSlot = (typeof EQUIP_SLOTS)[number]

type Equipped = Record<EquipSlot, string | null>

const EMPTY: Equipped = { melee: null, ranged: null, armor: null, ring1: null, ring2: null, amulet: null }

const load = (): Equipped => {
  const raw = getState<Partial<Equipped>>(G2_EQUIPMENT_KEY, EMPTY) ?? EMPTY
  const out: Equipped = { ...EMPTY }
  for (const slot of EQUIP_SLOTS) {
    const id = typeof raw[slot] === 'string' ? migrateItemId(raw[slot]!) : null // legacy-id migration
    if (id && itemDef(id)) out[slot] = id
  }
  return out
}

export const equipped = ref<Equipped>(load())

const persist = (): void => {
  setState(G2_EQUIPMENT_KEY, equipped.value)
}

/** Sum of `equipBonus` fields across all equipped items. */
export const equipBonuses = computed<Record<BonusAttr, number>>(() => {
  const sum: Record<BonusAttr, number> = { strength: 0, dexterity: 0, hpMax: 0, manaMax: 0 }
  for (const slot of EQUIP_SLOTS) {
    const id = equipped.value[slot]
    if (!id) continue
    const bonus = itemDef(id)?.equipBonus
    if (!bonus) continue
    for (const key of Object.keys(bonus) as BonusAttr[]) {
      sum[key] += bonus[key] ?? 0
    }
  }
  return sum
})

/** Effective attribute = persisted base + equipment modifiers + timed battle
 *  draughts (see buffs.ts — the damage potion raises strength/dexterity here,
 *  so melee damage, the character sheet and every other consumer agree). */
export const effectiveStat = (attr: BonusAttr): number => {
  const base = attr === 'strength' ? playerStats.value.strength
    : attr === 'dexterity' ? playerStats.value.dexterity
    : attr === 'hpMax' ? playerStats.value.hpMax
    : playerStats.value.manaMax
  return base + equipBonuses.value[attr] + buffAttrBonus(attr)
}

/** Sum of `resist` fields across all equipped items — the per-damage-type
 *  mirror of `equipBonuses` above — plus the stoneskin draught's flat bonus
 *  (buffs.ts). A monster's attack resolves against
 *  `totalResist.value[itsDamageType]` (see `usePlayerCombat.ts#damagePlayer`). */
export const totalResist = computed<Record<DamageType, number>>(() => {
  const buff = buffResistBonus()
  const sum: Record<DamageType, number> = { blunt: buff, strike: buff, pierce: buff, magic: buff }
  for (const slot of EQUIP_SLOTS) {
    const id = equipped.value[slot]
    if (!id) continue
    const resist = itemDef(id)?.resist
    if (!resist) continue
    for (const key of Object.keys(resist) as DamageType[]) {
      sum[key] += resist[key] ?? 0
    }
  }
  return sum
})

/** Which slot an item currently occupies, or null. */
export const equippedSlotOf = (id: string): EquipSlot | null => {
  for (const slot of EQUIP_SLOTS) {
    if (equipped.value[slot] === id) return slot
  }
  return null
}

export type EquipResult = { ok: true; slot: EquipSlot } | { ok: false; reason: 'notEquippable' | 'notOwned' | 'requires' }

/** Equip an item from the inventory into its natural slot. Rings fill
 *  ring1 → ring2 → replace ring1 (G2 allows two rings). */
export const equipItem = (id: string): EquipResult => {
  const def = itemDef(id)
  if (!def?.equipKind) return { ok: false, reason: 'notEquippable' }
  if (countOf(id) < 1) return { ok: false, reason: 'notOwned' }
  if (def.cond && effectiveStat(def.cond.attr) < def.cond.value) {
    return { ok: false, reason: 'requires' }
  }
  if (def.cond2 && effectiveStat(def.cond2.attr) < def.cond2.value) {
    return { ok: false, reason: 'requires' } // the dex weapons' second (strength) gate
  }
  let slot: EquipSlot
  if (def.equipKind === 'ring') {
    slot = equipped.value.ring1 === null ? 'ring1' : equipped.value.ring2 === null ? 'ring2' : 'ring1'
  } else {
    slot = def.equipKind
  }
  equipped.value = { ...equipped.value, [slot]: id }
  persist()
  return { ok: true, slot }
}

export const unequipSlot = (slot: EquipSlot): void => {
  if (equipped.value[slot] === null) return
  equipped.value = { ...equipped.value, [slot]: null }
  persist()
}

export const unequipItem = (id: string): void => {
  const slot = equippedSlotOf(id)
  if (slot) unequipSlot(slot)
}

/** Guard used by inventory drop/remove flows: an equipped item that leaves
 *  the inventory must also leave its slot. */
export const ensureUnequippedIfGone = (id: string): void => {
  if (countOf(id) < 1) unequipItem(id)
}

/** Re-read from the (possibly cloud-hydrated) blob. */
export const reloadEquipment = (): void => {
  equipped.value = load()
}

/** Test/debug helper. */
export const clearEquipment = (): void => {
  equipped.value = { ...EMPTY }
  persist()
}
