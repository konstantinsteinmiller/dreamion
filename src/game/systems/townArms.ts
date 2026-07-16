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
}

const load = (): TownArms => {
  const raw = getState<TownArms>(G2_TOWN_ARMS_KEY, { fine: 0, kills: 0 })
  return raw && typeof raw === 'object' ? { fine: raw.fine || 0, kills: raw.kills || 0 } : { fine: 0, kills: 0 }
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
  townArms.value = { fine: townArms.value.fine + KILL_FINE, kills: townArms.value.kills + 1 }
  persist()
}

export type PayArmsResult = { ok: true; paid: number } | { ok: false; reason: 'noFine' | 'noGold' }

/** Can the fine be settled right now? The same rule `payTownFine` enforces, but
 *  asked WITHOUT performing the transfer — the barracks officer's dialogue has
 *  to know which answer to give before he opens his mouth, and must not learn it
 *  by attempting the payment. Keeping the rule here (rather than re-deriving
 *  `gold >= fine` at the call site) leaves `payTownFine` the single authority. */
export const canPayTownFine = (): boolean => townArms.value.fine > 0 && goldCount.value >= townArms.value.fine

/** Settle up at the barracks — clears the fine and the absolute anger. */
export const payTownFine = (): PayArmsResult => {
  const fine = townArms.value.fine
  if (fine <= 0) return { ok: false, reason: 'noFine' }
  if (goldCount.value < fine) return { ok: false, reason: 'noGold' }
  addGold(-fine)
  townArms.value = { fine: 0, kills: 0 }
  persist()
  return { ok: true, paid: fine }
}

export const reloadTownArms = (): void => { townArms.value = load() }

/** Test/debug helper. */
export const __resetTownArms = (): void => {
  townArms.value = { fine: 0, kills: 0 }
  persist()
}
