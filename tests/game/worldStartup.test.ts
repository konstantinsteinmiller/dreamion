// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  registerWorldStartup, registerGlobalStartup, runWorldStartup,
  worldVisitCount, __resetWorldStartup, type WorldStartupContext
} from '@/game/systems/worldStartup'
import { __resetEpicState } from '@/use/useEpicState'

/** Minimal capability set a scene would supply. */
const provide = (over: Partial<WorldStartupContext> = {}): Parameters<typeof runWorldStartup>[1] => ({
  playerLevel: 1, deepestFloor: 1, clockHour: 12,
  engine: null, world: null, toast: () => {}, ...over
})

describe('per-world startup hooks', () => {
  beforeEach(() => { __resetEpicState(); __resetWorldStartup() })

  it('runs the hook every entry, but flags only the FIRST visit', () => {
    const seen: boolean[] = []
    registerWorldStartup('dungeon', (ctx) => seen.push(ctx.firstVisit))
    runWorldStartup('dungeon', provide())
    runWorldStartup('dungeon', provide())
    runWorldStartup('dungeon', provide())
    expect(seen).toEqual([true, false, false]) // Gothic STARTUP-vs-INIT split
    expect(worldVisitCount('dungeon')).toBe(3)
  })

  it('runs GLOBAL hooks before the world-specific hook', () => {
    const order: string[] = []
    registerGlobalStartup(() => order.push('global'))
    registerWorldStartup('dreamis', () => order.push('dreamis'))
    runWorldStartup('dreamis', provide())
    expect(order).toEqual(['global', 'dreamis'])
  })

  it('persists scripted flags across entries', () => {
    let firstFlagValue = -1
    registerWorldStartup('dungeon', (ctx) => {
      firstFlagValue = ctx.getFlag('boss_awoken')
      if (ctx.firstVisit) ctx.setFlag('boss_awoken', 1)
    })
    runWorldStartup('dungeon', provide())
    expect(firstFlagValue).toBe(0) // absent → 0 on first read
    runWorldStartup('dungeon', provide())
    expect(firstFlagValue).toBe(1) // set on the first visit, still set on the second
  })

  it('dispatches a scripted spawn through the scene-provided capability', () => {
    const spawned: Array<{ kind: string; x: number; z: number }> = []
    registerWorldStartup('dungeon', (ctx) => {
      const at = ctx.spawnAhead?.(9)
      if (at && ctx.firstVisit) ctx.spawnMonster?.('warg', at.x, at.z)
    })
    runWorldStartup('dungeon', provide({
      spawnAhead: () => ({ x: 5, z: -3 }),
      spawnMonster: (kind, x, z) => { spawned.push({ kind, x, z }); return 'mob-1' }
    }))
    expect(spawned).toEqual([{ kind: 'warg', x: 5, z: -3 }])
  })

  it('never lets a throwing hook break world entry', () => {
    registerWorldStartup('dungeon', () => { throw new Error('boom') })
    let after = false
    registerWorldStartup('dungeon', () => { after = true })
    expect(() => runWorldStartup('dungeon', provide())).not.toThrow()
    expect(after).toBe(true) // a later hook still runs
  })
})
