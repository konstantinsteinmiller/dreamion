import { itemDef } from '../data/items'
import { playerStats, addAttribute, setAttribute } from '../stats'
import { effectiveStat } from './equipment'
import { removeItem, countOf } from './inventory'
import { gameEvents } from '../events'

/**
 * Consuming/reading items — the TS port of Gothic's `on_state[0]` use
 * handlers (`UseItPo_Health_01` → `Npc_ChangeAttribute(self, ATR_…)`).
 *
 * Restoration clamps against the EFFECTIVE maxima (base + equip bonuses,
 * e.g. a mana amulet raises the ceiling potions can fill). Permanent
 * effects raise the persisted BASE attribute — exactly G2's permanent
 * elixir semantics (and why hoarding them matters for LP costs in P5).
 */

export type UseItemResult =
  | { ok: true; effect: 'restoreHp' | 'restoreMana' | 'permStrength' | 'permDexterity' | 'permHpMax' | 'permManaMax' | 'read' | 'returnToDungeon'; amount?: number; consumed: boolean }
  | { ok: false; reason: 'notOwned' | 'notUsable' }

export const useItem = (id: string): UseItemResult => {
  const def = itemDef(id)
  if (!def?.use) return { ok: false, reason: 'notUsable' }
  if (countOf(id) < 1) return { ok: false, reason: 'notOwned' }

  const use = def.use
  switch (use.kind) {
    case 'restoreHp': {
      const max = effectiveStat('hpMax')
      setAttribute('hp', Math.min(max, playerStats.value.hp + use.amount))
      break
    }
    case 'restoreMana': {
      const max = effectiveStat('manaMax')
      setAttribute('mana', Math.min(max, playerStats.value.mana + use.amount))
      break
    }
    case 'permStrength':
      addAttribute('strength', use.amount)
      break
    case 'permDexterity':
      addAttribute('dexterity', use.amount)
      break
    case 'permHpMax':
      addAttribute('hpMax', use.amount)
      break
    case 'permManaMax':
      addAttribute('manaMax', use.amount)
      break
    case 'read':
      break
    case 'returnToDungeon':
      // teleport back into the dungeon (the active scene handles navigation)
      gameEvents.emit('travel', { dest: 'dungeon' })
      break
  }

  const consumed = def.consumable !== false && use.kind !== 'read'
  if (consumed) removeItem(id, 1)
  return {
    ok: true,
    effect: use.kind,
    amount: 'amount' in use ? use.amount : undefined,
    consumed
  }
}
