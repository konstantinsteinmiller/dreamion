import * as THREE from 'three'
import { buildRealMan, type RealMan } from './model'
import { RealManAnimator, type RealManState } from './anims'
import {
  registerDialogue, startDialogue, dialogueActive, dialogueNpcId, dialogueSpeaking
} from '@/game/systems/dialogue'
import { registerDialogueTranslations } from '@/game/systems/dialogueLang'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
import type { DialogueDef } from '@/game/defs/DialogueDef'

/**
 * REAL MAN — the realistic-NPC experiment, public surface.
 *
 * `spawnRealMan(opts)` drops the rigged, procedurally animated low-poly human
 * into a scene: he idles with breath and glances, faces you when you close
 * in, TALKS with head/hand gestures and a jaw-bone lip-sync that flaps in
 * syllables while his line plays, and — on request, via his second dialogue —
 * runs a full animation showcase (run → attack combo → crouch-interact →
 * walk back).
 *
 * REMOVAL: delete `src/dream/realman/` and the marked block in
 * GauntletScene.vue. Nothing else references this folder; his dialogues
 * register at spawn and die with the scene's `clearDialogues()`.
 */

const NPC_ID = 'real-man'
const NPC_NAME = 'Real Man'

export interface RealManOpts {
  worldGroup: THREE.Group
  x: number
  z: number
  playerPos: () => { x: number; z: number }
  talkPrompt: () => string
}

interface DemoStep {
  state: RealManState
  /** walk/run destination (the step ends on arrival); pose steps use `dur`. */
  to?: { x: number; z: number }
  dur?: number
}

export interface RealManInstance {
  tick: (dt: number) => void
  dispose: () => void
  /** QA introspection. */
  info: () => { triangles: number; state: string; x: number; z: number }
  /** QA filmstrip: pin an animation state at progress p (0..1); null releases. */
  qaPose: (state: RealManState | null, p?: number) => void
  /** QA: kick off the full animation showcase (same as the DEMO dialogue). */
  qaDemo: () => void
}

