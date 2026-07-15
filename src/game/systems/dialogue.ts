import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_DIALOGUE_KEY } from '@/keys'
import type { DialogueDef, DialogueApi, DialogueLine, Speaker } from '../defs/DialogueDef'
import { voiceIdFromKey, parseLineSpec, parseChoiceSpec } from '../defs/DialogueDef'
import { addItem, removeItem, countOf } from './inventory'
import { grantXp } from './progression'

/**
 * Dialogue runner — Gothic's conversation sequencer. When the player talks
 * to an NPC we gather every registered C_INFO for that NPC whose `condition`
 * is TRUE, sort ascending by `nr`, and either auto-run the first `important`
 * one or present the choices. The chosen info's `run` queues spoken lines
 * (played sequentially, each with its own voice-over) plus any sub-choices /
 * end / trade; non-permanent infos are marked "told" and drop out. World
 * simulation freezes while the box is open.
 *
 * Persistent flags + told-info ids live in the `g2_dialogue` blob.
 */

const registry = new Map<string, DialogueDef>()

export const registerDialogue = (def: DialogueDef): void => {
  registry.set(def.id, def)
}

export const clearDialogues = (): void => registry.clear()

/** All registered infos — used by the voice-over tooling to enumerate lines. */
export const allDialogues = (): DialogueDef[] => [...registry.values()]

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
export interface DialogueChoice {
  /** Inline label (Gothic-2 authoring), or undefined when an i18n key is used. */
  text?: string
  /** Stable ID for localisation (info `id` for a top-level topic, `CHOICE_ID`
   *  for a sub-choice) — looked up in the dialogue translation registry. */
  transId?: string
  /** Legacy i18n label key (resolved under `dream.<descriptionKey>`). */
  descriptionKey?: string
  handler: (api: DialogueApi) => void
  nr: number
  infoId: string
  params?: Record<string, unknown>
}

export const dialogueActive = ref(false)
export const dialogueNpcName = ref('')
/** Host NPC id — also the speech sub-folder (`/speech/<locale>/<npcId>/…`). */
export const dialogueNpcId = ref('')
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
let pendingOnFinished: ((api: DialogueApi) => void) | null = null
let onTradeRequested: (() => void) | null = null
let onTravelRequested: ((floor: number) => void) | null = null
let onClosed: (() => void) | null = null

// ─── the API handed to condition/run ───────────────────────────────────────
const makeApi = (infoId: string): DialogueApi => {
  const spoken = (speaker: Speaker, id: string, text: string, params?: Record<string, unknown>): void => {
    lineQueue.push({ speaker, voiceId: id, text, params })
  }
  return {
    npc: (id, text, params) => spoken('npc', id, text, params),
    hero: (id, text, params) => spoken('hero', id, text, params),
    say: (a, b, params) => {
      // LEGACY: say('npc'|'hero', i18nKey)
      if ((a === 'npc' || a === 'hero') && typeof b === 'string') {
        lineQueue.push({ speaker: a, voiceId: voiceIdFromKey(b), textKey: b, params })
        return
      }
      // Daedalus one-liner: 'LINE_ID // [>] text'
      const line = parseLineSpec(a)
      line.params = (typeof b === 'object' ? b : params) ?? undefined
      lineQueue.push(line)
    },
    choice: (label, handler, params) => {
      // `'CHOICE_ID // Label'` gives the choice a stable translation id; a plain
      // label keeps the legacy i18n-key behaviour (`dream.<label>`).
      const c = parseChoiceSpec(label)
      pendingChoices.push({ text: c.text, transId: c.transId, descriptionKey: c.transId ? undefined : label, handler, nr: 0, infoId, params })
    },
    knowsDia: (id) => isTold(id),
    end: () => { pendingEnd = true },
    trade: () => { pendingTrade = true },
    travel: (floor) => { pendingTravel = floor },
    setFlag: (key, value) => { store.value = { ...store.value, flags: { ...store.value.flags, [key]: value } }; persist() },
    getFlag: (key, fallback) => (key in store.value.flags ? (store.value.flags[key] as never) : fallback),
    giveItem: (id, count = 1) => addItem(id, count),
    takeItem: (id, count = 1) => removeItem(id, count),
    hasItem: (id, count = 1) => countOf(id) >= count,
    grantXp: (amount) => { grantXp(amount) }
  }
}

// `told` = the set of KNOWN dialog ids — both info ids (marked after their run)
// and spoken line ids (marked once shown). Drives the menu's "hide a once-only
// info after it's been told" rule AND `knowsDia`.
const isTold = (id: string): boolean => store.value.told.includes(id)
const markTold = (id: string): void => {
  if (!store.value.told.includes(id)) {
    store.value = { ...store.value, told: [...store.value.told, id] }
    persist()
  }
}

/** Has a dialog already been played/read? (Gothic's `Npc_KnowsInfo`.) Accepts an
 *  INFO id or a spoken LINE id. Also exposed on the run/condition api as
 *  `d.knowsDia(id)`. */
export const knowsDia = (dialogId: string): boolean => isTold(dialogId)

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
    text: def.text,
    transId: def.id, // a top-level topic localises off its stable info id
    descriptionKey: def.descriptionKey,
    nr: def.nr,
    infoId: def.id,
    handler: () => runInfo(def)
  }))
}

const resetBuffers = (): void => {
  lineQueue = []
  pendingChoices = []
  pendingEnd = false
  pendingTrade = false
  pendingTravel = null
}

/** Run one info: reset buffers, execute its `run`, then play the queue. */
const runInfo = (def: DialogueDef): void => {
  resetBuffers()
  pendingOnFinished = def.onFinished ?? null
  def.run(makeApi(def.id))
  // mark the info KNOWN *after* its run — so `knowsDia(ownId)` inside run reads
  // the PRIOR state (first-visit vs repeat branching), and permanent infos are
  // tracked too (the menu keeps them because it only hides non-permanent told
  // infos). Non-permanent infos still drop out on the next menu refresh.
  markTold(def.id)
  playNextLine()
}

const runSubChoice = (choice: DialogueChoice): void => {
  resetBuffers()
  pendingOnFinished = null
  choice.handler(makeApi(choice.infoId))
  playNextLine()
}

const playNextLine = (): void => {
  if (lineQueue.length > 0) {
    const line = lineQueue.shift() ?? null
    currentLine.value = line
    if (line) markTold(line.voiceId) // the line has now been read/played
    currentChoices.value = []
    return
  }
  // queue drained → fire onFinished, then resolve what the info requested
  currentLine.value = null
  if (pendingOnFinished) {
    const cb = pendingOnFinished
    pendingOnFinished = null
    cb(makeApi(activeNpcId))
    // onFinished may have queued more lines/choices/end — replay resolution
    if (lineQueue.length > 0) { playNextLine(); return }
  }
  if (pendingTrade) {
    pendingTrade = false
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

/** Advance the currently-playing line (player click / voice-over end / timer). */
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
  dialogueNpcId.value = opts.npcId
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
  pendingOnFinished = null
  activeNpcId = ''
  dialogueNpcId.value = ''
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
