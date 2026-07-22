// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, reloadEpicState, flushPersist } from '@/use/useEpicState'
import {
  defineTree, chopStep, treeState, reloadLumber, __resetLumber,
  HITS_PER_STEM, STEM_ITEM, type TreeKind
} from '@/game/systems/lumber'
import { quickSave, restoreQuickInPlace } from '@/game/systems/persistence'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import { MERCHANTS } from '@/game/data/merchants'
import { ITEMS } from '@/game/data/items'
import { RECIPES } from '@/game/data/recipes'

/**
 * Lumberjacking acceptance: repeated axe strikes, a stem every HITS_PER_STEM
 * hits, and a tree that comes down — plus the persistence contract (a felled
 * tree stays felled across a reload AND across a quick-load).
 *
 * Mirrors `mining.test.ts`, which pins the same contract for the ore seam this
 * system is modelled on.
 */

const rngSound = () => 0 // always rolls SOUND wood (the trunk is spared)
const rngPlain = () => 0.999 // never rolls sound — the deterministic cadence

/** Strike `n` times, returning the last result. */
const chop = (id: string, n: number, rng = rngPlain) => {
  let last = chopStep(id, rng)
  for (let i = 1; i < n; i++) last = chopStep(id, rng)
  return last
}
/** Strikes needed to free `n` stems at the plain (non-sound) cadence. */
const chopsFor = (n: number): number => HITS_PER_STEM * n

beforeEach(() => {
  __resetEpicState()
  __resetLumber()
  clearInventory()
})

describe('lumber — the strike cadence', () => {
  it('refuses to strike at all without an axe, and leaves the tree untouched', () => {
    defineTree({ id: 't1', kind: 'pine', stems: 2 })
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'noAxe' })
    expect(treeState('t1')).toEqual({ hits: 0, remaining: 2 })
  })

  it('bites in for HITS_PER_STEM-1 strikes, then frees a stem', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'pine', stems: 2 })
    for (let h = 1; h < HITS_PER_STEM; h++) {
      expect(chopStep('t1', rngPlain)).toEqual({ kind: 'progress', hits: h, needed: HITS_PER_STEM })
    }
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'yield', itemId: 'itmi_woodStem', remaining: 1, felled: false })
    // the hit counter resets for the next stem
    expect(treeState('t1')).toEqual({ hits: 0, remaining: 1 })
  })

  it('every tree kind gives the same stem item — a stem is a stem', () => {
    addItem('itmi_lumberAxe')
    const kinds: TreeKind[] = ['pine', 'oak']
    for (const kind of kinds) {
      defineTree({ id: `t-${kind}`, kind, stems: 1 })
      expect(chop(`t-${kind}`, chopsFor(1))).toMatchObject({ kind: 'yield', itemId: STEM_ITEM })
    }
  })

  it('hands the stem to the CALLER — the logic layer never touches the inventory', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 2 })
    expect(chop('t1', chopsFor(1))).toMatchObject({ kind: 'yield', itemId: 'itmi_woodStem' })
    expect(countOf('itmi_woodStem')).toBe(0) // the scene does the addItem, not chopStep
  })
})

describe('lumber — felling', () => {
  it('comes down after exactly `stems` pieces and reports felled thereafter', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 2 })
    expect(chop('t1', chopsFor(1))).toEqual({ kind: 'yield', itemId: 'itmi_woodStem', remaining: 1, felled: false })
    // the LAST stem is the strike that fells the tree — the scene keys the
    // sprite→stump swap off exactly this flag
    expect(chop('t1', chopsFor(1))).toEqual({ kind: 'yield', itemId: 'itmi_woodStem', remaining: 0, felled: true })
    expect(treeState('t1')?.remaining).toBe(0)
    // every further strike bounces off
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'felled' })
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'felled' })
  })

  it('an unregistered tree id reports felled rather than throwing', () => {
    addItem('itmi_lumberAxe')
    expect(chopStep('nope', rngPlain)).toEqual({ kind: 'felled' })
  })

  it('a felled tree refuses even with an axe in hand', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'pine', stems: 1 })
    chop('t1', chopsFor(1))
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'felled' })
  })
})

describe('lumber — the sound-wood roll (injected rng)', () => {
  it('a SOUND-WOOD strike frees a stem without spending one of the trunk’s', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 1 })
    expect(chop('t1', chopsFor(1), rngSound)).toEqual({ kind: 'yield', itemId: 'itmi_woodStem', remaining: 1, felled: false })
    expect(treeState('t1')?.remaining).toBe(1) // still standing
  })

  it('a PLAIN strike spends a stem — the rng is the only difference', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 1 })
    expect(chop('t1', chopsFor(1), rngPlain)).toEqual({ kind: 'yield', itemId: 'itmi_woodStem', remaining: 0, felled: true })
  })
})

