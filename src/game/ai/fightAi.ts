import type { NpcAgent } from './agent'

/**
 * Combat AI — the TS port of Gothic's `C_FightAI` weighted move arrays +
 * the engine's 4-priority combat decision matrix (design doc "Combat
 * Artificial Intelligence" / "The Fight AI Priority Decision Tree").
 *
 * A tactic is an array of MOVE_* entries; higher weight = more repetitions
 * (the engine picks one at random). The decision matrix filters what's
 * legal by range/target-state first, THEN the tactic biases the pick:
 *   P1 counter — target attacking/charging → parry / strafe
 *   P2 close   — in reach → attack / parry / strafe (tactic-weighted)
 *   P3 mid     — out of reach, walkable → close the gap / turn to face
 *   P4 far     — ranged / magic (monsters have no far move → close)
 */

export type FightMove = 'attack' | 'whirl' | 'parry' | 'strafe' | 'wait' | 'close'

export interface FightTactic {
  id: string
  /** Weighted move pool (repeat an entry to raise its odds). */
  moves: FightMove[]
}

// Rookie: cautious — mostly waits/parries, rare attacks.
export const TACTIC_ROOKIE: FightTactic = {
  id: 'rookie',
  moves: ['wait', 'wait', 'parry', 'parry', 'strafe', 'attack']
}
// Fighter: balanced.
export const TACTIC_FIGHTER: FightTactic = {
  id: 'fighter',
  moves: ['attack', 'attack', 'parry', 'strafe', 'wait']
}
// Master: aggressive — attacks + whirl combos, seldom idles.
export const TACTIC_MASTER: FightTactic = {
  id: 'master',
  moves: ['attack', 'attack', 'attack', 'whirl', 'strafe', 'parry']
}
// Wolf: darting predator — attack + reposition, no parry.
export const TACTIC_WOLF: FightTactic = {
  id: 'wolf',
  moves: ['attack', 'attack', 'strafe', 'strafe', 'wait']
}

export const TACTICS: Record<string, FightTactic> = {
  rookie: TACTIC_ROOKIE,
  fighter: TACTIC_FIGHTER,
  master: TACTIC_MASTER,
  wolf: TACTIC_WOLF
}

export interface DecisionContext {
  /** Metres to the current target. */
  dist: number
  reach: number
  /** True when the target is mid-swing at us (counter window). */
  targetAttacking: boolean
  /** True when another ally already holds the attack token (circle). */
  allyAttacking: boolean
  tactic: FightTactic
  rng: () => number
}

/** Pick one move from the tactic pool. */
const rollTactic = (tactic: FightTactic, rng: () => number): FightMove =>
  tactic.moves[Math.floor(rng() * tactic.moves.length)] ?? 'wait'

/**
 * The priority matrix. Returns the move the fighter should perform this
 * decision tick.
 */
export const decideMove = (ctx: DecisionContext): FightMove => {
  const inReach = ctx.dist <= ctx.reach
  // P1 — immediate counter-reactives
  if (inReach && ctx.targetAttacking) {
    // rookies parry more, masters may strafe out
    return ctx.tactic.id === 'rookie' ? 'parry' : ctx.rng() < 0.5 ? 'parry' : 'strafe'
  }
  // P2 — close-range engagement
  if (inReach) {
    // group circling: if an ally is committed to an attack, don't crowd —
    // strafe around instead (design doc: one attacks, others flank)
    if (ctx.allyAttacking && ctx.rng() < 0.7) return 'strafe'
    return rollTactic(ctx.tactic, ctx.rng)
  }
  // P3 — mid-range closing (walk in / turn to face)
  if (ctx.dist <= ctx.reach + 8) return 'close'
  // P4 — far: monsters just keep closing (no ranged move here)
  return 'close'
}

/** Attack/whirl damage multipliers (whirl is the master's heavy combo). */
export const moveDamageMult = (move: FightMove): number => (move === 'whirl' ? 1.6 : 1)

export interface FighterVars {
  moveTimer: number
  decisionTimer: number
  currentMove: FightMove
  /** Move tallies for behavioural verification (smoke tests read these). */
  counts: Record<FightMove, number>
}

export const newFighterVars = (): FighterVars => ({
  moveTimer: 0,
  decisionTimer: 0,
  currentMove: 'wait',
  counts: { attack: 0, whirl: 0, parry: 0, strafe: 0, wait: 0, close: 0 }
})

/** Convenience: reach for an agent's species/weapon (metres). */
export const fighterReach = (agent: NpcAgent): number =>
  agent.species === 'human' ? 1.7 : agent.species === 'beast' ? 2.2 : 1.5
