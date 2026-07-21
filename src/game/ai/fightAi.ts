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

export type FightMove = 'attack' | 'whirl' | 'parry' | 'strafe' | 'wait' | 'close' | 'flank' | 'lunge'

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
// Fighter: balanced, but commits to the attack more than it dithers.
export const TACTIC_FIGHTER: FightTactic = {
  id: 'fighter',
  moves: ['attack', 'attack', 'attack', 'parry', 'strafe', 'wait']
}
// Master: aggressive — attacks + whirl combos, seldom idles.
export const TACTIC_MASTER: FightTactic = {
  id: 'master',
  moves: ['attack', 'attack', 'attack', 'whirl', 'strafe', 'parry']
}
// Wolf: darting predator — mostly lunges in to bite, with the occasional
// reposition (no parry). Weighted toward ATTACK so a lone wolf/mole-rat stands
// and fights instead of endlessly circling just out of reach.
export const TACTIC_WOLF: FightTactic = {
  id: 'wolf',
  moves: ['attack', 'attack', 'attack', 'strafe', 'wait']
}
// Flanker: the goblin family's signature tactic — heavily biased toward
// COMMITTED circling (see the `flank` move in fightManager's
// executeContinuous, which orbits the target at melee range from a fixed
// side instead of `strafe`'s alternating dither) so it works its way to the
// target's back/flank before it attacks, landing hits from an angle the
// player isn't braced for. No `parry` — goblins don't hold ground.
export const TACTIC_FLANKER: FightTactic = {
  id: 'flanker',
  // 3:3 flank/attack — the old 4:2 pool circled so much that a goblin could
  // orbit a braced player for many seconds without ever striking. The REAL
  // commit rule lives in fightManager: a flanker that has reached the
  // target's flank/rear (or finished two full flank moves) converts its next
  // flank into an attack, so the arc always ENDS in a strike.
  moves: ['flank', 'attack', 'flank', 'attack', 'attack', 'flank']
}

export const TACTICS: Record<string, FightTactic> = {
  rookie: TACTIC_ROOKIE,
  fighter: TACTIC_FIGHTER,
  master: TACTIC_MASTER,
  wolf: TACTIC_WOLF,
  flanker: TACTIC_FLANKER
}

export interface DecisionContext {
  /** Metres to the current target. */
  dist: number
  reach: number
  /** True when the target is mid-swing at us (counter window). */
  targetAttacking: boolean
  /** True when another ally already holds the attack token (circle). */
  allyAttacking: boolean
  /** True when a HEAVY LUNGE is available this tick — the fighter is in the
   *  lunge band (just outside melee) AND either it's a natural lunger (thorny
   *  bear / warg) or the target is fleeing (punishing hit-and-run). Set by the
   *  fight manager; when true the P3 mid-range decision leaps instead of walking. */
  canLunge: boolean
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
  // P3 — mid-range: a HEAVY LUNGE when it's available (leap in for a big hit),
  //      otherwise walk the gap closed
  if (ctx.dist <= ctx.reach + 8) return ctx.canLunge ? 'lunge' : 'close'
  // P4 — far: monsters just keep closing (no ranged move here)
  return 'close'
}

/** Attack damage multipliers: whirl is the master's heavy combo; the LUNGE is
 *  the leaping chase-attack that punishes kiting (+50%). */
export const moveDamageMult = (move: FightMove): number =>
  move === 'whirl' ? 1.6 : move === 'lunge' ? 1.5 : 1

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
  counts: { attack: 0, whirl: 0, parry: 0, strafe: 0, wait: 0, close: 0, flank: 0, lunge: 0 }
})

/** Convenience: reach for an agent's species/weapon (metres). Bumped ~35%
 *  over the original 1.7/2.2/1.5 — monsters were forced to close in far
 *  tighter than the player's own weapon range, which read as unfairly
 *  cautious next to how quickly the player can chain swings. The dash-lunge
 *  visual (agentSprites.ts) was extended to match, so the longer reach still
 *  reads as the creature LEAPING in to hit, not hitting from an odd distance. */
export const fighterReach = (agent: NpcAgent): number =>
  agent.species === 'human' ? 2.3 : agent.species === 'beast' ? 3.0 : 2.0
