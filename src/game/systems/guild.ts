import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { GUILD_KEY } from '@/keys'
import { clockDay } from '../clock'
import { countOf, removeItem, addGold } from './inventory'
import { itemDef } from '../data/items'
import { deepestFloor } from './dungeonProgress'
import { grantXp } from './progression'

/**
 * The Adventurers' Guild — an isekai-style rank + bounty hub. Adventurers earn
 * GUILD POINTS by clearing bounties (kill / gather tasks) from the notice board;
 * once they have enough points they may attempt a RANK-UP CHALLENGE (a themed
 * dungeon trial) to climb the ladder F → E → D → C → B → A → S → SS.
 *
 * State lives in the persisted `dream_guild` blob. The board refreshes daily.
 */

export const RANKS = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS'] as const
export type Rank = (typeof RANKS)[number]

/** Cumulative guild points required to become ELIGIBLE to rank up INTO index i
 *  (index 0 = F, the starting rank). */
export const RANK_THRESHOLDS = [0, 40, 110, 220, 380, 600, 900, 1300]

/** The rank-up CHALLENGE for climbing INTO each rank index (1..7). `type` maps
 *  to a themed dungeon instance (see buildChallengeWorld); tier scales danger. */
export const RANKUP_CHALLENGES: Record<number, { type: 'labyrinth' | 'bandit' | 'beast'; tier: number; nameKey: string }> = {
  1: { type: 'labyrinth', tier: 1, nameKey: 'dream.guild.chLabyrinth' },
  2: { type: 'beast', tier: 1, nameKey: 'dream.guild.chBeast' },
  3: { type: 'bandit', tier: 1, nameKey: 'dream.guild.chBandit' },
  4: { type: 'bandit', tier: 2, nameKey: 'dream.guild.chBanditCamp' }, // Rank B: the bandit camp
  5: { type: 'labyrinth', tier: 2, nameKey: 'dream.guild.chLabyrinth' },
  6: { type: 'beast', tier: 2, nameKey: 'dream.guild.chBeast' },
  7: { type: 'bandit', tier: 3, nameKey: 'dream.guild.chWarlord' }
}

// ── monster kill targets: kind → { floor it appears on, display name } (bosses
//    are excluded — bounties are repeatable rank-and-file hunts) ──
const KILL_TARGETS: Record<string, { floor: number; nameKey: string }> = {
  crawler: { floor: 1, nameKey: 'dream.dungeon.monCrawler' },
  lurker: { floor: 1, nameKey: 'dream.dungeon.monLurker' },
  guardian: { floor: 1, nameKey: 'dream.dungeon.monGuardian' },
  warg: { floor: 2, nameKey: 'dream.dungeon.monWarg' },
  ogre: { floor: 2, nameKey: 'dream.dungeon.monOgre' },
  stalker: { floor: 3, nameKey: 'dream.dungeon.monStalker' },
  bandit: { floor: 3, nameKey: 'dream.dungeon.monBandit' },
  marauder: { floor: 3, nameKey: 'dream.dungeon.monMarauder' },
  wight: { floor: 4, nameKey: 'dream.dungeon.monWight' },
  revenant: { floor: 4, nameKey: 'dream.dungeon.monRevenant' },
  hellhound: { floor: 5, nameKey: 'dream.dungeon.monHellhound' },
  dreadKnight: { floor: 5, nameKey: 'dream.dungeon.monDreadKnight' },
  sporeling: { floor: 6, nameKey: 'dream.dungeon.monSporeling' },
  myconid: { floor: 6, nameKey: 'dream.dungeon.monMyconid' },
  magmaHound: { floor: 7, nameKey: 'dream.dungeon.monMagmaHound' },
  emberWraith: { floor: 7, nameKey: 'dream.dungeon.monEmberWraith' },
  iceWolf: { floor: 8, nameKey: 'dream.dungeon.monIceWolf' },
  iceBear: { floor: 8, nameKey: 'dream.dungeon.monIceBear' }
}
// gatherable goods → item id (name resolved via itemDef)
const GATHER_TARGETS = ['herb', 'mushroom', 'meat', 'leather', 'fell', 'monsterHorn']

