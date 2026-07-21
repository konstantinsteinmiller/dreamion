// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { clearInventory, addGold, goldCount, addItem, countOf } from '@/game/systems/inventory'
import {
  ARMS_FINE,
  canPayTownFine,
  chargeRaisedArms,
  chargeTownKill,
  payTownFine,
  townFine,
  townWanted,
  townDebt,
  hasBorrowed,
  lumberTaught,
  WOOD_STEM_PRICE,
  __resetTownArms
} from '@/game/systems/townArms'
import { LUMBER_AXE_ITEM, STEM_ITEM } from '@/game/systems/lumber'
import { questState, hasQuest } from '@/game/systems/quests'
import {
  registerDialogue,
  startDialogue,
  advanceDialogue,
  selectChoice,
  currentLine,
  currentChoices,
  __resetDialogue
} from '@/game/systems/dialogue'
import { DIA_BARRACKS_OFFICER } from '@/game/data/dialogs/DIA_BARRACKS_OFFICER'

/** The raised-arms fine and the barracks officer's dialogue that settles it. */

const setup = (): void => {
  __resetEpicState()
  clearInventory()
  __resetTownArms()
  __resetDialogue()
  for (const d of DIA_BARRACKS_OFFICER) registerDialogue(d)
}

/** Play out every queued line, returning the LINE_IDs spoken. */
const drain = (): string[] => {
  const spoken: string[] = []
  let guard = 0
  while (currentLine.value && guard++ < 50) {
    spoken.push(currentLine.value.voiceId)
    advanceDialogue()
  }
  return spoken
}

/** Open the conversation and clear the auto-running greeting. */
const talkToOfficer = (): void => {
  startDialogue({ npcId: 'barracks-officer', npcName: 'Barracks Officer' })
  drain()
}

const topicIndex = (match: string): number => currentChoices.value.findIndex((c) => (c.text ?? '').includes(match))

beforeEach(setup)

describe('canPayTownFine', () => {
  it('is false with nothing owed, however rich the player', () => {
    addGold(500)
    expect(canPayTownFine()).toBe(false)
  })

  it('tracks the purse against the live fine', () => {
    chargeRaisedArms()
    expect(townFine.value).toBe(ARMS_FINE)
    addGold(ARMS_FINE - 1)
    expect(canPayTownFine()).toBe(false)
    addGold(1)
    expect(canPayTownFine()).toBe(true)
  })

  it('follows the fine up as kills stack onto it', () => {
    chargeRaisedArms()
    addGold(ARMS_FINE)
    expect(canPayTownFine()).toBe(true)
    chargeTownKill() // +200 owed — the same purse no longer covers it
    expect(canPayTownFine()).toBe(false)
  })
})

describe('payTownFine', () => {
  it('takes nothing when the purse is short', () => {
    chargeRaisedArms()
    addGold(ARMS_FINE - 1)
    const res = payTownFine()
    expect(res).toEqual({ ok: false, reason: 'noGold' })
    expect(goldCount.value).toBe(ARMS_FINE - 1)
    expect(townWanted.value).toBe(true)
  })
})

describe('DIA_BARRACKS_OFFICER', () => {
  it('offers no fine topic when the player owes nothing, but still talks', () => {
    talkToOfficer()
    expect(topicIndex('pay the fine')).toBe(-1)
    // requirement: he is never mute — the flavour topics and EXIT remain
    expect(currentChoices.value.length).toBeGreaterThan(1)
    expect(topicIndex('(END)')).toBeGreaterThanOrEqual(0)
  })

  it('shows the LIVE amount owed in the topic label', () => {
    chargeRaisedArms()
    chargeTownKill() // 50 + 200
    addGold(1000)
    talkToOfficer()
    expect(currentChoices.value[topicIndex('pay the fine')]?.text).toBe("I'm here to pay the fine (250 gold).")
  })

  it('takes the gold and clears the fine when the player can pay', () => {
    chargeRaisedArms()
    addGold(ARMS_FINE + 10)
    talkToOfficer()
    selectChoice(topicIndex('pay the fine'))
    const spoken = drain()
    // he speaks BEFORE the purse is touched
    expect(spoken).toContain('DIA_BARRACKS_OFFICER_PAYFINE_03')
    expect(goldCount.value).toBe(10)
    expect(townFine.value).toBe(0)
    expect(townWanted.value).toBe(false)
    // …and the topic is gone once the book is clear
    expect(topicIndex('pay the fine')).toBe(-1)
  })

  it('turns the player away and takes nothing when the gold is short', () => {
    chargeRaisedArms()
    addGold(ARMS_FINE - 1)
    talkToOfficer()
    selectChoice(topicIndex('pay the fine'))
    const spoken = drain()
    expect(spoken).toContain('DIA_BARRACKS_OFFICER_NOGOLD_03')
    expect(goldCount.value).toBe(ARMS_FINE - 1)
    expect(townFine.value).toBe(ARMS_FINE)
    expect(townWanted.value).toBe(true)
    // still offered — the topic reads the same whether or not he can pay
    expect(topicIndex('pay the fine')).toBeGreaterThanOrEqual(0)
  })
})

