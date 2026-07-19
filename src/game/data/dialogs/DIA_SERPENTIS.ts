import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { addNote } from '../../systems/quests'
import { knowsRecipe } from '../../systems/cookbook'
import { circleCost, currentCircle, trainCircle } from '@/game/systems/progression'

/**
 * DIA_SERPENTIS — Serpentis, mage of the FIRE.
 *
 * Imperious and scorching. The shortest sentences of the five teachers and
 * the most open contempt — a visitor without a circle is kindling that talks.
 * Teaches the fire runecraft recipes (runecraftFireBolt, runecraftFireball,
 * runecraftFireStorm) and the magic circles — each circle a TRIAL BY FLAME.
 *
 * Structure follows DIA_HAYNOLD: (Learn) topic → `trainer:open` from
 * `onFinished`; RUNELEARN is the once-only important follow-up gated on
 * knowing one of HIS recipes.
 */

const npcId = 'serpentis'

/** Ordinal names for the six circles (index = the circle being named). */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export const DIA_SERPENTIS: DialogueDef[] = [
  // ── The rune-path hand-off — fires once, after his first recipe is learned ──
  // NOTE: WorldScene's `trainer:learned` reopen is Haynold-specific; this fires
  // on the next conversation instead. See the integrator note.
  {
    id: 'DIA_SERPENTIS_RUNELEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      (knowsRecipe('runecraftFireBolt') || knowsRecipe('runecraftFireball') || knowsRecipe('runecraftFireStorm')) &&
      !d.knowsDia('DIA_SERPENTIS_RUNELEARN'),
    run: (d) => {
      d.npc('DIA_SERPENTIS_RUNELEARN_01', 'The recipe is in your head. Good. Now hear the rest. ONCE.')
      d.npc('DIA_SERPENTIS_RUNELEARN_02', 'A blank rune stone. The reagents it names. Bring both to the rune shrine — the brass orrery in this tower. It binds the fire into the stone. You watch. You do not touch what you do not understand.')
      d.npc('DIA_SERPENTIS_RUNELEARN_03', 'A finished rune is not a scroll. It does not burn away. It casts forever — off YOUR mana, and only within your circle. No circle, no fire.')
      d.npc('DIA_SERPENTIS_RUNELEARN_04', 'That is the path. Walk it or get out of my light.')
      d.end()
    },
    onFinished: (d) => {
      // the same journal note from all five teachers — write it exactly once
      if (!d.getFlag('runecraft_note_added', false)) {
        addNote('n_runecraft', 'note.runecraft.name', 'note.runecraft.text')
        d.setFlag('runecraft_note_added', true)
      }
    }
  },

  // ── IMPORTANT greeting ──
  {
    id: 'DIA_SERPENTIS_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_SERPENTIS_HELLO_01', 'Stop. There. One more step and you learn what a candle feels.')
      d.hero('DIA_SERPENTIS_HELLO_02', 'I was told a fire mage keeps this room.')
      d.npc('DIA_SERPENTIS_HELLO_03', 'Serpentis. The fire is mine. You are smoke — noise with no heat. Speak fast or burn slow.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  {
    id: 'DIA_SERPENTIS_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Which spells can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_SERPENTIS_TEACH_01', 'Which spells can you teach me?')
      d.npc('DIA_SERPENTIS_TEACH_02', 'The fire runes. Bolt. Fireball. The storm, if you live that long.')
      d.npc('DIA_SERPENTIS_TEACH_03', 'Learning Points. Pay or leave. The fire does not haggle.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'serpentis' }) }
  },

  // ── Circle counsel — his judgement follows the player's current circle ──
  {
    id: 'DIA_SERPENTIS_CIRCLE_ASK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Am I ready for the next magic circle?',
    run: (d) => {
      d.hero('DIA_SERPENTIS_CIRCLE_ASK_01', 'Am I ready for the next magic circle?')
      const cur = currentCircle()
      if (cur >= 6) {
        d.npc('DIA_SERPENTIS_CIRCLE_ASK_C6_01', 'There is nothing above the sixth. You stand at the top of the pyre. Try not to fall off.')
        return
      }
      const next = cur + 1
      const line = [
        `Ready? You are TINDER. The first circle costs ${circleCost(1)} Learning Points. Bring them or stop asking.`,
        `The second. ${circleCost(2)} Learning Points. You did not burn on the first trial. Luck. Prove otherwise.`,
        `The third. ${circleCost(3)} Learning Points. You hold a flame without whimpering. Barely.`,
        `The fourth. ${circleCost(4)} Learning Points. The fire answers you now. It does not respect you. Neither do I. Yet.`,
        `The fifth. ${circleCost(5)} Learning Points. Most who reach this far are ash. You are not. Noted.`,
        `The sixth. The last. ${circleCost(6)} Learning Points. Few earn the right to stand in that heat. You have. Say nothing — you will ruin it.`
      ][next - 1]!
      d.npc(`DIA_SERPENTIS_CIRCLE_ASK_C${cur}_02`, line)
    }
  },

  // ── Circle training — the live label carries ordinal + LP price ──
  {
    id: 'DIA_SERPENTIS_CIRCLE_LEARN',
    npcId,
    nr: 5,
    permanent: true,
    condition: () => currentCircle() < 6,
    get text() {
      const next = currentCircle() + 1
      return `I want to learn the ${ORDINAL[next - 1]} circle of magic (${circleCost(next)} LP)`
    },
    run: (d) => {
      const next = currentCircle() + 1
      d.hero('DIA_SERPENTIS_CIRCLE_LEARN_01', `Teach me the ${ORDINAL[next - 1]} circle.`)
      if (trainCircle()) {
        d.npc('DIA_SERPENTIS_CIRCLE_LEARN_OK_01', 'Done. It is in you now. Feed it or it feeds on you.')
      } else {
        d.npc('DIA_SERPENTIS_CIRCLE_LEARN_NOLP_01', `(contemptuous) With WHAT? The ${ORDINAL[next - 1]} circle costs ${circleCost(next)} Learning Points. You are short. Out.`)
      }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_SERPENTIS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I have heard enough. (END)',
    run: (d) => d.end()
  }
]
