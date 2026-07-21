import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_PICKPOCKET_KEY } from '@/keys'

/**
 * PICKPOCKET — the Gothic-2 face-to-face steal (taught by Tropher, gated on the
 * `pickpocket` skill). You talk to an NPC and a "Pickpocket (difficulty)" topic
 * appears; the difficulty and the take scale with the mark's DEXTERITY, and the
 * attempt is a deterministic dex check (G2's pocket difficulty, not a dice roll):
 *
 *   success  ⇔  playerDex > npcDex - 10   (you fail only if you're 10+ below him)
 *
 * On SUCCESS you lift gold and the topic is gone forever for that NPC. On a
 * CAUGHT attempt the NPC (and his guild) attack — WorldScene handles that via the
 * `pickpocket:caught` event + `registerAssault`, and the town fine makes you a
 * shunned "thief" until you pay the barracks officer. EITHER outcome consumes the
 * one attempt (a caught mark won't stand to be robbed again).
 *
 * This module is pure data + a small persisted "already attempted" set; the
 * dialogue side (pickpocketShared.ts) and the scene side (WorldScene) drive it.
 */

export type PickpocketTier = 'easy' | 'normal' | 'hard' | 'extreme'

/** Difficulty from the mark's dexterity (anchors: ~60 = normal, <90 hard, ≥90 extreme). */
export const pickpocketTier = (npcDex: number): PickpocketTier =>
  npcDex >= 90 ? 'extreme' : npcDex >= 65 ? 'hard' : npcDex >= 40 ? 'normal' : 'easy'

const GOLD_RANGE: Readonly<Record<PickpocketTier, readonly [number, number]>> = {
  easy: [10, 19], normal: [17, 29], hard: [33, 48], extreme: [56, 87]
}
/** Gold lifted on a successful steal — a random amount within the tier's band. */
export const pickpocketGold = (tier: PickpocketTier, rng: () => number = Math.random): number => {
  const [lo, hi] = GOLD_RANGE[tier]
  return lo + Math.floor(rng() * (hi - lo + 1))
}

/** The dex check: you succeed unless your dexterity is 10+ points below the mark's. */
export const pickpocketSucceeds = (playerDex: number, npcDex: number): boolean => playerDex > npcDex - 10

// ─── persisted set of already-attempted spot ids (success OR caught) ───────────
const load = (): string[] => {
  const raw = getState<string[]>(G2_PICKPOCKET_KEY, [])
  return Array.isArray(raw) ? raw : []
}
const attempted = ref<Set<string>>(new Set(load()))

/** Has this NPC (spot id) already been pickpocketed or caught robbing? */
export const pickpocketDone = (spotId: string): boolean => attempted.value.has(spotId)

/** Consume the one attempt on `spotId` (called on success AND on a caught fail). */
export const markPickpocketDone = (spotId: string): void => {
  if (attempted.value.has(spotId)) return
  attempted.value = new Set([...attempted.value, spotId])
  setState(G2_PICKPOCKET_KEY, [...attempted.value])
}

/** Reload from the (possibly cloud-hydrated) blob. */
export const reloadPickpocket = (): void => { attempted.value = new Set(load()) }
/** Test/debug helper. */
export const __resetPickpocket = (): void => { attempted.value = new Set(); setState(G2_PICKPOCKET_KEY, []) }

// ─── "who is the player facing" context ────────────────────────────────────────
// Set by WorldScene right before startDialogue, so a per-spot pickpocket topic
// registered under a SHARED dialogue id (several citizens reuse 'town-citizen')
// only shows for the NPC actually being talked to.
let currentTarget: string | null = null
export const setPpTarget = (spotId: string | null): void => { currentTarget = spotId }
export const ppTarget = (): string | null => currentTarget