describe('DIA_BARRACKS_OFFICER — the broke-player safety net', () => {
  /** Get wanted with an unpayable fine (the soft-lock the loan/lumber path fixes). */
  const brokeAndWanted = (): void => { chargeRaisedArms(); /* gold stays 0 */ }

  it('lends the fine ONCE on accept: clears it, records the debt, opens a journal topic', () => {
    brokeAndWanted()
    talkToOfficer()
    expect(topicIndex('another way')).toBeGreaterThanOrEqual(0)
    selectChoice(topicIndex('another way'))
    drain() // the officer's pitch, then the accept/decline sub-choices appear
    selectChoice(topicIndex('get it back')) // "I accept. You'll get it back."
    drain()
    expect(townWanted.value).toBe(false)
    expect(townFine.value).toBe(0)
    expect(townDebt.value).toBe(ARMS_FINE)
    expect(hasBorrowed.value).toBe(true)
    expect(questState('q_officerLoan')).toBe('running')
    expect(goldCount.value).toBe(0) // no gold was conjured — it's a debt
  })

  it('declining the loan leaves the fine standing and takes on no debt', () => {
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way'))
    drain()
    selectChoice(topicIndex('find the gold myself')) // decline
    drain()
    expect(townWanted.value).toBe(true)
    expect(townDebt.value).toBe(0)
    expect(hasBorrowed.value).toBe(false)
  })

  it('offers the loan only ONCE — a second broke spree gets the lumber job instead', () => {
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way')); drain()
    selectChoice(topicIndex('get it back')); drain()
    // wanted again, still broke, loan spent
    chargeRaisedArms()
    talkToOfficer()
    expect(topicIndex('another way')).toBe(-1) // no second loan
    expect(topicIndex('broke again')).toBeGreaterThanOrEqual(0) // the job instead
  })

  it('repays the loan in full when the purse can cover it, closing the topic', () => {
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way')); drain()
    selectChoice(topicIndex('get it back')); drain()
    addGold(ARMS_FINE + 5)
    talkToOfficer()
    selectChoice(topicIndex('repay what I owe'))
    drain()
    expect(townDebt.value).toBe(0)
    expect(goldCount.value).toBe(5)
    expect(questState('q_officerLoan')).toBe('success')
  })

  it('refuses a short repayment — takes nothing, debt stands', () => {
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way')); drain()
    selectChoice(topicIndex('get it back')); drain()
    addGold(ARMS_FINE - 1)
    talkToOfficer()
    expect(topicIndex('repay what I owe')).toBe(-1) // enough-topic hidden
    expect(topicIndex('I owe you')).toBeGreaterThanOrEqual(0) // the "short" topic
    selectChoice(topicIndex('I owe you'))
    drain()
    expect(townDebt.value).toBe(ARMS_FINE)
    expect(goldCount.value).toBe(ARMS_FINE - 1)
  })

  it('hands over the lumber axe + a journal note when it teaches the wood job', () => {
    // borrow first (loan must be spent before the job is offered)
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way')); drain()
    selectChoice(topicIndex('get it back')); drain()
    // broke + wanted again → the job
    chargeRaisedArms()
    talkToOfficer()
    selectChoice(topicIndex('broke again'))
    drain()
    expect(lumberTaught.value).toBe(true)
    expect(countOf(LUMBER_AXE_ITEM)).toBeGreaterThanOrEqual(1)
    expect(hasQuest('n_honestWork')).toBe(true)
  })

  it('buys wood at 10 gold/stem while broke, and clears the stems from the pack', () => {
    // reach the taught state
    brokeAndWanted()
    talkToOfficer()
    selectChoice(topicIndex('another way')); drain()
    selectChoice(topicIndex('get it back')); drain()
    chargeRaisedArms()
    talkToOfficer()
    selectChoice(topicIndex('broke again')); drain()
    // now broke (wanted, 0 gold) with 3 stems to sell
    addItem(STEM_ITEM, 3)
    talkToOfficer()
    expect(topicIndex('wood I cut')).toBeGreaterThanOrEqual(0)
    selectChoice(topicIndex('wood I cut'))
    drain()
    expect(countOf(STEM_ITEM)).toBe(0)
    expect(goldCount.value).toBe(3 * WOOD_STEM_PRICE)
  })
})
