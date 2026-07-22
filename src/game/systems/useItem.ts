import { itemDef } from '../data/items'
import { playerStats, addAttribute, setAttribute, setSkill, type SkillId } from '../stats'
import { effectiveStat } from './equipment'
import { removeItem, countOf, addItem } from './inventory'
import { learnRecipe } from './cookbook'
import { startSprint, startAttackBuff, startDefenseBuff } from './buffs'
import { gameEvents } from '../events'
import { addQuestEntry } from './quests'
import { showHeal } from './damageNumbers'

/**
 * Consuming/reading items — the TS port of Gothic's `on_state[0]` use
 * handlers (`UseItPo_Health_01` → `Npc_ChangeAttribute(self, ATR_…)`).
 *
 * Restoration clamps against the EFFECTIVE maxima (base + equip bonuses,
 * e.g. a mana amulet raises the ceiling potions can fill). Permanent
 * effects raise the persisted BASE attribute — exactly G2's permanent
 * elixir semantics (and why hoarding them matters for LP costs in P5).
 */

export type UseItemEffect =
  | 'restoreHp' | 'restoreMana' | 'nourish' | 'sprint' | 'buffAttack' | 'buffDefense'
  | 'permStrength' | 'permDexterity' | 'permHpMax' | 'permManaMax'
  | 'permManaMaxPct' | 'permWeaponSkillsPct'
  | 'learnRecipe' | 'read' | 'openMap' | 'openBook' | 'returnToDungeon' | 'unpackBag'

export type UseItemResult =
  /** `amount` = what the use actually delivered. For the flat kinds that is the
   *  def's `amount` verbatim; for `nourish` it is the TOTAL points genuinely
   *  restored (hp + mana, after percentages resolve and clamping bites), so a
   *  full-HP player reading it sees 0 rather than the nominal figure. */
  | { ok: true; effect: UseItemEffect; amount?: number; consumed: boolean; recipeId?: string }
  | { ok: false; reason: 'notOwned' | 'notUsable' | 'alreadyKnown' }

/** Restore an attribute towards its effective max, returning what was actually
 *  gained (0 when already full — never negative, never past the ceiling). */
const restore = (attr: 'hp' | 'mana', maxAttr: 'hpMax' | 'manaMax', flat: number, pct: number): number => {
  if (flat <= 0 && pct <= 0) return 0
  const max = effectiveStat(maxAttr)
  const cur = playerStats.value[attr]
  // percentages are of the EFFECTIVE max and stack on top of the flat part
  const gain = flat + Math.round((max * pct) / 100)
  const next = Math.max(cur, Math.min(max, cur + gain))
  if (next === cur) return 0
  setAttribute(attr, next)
  return next - cur
}

export const useItem = (id: string): UseItemResult => {
  const def = itemDef(id)
  if (!def?.use) return { ok: false, reason: 'notUsable' }
  if (countOf(id) < 1) return { ok: false, reason: 'notOwned' }

  const use = def.use
  /** Set by the kinds whose delivered amount isn't the def's flat `amount`. */
  let restored: number | undefined
  switch (use.kind) {
    case 'restoreHp': {
      const max = effectiveStat('hpMax')
      const before = playerStats.value.hp
      setAttribute('hp', Math.min(max, before + use.amount))
      showHeal(playerStats.value.hp - before) // green +number floats up
      break
    }
    case 'restoreMana': {
      const max = effectiveStat('manaMax')
      setAttribute('mana', Math.min(max, playerStats.value.mana + use.amount))
      break
    }
    case 'nourish': {
      // food may fill BOTH pools, flat and/or percentual, in one bite
      const hpGain = restore('hp', 'hpMax', use.hp ?? 0, use.hpPct ?? 0)
      restored = hpGain + restore('mana', 'manaMax', use.mana ?? 0, use.manaPct ?? 0)
      showHeal(hpGain) // the HP portion floats up green (mana isn't a "heal")
      break
    }
    case 'learnRecipe':
      // the scroll survives a re-read: only a NEW recipe consumes it
      if (!learnRecipe(use.recipeId)) return { ok: false, reason: 'alreadyKnown' }
      // reading Haynold's Fireball recipe reveals its reagents — fill in the
      // "My First Magic Scrolls" quest (no-op if the quest was never opened)
      if (use.recipeId === 'writeScrollFireball') addQuestEntry('q_firstScrolls', 'quest.firstScrolls.e2')
      break
    case 'sprint':
      startSprint(use.ms, use.mult)
      break
    case 'buffAttack':
      startAttackBuff(use.ms, use.amount)
      break
    case 'buffDefense':
      startDefenseBuff(use.ms, use.amount)
      break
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
    case 'permManaMaxPct': {
      // % of the CURRENT effective max mana (base + equip), raising the base
      restored = Math.round(effectiveStat('manaMax') * use.amount)
      addAttribute('manaMax', restored)
      break
    }
    case 'permWeaponSkillsPct': {
      // +N points (amount of the full 0–100 scale) to every weapon skill, cap 100
      const step = Math.round(100 * use.amount)
      const weaponSkills: SkillId[] = ['oneHand', 'twoHand', 'bow', 'crossbow']
      let raised = 0
      for (const sk of weaponSkills) {
        const cur = playerStats.value.skills[sk]
        const next = Math.min(100, cur + step)
        if (next !== cur) { setSkill(sk, next); raised += next - cur }
      }
      restored = raised
      break
    }
    case 'read':
      break
    case 'openMap':
      gameEvents.emit('map:open', { mapId: use.mapId })
      break
    case 'openBook':
      gameEvents.emit('book:open', { bookId: use.bookId })
      break
    case 'returnToDungeon':
      // teleport back into the dungeon (the active scene handles navigation)
      gameEvents.emit('travel', { dest: 'dungeon' })
      break
    case 'unpackBag':
      // spill the pouch's contents into the pack, then the empty bag is consumed
      for (const c of use.contents) addItem(c.id, c.count)
      break
  }

  const nonConsumingKinds = new Set(['read', 'openMap', 'openBook'])
  const consumed = def.consumable !== false && !nonConsumingKinds.has(use.kind)
  if (consumed) removeItem(id, 1)
  return {
    ok: true,
    effect: use.kind,
    amount: restored ?? ('amount' in use ? use.amount : undefined),
    consumed,
    ...(use.kind === 'learnRecipe' ? { recipeId: use.recipeId } : {})
  }
}
