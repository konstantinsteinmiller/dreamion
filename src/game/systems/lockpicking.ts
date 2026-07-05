/**
 * Lockpicking — the exact Gothic 2 sequence-guessing model (design doc
 * "Lockpicking Mechanics"): a lock holds a fixed Left/Right pattern (e.g.
 * "LRRLRL"). A correct input clicks the pin forward; a WRONG input resets
 * the whole sequence to the start AND rolls the break chance
 *
 *     P_break = 100 − Dexterity   (≥100 DEX → picks never break)
 *
 * Pure logic module — UI, sounds and inventory consumption live above.
 */

export type PickInput = 'L' | 'R'

export interface PickSession {
  /** The lock's secret pattern, e.g. "LRRL". */
  sequence: string
  /** Next index to guess (0-based). */
  pos: number
}

export type PickStepResult =
  | { kind: 'advance'; pos: number }
  | { kind: 'open' }
  | { kind: 'reset'; broke: boolean }

export const createPickSession = (sequence: string): PickSession => ({
  sequence: sequence.toUpperCase(),
  pos: 0
})

/** G2 break roll: R ∈ [1,100]; breaks when R ≤ 100 − DEX. */
export const rollPickBreak = (dexterity: number, rng: () => number = Math.random): boolean => {
  const roll = Math.floor(rng() * 100) + 1
  return roll <= Math.max(0, 100 - dexterity)
}

export const pickStep = (
  session: PickSession,
  input: PickInput,
  dexterity: number,
  rng: () => number = Math.random
): PickStepResult => {
  const expected = session.sequence[session.pos]
  if (input === expected) {
    session.pos += 1
    if (session.pos >= session.sequence.length) {
      return { kind: 'open' }
    }
    return { kind: 'advance', pos: session.pos }
  }
  session.pos = 0
  return { kind: 'reset', broke: rollPickBreak(dexterity, rng) }
}