describe('lumber — persistence', () => {
  it('half-cut progress survives a reload', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'pine', stems: 3 })
    chopStep('t1', rngPlain) // one strike in
    flushPersist()
    reloadEpicState()
    reloadLumber()
    expect(treeState('t1')).toEqual({ hits: 1, remaining: 3 })
  })

  it('a felled tree stays felled across a reload', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 1 })
    chop('t1', chopsFor(1))
    flushPersist()
    reloadEpicState()
    reloadLumber()
    expect(treeState('t1')?.remaining).toBe(0)
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'felled' })
  })

  /**
   * The registration guard. A system that persists but is missing from
   * `reloadAllGameSystems()` looks fine until F9: the blob is restored, the
   * in-memory ref is not, and the player silently keeps the newer state — a bug
   * this repo has shipped twice. DELETE `reloadLumber()` from persistence.ts and
   * this test fails; nothing else in the suite would notice.
   */
  it('quick-load rolls the forest back to the snapshot (reloadAllGameSystems registration)', async () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 1 })
    await quickSave() // snapshot: the tree is whole
    chop('t1', chopsFor(1))
    expect(treeState('t1')?.remaining).toBe(0) // felled it

    expect(await restoreQuickInPlace()).toBe(true)
    // the tree must be STANDING again — if reloadLumber is not registered, the
    // in-memory store keeps remaining: 0 and this is the assertion that trips
    expect(treeState('t1')?.remaining).toBe(1)
    expect(chopStep('t1', rngPlain)).toEqual({ kind: 'progress', hits: 1, needed: HITS_PER_STEM })
  })

  it('quick-load restores a forest that was saved WITH a felled tree', async () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 1 })
    chop('t1', chopsFor(1))
    await quickSave() // snapshot: already felled
    __resetLumber()
    defineTree({ id: 't1', kind: 'oak', stems: 1 }) // a fresh scene mount
    expect(treeState('t1')?.remaining).toBe(1)
    await restoreQuickInPlace()
    expect(treeState('t1')?.remaining).toBe(0) // it stays a stump
  })
})

describe('lumber — re-registration on scene mount', () => {
  it('re-defining a worked tree does NOT regrow it (persisted state wins)', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'oak', stems: 2 })
    chop('t1', chopsFor(2))
    expect(treeState('t1')?.remaining).toBe(0)
    // walking back into the outskirts re-registers every tree
    defineTree({ id: 't1', kind: 'oak', stems: 2 })
    expect(treeState('t1')?.remaining).toBe(0)
  })

  it('a partially-cut tree keeps its hit counter when re-registered', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'pine', stems: 5 })
    chopStep('t1', rngPlain)
    defineTree({ id: 't1', kind: 'pine', stems: 5 })
    expect(treeState('t1')).toEqual({ hits: 1, remaining: 5 })
  })

  it('`fresh` re-registration resets an EPHEMERAL tree to a whole one', () => {
    addItem('itmi_lumberAxe')
    defineTree({ id: 't1', kind: 'pine', stems: 2 })
    chop('t1', chopsFor(2))
    expect(treeState('t1')?.remaining).toBe(0)
    defineTree({ id: 't1', kind: 'pine', stems: 2 }, true)
    expect(treeState('t1')).toEqual({ hits: 0, remaining: 2 })
  })
})

describe('lumber — the axe is buyable, the stems are usable', () => {
  it('the lumber axe is a TOOL: owned, never equipped', () => {
    const def = ITEMS['itmi_lumberAxe']
    expect(def).toBeDefined()
    // an equipKind would make it the player's melee weapon instead of a tool —
    // the same contract `pickaxe` holds
    expect(def!.equipKind).toBeUndefined()
    expect(def!.use).toBeUndefined()
    expect(def!.stackable).toBeFalsy()
  })

  it('both the smith AND the general-goods trader stock it', () => {
    for (const m of ['smith', 'trader']) {
      expect(MERCHANTS[m]!.stock.some((e) => e.id === 'itmi_lumberAxe')).toBe(true)
    }
  })

  it('the woodworking bench turns stems into something', () => {
    const wood = RECIPES.filter((r) => r.station === 'woodwork')
    expect(wood.length).toBeGreaterThan(0)
    // the bench is a two-step lumber chain: one recipe splits the felled STEM into
    // sticks, the rest consume those sticks. So every woodwork recipe must consume
    // a lumber-derived material (the stem itself or the sticks it yields), and at
    // least one must take the raw stem.
    for (const r of wood) expect(r.inputs.some((i) => i.id === STEM_ITEM || i.id === 'itmi_woodStick')).toBe(true)
    expect(wood.some((r) => r.inputs.some((i) => i.id === STEM_ITEM))).toBe(true)
  })
})
