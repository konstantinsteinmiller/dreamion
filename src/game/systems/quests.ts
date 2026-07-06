import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_QUESTS_KEY } from '@/keys'
import { clockDay, clockHour, clockMinute } from '../clock'

/**
 * Quest log & journal — the TS port of Gothic's `Log_*` system (design doc
 * "Quest Log, Journal, and Chapter Progression"). A quest is a TOPIC with a
 * running state (running / success / failed) and an ordered list of ENTRIES,
 * each stamped with the in-game time it was added — exactly how G2's journal
 * timestamps log lines. Topics live in the persisted `g2_quests` blob so the
 * journal survives reloads.
 */

export type QuestState = 'running' | 'success' | 'failed'

export interface QuestEntry {
  textKey: string
  params?: Record<string, unknown>
  /** In-game stamp when the entry was logged. */
  day: number
  hour: number
  minute: number
}

export interface QuestTopic {
  id: string
  nameKey: string
  state: QuestState
  entries: QuestEntry[]
  /** Free-form player note topics (design doc journal "Notes" tab). */
  isNote?: boolean
}

type QuestStore = Record<string, QuestTopic>

const load = (): QuestStore => {
  const raw = getState<QuestStore>(G2_QUESTS_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}

export const questStore = ref<QuestStore>(load())
const persist = (): void => setState(G2_QUESTS_KEY, questStore.value)

const stamp = (): Pick<QuestEntry, 'day' | 'hour' | 'minute'> => ({
  day: clockDay.value,
  hour: clockHour.value,
  minute: Math.floor(clockMinute.value)
})

/** Open a new quest topic (Log_CreateTopic + first entry). No-op if it
 *  already exists (so re-running dialogue doesn't duplicate it). */
export const startQuest = (id: string, nameKey: string, firstEntryKey: string, params?: Record<string, unknown>): void => {
  if (questStore.value[id]) return
  questStore.value = {
    ...questStore.value,
    [id]: { id, nameKey, state: 'running', entries: [{ textKey: firstEntryKey, params, ...stamp() }] }
  }
  persist()
}

/** Append a journal entry to a topic (Log_AddEntry). */
export const addQuestEntry = (id: string, textKey: string, params?: Record<string, unknown>): void => {
  const topic = questStore.value[id]
  if (!topic) return
  questStore.value = {
    ...questStore.value,
    [id]: { ...topic, entries: [...topic.entries, { textKey, params, ...stamp() }] }
  }
  persist()
}

/** Close a topic (Log_SetTopicStatus). Optionally logs a final entry. */
export const setQuestState = (id: string, state: QuestState, finalEntryKey?: string): void => {
  const topic = questStore.value[id]
  if (!topic) return
  const entries = finalEntryKey ? [...topic.entries, { textKey: finalEntryKey, ...stamp() }] : topic.entries
  questStore.value = { ...questStore.value, [id]: { ...topic, state, entries } }
  persist()
}

export const questState = (id: string): QuestState | null => questStore.value[id]?.state ?? null
export const hasQuest = (id: string): boolean => !!questStore.value[id]

/** Add a player note (journal Notes tab). */
export const addNote = (id: string, nameKey: string, textKey: string): void => {
  questStore.value = {
    ...questStore.value,
    [id]: { id, nameKey, state: 'running', isNote: true, entries: [{ textKey, ...stamp() }] }
  }
  persist()
}

// ─── journal views ──────────────────────────────────────────────────────────
export const activeQuests = computed(() =>
  Object.values(questStore.value).filter((q) => !q.isNote && q.state === 'running')
)
export const finishedQuests = computed(() =>
  Object.values(questStore.value).filter((q) => !q.isNote && q.state !== 'running')
)
export const noteTopics = computed(() => Object.values(questStore.value).filter((q) => q.isNote))

export const reloadQuests = (): void => { questStore.value = load() }

/** Test/debug helper. */
export const __resetQuests = (): void => {
  questStore.value = {}
  persist()
}
