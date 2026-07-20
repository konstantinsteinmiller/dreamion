// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { NPC_DIALOGS } from '@/game/data/dialogs'
import { DIA_HAYNOLD } from '@/game/data/dialogs/DIA_HAYNOLD'
import { gameEvents } from '@/game/events'
import { TRAINERS } from '@/game/data/trainers'
import { MERCHANTS } from '@/game/data/merchants'
import { itemDef } from '@/game/data/items'
import '@/game/data/dialogs/DIA_HAYNOLD.de'
import { translateDialogText } from '@/game/systems/dialogueLang'

/**
 * Haynold — the mage-tower scribe. Wiring test: his dialogue is registered with
 * the shared registry, the "teach" topic opens TrainerPanel via `trainer:open`,
 * he trades, and the trainer + merchant tables back him.
 */

describe('Haynold dialogue is registered', () => {
  it('appears in the shared NPC_DIALOGS registry under npcId "haynold"', () => {
    const mine = NPC_DIALOGS.filter((d) => d.npcId === 'haynold')
    expect(mine.length).toBe(DIA_HAYNOLD.length)
    expect(mine.length).toBeGreaterThanOrEqual(4)
  })

  it('has a greeting, a teach topic, a trade topic and an exit', () => {
    const ids = DIA_HAYNOLD.map((d) => d.id)
    expect(ids).toContain('DIA_HAYNOLD_HELLO')
    expect(ids).toContain('DIA_HAYNOLD_TEACH')
    expect(ids).toContain('DIA_HAYNOLD_TRADE')
    expect(ids).toContain('DIA_HAYNOLD_EXIT')
  })

  it('the teach topic opens the trainer panel for "haynold" when finished', () => {
    const teach = DIA_HAYNOLD.find((d) => d.id === 'DIA_HAYNOLD_TEACH')!
    let opened: string | null = null
    const off = gameEvents.on('trainer:open', ({ id }) => { opened = id })
    teach.onFinished?.()
    off()
    expect(opened).toBe('haynold')
  })

  it('carries German translations for its topic labels and lines', () => {
    expect(translateDialogText('DIA_HAYNOLD_TEACH', 'de')).toBeTruthy()
    expect(translateDialogText('DIA_HAYNOLD_HELLO_01', 'de')).toBeTruthy()
  })
})

describe('Haynold trainer + merchant tables', () => {
  it('teaches the scrollwriting SKILL for LP (the scribe gate → DIA_HAYNOLD_SCROLLWRITING_LEARN)', () => {
    const t = TRAINERS.haynold
    expect(t).toBeTruthy()
    const offer = t.offers.find((o) => o.what === 'scrollwriting')
    expect(offer).toMatchObject({ kind: 'talent', what: 'scrollwriting' })
    expect(offer!.cost).toBeGreaterThan(0)
  })

  it('carries the immersive learn hand-off info that hands over the first recipe + quest', () => {
    const learn = DIA_HAYNOLD.find((d) => d.id === 'DIA_HAYNOLD_SCROLLWRITING_LEARN')
    expect(learn).toBeTruthy()
    expect(learn!.important).toBe(true)
    // German lines exist so it is voiced/localised like the rest of his script
    expect(translateDialogText('DIA_HAYNOLD_SCROLLWRITING_LEARN_01', 'de')).toBeTruthy()
  })

  it('stocks the written scrolls, blank vellum, the recipe scroll and the fire reagents', () => {
    const m = MERCHANTS.haynold
    expect(m).toBeTruthy()
    const ids = m.stock.map((s) => s.id)
    for (const id of ['itsc_scrollFire', 'itsc_scrollFireball', 'itsc_scrollFireStorm', 'itmi_scrollBlank', 'itwr_recipeScrollFireball', 'itfo_manaHerb', 'itfo_manaRoot']) {
      expect(ids, id).toContain(id)
      expect(itemDef(id), id).toBeTruthy()
    }
    // a scholar buys no arms or armour
    expect(m.wontBuy).toEqual(expect.arrayContaining(['melee', 'ranged', 'ammo', 'armor']))
  })
})