export interface Bounty {
  id: string
  type: 'kill' | 'gather'
  target: string // monster kind (kill) or item id (gather)
  need: number
  have: number // kill progress (gather progress is derived from the inventory)
  gold: number
  points: number
  xp: number
}

interface GuildState {
  rankIdx: number
  points: number // cumulative lifetime guild points
  kills: Record<string, number> // lifetime kills per monster kind
  active: Bounty[] // accepted, in-progress bounties
  boardDay: number // the day the visible board was rolled for
  board: Bounty[] // the day's available bounties
  rankupInProgress: number // the rank index whose challenge is currently underway (0 = none)
  clearedChallenges: number[] // rank indices whose rank-up challenge is done
  guestPass?: boolean // paid a permanent stay at the guild inn (free rest thereafter)
}

const fresh = (): GuildState => ({ rankIdx: 0, points: 0, kills: {}, active: [], boardDay: -1, board: [], rankupInProgress: 0, clearedChallenges: [] })
const load = (): GuildState => {
  const raw = getState<Partial<GuildState>>(GUILD_KEY, {})
  return { ...fresh(), ...(raw && typeof raw === 'object' ? raw : {}) }
}

export const guild = ref<GuildState>(load())
const persist = (): void => setState(GUILD_KEY, guild.value)
const save = (mut: (s: GuildState) => void): void => { const s = { ...guild.value }; mut(s); guild.value = s; persist() }

// ── derived views ─────────────────────────────────────────────────────────────
export const guildRankIdx = computed(() => guild.value.rankIdx)
export const guildRank = computed<Rank>(() => RANKS[guild.value.rankIdx]!)
export const guildPoints = computed(() => guild.value.points)
export const nextRankThreshold = computed(() => (guild.value.rankIdx < 7 ? RANK_THRESHOLDS[guild.value.rankIdx + 1]! : null))
export const activeBounties = computed(() => guild.value.active)
export const availableBounties = computed(() => guild.value.board.filter((b) => !guild.value.active.some((a) => a.id === b.id)))
export const isMaxRank = computed(() => guild.value.rankIdx >= RANKS.length - 1)

// ── the guild INN (paid rest for travelling adventurers) ──
export const INN_NIGHT_COST = 20
export const INN_PASS_COST = 200
export const hasGuestPass = computed(() => guild.value.guestPass === true)
export const grantGuestPass = (): void => save((s) => { s.guestPass = true })

/** How far along a bounty is (kill = counter; gather = live inventory). */
export const bountyProgress = (b: Bounty): { have: number; need: number; done: boolean } => {
  const have = b.type === 'gather' ? countOf(b.target) : b.have
  return { have: Math.min(have, b.need), need: b.need, done: have >= b.need }
}
export const bountyName = (b: Bounty): string =>
  b.type === 'kill' ? (KILL_TARGETS[b.target]?.nameKey ?? b.target) : `dream.items.${itemDef(b.target)?.nameKey ?? ''}`

// ── daily board ───────────────────────────────────────────────────────────────
const rng = (seed: number): (() => number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length)]!

const rollBoard = (day: number, rankIdx: number): Bounty[] => {
  const r = rng(day * 7919 + rankIdx * 31 + 1)
  const out: Bounty[] = []
  // kill targets the player can actually reach (floor ≤ deepest), skewed harder
  // as rank climbs so the board grows with the adventurer
  const killable = Object.entries(KILL_TARGETS).filter(([, v]) => v.floor <= Math.max(1, deepestFloor.value))
  const tierFloor = Math.min(8, 1 + rankIdx) // preferred difficulty rises with rank
  for (let i = 0; i < 3 && killable.length; i++) {
    const near = killable.filter(([, v]) => Math.abs(v.floor - tierFloor) <= 2)
    const [kind, meta] = pick(r, near.length ? near : killable)
    const need = 3 + Math.floor(r() * 5) + Math.floor(meta.floor / 2)
    out.push({ id: `b-${day}-k${i}`, type: 'kill', target: kind, need, have: 0, gold: 40 + meta.floor * 25 + need * 6, points: 6 + meta.floor * 2, xp: 20 + meta.floor * 15 })
  }
  // gather tasks (2)
  for (let i = 0; i < 2; i++) {
    const item = pick(r, GATHER_TARGETS)
    const need = 4 + Math.floor(r() * 7)
    out.push({ id: `b-${day}-g${i}`, type: 'gather', target: item, need, have: 0, gold: 30 + need * 10, points: 5 + Math.floor(need / 2), xp: 15 + need * 5 })
  }
  return out
}

