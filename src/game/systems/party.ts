import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_PARTY_KEY } from '@/keys'
import { COMPANIONS, isCompanionId } from '../data/companions'
import { guildRankIdx } from './guild'
import { gameEvents } from '../events'

/**
 * PARTY state layer — who walks behind the player, who may, and who never
 * will again. Pure state module (mirrors guild.ts/townArms.ts): the follow
 * AI lives in `partyScene.ts`, the dialogue topics in `DIA_COMP_*.ts`.
 *
 * The rules (design: "party of adventurers", Gothic-2 flavored):
 *   • recruiting needs guild rank E (rankIdx ≥ 1) AND the companion's own
 *     proving quest done; up to MAX_PARTY companions at once
 *   • XP and FOUND gold (chests, corpses) split evenly: the player's cut is
 *     1/(1+members). The companions' shares are notional — their power
 *     already tracks the player's level + guild rank (companionStats) — but
 *     the PLAYER genuinely receives less, which is the design's trade-off
 *   • betrayal is forever: KO a companion or lift his purse and he is
 *     `betrayed` — removed from the party, never recruitable again, and no
 *     fine changes his mind
 *
 * Persisted as one `g2_party` record (auto-included in saves — the save
 * filter is a blacklist).
 */

export const MAX_PARTY = 3

interface PartyState {
  members: string[]
  /** Companion quest ids completed (unlocks recruiting that companion). */
  unlocked: string[]
  /** Companions the player betrayed (KO / robbed) — permanently lost. */
  betrayed: string[]
}

const load = (): PartyState => {
  const raw = getState<Partial<PartyState>>(G2_PARTY_KEY, {})
  const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  return { members: arr(raw.members).filter(isCompanionId), unlocked: arr(raw.unlocked), betrayed: arr(raw.betrayed) }
}

const state = ref<PartyState>(load())
const persist = (): void => setState(G2_PARTY_KEY, state.value)

/** Reactive member list (companion ids, join order = follow order). */
export const partyMembers = computed(() => state.value.members)
export const partySize = (): number => 1 + state.value.members.length
export const isPartyMember = (id: string): boolean => state.value.members.includes(id)
export const isBetrayed = (id: string): boolean => state.value.betrayed.includes(id)
export const isCompanionUnlocked = (id: string): boolean => state.value.unlocked.includes(id)

/** The companion's personal quest is done — he will now discuss joining. */
export const unlockCompanion = (id: string): void => {
  if (state.value.unlocked.includes(id)) return
  state.value = { ...state.value, unlocked: [...state.value.unlocked, id] }
  persist()
}

export type JoinBlock = 'ok' | 'rank' | 'quest' | 'betrayed' | 'full' | 'already'

/** Why this companion can('t) join right now — the dialogue reads this. */
export const canJoin = (id: string): JoinBlock => {
  if (isBetrayed(id)) return 'betrayed'
  if (isPartyMember(id)) return 'already'
  if (guildRankIdx.value < 1) return 'rank' // rank E opens party play
  if (!isCompanionUnlocked(id)) return 'quest'
  if (state.value.members.length >= MAX_PARTY) return 'full'
  return 'ok'
}

export const joinParty = (id: string): boolean => {
  if (canJoin(id) !== 'ok') return false
  state.value = { ...state.value, members: [...state.value.members, id] }
  persist()
  gameEvents.emit('party:changed', {})
  return true
}

export const leaveParty = (id: string): void => {
  if (!isPartyMember(id)) return
  state.value = { ...state.value, members: state.value.members.filter((m) => m !== id) }
  persist()
  gameEvents.emit('party:changed', {})
}

/** KO'd or robbed by the player: out of the party, and out of reach forever.
 *  Returns true if this call newly burned the companion (callers toast once). */
export const betrayCompanion = (id: string): boolean => {
  if (!isCompanionId(id) || isBetrayed(id)) return false
  state.value = {
    ...state.value,
    members: state.value.members.filter((m) => m !== id),
    betrayed: [...state.value.betrayed, id]
  }
  persist()
  gameEvents.emit('party:changed', {})
  return true
}

/** Does the party field a mage (the E→D trial demands one at your side)? */
export const partyHasMage = (): boolean =>
  state.value.members.some((id) => {
    const role = COMPANIONS.find((c) => c.id === id)?.role
    return role === 'mage' || role === 'healer'
  })

// ── the split economy ────────────────────────────────────────────────────────
/** The player's cut of raid XP — an even split across the party. Always ≥ 1
 *  so a kill is never worth literally nothing. */
export const partyShareXp = (xp: number): number =>
  state.value.members.length === 0 ? xp : Math.max(1, Math.floor(xp / partySize()))

/** The player's cut of FOUND gold (chests, corpses, monster drops). Trade and
 *  quest rewards are the player's own business and never split. */
export const partyShareGold = (gold: number): number =>
  state.value.members.length === 0 ? gold : Math.max(1, Math.floor(gold / partySize()))

/** Cloud-save hydration hook (mirrors reloadCookbook and friends). */
export const reloadParty = (): void => { state.value = load() }

/** Test/debug helper. */
export const __resetParty = (): void => {
  state.value = { members: [], unlocked: [], betrayed: [] }
  persist()
}
