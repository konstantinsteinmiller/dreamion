// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { setDialogueLocale, translateDialogText } from '@/game/systems/dialogueLang'
import '@/game/data/dialogs' // side-effect: registers menuLabels.de + the hand .de tables
import { circleLearnLabel } from '@/game/data/dialogs/mageShared'

/**
 * German menu-label coverage: the inline-`text` topics/choices that used to show
 * English in a German game (see menuLabels.de.ts), and the DYNAMIC circle-learn
 * label that must localise WITHOUT freezing its live ordinal.
 */

describe('German dialog menu labels', () => {
  it('translates the receptionist topics the player saw in English', () => {
    expect(translateDialogText('guild-recep-stronger', 'de')).toBe('Wie werde ich stärker?')
    expect(translateDialogText('guild-recep-start', 'de')).toBe('Wo fange ich an?')
  })

  it('covers trainers, traders, the officer and the new Tropher', () => {
    expect(translateDialogText('DIA_THEODOR_TEACH', 'de')).toContain('(Lernen)')
    expect(translateDialogText('DIA_SMITH_TRADE', 'de')).toContain('(Handel)')
    expect(translateDialogText('DIA_BARRACKS_OFFICER_BORROW', 'de')).toContain('anderen Weg')
    expect(translateDialogText('DIA_TROPHER_TEACH', 'de')).toContain('(Lernen)')
    expect(translateDialogText('DIA_ISOLDE_PROVE_YES', 'de')).toContain('Golderz')
  })

  it('menu tags follow the German convention, (END) kept verbatim', () => {
    expect(translateDialogText('DIA_THEODOR_EXIT', 'de')).toContain('(END)')
    expect(translateDialogText('guild-recep-register', 'de')).toContain('(Anmelden)')
  })

  it('the dynamic circle-learn label localises live (no frozen ordinal)', () => {
    setDialogueLocale('en')
    expect(circleLearnLabel(2)).toContain('second circle')
    setDialogueLocale('de')
    expect(circleLearnLabel(2)).toContain('zweiten Kreis')
    expect(circleLearnLabel(3)).toContain('dritten Kreis') // ordinal tracks, not frozen
    setDialogueLocale('en') // leave the shared state as it was
  })
})
