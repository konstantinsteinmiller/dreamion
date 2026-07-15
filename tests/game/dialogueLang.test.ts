// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerDialogueTranslations, translateDialogText, translatedIds,
  __resetDialogueTranslations
} from '@/game/systems/dialogueLang'
import {
  registerDialogue, startDialogue, currentChoices, currentLine,
  selectChoice, advanceDialogue, closeDialogue, __resetDialogue
} from '@/game/systems/dialogue'
import type { DialogueDef } from '@/game/defs/DialogueDef'

describe('dialogue translation registry', () => {
  beforeEach(() => { __resetDialogueTranslations() })

  it('returns the source (undefined) for English, German for de, undefined when missing', () => {
    registerDialogueTranslations('de', { DIA_X_01: 'Hallo' })
    expect(translateDialogText('DIA_X_01', 'en')).toBeUndefined() // source = inline English
    expect(translateDialogText('DIA_X_01', 'de')).toBe('Hallo')
    expect(translateDialogText('DIA_X_02', 'de')).toBeUndefined() // no entry → fall back to source
    expect(translateDialogText('DIA_X_01', 'de-DE')).toBe('Hallo') // locale is normalised to 2 letters
  })

  it('merges successive registrations for the same locale', () => {
    registerDialogueTranslations('de', { A: 'a' })
    registerDialogueTranslations('de', { B: 'b' })
    expect(translateDialogText('A', 'de')).toBe('a')
    expect(translateDialogText('B', 'de')).toBe('b')
    expect(translatedIds('de')).toEqual(new Set(['A', 'B']))
  })
})

describe('stable translation ids flow through the dialogue runner', () => {
  const npcId = 'test-npc'
  const def: DialogueDef = {
    id: 'DIA_TEST_TOPIC', npcId, nr: 1, text: 'A topic label',
    run: (d) => {
      d.npc('DIA_TEST_LINE_01', 'An english line.')
      d.choice('DIA_TEST_CHOICE_YES // Yes please', (a) => a.hero('DIA_TEST_YES', 'Yes please'))
    }
  }
  beforeEach(() => { __resetDialogue(); __resetDialogueTranslations(); registerDialogue(def) })

  it('tags a top-level topic with its info id as the translation key', () => {
    startDialogue({ npcId, npcName: 'Tester' })
    const top = currentChoices.value.find((c) => c.infoId === 'DIA_TEST_TOPIC')
    expect(top?.transId).toBe('DIA_TEST_TOPIC') // localises off the stable info id
    closeDialogue()
  })

  it('parses a CHOICE_ID out of a sub-choice spec so it can be localised', () => {
    registerDialogueTranslations('de', { DIA_TEST_CHOICE_YES: 'Ja, bitte' })
    startDialogue({ npcId, npcName: 'Tester' })
    selectChoice(0) // run the topic → queues its line, then the sub-choice
    expect(currentLine.value?.voiceId).toBe('DIA_TEST_LINE_01')
    advanceDialogue() // drain the spoken line → the sub-choice list surfaces
    const sub = currentChoices.value[0]
    expect(sub?.transId).toBe('DIA_TEST_CHOICE_YES')
    expect(sub?.text).toBe('Yes please') // English source label (spec text after `//`)
    expect(translateDialogText(sub!.transId!, 'de')).toBe('Ja, bitte') // localises
    closeDialogue()
  })
})
