// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { buildDreamisWorld } from '@/dream/dreamisWorld'

/**
 * The town's sleep rule (the user's request + Gothic 2's own data, where 22-23h
 * is the overwhelming sleep-start): every townsperson except a TOWN GUARD is
 * asleep by 22:00, and their sleep block resolves a real freepoint.
 *
 * "Town guard" here means the gate/watch posts that hold station around the
 * clock (`guard` kind on a `guardRoutine`). Recruits are barracks trainees, not
 * watch — they sleep like everyone else.
 */

const world = buildDreamisWorld()
const HOUR = 22

/** The state active at a given hour for a routine (the same wrap-aware lookup the
 *  agent uses). */
const entryAt = (routine: NonNullable<(typeof world.npcSpots)[number]['routine']>, h: number) =>
  routine.find((r) => (r.fromH <= r.toH ? h >= r.fromH && h < r.toH : h >= r.fromH || h < r.toH))

describe('town sleep routines', () => {
  it('every non-guard NPC with a routine is asleep by 22:00', () => {
    // Zyron, the mage tower's lightning teacher, is NOCTURNAL by design: he
    // watches the storms from the top deck 20:00–06:00 and sleeps the morning
    // away (06–14). His whole routine holds ONE freepoint on one floor, so the
    // night shift never migrates him — the town's single lawful exception to
    // the 22:00 rule (G2 likewise keeps a handful of night owls).
    // Rykar, the spell-shaper on the same deck, is CLOCKLESS by obsession: he
    // works 6–14 and again 20–2, napping only when the figures blur (14–20) —
    // an experimenter's schedule, deliberately out of step with the town.
    // Like Zyron his whole routine holds one freepoint on one floor.
    const NOCTURNAL = new Set(['zyron', 'rykar'])
    const awake: string[] = []
    for (const spot of world.npcSpots) {
      if (spot.kind === 'guard') continue // the watch holds station around the clock
      if (spot.kind === 'prisoner') continue // locked in a cell, not lodging in a bed
      if (NOCTURNAL.has(spot.id)) continue // the storm-watcher works nights on purpose
      if (!spot.routine) continue // the routineless-check below catches these
      const e = entryAt(spot.routine, HOUR)
      if (e?.stateId !== 'ZS_Sleep') awake.push(`${spot.id} (${spot.name}) is ${e?.stateId ?? 'undefined'} at 22:00`)
    }
    expect(awake).toEqual([])
  })

  it('NO non-guard townsperson lacks a routine entirely (they would never sleep)', () => {
    // Haynold lives INSIDE the mage tower on the first living floor (y 3). He is
    // a stationary fixture with no routine on purpose: there is no interior
    // waynet on the tower's upper floors, so he cannot walk the town to a tavern
    // bed — he reads at his desk and sleeps in the tower. A routineless idle is
    // the intended behaviour for such a fixture (spawnTownNpc idles him in place).
    const TOWER_FIXTURES = new Set(['haynold'])
    const routineless = world.npcSpots
      .filter((s) => s.kind !== 'guard' && s.kind !== 'prisoner' && !s.routine && !TOWER_FIXTURES.has(s.id))
      .map((s) => `${s.id} (${s.name})`)
    expect(routineless).toEqual([])
  })

  it('every SLEEP block names a freepoint that exists at its waypoint', () => {
    // reproduce claimFreepoint's match rule: prefix + wp must exist
    const net = world.waynet as unknown as {
      fps: Array<{ prefix: string; wp: string }>
    }
    const missing: string[] = []
    for (const spot of world.npcSpots) {
      if (!spot.routine) continue
      for (const r of spot.routine) {
        if (r.stateId !== 'ZS_Sleep') continue
        const ok = net.fps.some((f) => f.prefix === r.fpPrefix && f.wp === r.wp)
        if (!ok) missing.push(`${spot.id}: SLEEP wants '${r.fpPrefix}' at '${r.wp}', none exists`)
      }
    }
    expect(missing).toEqual([])
  })

  it('fixture NPCs never migrate — their day and night blocks share one freepoint', () => {
    // a stationary NPC (teacher/herald/warden/furrier) must not walk off its post
    // at night: day STAND and night SLEEP must claim the SAME freepoint, so the
    // agent only changes pose, never navigates.
    const fixtures = ['teacher-str', 'teacher-bow', 'teacher-mag', 'herald', 'dungeon-guide', 'furrier']
    const bad: string[] = []
    for (const id of fixtures) {
      const spot = world.npcSpots.find((s) => s.id === id)
      if (!spot?.routine) { bad.push(`${id}: no routine`); continue }
      const day = entryAt(spot.routine, 12)
      const night = entryAt(spot.routine, 23)
      if (night?.stateId !== 'ZS_Sleep') bad.push(`${id}: awake at 23:00`)
      else if (day?.wp !== night.wp || day?.fpPrefix !== night.fpPrefix) {
        bad.push(`${id}: day post (${day?.wp}/${day?.fpPrefix}) ≠ night post (${night.wp}/${night.fpPrefix}) — would migrate`)
      }
    }
    expect(bad).toEqual([])
  })

  it('the tavern beds are claimable sleep spots (townfolk lodge there)', () => {
    // the tavern is where citizens/cook/shopkeepers sleep; without a claimable
    // bed there they lie on the floor. Both inn beds must be in `world.beds`.
    const tavernBeds = world.beds.filter((b) => Math.abs(b.x - 8.8) < 0.1 && b.z > 10 && b.z < 17)
    expect(tavernBeds.length).toBe(2)
  })
})
