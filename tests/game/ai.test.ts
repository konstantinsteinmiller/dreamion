// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { Waynet } from '@/game/ai/waynet'
import { NpcAgent } from '@/game/ai/agent'
import { getAiState, setStatesWaynet } from '@/game/ai/states'

/** P8 acceptance: A* pathing, freepoint occupancy, routine scheduling,
 *  command-queue walking, perception interrupt + continueRoutine. */

const buildNet = (): Waynet => {
  const net = new Waynet()
  // a line of waypoints A(0,0) - B(5,0) - C(10,0) - D(10,5)
  net.addChain([['A', 0, 0], ['B', 5, 0], ['C', 10, 0], ['D', 10, 5]])
  net.addFreepoint('COOK_1', 'COOK', 5, 1, 0, 'B')
  net.addFreepoint('COOK_2', 'COOK', 5, -1, 0, 'B')
  setStatesWaynet(net)
  return net
}

describe('waynet A*', () => {
  it('finds the shortest node path', () => {
    const net = buildNet()
    const path = net.findPath('A', 'D')
    expect(path?.map((n) => n.name)).toEqual(['A', 'B', 'C', 'D'])
  })

  it('returns null for unreachable nodes', () => {
    const net = buildNet()
    net.addWaypoint('Z', 100, 100) // isolated
    expect(net.findPath('A', 'Z')).toBeNull()
  })

  it('freepoints are claimed exclusively', () => {
    const net = buildNet()
    const a = net.claimFreepoint('COOK', 'B', 'npc1')
    const b = net.claimFreepoint('COOK', 'B', 'npc2')
    expect(a?.name).toBe('COOK_1')
    expect(b?.name).toBe('COOK_2') // second npc gets the other spot
    const c = net.claimFreepoint('COOK', 'B', 'npc3')
    expect(c).toBeNull() // both taken
    net.releaseFreepoints('npc1')
    expect(net.claimFreepoint('COOK', 'B', 'npc3')?.name).toBe('COOK_1')
  })
})

describe('agent command queue', () => {
  it('walks a point-to-point path over time', () => {
    const net = buildNet()
    const agent = new NpcAgent({ id: 'w', x: 0, z: 0, waynet: net, species: 'human', walkSpeed: 5 })
    agent.gotoPoint(3, 0)
    // simulate ~1s at 20fps
    for (let i = 0; i < 20; i++) agent.tick(0.05)
    expect(agent.x).toBeCloseTo(3, 1)
    expect(agent.queueEmpty).toBe(true)
  })

  it('follows a waypoint path end to end', () => {
    const net = buildNet()
    const agent = new NpcAgent({ id: 'w', x: 0, z: 0, waynet: net, species: 'human', walkSpeed: 8 })
    agent.gotoWp('D')
    for (let i = 0; i < 120; i++) agent.tick(0.05) // ~6s
    expect(agent.x).toBeCloseTo(10, 0)
    expect(agent.z).toBeCloseTo(5, 0)
  })
})

describe('routines', () => {
  it('applies the state matching the current hour', () => {
    const net = buildNet()
    const agent = new NpcAgent({
      id: 'v', x: 0, z: 0, waynet: net, species: 'human',
      routine: [
        { fromH: 0, toH: 8, stateId: 'ZS_Sleep', wp: 'A' },
        { fromH: 8, toH: 24, stateId: 'ZS_Cook', wp: 'B', fpPrefix: 'COOK' }
      ]
    })
    agent.applyRoutine(getAiState, 3, true)
    expect(agent.currentStateId).toBe('ZS_Sleep')
    agent.applyRoutine(getAiState, 10)
    expect(agent.currentStateId).toBe('ZS_Cook')
  })

  it('wraps routines across midnight', () => {
    const net = buildNet()
    const agent = new NpcAgent({
      id: 'v', x: 0, z: 0, waynet: net, species: 'human',
      routine: [{ fromH: 22, toH: 6, stateId: 'ZS_Sleep', wp: 'A' }]
    })
    agent.applyRoutine(getAiState, 23, true)
    expect(agent.currentStateId).toBe('ZS_Sleep')
    agent.applyRoutine(getAiState, 2)
    expect(agent.currentStateId).toBe('ZS_Sleep')
  })
})

describe('perception interrupt', () => {
  it('interruptWith suspends the routine; continueRoutine restores it', () => {
    const net = buildNet()
    const agent = new NpcAgent({
      id: 'g', x: 0, z: 0, waynet: net, species: 'human',
      routine: [{ fromH: 0, toH: 24, stateId: 'ZS_Cook', wp: 'B', fpPrefix: 'COOK' }]
    })
    agent.applyRoutine(getAiState, 12, true)
    expect(agent.currentStateId).toBe('ZS_Cook')
    agent.interruptWith(getAiState('ZS_Talk')!)
    expect(agent.currentStateId).toBe('ZS_Talk')
    // routine re-eval is blocked while reacting
    agent.applyRoutine(getAiState, 12)
    expect(agent.currentStateId).toBe('ZS_Talk')
    agent.continueRoutine(getAiState, 12)
    expect(agent.currentStateId).toBe('ZS_Cook')
  })
})
