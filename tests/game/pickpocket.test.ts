import { describe, it, expect } from 'vitest'
import { pickpocketTier, pickpocketGold, pickpocketSucceeds, type PickpocketTier } from '@/game/systems/pickpocket'
import { translateDialogText, setDialogueLocale } from '@/game/systems/dialogueLang'
import '@/game/data/dialogs/menuLabels.de'
import { pickpocketInfo } from '@/game/data/dialogs/pickpocketShared'

/**
 * Pickpocket math — the Gothic-2 face-to-face steal. Difficulty + take scale with
 * the mark's dexterity; success is a deterministic dex check, not a dice roll.
 */

describe('pickpocket — difficulty tier by the mark\'s dexterity', () => {
  it('maps dex to tiers (~60 = normal, <90 hard, >=90 extreme)', () => {
    expect(pickpocketTier(8)).toBe('easy')
    expect(pickpocketTier(39)).toBe('easy')
    expect(pickpocketTier(40)).toBe('normal')
    expect(pickpocketTier(60)).toBe('normal')
    expect(pickpocketTier(64)).toBe('normal')
    expect(pickpocketTier(65)).toBe('hard')
    expect(pickpocketTier(89)).toBe('hard')
    expect(pickpocketTier(90)).toBe('extreme')
    expect(pickpocketTier(140)).toBe('extreme')
  })
})

describe('pickpocket — gold bands per tier', () => {
  const bands: Record<PickpocketTier, [number, number]> = {
    easy: [10, 19], normal: [17, 29], hard: [33, 48], extreme: [56, 87]
  }
  it('a full sweep stays within [lo, hi], and the edges hit lo/hi exactly', () => {
    for (const [tier, [lo, hi]] of Object.entries(bands) as [PickpocketTier, [number, number]][]) {
      for (let r = 0; r < 1; r += 0.017) {
        const g = pickpocketGold(tier, () => r)
        expect(g).toBeGreaterThanOrEqual(lo)
        expect(g).toBeLessThanOrEqual(hi)
      }
      expect(pickpocketGold(tier, () => 0)).toBe(lo)
      expect(pickpocketGold(tier, () => 0.999999)).toBe(hi)
    }
  })
})

describe('pickpocket — the dex check (success iff playerDex > npcDex - 10)', () => {
  it('fails when the player is 10+ dex below the mark, succeeds otherwise', () => {
    expect(pickpocketSucceeds(30, 60)).toBe(false) // far below
    expect(pickpocketSucceeds(50, 60)).toBe(false) // exactly 10 below → not > → fail
    expect(pickpocketSucceeds(51, 60)).toBe(true) //  9 below → success
    expect(pickpocketSucceeds(60, 60)).toBe(true) //  equal
    expect(pickpocketSucceeds(100, 60)).toBe(true) // above
    expect(pickpocketSucceeds(10, 8)).toBe(true) //  an easy mark
  })
})

describe('pickpocket — German menu labels', () => {
  it('the shared sub-choice labels resolve to German (menuLabels.de)', () => {
    expect(translateDialogText('DIA_PP_GO', 'de')).toBe('Fahr ihm in den Beutel.')
    expect(translateDialogText('DIA_PP_ABORT', 'de')).toBe('Lass es.')
    // English is the source locale → no override, callers use the inline text
    expect(translateDialogText('DIA_PP_GO', 'en')).toBeUndefined()
  })

  it('the dynamic "Pickpocket (difficulty)" topic label self-localises by tier', () => {
    const easy = pickpocketInfo('spot-easy', 'town-citizen', 8) // dex 8 → easy
    const hard = pickpocketInfo('spot-hard', 'town-guard', 70) // dex 70 → hard
    const extreme = pickpocketInfo('spot-x', 'town-guard', 100) // dex 100 → extreme

    setDialogueLocale('en')
    expect(easy.text).toBe('Pickpocket (easy)')
    expect(hard.text).toBe('Pickpocket (hard)')
    expect(extreme.text).toBe('Pickpocket (extremely hard)')

    setDialogueLocale('de')
    expect(easy.text).toBe('Taschendiebstahl (leicht)')
    expect(hard.text).toBe('Taschendiebstahl (schwer)')
    expect(extreme.text).toBe('Taschendiebstahl (sehr schwer)')

    setDialogueLocale('en') // restore the module-level locale for other tests
  })
})
