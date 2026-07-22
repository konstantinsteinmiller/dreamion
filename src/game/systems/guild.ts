import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { GUILD_KEY } from '@/keys'
import { clockDay } from '../clock'
import { countOf, removeItem, addGold } from './inventory'
import { itemDef } from '../data/items'
import { deepestFloor } from './dungeonProgress'
import { grantXp } from './progression'
import { playerStats } from '../stats'
import { finishedQuests } from './quests'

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
 *  to a themed dungeon instance (see buildChallenge); tier scales danger.
 *
 * Ordered so the DIFFICULTY CLIMBS (peak mob level shown) instead of throwing the
 * hardest early trial at a fresh recruit: the old table opened on the L6-7 undead
 * labyrinth at rank 1, harder than the next three rank-ups. Now the first trial is
 * the L3-4 beast den and the undead crypt waits until rank 3. Theme still varies
 * every step, and each line keeps its internal escalation (bandit t1→t2→t3,
 * labyrinth t1→t2, beast t1→t2).
 *   1 beast t1 (L4) · 2 bandit t1 (L5) · 3 labyrinth t1 (L7) · 4 bandit t2 (L5,
 *   a themed breather) · 5 beast t2 (L7) · 6 labyrinth t2 (L8) · 7 bandit t3 (L8) */
export const RANKUP_CHALLENGES: Record<number, { type: 'labyrinth' | 'bandit' | 'beast'; tier: number; nameKey: string }> = {
  1: { type: 'beast', tier: 1, nameKey: 'dream.guild.chBeast' },
  2: { type: 'bandit', tier: 1, nameKey: 'dream.guild.chBandit' },
  3: { type: 'labyrinth', tier: 1, nameKey: 'dream.guild.chLabyrinth' },
  4: { type: 'bandit', tier: 2, nameKey: 'dream.guild.chBanditCamp' }, // Rank B: the bandit camp
  5: { type: 'beast', tier: 2, nameKey: 'dream.guild.chBeast' },
  6: { type: 'labyrinth', tier: 2, nameKey: 'dream.guild.chLabyrinth' },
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
  // floor 4 is the bone crypt now (wight/revenant moved to the guild rank-up
  // labyrinth trial only, so they are no longer floor-4 bounty targets).
  skeleton: { floor: 4, nameKey: 'dream.dungeon.monSkeleton' },
  skeletonWolf: { floor: 4, nameKey: 'dream.dungeon.monSkeletonWolf' },
  skeletonMage: { floor: 4, nameKey: 'dream.dungeon.monSkeletonMage' },
  hellhound: { floor: 5, nameKey: 'dream.dungeon.monHellhound' },
  dreadKnight: { floor: 5, nameKey: 'dream.dungeon.monDreadKnight' },
  sporeling: { floor: 6, nameKey: 'dream.dungeon.monSporeling' },
  myconid: { floor: 6, nameKey: 'dream.dungeon.monMyconid' },
  magmaHound: { floor: 7, nameKey: 'dream.dungeon.monMagmaHound' },
  emberWraith: { floor: 7, nameKey: 'dream.dungeon.monEmberWraith' },
  iceWolf: { floor: 8, nameKey: 'dream.dungeon.monIceWolf' },
  iceBear: { floor: 8, nameKey: 'dream.dungeon.monIceBear' }
}
// gatherable goods → item id (name resolved via itemDef).
// Only things a player can actually FIND belong here. `leather` used to drop off
// beasts and was a fair early bounty; it is now the tanned product of 3x `skin`
// (see armorer-job.md), so asking for it would quietly demand two talents and a
// tanning rack. `skin` is the drop that replaced it.
const GATHER_TARGETS = ['itfo_herb', 'itfo_mushroom', 'itfo_meat', 'itmi_skin', 'ittr_fur', 'ittr_horn']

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
  boardTier?: number // the player COMBAT tier the board was rolled for (re-rolls on level-up)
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