/** Ensure the board is rolled for the current day (call when opening the guild). */
export const refreshBoard = (): void => {
  const day = clockDay.value
  if (guild.value.boardDay === day && guild.value.board.length) return
  save((s) => { s.boardDay = day; s.board = rollBoard(day, s.rankIdx) })
}

// ── bounty flow ───────────────────────────────────────────────────────────────
const MAX_ACTIVE = 3
export const canAcceptMore = computed(() => guild.value.active.length < MAX_ACTIVE)

export const acceptBounty = (id: string): boolean => {
  if (guild.value.active.length >= MAX_ACTIVE) return false
  const b = guild.value.board.find((x) => x.id === id)
  if (!b || guild.value.active.some((a) => a.id === id)) return false
  save((s) => { s.active = [...s.active, { ...b, have: 0 }] })
  return true
}

/** Turn in a COMPLETED bounty for its reward. Returns the reward or null. */
export const turnInBounty = (id: string): { gold: number; points: number; xp: number; rankedUp: boolean } | null => {
  const b = guild.value.active.find((x) => x.id === id)
  if (!b) return null
  const prog = bountyProgress(b)
  if (!prog.done) return null
  if (b.type === 'gather') removeItem(b.target, b.need)
  addGold(b.gold)
  grantXp(b.xp)
  const beforeRank = guild.value.rankIdx
  save((s) => { s.active = s.active.filter((x) => x.id !== id); s.points += b.points })
  return { gold: b.gold, points: b.points, xp: b.xp, rankedUp: guild.value.rankIdx !== beforeRank }
}

export const abandonBounty = (id: string): void => {
  save((s) => { s.active = s.active.filter((x) => x.id !== id) })
}

/** Record a monster kill — advances any matching active kill-bounties. */
export const recordKill = (kind: string): void => {
  if (!kind) return
  save((s) => {
    s.kills = { ...s.kills, [kind]: (s.kills[kind] ?? 0) + 1 }
    s.active = s.active.map((b) => (b.type === 'kill' && b.target === kind && b.have < b.need ? { ...b, have: b.have + 1 } : b))
  })
}

// ── ranks + rank-up challenges ────────────────────────────────────────────────
/** Eligible to attempt the rank-up challenge into the next rank. */
export const canRankUp = computed(() => guild.value.rankIdx < RANKS.length - 1 && guild.value.points >= (nextRankThreshold.value ?? Infinity))
export const rankupChallenge = computed(() => (guild.value.rankIdx < RANKS.length - 1 ? RANKUP_CHALLENGES[guild.value.rankIdx + 1] ?? null : null))

/** Begin a rank-up challenge (marks it in progress; the scene routes to it). */
export const startRankup = (): { type: string; tier: number } | null => {
  if (!canRankUp.value) return null
  const ch = rankupChallenge.value
  if (!ch) return null
  save((s) => { s.rankupInProgress = s.rankIdx + 1 })
  return { type: ch.type, tier: ch.tier }
}

/** Complete the in-progress rank-up challenge → climb one rank. */
export const completeRankup = (): boolean => {
  if (!guild.value.rankupInProgress) return false
  const target = guild.value.rankupInProgress
  save((s) => { s.rankIdx = Math.max(s.rankIdx, target); s.rankupInProgress = 0; s.clearedChallenges = [...new Set([...s.clearedChallenges, target])] })
  return true
}

export const rankupInProgress = computed(() => guild.value.rankupInProgress)
export const reloadGuild = (): void => { guild.value = load() }
export const __resetGuild = (): void => { guild.value = fresh(); persist() }
