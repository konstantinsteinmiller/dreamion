import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_APPRENTICE_KEY } from '@/keys'

/**
 * APPRENTICESHIP state layer — the shared plumbing for Gothic 2's craftsman
 * apprenticeship arc. Five masters each set the player a proving-quest; once
 * THREE of the five have vouched for you, you may commit to ONE of them and
 * become their apprentice for good (G2 lets you serve a single master — the
 * choice is final).
 *
 * This module owns ONLY the shared state: which masters approve of you, and
 * which one job you have committed to. The per-master proving quests, the
 * teaching offers, the sell-bonus payout flavour and the dialogue that drives
 * all of it are authored on top of this by each master's own DIA_<MASTER>.ts —
 * they call `grantApproval` on their quest turn-in and `chooseJob` from the
 * shared apprentice topic (see `data/dialogs/apprenticeShared.ts`).
 *
 * Deliberately the same shape as `lumber.ts` / `crime.ts`: a single reactive
 * `ref`, `load()` / `persist()`, a `reload*()` for quick-load re-hydration and
 * a `__reset*()` test hook. Persistence: one `g2_apprentice` record.
 */

export type MasterId = 'smith' | 'trader' | 'jeweler' | 'armorer' | 'alchemist'

/** Every master id, in a stable order (drives the tally narration). */
export const MASTER_IDS: readonly MasterId[] = ['smith', 'trader', 'jeweler', 'armorer', 'alchemist']

/**
 * Canonical master → the world NPC's spot/dialogue id. Most masters ARE their
 * masterId, but the trader (Bartok) and jeweler (Isolde) sit on differently
 * named spots in `dreamisWorld.ts`. The next agents wiring `apprenticeAskInfos`
 * into a real DIA file must use the npcId here for that master.
 */
export const MASTER_NPC_ID: Readonly<Record<MasterId, string>> = {
  smith: 'smith',
  trader: 'merchant-trader',
  jeweler: 'fine-trader',
  armorer: 'armorer',
  alchemist: 'alchemist'
}

/**
 * Canonical master → the MERCHANT id whose trade window that master sells at
 * (`data/merchants.ts`). Used by `trade.ts` to decide whether an open trade
 * window belongs to the player's own job master (and so whether the elevated
 * job sell rate applies). Smith, trader, jeweler and alchemist each keep their
 * own stock; only the armourer still trades from the shared `edgar` fine-goods
 * stock — a player only ever holds ONE job, so a job→merchant lookup is never
 * ambiguous. Isolde was split off `edgar` onto her own `isolde` jewellery stock
 * (`data/merchants.ts`), so her apprentice's 40% jeweller rate resolves to the
 * window she actually trades from.
 */
export const MASTER_MERCHANT_ID: Readonly<Record<MasterId, string>> = {
  smith: 'smith',
  trader: 'trader',
  jeweler: 'isolde',
  armorer: 'edgar',
  alchemist: 'alchemist'
}

/** How many masters must approve before the player may pick a job (G2 uses 4/5;
 *  this game uses 3/5 by design). */
export const APPROVALS_NEEDED = 3

interface ApprenticeStore {
  /** true once that master's proving-quest has been turned in. */
  approvals: Partial<Record<MasterId, boolean>>
  /** The ONE job the player has committed to (null until chosen; never changes). */
  job: MasterId | null
}

const empty = (): ApprenticeStore => ({ approvals: {}, job: null })

const load = (): ApprenticeStore => {
  const raw = getState<ApprenticeStore>(G2_APPRENTICE_KEY, empty())
  if (!raw || typeof raw !== 'object') return empty()
  return { approvals: raw.approvals ?? {}, job: raw.job ?? null }
}

export const apprenticeStore = ref<ApprenticeStore>(load())

const persist = (): void => setState(G2_APPRENTICE_KEY, apprenticeStore.value)

/** Does this master approve of the player? */
export const hasApproval = (id: MasterId): boolean => apprenticeStore.value.approvals[id] === true

/**
 * Record a master's approval (their proving-quest turn-in calls this).
 * Idempotent — vouching twice is a no-op — and persists immediately.
 */
export const grantApproval = (id: MasterId): void => {
  if (apprenticeStore.value.approvals[id]) return
  apprenticeStore.value = {
    ...apprenticeStore.value,
    approvals: { ...apprenticeStore.value.approvals, [id]: true }
  }
  persist()
}

/** How many masters currently approve. */
export const approvalCount = (): number => MASTER_IDS.filter((id) => hasApproval(id)).length

/** The masters that approve, in canonical order. */
export const approvedMasters = (): MasterId[] => MASTER_IDS.filter((id) => hasApproval(id))

/** The one job the player has committed to (null until chosen). */
export const currentJob = (): MasterId | null => apprenticeStore.value.job

/** True when the player has enough approvals to pick a job and has not yet. */
export const canChooseJob = (): boolean => approvalCount() >= APPROVALS_NEEDED && currentJob() === null

export type ChooseJobResult = { ok: boolean; reason?: 'notApproved' | 'alreadyChosen' }

/**
 * Commit to a master for good. Requires the player to have reached the approval
 * threshold with no job yet AND to hold THIS master's approval. Once set the
 * job never changes (G2: you serve one master). Persists on success.
 */
export const chooseJob = (id: MasterId): ChooseJobResult => {
  if (currentJob() !== null) return { ok: false, reason: 'alreadyChosen' }
  if (!(approvalCount() >= APPROVALS_NEEDED && hasApproval(id))) return { ok: false, reason: 'notApproved' }
  apprenticeStore.value = { ...apprenticeStore.value, job: id }
  persist()
  return { ok: true }
}

/** Is the player the committed apprentice of this master? */
export const isApprenticeOf = (id: MasterId): boolean => currentJob() === id

export const reloadApprentice = (): void => {
  apprenticeStore.value = load()
}

/** Test/debug helper. */
export const __resetApprentice = (): void => {
  apprenticeStore.value = empty()
  persist()
}