// ── board generation ───────────────────────────────────────────────────────────
const rng = (seed: number): (() => number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const pick = <T,>(r: () => number, arr: T[]): T => arr[Math.floor(r() * arr.length)]!

/** The player's COMBAT tier — the difficulty they can actually HANDLE, derived
 *  from their LEVEL (not just the deepest floor reached), capped at the deepest
 *  floor they can access. Drives which monster floors "appropriate" bounties
 *  target, so a low-level adventurer who slipped into a deep floor still gets
 *  quests matched to their strength. */
const playerTier = (): number => {
  const byLevel = Math.max(1, Math.round(playerStats.value.level / 2) + 1) // ~1 tier per 2 levels
  return Math.max(1, Math.min(byLevel, Math.max(1, deepestFloor.value)))
}

/** How many bounties the board holds (8–15): grows with how far the player has
 *  EXPLORED (deepest floor) + how many SIDE QUESTS they've finished, plus a
 *  little daily randomness. */
const boardSize = (r: () => number): number => {
  const explore = Math.min(4, Math.floor((Math.max(1, deepestFloor.value) - 1) / 1.5))
  const side = Math.min(3, finishedQuests.value.length)
  return Math.max(8, Math.min(15, 8 + explore + side + Math.floor(r() * 3)))
}

/** A KILL bounty for a monster on/near `targetFloor` (only floors reached).
 *  Reward scales with the monster's floor + the required count. */
const killBountyAt = (r: () => number, id: string, targetFloor: number): Bounty | null => {
  const reachable = Object.entries(KILL_TARGETS).filter(([, v]) => v.floor <= Math.max(1, deepestFloor.value))
  if (!reachable.length) return null
  const near = reachable.filter(([, v]) => Math.abs(v.floor - targetFloor) <= 1)
  const [kind, meta] = pick(r, near.length ? near : reachable)
  const need = 3 + Math.floor(r() * 5) + Math.floor(meta.floor / 2)
  return { id, type: 'kill', target: kind, need, have: 0, gold: 40 + meta.floor * 25 + need * 6, points: 6 + meta.floor * 2, xp: 20 + meta.floor * 15 }
}
/** A GATHER bounty — cheap and always doable (herbs/mushrooms/meat…): the
 *  SAFETY NET so a stuck player can still earn points + gold + XP and keep
 *  progressing when they hit a combat difficulty wall. */
const gatherBounty = (r: () => number, id: string): Bounty => {
  const item = pick(r, GATHER_TARGETS)
  const need = 3 + Math.floor(r() * 6)
  return { id, type: 'gather', target: item, need, have: 0, gold: 30 + need * 10, points: 5 + Math.floor(need / 2), xp: 15 + need * 5 }
}
/** One weighted-random bounty appropriate to the player RIGHT NOW — used when a
 *  handful of board slots are refreshed as the player roams (mostly appropriate
 *  + gather safety, an occasional easy or a rare stretch). */
const oneBounty = (r: () => number, id: string): Bounty => {
  const tier = playerTier(), deepest = Math.max(1, deepestFloor.value), roll = r()
  if (roll < 0.30) return gatherBounty(r, id) // easy safety net
  if (roll < 0.44) return killBountyAt(r, id, Math.min(2, tier)) ?? gatherBounty(r, id) // an easy kill
  if (roll < 0.54) return killBountyAt(r, id, Math.min(deepest, tier + 1 + Math.floor(r() * 2))) ?? gatherBounty(r, id) // a stretch
  return killBountyAt(r, id, Math.max(1, tier - Math.floor(r() * 2))) ?? gatherBounty(r, id) // appropriate
}

/** Roll a fresh board: ONE harder "stretch" quest, a gather safety net, a couple
 *  of very easy kills, and the rest appropriate to the player's level. */
const rollBoard = (seed: number): Bounty[] => {
  const r = rng(seed)
  const size = boardSize(r)
  const tier = playerTier(), deepest = Math.max(1, deepestFloor.value)
  const out: Bounty[] = []
  let n = 0
  const kill = (floor: number): void => { const b = killBountyAt(r, `b-${seed}-${n++}`, floor); if (b) out.push(b) }
  const gather = (): void => { out.push(gatherBounty(r, `b-${seed}-${n++}`)) }
  // exactly ONE harder stretch quest (a tier or two up, still reachable)
  kill(Math.min(deepest, tier + 1 + Math.floor(r() * 2)))
  // EASY gather quests — the always-doable safety net (2–4)
  const nGather = Math.max(2, Math.min(4, Math.round(size * 0.3)))
  for (let i = 0; i < nGather; i++) gather()
  // a couple of very easy kills (floor 1–2) so there is always something doable
  for (let i = 0; i < 2; i++) kill(1 + Math.floor(r() * Math.min(2, tier)))
  // the rest: APPROPRIATE kills right at the player's level
  while (out.length < size) kill(Math.max(1, tier - Math.floor(r() * 2)))
  return out.slice(0, size)
}

/** Ensure the board is rolled for the current day / player level (call when
 *  opening the guild). Re-rolls on a new day OR when the player's combat tier
 *  has changed (a meaningful level-up), so the board stays level-appropriate. */
export const refreshBoard = (): void => {
  const day = clockDay.value
  const tier = playerTier()
  if (guild.value.boardDay === day && guild.value.boardTier === tier && guild.value.board.length) return
  save((s) => { s.boardDay = day; s.boardTier = tier; s.board = rollBoard(day * 7919 + s.rankIdx * 31 + playerStats.value.level * 13 + 1) })
}

let bountySeq = 0
/** Replace up to `count` NON-ACCEPTED board bounties with fresh, level-appropriate
 *  ones. Called as the player roams AWAY from the notice board, so genuinely new
 *  quests appear when the current ones don't fit their situation. */
export const refreshSomeBounties = (count = 2): void => {
  if (!guild.value.board.length) return
  const acceptedIds = new Set(guild.value.active.map((a) => a.id))
  const swappable = guild.value.board.map((_, i) => i).filter((i) => !acceptedIds.has(guild.value.board[i]!.id))
  if (!swappable.length) return
  save((s) => {
    const r = rng(((clockDay.value + 1) * 131 + (bountySeq += 7) * 977 + (Date.now() & 0xffff)) | 0)
    const chosen = swappable.slice().sort(() => r() - 0.5).slice(0, Math.min(count, swappable.length))
    const board = [...s.board]
    for (const i of chosen) board[i] = oneBounty(r, `b-r${clockDay.value}-${bountySeq++}`)
    s.board = board
  })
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
