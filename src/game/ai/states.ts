import type { AiState, NpcAgent, LoopResult } from './agent'
import type { Waynet } from './waynet'

/**
 * ZS_* behaviour states (three-phase enter/loop/exit). Human routine states
 * walk to their scheduled waypoint, claim a matching freepoint, and play the
 * activity anim; monster states graze/gather/sleep/warn. Registered in one
 * table so the routine scheduler + perception reactions can look them up by
 * id (the design doc's `getState`).
 */

let sharedWaynet: Waynet | null = null
export const setStatesWaynet = (w: Waynet): void => { sharedWaynet = w }

/** Walk to the routine WP, claim its freepoint, then hold the activity. */
const makeRoutineState = (id: string, anim: 'sit' | 'sleep' | 'work' | 'idle'): AiState => ({
  id,
  enter(agent) {
    const wp = agent.routineWp
    const fpPrefix = agent.routineFp
    if (wp) agent.gotoWp(wp)
    agent.call((a) => {
      if (wp && fpPrefix && sharedWaynet) {
        const fp = sharedWaynet.claimFreepoint(fpPrefix, wp, a.id)
        if (fp) {
          // walk in through the doorway (outside → inside) before the spot,
          // so the NPC enters the building by the door instead of the wall
          if (fp.via) for (const [vx, vz] of fp.via) a.gotoPoint(vx, vz)
          a.gotoPoint(fp.x, fp.z, fp.yaw)
          a.setAnim(anim)
          a.vars.settled = true
          return
        }
      }
      a.setAnim(anim === 'sleep' ? 'sleep' : 'idle')
      a.vars.settled = true
    })
  },
  loop() {
    return 'continue' as LoopResult
  },
  exit(agent) {
    if (sharedWaynet) sharedWaynet.releaseFreepoints(agent.id)
  }
})

export const ZS_Sleep = makeRoutineState('ZS_Sleep', 'sleep')
export const ZS_Cook = makeRoutineState('ZS_Cook', 'work')
export const ZS_SitAround = makeRoutineState('ZS_SitAround', 'sit')
export const ZS_Smalltalk = makeRoutineState('ZS_Smalltalk', 'idle')

/** Wander loosely around a home waypoint (monsters + idle humans). */
export const ZS_Wander: AiState = {
  id: 'ZS_Wander',
  enter(agent) {
    agent.vars.homeX = agent.x
    agent.vars.homeZ = agent.z
    agent.vars.nextAt = 0
  },
  loop(agent, dt) {
    agent.vars.timer = ((agent.vars.timer as number) ?? 0) + dt
    if (agent.queueEmpty && (agent.vars.timer as number) >= (agent.vars.nextAt as number)) {
      const hx = agent.vars.homeX as number
      const hz = agent.vars.homeZ as number
      const r = 3.5
      agent.gotoPoint(hx + (Math.random() * 2 - 1) * r, hz + (Math.random() * 2 - 1) * r)
      agent.wait(1 + Math.random() * 2)
      agent.vars.nextAt = (agent.vars.timer as number) + 2 + Math.random() * 3
    }
    return 'continue'
  }
}

/** Monster sleep (night) — lie down; scene halves perception separately. */
export const ZS_MonsterSleep: AiState = {
  id: 'ZS_MonsterSleep',
  enter(agent) { agent.setAnim('sleep') },
  loop() { return 'continue' }
}

/** Territorial warning: face the intruder, growl for 3-5 s; the scene flips
 *  the agent to attack if the player keeps approaching (design doc). */
export const ZS_Warn: AiState = {
  id: 'ZS_Warn',
  enter(agent) {
    agent.clearQueue()
    agent.setAnim('idle')
    agent.vars.warnTimer = 0
  },
  loop(agent, dt) {
    agent.vars.warnTimer = ((agent.vars.warnTimer as number) ?? 0) + dt
    return 'continue'
  }
}

/** Talk to the player (ZS_TALK) — stand and face; scene owns the dialogue. */
export const ZS_Talk: AiState = {
  id: 'ZS_Talk',
  enter(agent) { agent.clearQueue(); agent.setAnim('idle') },
  loop() { return 'continue' }
}

const registry = new Map<string, AiState>()
for (const s of [ZS_Sleep, ZS_Cook, ZS_SitAround, ZS_Smalltalk, ZS_Wander, ZS_MonsterSleep, ZS_Warn, ZS_Talk]) {
  registry.set(s.id, s)
}

export const getAiState = (id: string): AiState | undefined => registry.get(id)
