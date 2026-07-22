/**
 * Ranged-weapon progression + crossbow armour-penetration guards. The bow and
 * crossbow ladders were extended to 8 rungs each for the long climb to floor 100
 * (highest bow: DEX 130 / 150 dmg). This locks in the shape of both curves and
 * the crossbow-only 25% pierce-penetration so a rebalance can't silently break
 * the intended bow-vs-crossbow trade-off.
 */
import { describe, it, expect } from 'vitest'
import { itemDef } from '@/game/data/items'
import { piercedResist, rangedDamage } from '@/game/systems/combat'

const BOWS = ['itrw_bowShort', 'itrw_bowLong', 'itrw_bowHunter', 'itrw_bowRecurve', 'itrw_bowWar', 'itrw_bowHorn', 'itrw_bowElven', 'itrw_bowDragon']
const CROSSBOWS = ['itrw_crossbowLight', 'itrw_crossbowHeavy', 'itrw_crossbowSiege', 'itrw_crossbowArbalest', 'itrw_crossbowWindlass', 'itrw_crossbowSteel', 'itrw_crossbowBallista', 'itrw_crossbowDread']

describe('ranged weapon ladders', () => {
  it('has 8 bows and 8 crossbows, all pierce + correctly-ammo\'d ranged weapons', () => {
    expect(BOWS.length).toBe(8)
    expect(CROSSBOWS.length).toBe(8)
    for (const id of BOWS) {
      const d = itemDef(id)!
      expect(d, id).toBeTruthy()
      expect(d.category).toBe('ranged')
      expect(d.damageType).toBe('pierce')
      expect(d.usesAmmo).toBe('itmu_arrow')
      expect(d.cond?.attr).toBe('dexterity') // bows gate on DEX
    }
    for (const id of CROSSBOWS) {
      const d = itemDef(id)!
      expect(d, id).toBeTruthy()
      expect(d.category).toBe('ranged')
      expect(d.damageType).toBe('pierce')
      expect(d.usesAmmo).toBe('itmu_bolt')
      expect(d.cond?.attr).toBe('strength') // crossbows gate on STR
    }
  })

  it('bow damage + DEX requirement climb monotonically to the DEX-130 / 150-dmg apex', () => {
    const dmg = BOWS.map((id) => itemDef(id)!.damage!)
    const req = BOWS.map((id) => itemDef(id)!.cond!.value)
    for (let i = 1; i < dmg.length; i++) {
      expect(dmg[i], `bow dmg rung ${i}`).toBeGreaterThan(dmg[i - 1]!)
      expect(req[i], `bow DEX rung ${i}`).toBeGreaterThan(req[i - 1]!)
    }
    expect(dmg.at(-1)).toBe(150)
    expect(req.at(-1)).toBe(130)
  })

  it('crossbow damage + STR requirement climb monotonically; per-shot damage tops the apex bow', () => {
    const dmg = CROSSBOWS.map((id) => itemDef(id)!.damage!)
    const req = CROSSBOWS.map((id) => itemDef(id)!.cond!.value)
    for (let i = 1; i < dmg.length; i++) {
      expect(dmg[i], `xbow dmg rung ${i}`).toBeGreaterThan(dmg[i - 1]!)
      expect(req[i], `xbow STR rung ${i}`).toBeGreaterThan(req[i - 1]!)
    }
    // a crossbow reloads far slower, so each bolt must hit harder than the apex bow
    expect(dmg.at(-1)!).toBeGreaterThan(itemDef('itrw_bowDragon')!.damage!)
  })
})

describe('crossbow armour penetration (piercedResist)', () => {
  it('a bolt ignores 25% of pierce resist; an arrow ignores none', () => {
    expect(piercedResist(40, 0.25)).toBe(30) // bolt: 40 → 30
    expect(piercedResist(40, 0)).toBe(40) // arrow: unchanged
    expect(piercedResist(40)).toBe(40) // default = no penetration
  })
  it('the penetration makes a bolt out-damage an equal-base arrow vs an armoured target', () => {
    const dex = 40, base = 100, resist = 40
    const arrow = rangedDamage(dex, base, piercedResist(resist, 0)).damage
    const bolt = rangedDamage(dex, base, piercedResist(resist, 0.25)).damage
    expect(bolt).toBeGreaterThan(arrow) // same base damage, but the bolt shrugs off 10 armour
    expect(bolt - arrow).toBe(10) // 25% of 40 pierce resist
  })
})