export const spawnRealMan = (opts: RealManOpts): RealManInstance => {
  const man: RealMan = buildRealMan()
  const anim = new RealManAnimator(man.bones, man.props)
  const home = { x: opts.x, z: opts.z }
  const pos = { x: opts.x, z: opts.z }
  let yaw = Math.PI // face the walkway (+z spawn faces −z by default; flip to greet)
  let demo: DemoStep[] | null = null
  let demoStep = 0
  let stepT = 0
  let stepArmed = false // guards one-shot onDone wiring so it arms once per step
  let talkT = 0
  let qaPinned = false // QA filmstrip: tick() holds the pinned pose, skips AI

  man.group.position.set(pos.x, 0, pos.z)
  man.group.rotation.y = yaw
  opts.worldGroup.add(man.group)

  // ── his two test dialogues (registered here — isolation over reuse) ────────
  const DIA: DialogueDef[] = [
    {
      id: 'DIA_REALMAN_HELLO', npcId: NPC_ID, nr: 1, important: true, text: 'Well met.',
      run: (d) => {
        d.npc('DIA_REALMAN_HELLO_01', '(rolls his shoulders — the joints actually travel) Go on, say it. Everyone stares the first time.')
        d.hero('DIA_REALMAN_HELLO_02', 'You look … different from the folk around here.')
        d.npc('DIA_REALMAN_HELLO_03', 'Different. Ha. I walked in from beyond the fog, friend — where light falls on a man properly and his elbows BEND. They keep me in this yard while they decide if I fit.')
      }
    },
    {
      id: 'DIA_REALMAN_WHO', npcId: NPC_ID, nr: 2, permanent: true, text: 'What are you, exactly?',
      run: (d) => {
        d.hero('DIA_REALMAN_WHO_01', 'What are you, exactly?')
        d.npc('DIA_REALMAN_WHO_02', 'Eighteen bones, a shade under two thousand faces, and not one of them square. Real proportions, real knees — none of that chunky business your townsfolk call a body.')
        d.npc('DIA_REALMAN_WHO_03', 'Whether I BELONG here … that is what this yard is for. Look me over and judge. Everyone does.')
      }
    },
    {
      id: 'DIA_REALMAN_DEMO', npcId: NPC_ID, nr: 3, permanent: true, text: 'Show me what you can do.',
      run: (d) => {
        d.hero('DIA_REALMAN_DEMO_01', 'Show me what you can do.')
        d.npc('DIA_REALMAN_DEMO_02', '(rolls his neck) Sword, axe, bow — watch how the WEIGHT of each one moves through me. That is the difference, boy.')
        d.end()
      },
      onFinished: () => { startDemo() }
    },
    { id: 'DIA_REALMAN_EXIT', npcId: NPC_ID, nr: 999, permanent: true, text: 'Later. (END)', run: (d) => d.end() }
  ]
  for (const d of DIA) registerDialogue(d)
  registerDialogueTranslations('de', {
    DIA_REALMAN_HELLO: 'Seid gegrüßt.',
    DIA_REALMAN_WHO: 'Was genau bist du?',
    DIA_REALMAN_DEMO: 'Zeig mir, was du kannst.',
    DIA_REALMAN_EXIT: 'Später. (END)',
    DIA_REALMAN_HELLO_01: '(rollt die Schultern — die Gelenke wandern tatsächlich) Na los, sag es. Beim ersten Mal starrt jeder.',
    DIA_REALMAN_HELLO_02: 'Du siehst … anders aus als die Leute hier.',
    DIA_REALMAN_HELLO_03: 'Anders. Ha. Ich bin von jenseits des Nebels hereinspaziert, Freund — dort fällt das Licht ordentlich auf einen Mann, und seine Ellbogen KNICKEN. Sie halten mich in diesem Hof, bis sie entschieden haben, ob ich hierher passe.',
    DIA_REALMAN_WHO_01: 'Was genau bist du?',
    DIA_REALMAN_WHO_02: 'Achtzehn Knochen, knapp unter zweitausend Flächen, und nicht eine davon eckig. Echte Proportionen, echte Knie — nichts von diesem klobigen Zeug, das eure Städter Körper nennen.',
    DIA_REALMAN_WHO_03: 'Ob ich hierher GEHÖRE … dafür ist dieser Hof da. Sieh mich dir an und urteile. Das tut jeder.',
    DIA_REALMAN_DEMO_01: 'Zeig mir, was du kannst.',
    DIA_REALMAN_DEMO_02: '(lässt den Nacken kreisen) Schwert, Axt, Bogen — sieh, wie das GEWICHT von jedem durch mich hindurchgeht. Das ist der Unterschied, Junge.'
  })

  const iid = 'realman-talk'
  registerInteractable({
    id: iid, kind: 'npc', x: pos.x, z: pos.z, labelY: 1.95, radius: 3.2,
    focusName: () => NPC_NAME,
    prompt: () => `[E] ${opts.talkPrompt()}`,
    onInteract: () => {
      if (demo) return // he is busy showing off
      if (document.pointerLockElement) document.exitPointerLock()
      startDialogue({ npcId: NPC_ID, npcName: NPC_NAME })
    }
  })

  // ── the showcase: walk out, run a loop, then the weapon set (sword slash,
  // two-hand axe chop, bow draw-loose), a crouch-work, and walk home. Each
  // pose step's `dur` is left null for one-shots so they run to their own
  // natural length; the tick advances on the animator's onDone callback.
  const startDemo = (): void => {
    demo = [
      { state: 'walk', to: { x: home.x + 2.5, z: home.z + 2 } },
      { state: 'run', to: { x: home.x + 4.5, z: home.z + 6 } },
      { state: 'run', to: { x: home.x + 2, z: home.z + 3.5 } },
      { state: 'sword' },
      { state: 'sword' },
      { state: 'axe' },
      { state: 'bow' },
      { state: 'walk', to: { x: home.x + 0.5, z: home.z + 2.5 } },
      { state: 'interact' },
      { state: 'walk', to: home },
      { state: 'idle', dur: 0.2 }
    ]
    demoStep = 0
    stepT = 0
    stepArmed = false
  }

  const speedOf = (s: RealManState): number => (s === 'run' ? 4.1 : 1.35)
  const isOneShot = (s: RealManState): boolean => s === 'sword' || s === 'axe' || s === 'bow' || s === 'interact'

  const tick = (dt: number): void => {
    const p = opts.playerPos()
    const talking = dialogueActive.value && dialogueNpcId.value === NPC_ID

    if (qaPinned) {
      // QA filmstrip: hold the pinned pose, face the camera, no AI/demo logic
      anim.update(dt)
      man.group.position.set(pos.x, anim.rootBob() - anim.crouchDrop(), pos.z)
      man.group.rotation.y = yaw
      return
    }

    if (demo) {
      const step = demo[demoStep]
      if (!step) { demo = null }
      else {
        anim.set(step.state)
        if (step.to) {
          anim.setMoveSpeed(speedOf(step.state))
          const dx = step.to.x - pos.x
          const dz = step.to.z - pos.z
          const d = Math.hypot(dx, dz)
          if (d < 0.15) { demoStep++; stepT = 0; anim.setMoveSpeed(0) }
          else {
            const sp = speedOf(step.state)
            pos.x += (dx / d) * Math.min(d, sp * dt)
            pos.z += (dz / d) * Math.min(d, sp * dt)
            yaw = Math.atan2(-dx, -dz)
          }
        } else if (isOneShot(step.state)) {
          // a one-shot advances when the animator reports it finished
          if (!stepArmed) {
            stepArmed = true
            anim.onDone(() => { demoStep++; stepT = 0; stepArmed = false; anim.onDone(null) })
          }
        } else {
          stepT += dt
          if (stepT >= (step.dur ?? 1)) { demoStep++; stepT = 0 }
        }
        if (demoStep >= demo.length) demo = null
      }
    } else if (talking) {
      anim.set('talk')
      // syllabic jaw while his line is being spoken/typed
      talkT += dt
      const syll = dialogueSpeaking.value
        ? Math.max(0, Math.sin(talkT * 9.5) * 0.65 + Math.sin(talkT * 14.3 + 1.3) * 0.45)
        : 0
      anim.setMouth(Math.min(1, syll))
      yaw = Math.atan2(-(p.x - pos.x), -(p.z - pos.z))
    } else {
      anim.set('idle')
      anim.setMouth(0)
      // face a nearby player, otherwise settle back toward the yard
      const d = Math.hypot(p.x - pos.x, p.z - pos.z)
      if (d < 4.5) yaw = Math.atan2(-(p.x - pos.x), -(p.z - pos.z))
    }
    anim.update(dt)
    // the crouch pose folds the legs; drop the root so the feet stay planted
    man.group.position.set(pos.x, anim.rootBob() - anim.crouchDrop(), pos.z)
    // smooth-turn toward the current heading
    const cur = man.group.rotation.y
    let dy = yaw - cur
    while (dy > Math.PI) dy -= Math.PI * 2
    while (dy < -Math.PI) dy += Math.PI * 2
    man.group.rotation.y = cur + dy * Math.min(1, 10 * dt)
  }

  const dispose = (): void => {
    unregisterInteractable(iid)
    opts.worldGroup.remove(man.group)
    man.dispose()
  }

  const qaPose = (state: RealManState | null, p = 0): void => {
    if (state === null) { qaPinned = false; anim.qaRelease(); return }
    qaPinned = true
    demo = null
    anim.qaPin(state, p)
  }

  const qaDemo = (): void => { qaPose(null); startDemo() }

  return {
    tick,
    dispose,
    qaPose,
    qaDemo,
    info: () => ({ triangles: man.triangles, state: anim.getState(), x: +pos.x.toFixed(2), z: +pos.z.toFixed(2), rot: +man.group.rotation.y.toFixed(2), yaw: +yaw.toFixed(2) })
  }
}
