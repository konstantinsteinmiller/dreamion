// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { clearInventory, addGold, goldCount } from '@/game/systems/inventory'
import {
  ARMS_FINE,
  canPayTownFine,
  chargeRaisedArms,
  chargeTownKill,
  payTownFine,
  townFine,
  townWanted,
  __resetTownArms
} from '@/game/systems/townArms'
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
    expect(currentChoices.value[topicIndex('pay the fine')]?.text).toBe('I am here to pay the fine (250 gold).')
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
