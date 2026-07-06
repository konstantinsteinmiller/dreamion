import { NpcAgent, type Perception } from './agent'
import { getAiState } from './states'
import { isNight, clockHour } from '../clock'

/**
 * Agent manager — ticks every NPC agent, applies routine changes on the
 * hour, and runs the periodic perception scan (design doc: a sensory scan
 * at a configurable interval checks stimuli within a radius; sight uses a
 * head→player line and shrinks at night / while the player sneaks;
 * monsters' cones drop ~75% asleep at night).
 */

const PERCEPTION_INTERVAL_S = 0.4

interface PlayerProbe {
  x: number
  z: number
  /** True while the player holds the sneak talent active (reduces detection). */
  sneaking: boolean
  /** Loud action this frame (running/jumping) for hearing perceptions. */
  loud: boolean
}

class AgentManager {
  private agents: NpcAgent[] = []
  private percTimer = 0
  private lastHour = -1

  add(agent: NpcAgent): void {
    this.agents.push(agent)
    // seed the routine for the current hour
    agent.applyRoutine(getAiState, clockHour.value, true)
  }

  all(): NpcAgent[] { return this.agents }
  get(id: string): NpcAgent | undefined { return this.agents.find((a) => a.id === id) }

  clear(): void {
    this.agents = []
    this.lastHour = -1
  }

  /** Detection radius after night + sneak + monster-sleep modifiers. */
  private effectiveRadius(agent: NpcAgent, perc: Perception, player: PlayerProbe): number {
    let r = perc.radius
    if (perc.kind === 'sight') {
      if (isNight()) r *= 0.5
      if (player.sneaking) r *= 0.5
      // sleeping monsters: −75% (design doc)
      if (agent.currentStateId === 'ZS_MonsterSleep') r *= 0.25
    }
    return r
  }

  tick(dt: number, player: PlayerProbe): void {
    // routine re-evaluation on the hour edge
    if (clockHour.value !== this.lastHour) {
      this.lastHour = clockHour.value
      for (const a of this.agents) a.applyRoutine(getAiState, clockHour.value)
    }

    for (const a of this.agents) a.tick(dt)

    // periodic perception scan
    this.percTimer += dt
    if (this.percTimer >= PERCEPTION_INTERVAL_S) {
      this.percTimer = 0
      for (const a of this.agents) {
        for (const perc of a.perceptions) {
          const r = this.effectiveRadius(a, perc, player)
          const dist = Math.hypot(player.x - a.x, player.z - a.z)
          if (dist > r) continue
          if (perc.kind === 'hearing' && !player.loud) continue
          perc.handler(a)
        }
      }
    }
  }
}

export const agentManager = new AgentManager()
