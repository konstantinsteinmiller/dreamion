import { ref } from 'vue'

/**
 * SVM (Sound Voice Module) ambient barks — Gothic's `C_SVM` system: NPCs
 * react to environmental events (player draws a weapon in town, a theft,
 * an intruder…) with a short spoken line WITHOUT freezing the game, unlike
 * full dialogue. We model a bark as a floating pixel line above the NPC's
 * head for a few seconds, plus an optional SFX.
 *
 * Bark ids map to the SVM slots we need (weaponsDown / trespass / murder /
 * theft); their text lives in i18n (`dream.svm.*`).
 */

export type BarkId =
  | 'weaponsDown' // "Put that away!" (player drew a weapon)
  | 'weaponWarn1' // first warning ("What are you doing? Put it away!")
  | 'weaponWarn2' // last warning before the militia attacks
  | 'payFineFirst' // refuses to talk until the barracks fine is paid
  | 'trespass' // "Get out of here!" (private zone)
  | 'theft' // "Thief!" (owned item taken)
  | 'murder' // "Murderer!" (killed a non-hostile)
  | 'murderCall' // witness rallying the others to cut the murderer down
  | 'greet' // ambient hello

export interface ActiveBark {
  id: number
  npcId: string
  x: number
  y: number
  z: number
  textKey: string
  until: number
}

export const activeBarks = ref<ActiveBark[]>([])
let barkSeq = 0

const BARK_DURATION_MS = 2600
/** Per-NPC cooldown so a held weapon doesn't spam the same bark every frame. */
const lastBarkAt = new Map<string, number>()
const BARK_COOLDOWN_MS = 3200

export const barkTextKey = (id: BarkId): string => `dream.svm.${id}`

/**
 * Emit a bark from an NPC. Returns false when the NPC is still cooling
 * down (so callers can avoid double-playing the SFX).
 */
export const emitBark = (npcId: string, id: BarkId, x: number, y: number, z: number): boolean => {
  const now = performance.now()
  if (now - (lastBarkAt.get(npcId) ?? -Infinity) < BARK_COOLDOWN_MS) return false
  lastBarkAt.set(npcId, now)
  activeBarks.value = [
    ...activeBarks.value.filter((b) => b.npcId !== npcId),
    { id: ++barkSeq, npcId, x, y, z, textKey: barkTextKey(id), until: now + BARK_DURATION_MS }
  ]
  return true
}

/** Drop expired barks — call from the scene tick. */
export const tickBarks = (): void => {
  const now = performance.now()
  if (activeBarks.value.some((b) => b.until <= now)) {
    activeBarks.value = activeBarks.value.filter((b) => b.until > now)
  }
}

export const clearBarks = (): void => {
  activeBarks.value = []
  lastBarkAt.clear()
}
