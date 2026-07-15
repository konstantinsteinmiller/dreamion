import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_DIALOGUE_KEY } from '@/keys'
import type { DialogueDef, DialogueApi } from '../defs/DialogueDef'
import { addItem, removeItem, countOf } from './inventory'
import { grantXp } from './progression'

/**
 * Dialogue runner — Gothic's conversation sequencer. When the player talks
 * to an NPC we gather every registered C_INFO for that NPC whose
 * `condition` is TRUE, sort ascending by `nr`, and either auto-run the
 * first `important` one or present the descriptions as a choice list. The
 * chosen info's `run` queues AI_Output lines (played sequentially) plus any
 * sub-choices / end / trade; non-permanent infos are marked "told" and drop
 * out of the list. World simulation freezes while the box is open.
 *
 * Persistent flags + told-info ids live in the `g2_dialogue` blob.
 */

const registry = new Map<string, DialogueDef>()

export const registerDialogue = (def: DialogueDef): void => {
  registry.set(def.id, def)
}

export const clearDialogues = (): void => registry.clear()

interface DialogueStore {
  told: string[]
  flags: Record<string, unknown>
}

const loadStore = (): DialogueStore => {
  const raw = getState<DialogueStore>(G2_DIALOGUE_KEY, { told: [], flags: {} })
  return {
    told: Array.isArray(raw?.told) ? raw.told : [],
    flags: raw?.flags && typeof raw.flags === 'object' ? raw.flags : {}
  }
}

const store = ref<DialogueStore>(loadStore())
const persist = (): void => setState(G2_DIALOGUE_KEY, store.value)

// ─── reactive UI state ─────────────────────────────────────────────────────
export interface DialogueLine { speaker: 'npc' | 'hero'; textKey: string; params?: Record<string, unknown> }
export interface DialogueChoice { descriptionKey: string; handler: (api: DialogueApi) => void; nr: number; infoId: string; params?: Record<string, unknown> }

export const dialogueActive = ref(false)
export const dialogueNpcName = ref('')
export const currentLine = ref<DialogueLine | null>(null)
export const currentChoices = ref<DialogueChoice[]>([])
/** True while lines are being played (choices hidden until the queue drains). */
export const dialogueSpeaking = computed(() => currentLine.value !== null)

let activeNpcId = ''
let lineQueue: DialogueLine[] = []
let pendingChoices: DialogueChoice[] = []
let pendingEnd = false
let pendingTrade = false
let pendingTravel: number | null = null
let onTradeRequested: (() => void) | null = null
let onTravelRequested: ((floor: number) => void) | null = null
let onClosed: (() => void) | null = null

// ─── the API handed to condition/run ───────────────────────────────────────
const makeApi = (infoId: string): DialogueApi => ({
  say: (speaker, textKey, params) => lineQueue.push({ speaker, textKey, params }),
  choice: (descriptionKey, handler, params) => pendingChoices.push({ descriptionKey, handler, nr: 0, infoId, params }),
  end: () => { pendingEnd = true },
  trade: () => { pendingTrade = true },
  travel: (floor) => { pendingTravel = floor },
  setFlag: (key, value) => { store.value = { ...store.value, flags: { ...store.value.flags, [key]: value } }; persist() },
  getFlag: (key, fallback) => (key in store.value.flags ? (store.value.flags[key] as never) : fallback),
  giveItem: (id, count = 1) => addItem(id, count),
  takeItem: (id, count = 1) => removeItem(id, count),
  hasItem: (id, count = 1) => countOf(id) >= count,
  grantXp: (amount) => { grantXp(amount) }
})

const isTold = (id: string): boolean => store.value.told.includes(id)
const markTold = (id: string): void => {
  if (!store.value.told.includes(id)) {
    store.value = { ...store.value, told: [...store.value.told, id] }
    persist()
  }
}

/** Available top-level infos for an NPC: condition TRUE, and not already
 *  told unless permanent. Sorted ascending by nr (EXIT at 999 sinks). */
