import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_TOWN_ARMS_KEY } from '@/keys'
import { goldCount, addGold } from './inventory'

/**
 * Town "raised arms" justice — the fine the player owes for drawing a weapon
 * or readying magic among townsfolk of another guild (see WorldScene's
 * escalation state machine). Distinct from the general crime registry:
 *
 *   • Provoking the militia to draw on you incurs a flat 50-gold fine.
 *   • Each townsperson killed while wanted adds 200 gold on top.
 *
 * While anything is owed the town is "wanted": citizens refuse to talk and the
 * anger is absolute until the fine is settled at the barracks. Fleeing resets
 * the live confrontation (handled in the scene) but NEVER clears the fine.
 */

export const ARMS_FINE = 50
export const KILL_FINE = 200

interface TownArms {
  fine: number
  kills: number
  /** Ids of NPCs who WITNESSED the player commit murder. This outlives the
   *  fine on purpose: paying settles the debt and calls off the active mob, but
   *  a witness never forgets the murderer's face — they stay hostile ON SIGHT
   *  (leashed, they won't chase far) until the save is wiped. */
  murderWitnesses: string[]
}

const load = (): TownArms => {
  const raw = getState<TownArms>(G2_TOWN_ARMS_KEY, { fine: 0, kills: 0, murderWitnesses: [] })
  return raw && typeof raw === 'object'
    ? { fine: raw.fine || 0, kills: raw.kills || 0, murderWitnesses: Array.isArray(raw.murderWitnesses) ? raw.murderWitnesses : [] }
    : { fine: 0, kills: 0, murderWitnesses: [] }
}

export const townArms = ref<TownArms>(load())
const persist = (): void => setState(G2_TOWN_ARMS_KEY, townArms.value)

/** Total owed at the barracks (base arms fine + per-kill surcharge). */
export const townFine = computed(() => townArms.value.fine)
/** True while the player owes the town — citizens won't talk until paid. */
export const townWanted = computed(() => townArms.value.fine > 0)

/** Provoking the militia to draw: a one-time flat fine (idempotent per spree). */
export const chargeRaisedArms = (): void => {
  if (townArms.value.fine >= ARMS_FINE) return // already on the books
  townArms.value = { ...townArms.value, fine: townArms.value.fine + ARMS_FINE }
  persist()
}

/** A townsperson slain while wanted: 200 gold surcharge, must clear before talk. */
export const chargeTownKill = (): void => {
  townArms.value = { ...townArms.value, fine: townArms.value.fine + KILL_FINE, kills: townArms.value.kills + 1 }
  persist()
}

/** Record that `id` saw the player murder someone. Idempotent. The witness set
 *  survives `payTownFine` (they attack the murderer on sight forever after). */
export const witnessMurder = (id: string): void => {
  if (townArms.value.murderWitnesses.includes(id)) return
  townArms.value = { ...townArms.value, murderWitnesses: [...townArms.value.murderWitnesses, id] }
  persist()
}

/** True if `id` witnessed a murder (drives the leashed on-sight hostility). */
export const isMurderWitness = (id: string): boolean => townArms.value.murderWitnesses.includes(id)

/** Any murder witnesses at all — the town holds a grudge past the paid fine. */
export const hasMurderWitnesses = computed(() => townArms.value.murderWitnesses.length > 0)

/** True while a murder is still UNPAID — the witnesses hunt to kill, not merely
 *  attack on sight. `kills` clears the instant `payTownFine` settles up. */
export const murderUnpaid = computed(() => townArms.value.kills > 0)

/** Drop a witness (its NPC died — a corpse can't testify). */
export const forgetMurderWitness = (id: string): void => {
  if (!townArms.value.murderWitnesses.includes(id)) return
  townArms.value = { ...townArms.value, murderWitnesses: townArms.value.murderWitnesses.filter((w) => w !== id) }
  persist()
}

/** Listeners fired SYNCHRONOUSLY the instant the fine is settled, so the scene
 *  can stand the mob down in the same call rather than waiting for a reactive
 *  `watch(townWanted)` microtask — which could lag one `tickJustice` frame behind
 *  and let a witness land a hit right after payment. */
const finePaidListeners = new Set<() => void>()
export const onTownFinePaid = (fn: () => void): (() => void) => {
  finePaidListeners.add(fn)
  return () => finePaidListeners.delete(fn)
}

export type PayArmsResult = { ok: true; paid: number } | { ok: false; reason: 'noFine' | 'noGold' }

/** Can the fine be settled right now? The same rule `payTownFine` enforces, but
 *  asked WITHOUT performing the transfer — the barracks officer's dialogue has
 *  to know which answer to give before he opens his mouth, and must not learn it
 *  by attempting the payment. Keeping the rule here (rather than re-deriving
 *  `gold >= fine` at the call site) leaves `payTownFine` the single authority. */
export const canPayTownFine = (): boolean => townArms.value.fine > 0 && goldCount.value >= townArms.value.fine

/** Settle up at the barracks — clears the fine, the anger AND the grudge. */
export const payTownFine = (): PayArmsResult => {
  const fine = townArms.value.fine
  if (fine <= 0) return { ok: false, reason: 'noFine' }
  if (goldCount.value < fine) return { ok: false, reason: 'noGold' }
  addGold(-fine)
  // Settling at the barracks wipes the slate: the debt, the active mob's cause,
  // AND the witness grudge. (Previously witnesses kept attacking on sight forever
  // even after the fine was paid — a stray civilian who once saw a kill would
  // hunt the player down long after he'd squared it with the law. Paying his
  // dues absolves him; the town lets it go.)
  townArms.value = { ...townArms.value, fine: 0, kills: 0, murderWitnesses: [] }
  persist()
  finePaidListeners.forEach((fn) => fn()) // stand the mob down NOW, not next tick
  return { ok: true, paid: fine }
}

export const reloadTownArms = (): void => { townArms.value = load() }

/** Test/debug helper. */
export const __resetTownArms = (): void => {
  townArms.value = { fine: 0, kills: 0, murderWitnesses: [] }
  persist()
}
