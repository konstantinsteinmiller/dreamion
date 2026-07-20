// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { addItem, countOf, clearInventory, goldCount, addGold } from '@/game/systems/inventory'
import {
  startTrade,
  closeTrade,
  addToBuy,
  addToSell,
  removeFromBuy,
  buyValue,
  sellValue,
  tradeBalance,
  canConfirm,
  confirmTrade,
  sellUnitValue,
  merchantOffer,
  restockMerchant,
  __resetMerchants
} from '@/game/systems/trade'
import { itemDef } from '@/game/data/items'

/** P7 acceptance: two-side value balance, exact gold + item settlement,
 *  stock depletion + restock. */

beforeEach(() => {
  __resetEpicState()
  clearInventory()
  __resetMerchants()
})

const val = (id: string): number => itemDef(id)!.value

describe('trade value balance', () => {
  it('buying accrues value; player must cover it with gold', () => {
    addGold(1000)
    startTrade('edgar', 'Edgar')
    addToBuy('itpo_potionHp', 2) // 2 × 25 = 50
    expect(buyValue.value).toBe(2 * val('itpo_potionHp'))
    expect(tradeBalance.value).toBe(2 * val('itpo_potionHp'))
    expect(canConfirm.value).toBe(true)
  })

  it('rejects an offer the player cannot afford', () => {
    addGold(10)
    startTrade('edgar', 'Edgar')
    addToBuy('itmw_swordWar', 1) // 900 gold
    expect(canConfirm.value).toBe(false)
    expect(confirmTrade()).toBe(false)
  })

  it('sells at the 1/5 rate: max(1, floor(value/5)), 1-gold floor', () => {
    // buying is at full face value; selling only pays a fifth back
    expect(sellUnitValue('itri_ringStr')).toBe(Math.floor(val('itri_ringStr') / 5)) // 250 → 50
    expect(sellUnitValue('itmi_woodStem')).toBe(2) // value 10 → 2
    expect(sellUnitValue('itmu_arrow')).toBe(1) // value 5 → floor 1
    expect(sellUnitValue('itmi_woodStick')).toBe(1) // value 1 → the 1-gold floor
    expect(sellUnitValue('itmi_crackedArrow')).toBe(0) // value 0 → worthless, unsellable
  })

  it('selling credits the sell-rate value and can offset a purchase', () => {
    addGold(0)
    addItem('itri_ringStr') // value 250 → sells for floor(250/5) = 50
    startTrade('edgar', 'Edgar')
    addToSell('itri_ringStr', 1)
    addToBuy('itpo_potionHp', 1) // 25 (bought at full value)
    expect(sellValue.value).toBe(sellUnitValue('itri_ringStr')) // 50, NOT the full 250
    // balance = 25 − 50 = −25 → player receives 25
    expect(tradeBalance.value).toBe(val('itpo_potionHp') - sellUnitValue('itri_ringStr'))
    expect(canConfirm.value).toBe(true)
    expect(confirmTrade()).toBe(true)
    expect(countOf('itpo_potionHp')).toBe(1)
    expect(countOf('itri_ringStr')).toBe(0)
    expect(goldCount.value).toBe(sellUnitValue('itri_ringStr') - val('itpo_potionHp')) // +25
  })

  it('confirm moves items both ways and settles gold exactly', () => {
    addGold(500)
    startTrade('edgar', 'Edgar')
    addToBuy('itmw_swordShort', 1) // 250
    expect(confirmTrade()).toBe(true)
    expect(countOf('itmw_swordShort')).toBe(1)
    expect(goldCount.value).toBe(500 - val('itmw_swordShort'))
  })

  it('purchases deplete merchant stock; restock refills', () => {
    addGold(2000)
    startTrade('edgar', 'Edgar')
    // edgar has 2 short swords
    addToBuy('itmw_swordShort', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'itmw_swordShort')).toBeUndefined()
    closeTrade()
    restockMerchant('edgar')
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'itmw_swordShort')?.count).toBe(2)
  })

  it('a merchant can only pay out up to its own gold pool', async () => {
    const { activeMerchantGold, merchantBroke } = await import('@/game/systems/trade')
    addGold(0)
    // give the player a hoard of high-value items to dump
    addItem('itmw_swordWar', 5) // 900 each = 4500
    startTrade('edgar', 'Edgar')
    const pool = activeMerchantGold.value // Edgar's base pool (800)
    expect(pool).toBeGreaterThan(0)
    addToSell('itmw_swordWar', 5) // wants 4500 back — far over the pool
    expect(merchantBroke.value).toBe(true)
    expect(canConfirm.value).toBe(false)
    expect(confirmTrade()).toBe(false)
  })

  it('buying feeds the merchant gold; selling drains it', async () => {
    const { activeMerchantGold } = await import('@/game/systems/trade')
    addGold(1000)
    startTrade('edgar', 'Edgar')
    const before = activeMerchantGold.value
    addToBuy('itmw_swordShort', 1) // 250 → player pays, merchant gains
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(activeMerchantGold.value).toBe(before + val('itmw_swordShort'))
  })

  it('chapter advance refills + grows the merchant pool', async () => {
    const { chapter } = await import('@/game/systems/chapter')
    const { advanceChapter } = await import('@/game/systems/chapter')
    const { activeMerchantGold, restockMerchant } = await import('@/game/systems/trade')
    // spend the pool down
    addGold(0)
    addItem('itri_ringStr', 2) // 250 each
    startTrade('edgar', 'Edgar')
    addToSell('itri_ringStr', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    const afterSell = activeMerchantGold.value
    // chapter 2 → pool = base × 2
    void chapter
    advanceChapter(2)
    startTrade('edgar', 'Edgar')
    expect(activeMerchantGold.value).toBe(800 * 2)
    expect(activeMerchantGold.value).toBeGreaterThan(afterSell)
    void restockMerchant
  })

  it('cart edits update the running balance', () => {
    addGold(1000)
    startTrade('edgar', 'Edgar')
    addToBuy('itpo_potionHp', 3)
    removeFromBuy('itpo_potionHp', 1)
    expect(buyValue.value).toBe(2 * val('itpo_potionHp'))
  })
})

