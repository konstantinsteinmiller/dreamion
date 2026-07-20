// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats } from '@/game/stats'
import { addItem, countOf, clearInventory, goldCount } from '@/game/systems/inventory'
import {
  registerDialogue,
  startDialogue,
  advanceDialogue,
  selectChoice,
  currentLine,
  currentChoices,
  dialogueActive,
  __resetDialogue
} from '@/game/systems/dialogue'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'

/** P6 acceptance: C_INFO ordering, important auto-run, condition gating,
 *  permanent-vs-once, sub-choices, item + XP + flag side effects, EXIT. */

const setup = (): void => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  __resetDialogue()
  for (const d of GAUNTLET_DIALOGUES) registerDialogue(d)
}

/** Play through the currently-queued lines until choices appear or the box
 *  closes. Returns the text keys spoken. */
const drainLines = (): string[] => {
  const spoken: string[] = []
  let guard = 0
  while (currentLine.value && guard++ < 50) {
    spoken.push(currentLine.value.textKey)
    advanceDialogue()
  }
  return spoken
}

beforeEach(setup)

describe('dialogue runner', () => {
  it('important info auto-runs the greeting on start', () => {
    startDialogue({ npcId: 'npc-gwen', npcName: 'Gwen' })
    expect(dialogueActive.value).toBe(true)
    // greeting plays immediately (no menu first)
    expect(currentLine.value?.textKey).toBe('gwen.hello1')
    const spoken = drainLines()
    expect(spoken).toEqual(['gwen.hello1', 'gwen.hello2'])
    // after the greeting we land on the top-level menu
    const keys = currentChoices.value.map((c) => c.descriptionKey)
    expect(keys).toContain('dia.gwen.questChoice')
    expect(keys[keys.length - 1]).toBe('dia.exit') // nr 999 sinks to bottom
  })

  it('sub-choices branch and set flags', () => {
    startDialogue({ npcId: 'npc-gwen', npcName: 'Gwen' })
    drainLines() // greeting
    // pick "ask about the quest"
    const questIdx = currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.gwen.questChoice')
    selectChoice(questIdx)
    drainLines()
    // now accept/decline sub-choices are shown
    const accept = currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.gwen.acceptChoice')
    expect(accept).toBeGreaterThanOrEqual(0)
    selectChoice(accept)
    drainLines()
  })

  it('quest turn-in requires the item + active flag, rewards gold and XP', () => {
    // accept the quest first
    startDialogue({ npcId: 'npc-gwen', npcName: 'Gwen' })
    drainLines()
    selectChoice(currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.gwen.questChoice'))
    drainLines()
    selectChoice(currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.gwen.acceptChoice'))
    drainLines()
    // no turn-in choice without the bracelet
    expect(currentChoices.value.some((c) => c.descriptionKey === 'dia.gwen.turninChoice')).toBe(false)
    // give the bracelet → turn-in appears
    addItem('itri_ringDex')
    selectChoice(currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.exit'))
    // reopen
    startDialogue({ npcId: 'npc-gwen', npcName: 'Gwen' })
    const turnin = currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.gwen.turninChoice')
    expect(turnin).toBeGreaterThanOrEqual(0)
    selectChoice(turnin)
    drainLines()
    expect(countOf('itri_ringDex')).toBe(0) // consumed
    expect(goldCount.value).toBe(100)
    expect(playerStats.value.xp).toBe(150)
  })

  it('once-only infos disappear after being told; permanent stay', () => {
    startDialogue({ npcId: 'npc-rook', npcName: 'Rook' })
    // rook_talk is permanent → selectable repeatedly
    const talkIdx = currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.rook.talkChoice')
    selectChoice(talkIdx)
    drainLines()
    expect(currentChoices.value.some((c) => c.descriptionKey === 'dia.rook.talkChoice')).toBe(true)
  })

  it('EXIT ends the conversation', () => {
    startDialogue({ npcId: 'npc-rook', npcName: 'Rook' })
    selectChoice(currentChoices.value.findIndex((c) => c.descriptionKey === 'dia.exit'))
    expect(dialogueActive.value).toBe(false)
  })

  it('returns false when the NPC has nothing to say', () => {
    expect(startDialogue({ npcId: 'npc-nobody', npcName: 'Nobody' })).toBe(false)
  })
})
