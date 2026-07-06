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
    addToBuy('potionHp', 2) // 2 × 25 = 50
    expect(buyValue.value).toBe(2 * val('potionHp'))
    expect(tradeBalance.value).toBe(2 * val('potionHp'))
    expect(canConfirm.value).toBe(true)
  })

  it('rejects an offer the player cannot afford', () => {
    addGold(10)
    startTrade('edgar', 'Edgar')
    addToBuy('swordWar', 1) // 900 gold
    expect(canConfirm.value).toBe(false)
    expect(confirmTrade()).toBe(false)
  })

  it('selling credits value and can offset a purchase', () => {
    addGold(0)
    addItem('ringStr') // value 250
    startTrade('edgar', 'Edgar')
    addToSell('ringStr', 1)
    addToBuy('potionHp', 2) // 50
    expect(sellValue.value).toBe(val('ringStr'))
    // balance = 50 − 250 = −200 → player receives 200
    expect(tradeBalance.value).toBe(2 * val('potionHp') - val('ringStr'))
    expect(canConfirm.value).toBe(true)
    expect(confirmTrade()).toBe(true)
    expect(countOf('potionHp')).toBe(2)
    expect(countOf('ringStr')).toBe(0)
    expect(goldCount.value).toBe(val('ringStr') - 2 * val('potionHp')) // +200
  })

  it('confirm moves items both ways and settles gold exactly', () => {
    addGold(500)
    startTrade('edgar', 'Edgar')
    addToBuy('swordShort', 1) // 250
    expect(confirmTrade()).toBe(true)
    expect(countOf('swordShort')).toBe(1)
    expect(goldCount.value).toBe(500 - val('swordShort'))
  })

  it('purchases deplete merchant stock; restock refills', () => {
    addGold(2000)
    startTrade('edgar', 'Edgar')
    // edgar has 2 short swords
    addToBuy('swordShort', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'swordShort')).toBeUndefined()
    closeTrade()
    restockMerchant('edgar')
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'swordShort')?.count).toBe(2)
  })

  it('cart edits update the running balance', () => {
    addGold(1000)
    startTrade('edgar', 'Edgar')
    addToBuy('potionHp', 3)
    removeFromBuy('potionHp', 1)
    expect(buyValue.value).toBe(2 * val('potionHp'))
  })
})
