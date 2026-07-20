// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats } from '@/game/stats'
import { clearInventory, goldCount } from '@/game/systems/inventory'
import {
  registerDialogue,
  startDialogue,
  advanceDialogue,
  selectChoice,
  currentLine,
  currentChoices,
  dialogueActive,
  dialogueNpcId,
  knowsDia,
  __resetDialogue
} from '@/game/systems/dialogue'
import type { DialogueDef } from '@/game/defs/DialogueDef'
import { voiceIdFromKey, parseLineSpec } from '@/game/defs/DialogueDef'

/** Reimplementation acceptance: inline Gothic-2 authoring, per-line voice ids,
 *  the `//`/`>` shorthand, onFinished rewards, and StopProcessInfo (end). */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  __resetDialogue()
})

interface Spoken { voiceId: string; speaker: string; text?: string }
const drain = (): Spoken[] => {
  const out: Spoken[] = []
  let guard = 0
  while (currentLine.value && guard++ < 50) {
    out.push({ voiceId: currentLine.value.voiceId, speaker: currentLine.value.speaker, text: currentLine.value.text })
    advanceDialogue()
  }
  return out
}

const TESTER: DialogueDef[] = [
  {
    id: 'DIA_T_HELLO', npcId: 'tester', nr: 1, important: true, text: 'Hello',
    run: (d) => {
      d.npc('DIA_T_HELLO_01', 'Hello there.')
      d.hero('DIA_T_HELLO_02', 'Hi.')
      d.say('DIA_T_HELLO_03 // > A shorthand hero line.')
      d.say('DIA_T_HELLO_04 // A shorthand NPC line.')
    }
  },
  {
    id: 'DIA_T_REWARD', npcId: 'tester', nr: 2, permanent: true, text: 'Pay me',
    run: (d) => d.npc('DIA_T_REWARD_01', 'Here is your due.'),
    onFinished: (d) => { d.giveItem('itmi_gold', 50); d.grantXp(30) }
  },
  {
    id: 'DIA_T_QUEST', npcId: 'tester', nr: 3, text: 'Any work?',
    condition: (d) => !d.getFlag('t_accepted', false),
    run: (d) => {
      d.npc('DIA_T_QUEST_01', 'Fetch me a stone.')
      d.choice('I accept.', (a) => { a.hero('DIA_T_ACCEPT', 'Done.'); a.setFlag('t_accepted', true) })
      d.choice('No.', (a) => a.hero('DIA_T_DECLINE', 'No.'))
    }
  },
  { id: 'DIA_T_EXIT', npcId: 'tester', nr: 999, permanent: true, text: 'Bye (END)', run: (d) => d.end() }
]

describe('DialogueDef helpers', () => {
  it('derives a stable voice id from a legacy key', () => {
    expect(voiceIdFromKey('guild.hello1')).toBe('DIA_GUILD_HELLO1')
    expect(voiceIdFromKey('gwen.acceptReply')).toBe('DIA_GWEN_ACCEPTREPLY')
  })
  it('parses the Daedalus one-liner (> marks the hero)', () => {
    expect(parseLineSpec('DIA_X_01 // > player text')).toEqual({ speaker: 'hero', voiceId: 'DIA_X_01', text: 'player text' })
    expect(parseLineSpec('DIA_X_02 // npc text')).toEqual({ speaker: 'npc', voiceId: 'DIA_X_02', text: 'npc text' })
  })
})

describe('inline authoring + voice-over ids', () => {
  beforeEach(() => { for (const d of TESTER) registerDialogue(d) })

  it('important greeting auto-runs with per-line voice ids, speakers and inline text', () => {
    expect(startDialogue({ npcId: 'tester', npcName: 'Tester' })).toBe(true)
    expect(dialogueNpcId.value).toBe('tester')
    const lines = drain()
    expect(lines.map((l) => l.voiceId)).toEqual(['DIA_T_HELLO_01', 'DIA_T_HELLO_02', 'DIA_T_HELLO_03', 'DIA_T_HELLO_04'])
    expect(lines.map((l) => l.speaker)).toEqual(['npc', 'hero', 'hero', 'npc']) // `>` shorthand → hero
    expect(lines[0]!.text).toBe('Hello there.')
    expect(lines[2]!.text).toBe('A shorthand hero line.')
  })

  it('onFinished pays out after the lines finish', () => {
    startDialogue({ npcId: 'tester', npcName: 'Tester' })
    drain() // greeting
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Pay me'))
    drain()
    expect(goldCount.value).toBe(50)
    expect(playerStats.value.xp).toBe(30)
  })

  it('sub-choices set flags; the gated topic then disappears', () => {
    startDialogue({ npcId: 'tester', npcName: 'Tester' })
    drain()
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Any work?'))
    drain()
    const accept = currentChoices.value.findIndex((c) => c.text === 'I accept.')
    expect(accept).toBeGreaterThanOrEqual(0)
    selectChoice(accept)
    drain()
    // reopen — the quest offer is gone (condition now false)
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Bye (END)'))
    startDialogue({ npcId: 'tester', npcName: 'Tester' })
    expect(currentChoices.value.some((c) => c.text === 'Any work?')).toBe(false)
  })

  it('end() (StopProcessInfos) closes the conversation', () => {
    startDialogue({ npcId: 'tester', npcName: 'Tester' })
    drain()
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Bye (END)'))
    expect(dialogueActive.value).toBe(false)
  })

  it('knowsDia tracks played infos AND spoken lines; unknown ids stay false', () => {
    expect(knowsDia('DIA_T_HELLO')).toBe(false)
    expect(knowsDia('DIA_T_HELLO_01')).toBe(false)
    startDialogue({ npcId: 'tester', npcName: 'Tester' }) // important greeting auto-runs
    drain()
    expect(knowsDia('DIA_T_HELLO')).toBe(true) // the info was played
    expect(knowsDia('DIA_T_HELLO_01')).toBe(true) // a line it spoke was read
    expect(knowsDia('DIA_T_NEVER')).toBe(false) // never seen
  })
})

describe('knowsDia branching (first-visit vs repeat)', () => {
  it('run() sees the PRIOR known-state so a permanent info can vary its lines', () => {
    registerDialogue({
      id: 'DIA_R_TALK', npcId: 'ranger', nr: 1, permanent: true, text: 'Talk',
      run: (d) => (d.knowsDia('DIA_R_TALK')
        ? d.npc('DIA_R_AGAIN', 'Back again, are you?')
        : d.npc('DIA_R_FIRST', 'A new face.'))
    })
    registerDialogue({ id: 'DIA_R_EXIT', npcId: 'ranger', nr: 999, permanent: true, text: 'Bye', run: (d) => d.end() })

    startDialogue({ npcId: 'ranger', npcName: 'Ranger' })
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Talk'))
    expect(drain().map((l) => l.voiceId)).toEqual(['DIA_R_FIRST']) // first visit

    // the permanent info is still selectable; picking it again takes the repeat branch
    selectChoice(currentChoices.value.findIndex((c) => c.text === 'Talk'))
    expect(drain().map((l) => l.voiceId)).toEqual(['DIA_R_AGAIN'])
  })
})
