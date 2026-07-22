// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import { craft, canCraft, availableRecipes, sleepUntil } from '@/game/systems/crafting'
import { learnRecipe } from '@/game/systems/cookbook'
import { recipeDef } from '@/game/data/recipes'
import { clockHour, setClock } from '@/game/clock'

/** P11 acceptance: recipe gating (station/inputs/talent), the smithing chain
 *  produces the sword only in order, alchemy consumes exact ingredients,
 *  sleeping heals + advances the clock. */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
})

describe('crafting recipes', () => {
  it('rejects at the wrong station', () => {
    addItem('itmi_rawSteel')
    expect(craft('heatSteel', 'anvil')).toEqual({ ok: false, reason: 'wrongStation' })
  })

  it('rejects without the inputs', () => {
    expect(craft('heatSteel', 'forge')).toEqual({ ok: false, reason: 'missingInputs' })
  })

  it('smithing chain must run in order: raw → heated → blade → sword', () => {
    addItem('itmi_rawSteel')
    // can't grind a blade we don't have yet
    expect(craft('grindBlade', 'grindstone').ok).toBe(false)
    // step 1: forge heats the steel
    expect(craft('heatSteel', 'forge')).toMatchObject({ ok: true, output: 'itmi_heatedSteel' })
    expect(countOf('itmi_rawSteel')).toBe(0)
    expect(countOf('itmi_heatedSteel')).toBe(1)
    // step 2: anvil hammers a rough blade
    expect(craft('forgeBlade', 'anvil')).toMatchObject({ ok: true, output: 'itmi_roughBlade' })
    // step 3: grindstone finishes the short sword
    expect(craft('grindBlade', 'grindstone')).toMatchObject({ ok: true, output: 'itmw_swordShort' })
    expect(countOf('itmw_swordShort')).toBe(1)
    expect(countOf('itmi_roughBlade')).toBe(0)
  })

  it('alchemy consumes the exact ingredients', () => {
    addItem('itfo_herb', 2)
    addItem('itmi_flask', 1)
    // the essence brew is GRANTED by Vera's basics talk now (learned: true) —
    // unlearned it must refuse, learned it brews
    expect(craft('brewHealing', 'alchemy').ok).toBe(false)
    learnRecipe('brewHealing')
    expect(craft('brewHealing', 'alchemy')).toMatchObject({ ok: true, output: 'itpo_potionHp' })
    expect(countOf('itfo_herb')).toBe(0)
    expect(countOf('itmi_flask')).toBe(0)
    expect(countOf('itpo_potionHp')).toBe(1)
    // not enough herbs → fails
    addItem('itfo_herb', 1)
    addItem('itmi_flask', 1)
    expect(craft('brewHealing', 'alchemy').ok).toBe(false)
  })

  it('availableRecipes lists only craftable ones for the station', () => {
    addItem('itfo_meat', 2)
    const cauldron = availableRecipes('cauldron').map((r) => r.id)
    expect(cauldron).toContain('cookStew')
    expect(availableRecipes('alchemy')).toHaveLength(0) // no herbs/flask
  })

  it('talent gate blocks a craft below the required tier', () => {
    // artificially raise the grindBlade talent requirement
    const r = recipeDef('grindBlade')!
    const orig = r.talent
    r.talent = { id: 'acrobatics', min: 1 }
    addItem('itmi_roughBlade')
    expect(craft('grindBlade', 'grindstone')).toEqual({ ok: false, reason: 'talent' })
    setAttribute('lp', 0)
    playerStats.value = { ...playerStats.value, skills: { ...playerStats.value.skills, acrobatics: 1 } }
    expect(craft('grindBlade', 'grindstone').ok).toBe(true)
    r.talent = orig
  })
})

describe('sleep', () => {
  it('advances the clock to the wake hour and fully heals', () => {
    setClock(2)
    setAttribute('hp', 5)
    const hours = sleepUntil(8)
    expect(clockHour.value).toBe(8)
    expect(hours).toBe(6)
    expect(playerStats.value.hp).toBe(playerStats.value.hpMax)
  })

  it('wraps past midnight', () => {
    setClock(22)
    expect(sleepUntil(6)).toBe(8)
    expect(clockHour.value).toBe(6)
  })
})