const topLevelInfos = (npcId: string): DialogueDef[] => {
  const infos: DialogueDef[] = []
  for (const def of registry.values()) {
    if (def.npcId !== npcId) continue
    if (!def.permanent && isTold(def.id)) continue
    if (def.condition && !def.condition(makeApi(def.id))) continue
    infos.push(def)
  }
  return infos.sort((a, b) => a.nr - b.nr)
}

const refreshTopChoices = (): void => {
  currentChoices.value = topLevelInfos(activeNpcId).map((def) => ({
    descriptionKey: def.descriptionKey,
    nr: def.nr,
    infoId: def.id,
    handler: () => runInfo(def)
  }))
}

/** Run one info: reset buffers, execute its `run`, then play the queue. */
const runInfo = (def: DialogueDef): void => {
  lineQueue = []
  pendingChoices = []
  pendingEnd = false
  pendingTrade = false
  pendingTravel = null
  if (!def.permanent) markTold(def.id)
  def.run(makeApi(def.id))
  playNextLine()
}

const runSubChoice = (choice: DialogueChoice): void => {
  lineQueue = []
  pendingChoices = []
  pendingEnd = false
  pendingTrade = false
  pendingTravel = null
  choice.handler(makeApi(choice.infoId))
  playNextLine()
}

const playNextLine = (): void => {
  if (lineQueue.length > 0) {
    currentLine.value = lineQueue.shift() ?? null
    currentChoices.value = []
    return
  }
  // queue drained → resolve what the info requested
  currentLine.value = null
  if (pendingTrade) {
    pendingTrade = false
    // capture before closeDialogue() clears the callback refs
    const trade = onTradeRequested
    closeDialogue()
    trade?.()
    return
  }
  if (pendingTravel != null) {
    const floor = pendingTravel
    pendingTravel = null
    const travel = onTravelRequested
    closeDialogue()
    travel?.(floor)
    return
  }
  if (pendingEnd) {
    closeDialogue()
    return
  }
  if (pendingChoices.length > 0) {
    currentChoices.value = pendingChoices.map((c) => ({ ...c, handler: () => runSubChoice(c) }))
    return
  }
  // no sub-choices / no end → back to the top-level menu
  refreshTopChoices()
}

/** Advance the currently-playing line (player click / auto-timer). */
export const advanceDialogue = (): void => {
  if (!dialogueActive.value) return
  if (currentLine.value) {
    playNextLine()
  }
}

/** Select a choice by index (top-level or sub-choice list). */
export const selectChoice = (index: number): void => {
  const choice = currentChoices.value[index]
  if (choice) choice.handler(makeApi(choice.infoId))
}

export interface StartDialogueOpts {
  npcId: string
  npcName: string
  onTrade?: () => void
  onTravel?: (floor: number) => void
  onClose?: () => void
}

/** Begin a conversation. Returns false when the NPC has nothing to say. */
export const startDialogue = (opts: StartDialogueOpts): boolean => {
  const infos = topLevelInfos(opts.npcId)
  if (infos.length === 0) return false
  activeNpcId = opts.npcId
  dialogueNpcName.value = opts.npcName
  onTradeRequested = opts.onTrade ?? null
  onTravelRequested = opts.onTravel ?? null
  onClosed = opts.onClose ?? null
  dialogueActive.value = true

  // important infos auto-run (bypass the menu), lowest nr first
  const important = infos.find((d) => d.important)
  if (important) runInfo(important)
  else refreshTopChoices()
  return true
}

export const closeDialogue = (): void => {
  dialogueActive.value = false
  currentLine.value = null
  currentChoices.value = []
  lineQueue = []
  pendingChoices = []
  activeNpcId = ''
  const cb = onClosed
  onClosed = null
  onTradeRequested = null
  onTravelRequested = null
  cb?.()
}

export const reloadDialogueStore = (): void => {
  store.value = loadStore()
}

/** Test/debug helpers. */
export const dialogueFlag = <T = unknown>(key: string, fallback: T): T =>
  (key in store.value.flags ? (store.value.flags[key] as never) : fallback)
export const __resetDialogue = (): void => {
  store.value = { told: [], flags: {} }
  persist()
  registry.clear()
}
