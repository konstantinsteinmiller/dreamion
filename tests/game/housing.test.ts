// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { addGold, goldCount, reloadInventory } from '@/game/systems/inventory'
import {
  __resetHousing, houseIdAt, buyHouse, sellHouse, isOwned, buyFurniture,
  ownedFurniture, availableFurniture, placedFurnitureCount, housePlacements,
  hasAnyFurniture, addHousingPlacement, removeHousingPlacementAt,
  housePrice, sellRefund, SELL_FACTOR, type HPlacement
} from '@/game/systems/housing'

const SMALL = 'houseSmall'
const bed: HPlacement = { propId: 'bed', x: 1, z: 1, rot: 0, y: 0 }
const table: HPlacement = { propId: 'plankTable', x: 2, z: 2, rot: 0, y: 0 }

describe('housing — buy → own → furnish → place/recycle → sell', () => {
  let id = ''
  beforeEach(() => {
    __resetEpicState()
    reloadInventory()
    __resetHousing()
    addGold(30000)
    id = houseIdAt(SMALL, 10, 20)
  })

  it('buys a house, deducting its price, and marks it owned', () => {
    expect(isOwned(id)).toBe(false)
    const before = goldCount.value
    const res = buyHouse(id, SMALL)
    expect(res.ok).toBe(true)
    expect(isOwned(id)).toBe(true)
    expect(goldCount.value).toBe(before - housePrice(SMALL)) // 1000
  })

  it('refuses the buy without enough gold', () => {
    __resetEpicState(); reloadInventory(); __resetHousing()
    addGold(500) // < 1000
    const res = buyHouse(id, SMALL)
    expect(res.ok).toBe(false)
    expect(res.reason).toBe('gold')
    expect(isOwned(id)).toBe(false)
  })

  it('a freshly bought house is UNFURNISHED', () => {
    buyHouse(id, SMALL)
    expect(hasAnyFurniture(id)).toBe(false)
    expect(housePlacements(id)).toHaveLength(0)
  })

  it('cannot buy furniture for a house you do not own', () => {
    const res = buyFurniture(id, 'bed')
    expect(res.ok).toBe(false)
    expect(res.reason).toBe('notOwned')
  })

  it('buys furniture into the house inventory (owned count), deducting gold', () => {
    buyHouse(id, SMALL)
    const before = goldCount.value
    expect(buyFurniture(id, 'bed').ok).toBe(true)
    expect(buyFurniture(id, 'bed').ok).toBe(true)
    expect(ownedFurniture(id, 'bed')).toBe(2)
    expect(availableFurniture(id, 'bed')).toBe(2) // none placed yet
    expect(goldCount.value).toBe(before - 120 * 2)
    expect(hasAnyFurniture(id)).toBe(true)
  })

  it('placing decrements available; removing recycles it back', () => {
    buyHouse(id, SMALL)
    buyFurniture(id, 'bed')
    buyFurniture(id, 'plankTable')
    expect(availableFurniture(id, 'bed')).toBe(1)

    // place the bed → available 0, placed 1
    expect(addHousingPlacement(id, { ...bed })).toBe(true)
    expect(availableFurniture(id, 'bed')).toBe(0)
    expect(placedFurnitureCount(id, 'bed')).toBe(1)
    expect(housePlacements(id)).toHaveLength(1)

    // cannot place a second bed (only one owned)
    expect(addHousingPlacement(id, { ...bed, x: 3 })).toBe(false)
    expect(housePlacements(id)).toHaveLength(1)

    // place the table too
    expect(addHousingPlacement(id, { ...table })).toBe(true)
    expect(housePlacements(id)).toHaveLength(2)

    // remove the bed (index 0) → recycles: available back to 1
    expect(removeHousingPlacementAt(id, 0)).toBe(true)
    expect(availableFurniture(id, 'bed')).toBe(1)
    expect(placedFurnitureCount(id, 'bed')).toBe(0)
    expect(housePlacements(id)).toHaveLength(1) // table remains
  })

  it('persists across a reload (new module read of the blob)', async () => {
    buyHouse(id, SMALL)
    buyFurniture(id, 'bed')
    addHousingPlacement(id, { ...bed })
    // reload housing from the persisted blob
    const mod = await import('@/game/systems/housing')
    mod.reloadHousing()
    expect(mod.isOwned(id)).toBe(true)
    expect(mod.ownedFurniture(id, 'bed')).toBe(1)
    expect(mod.housePlacements(id)).toHaveLength(1)
  })

  it('sells the house at 60%, refunds gold, and clears furniture + placements', () => {
    buyHouse(id, SMALL)
    buyFurniture(id, 'bed')
    addHousingPlacement(id, { ...bed })
    const before = goldCount.value
    expect(sellRefund(SMALL)).toBe(Math.round(housePrice(SMALL) * SELL_FACTOR)) // 600
    const res = sellHouse(id)
    expect(res.ok).toBe(true)
    expect(res.refund).toBe(600)
    expect(goldCount.value).toBe(before + 600)
    expect(isOwned(id)).toBe(false)
    expect(hasAnyFurniture(id)).toBe(false)
    expect(housePlacements(id)).toHaveLength(0)
  })
})
