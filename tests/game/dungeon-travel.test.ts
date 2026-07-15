// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { TOWN_DIALOGUES } from '@/game/data/townDialogues'
import {
  registerDialogue, startDialogue, currentChoices, currentLine, selectChoice, advanceDialogue, __resetDialogue
} from '@/game/systems/dialogue'
import { deepestFloor } from '@/game/systems/dungeonProgress'
import { startQuest, __resetQuests } from '@/game/systems/quests'

/**
 * The dungeon warden's fast-travel shortcut: after you've entered the dungeon,
 * she offers one "jump to floor" option per floor you've reached — a list that
 * auto-extends as `deepestFloor` grows (and as MAX_FLOOR gains new floors).
 */

const openWardenMenu = (onTravel: (f: number) => void): void => {
  startDialogue({ npcId: 'dungeon-guide', npcName: 'Warden Ksenia', onTravel })
  while (currentLine.value) advanceDialogue() // skip the auto-run greeting
  const ask = currentChoices.value.findIndex((c) => c.descriptionKey === 'dungeon.jumpAsk')
  expect(ask).toBeGreaterThanOrEqual(0)
  selectChoice(ask)
  while (currentLine.value) advanceDialogue() // skip the "which depth?" line
}

describe('portal warden fast-travel', () => {
  beforeEach(() => {
    __resetDialogue()
    __resetQuests()
    for (const d of TOWN_DIALOGUES) registerDialogue(d)
    startQuest('q_dungeonScroll', 'dungeon.enter', 'dungeon.intro1') // "entered the dungeon"
  })

  it('offers one option per reached floor and travels to the chosen one', () => {
    deepestFloor.value = 5
    let traveled = -1
    openWardenMenu((f) => { traveled = f })
    const floors = currentChoices.value.filter((c) => c.descriptionKey === 'dungeon.jumpFloor')
    expect(floors.length).toBe(5)
    expect(floors.map((c) => c.params?.floor)).toEqual([1, 2, 3, 4, 5])
    const f3 = currentChoices.value.findIndex((c) => c.params?.floor === 3)
    selectChoice(f3)
    while (currentLine.value) advanceDialogue()
    expect(traveled).toBe(3)
  })

  it('auto-extends with progress: fewer floors reached → fewer options', () => {
    deepestFloor.value = 2
    openWardenMenu(() => {})
    expect(currentChoices.value.filter((c) => c.descriptionKey === 'dungeon.jumpFloor').length).toBe(2)
  })

  it('is hidden until the dungeon has been entered', () => {
    __resetQuests() // no q_dungeonScroll
    deepestFloor.value = 3
    startDialogue({ npcId: 'dungeon-guide', npcName: 'Warden Ksenia', onTravel: () => {} })
    while (currentLine.value) advanceDialogue()
    expect(currentChoices.value.some((c) => c.descriptionKey === 'dungeon.jumpAsk')).toBe(false)
  })
})