/**
 * Apprenticeship sell bonuses — Bartok (trader, 50%) and Isolde (jeweler, 40%)
 * pay their committed apprentice the elevated rate on SELF-SOURCED goods, in the
 * NORMAL trade window (no special payout dialogue). The rate only applies when
 * (a) the active trade merchant is that master's own stock and (b) the item is
 * self-sourced; everything else falls straight through to the /5 rate.
 */
describe('apprenticeship sell bonuses (in the normal trade window)', () => {
  it('Bartok pays his apprentice 50% on self-sourced gems, /5 to everyone else', async () => {
    const { chooseJob, grantApproval, __resetApprentice } = await import('@/game/systems/apprentice')
    __resetApprentice()
    // no job yet → the /5 rate even at Bartok's own window
    startTrade('trader', 'Bartok')
    expect(sellUnitValue('itmi_gem')).toBe(Math.floor(val('itmi_gem') / 5)) // 240 → 48
    closeTrade()
    // commit to the trader
    grantApproval('trader'); grantApproval('smith'); grantApproval('jeweler')
    expect(chooseJob('trader').ok).toBe(true)
    // 50% at Bartok's window on a self-sourced item…
    startTrade('trader', 'Bartok')
    expect(sellUnitValue('itmi_gem')).toBe(Math.round(val('itmi_gem') * 0.5)) // 240 → 120
    // …but the everyday /5 at any OTHER merchant's window
    closeTrade(); startTrade('edgar', 'Edgar')
    expect(sellUnitValue('itmi_gem')).toBe(Math.floor(val('itmi_gem') / 5))
    closeTrade(); __resetApprentice()
  })

  it('Isolde pays her apprentice 40% on self-sourced jewellery she does not stock', async () => {
    const { chooseJob, grantApproval, __resetApprentice } = await import('@/game/systems/apprentice')
    __resetApprentice()
    grantApproval('jeweler'); grantApproval('smith'); grantApproval('trader')
    expect(chooseJob('jeweler').ok).toBe(true)
    // ringSovereign is a self-sourced masterwork (no merchant stocks it) → 40%
    startTrade('isolde', 'Isolde')
    expect(sellUnitValue('itri_ringSovereign')).toBe(Math.round(val('itri_ringSovereign') * 0.4))
    expect(sellUnitValue('itmi_gem')).toBe(Math.round(val('itmi_gem') * 0.4)) // 240 → 96
    // goldOre IS stocked by Isolde → not self-sourced → still the /5 rate
    expect(sellUnitValue('itmi_goldOre')).toBe(Math.floor(val('itmi_goldOre') / 5))
    closeTrade(); __resetApprentice()
  })
})
