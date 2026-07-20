// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import {
  startQuest,
  addQuestEntry,
  setQuestState,
  questState,
  hasQuest,
  activeQuests,
  finishedQuests,
  noteTopics,
  addNote,
  __resetQuests
} from '@/game/systems/quests'
import { advanceChapter, chapter, chapterCard, __resetChapter } from '@/game/systems/chapter'
import { __resetMerchants, startTrade, merchantOffer, addToBuy, confirmTrade, closeTrade } from '@/game/systems/trade'
import { addGold, clearInventory } from '@/game/systems/inventory'
import { setClock } from '@/game/clock'

/** P12 acceptance: quest topics + timestamped entries + state transitions,
 *  journal views, chapter advance restocks merchants + shows the card. */

beforeEach(() => {
  __resetEpicState()
  __resetQuests()
  __resetChapter()
  __resetMerchants()
  clearInventory()
  setClock(9)
})

describe('quest topics', () => {
  it('starts a topic with a timestamped first entry', () => {
    startQuest('q_ring', 'quest.ring.name', 'quest.ring.e1')
    expect(hasQuest('q_ring')).toBe(true)
    expect(questState('q_ring')).toBe('running')
    const q = activeQuests.value.find((x) => x.id === 'q_ring')!
    expect(q.entries[0].textKey).toBe('quest.ring.e1')
    expect(q.entries[0].hour).toBe(9)
  })

  it('does not duplicate an existing topic', () => {
    startQuest('q_ring', 'quest.ring.name', 'quest.ring.e1')
    startQuest('q_ring', 'quest.ring.name', 'quest.ring.e1')
    expect(activeQuests.value.filter((x) => x.id === 'q_ring')).toHaveLength(1)
  })

  it('appends entries and stamps them with the current time', () => {
    startQuest('q_ring', 'quest.ring.name', 'quest.ring.e1')
    setClock(14, 30)
    addQuestEntry('q_ring', 'quest.ring.e2')
    const q = activeQuests.value.find((x) => x.id === 'q_ring')!
    expect(q.entries).toHaveLength(2)
    expect(q.entries[1]).toMatchObject({ textKey: 'quest.ring.e2', hour: 14, minute: 30 })
  })

  it('moves finished quests out of the active list', () => {
    startQuest('q_ring', 'quest.ring.name', 'quest.ring.e1')
    setQuestState('q_ring', 'success', 'quest.ring.done')
    expect(activeQuests.value.some((x) => x.id === 'q_ring')).toBe(false)
    expect(finishedQuests.value.some((x) => x.id === 'q_ring')).toBe(true)
    expect(questState('q_ring')).toBe('success')
  })

  it('notes land in their own tab', () => {
    addNote('n_rumor', 'note.rumor.name', 'note.rumor.text')
    expect(noteTopics.value).toHaveLength(1)
    expect(activeQuests.value).toHaveLength(0)
  })
})

describe('chapters', () => {
  it('advances, shows the card, and restocks merchants', () => {
    // deplete Edgar's short swords
    addGold(2000)
    startTrade('edgar', 'Edgar')
    addToBuy('itmw_swordShort', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'itmw_swordShort')).toBeUndefined()
    closeTrade()

    expect(chapter.value).toBe(1)
    advanceChapter()
    expect(chapter.value).toBe(2)
    expect(chapterCard.value).toEqual({ visible: true, chapter: 2 })
    // merchant restocked
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'itmw_swordShort')?.count).toBe(2)
  })

  it('never goes backwards', () => {
    advanceChapter(3)
    expect(chapter.value).toBe(3)
    advanceChapter(2)
    expect(chapter.value).toBe(3)
  })
})
