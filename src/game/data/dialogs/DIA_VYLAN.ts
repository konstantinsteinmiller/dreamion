import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { addNote } from '../../systems/quests'
import { knowsRecipe } from '../../systems/cookbook'
import { circleCost, currentCircle, trainCircle } from '@/game/systems/progression'

/**
 * DIA_VYLAN — Vylan, mage of the ICE.
 *
 * Glacial calm. He never raises his voice; his threats arrive wrapped in
 * perfect courtesy and long pauses. Teaches the ice runecraft recipes
 * (runecraftIceBolt, runecraftIceLance) and the magic circles — to him,
 * every circle is a lesson in PATIENCE.
 *
 * Trainer hand-off follows DIA_HAYNOLD: the (Learn) topic answers in his
 * voice, then `onFinished` emits `trainer:open` (never from `run`). The
 * RUNELEARN info mirrors DIA_HAYNOLD_SCROLLWRITING_LEARN — an important,
 * once-only follow-up once at least one of HIS recipes is known.
 */

const npcId = 'vylan'

/** Ordinal names for the six circles (index = the circle being named). */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export const DIA_VYLAN: DialogueDef[] = [
  // ── The rune-path hand-off — fires once, after his first recipe is learned ──
  // NOTE: WorldScene's `trainer:learned` reopen is currently Haynold-specific,
  // so this fires the NEXT time the player opens Vylan (condition + important),
  // not the instant the modal closes. See the integrator note.
  {
    id: 'DIA_VYLAN_RUNELEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      (knowsRecipe('runecraftIceBolt') || knowsRecipe('runecraftIceLance')) &&
      !d.knowsDia('DIA_VYLAN_RUNELEARN'),
    run: (d) => {
      d.npc('DIA_VYLAN_RUNELEARN_01', 'So. The shape of the spell sits in your head now … carry it carefully. Heads crack.')
      d.npc('DIA_VYLAN_RUNELEARN_02', 'It wants a body. Bring a BLANK rune stone and the reagents the recipe names, and go to the rune shrine — the brass orrery in this tower. It will bind the spell into the stone. Slowly. Everything worth doing is slow.')
      d.npc('DIA_VYLAN_RUNELEARN_03', 'A finished rune does not burn away like a scroll. It casts forever, feeding on your mana … if your circle permits the spell at all.')
      d.npc('DIA_VYLAN_RUNELEARN_04', 'That is the whole path. Walk it at whatever pace you like. The ice has waited longer than you.')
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
    id: 'DIA_VYLAN_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_VYLAN_HELLO_01', '(calm) Do come closer. The cold in this room is mine … it does not bite unless I ask it to.')
      d.hero('DIA_VYLAN_HELLO_02', 'And do you often ask it to?')
      d.npc('DIA_VYLAN_HELLO_03', 'Only when a visitor wastes my time. I am Vylan. I keep the ice. State your business … at your leisure, of course.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  {
    id: 'DIA_VYLAN_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Which spells can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_VYLAN_TEACH_01', 'Which spells can you teach me?')
      d.npc('DIA_VYLAN_TEACH_02', 'The craft of the ice runes — the bolt that stings, and the lance that does not stop. Winter, made obedient.')
      d.npc('DIA_VYLAN_TEACH_03', 'It costs Learning Points, naturally. Nothing freezes for free … not even for you.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'vylan' }) }
  },

  // ── Circle counsel — his judgement follows the player's current circle ──
  {
    id: 'DIA_VYLAN_CIRCLE_ASK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Am I ready for the next magic circle?',
    run: (d) => {
      d.hero('DIA_VYLAN_CIRCLE_ASK_01', 'Am I ready for the next magic circle?')
      const cur = currentCircle()
      if (cur >= 6) {
        d.npc('DIA_VYLAN_CIRCLE_ASK_C6_01', 'There is nothing above the sixth. Only the quiet … you will learn to like it, in time.')
        return
      }
      const next = cur + 1
      const line = [
        `Ready? You are not even COLD yet. The first circle asks ${circleCost(1)} Learning Points and a great deal more patience than you have shown me.`,
        `The second circle. ${circleCost(2)} Learning Points … and the willingness to stand still while the frost decides about you. I doubt you can stand still.`,
        `The third. ${circleCost(3)} Learning Points. You have stopped fidgeting, at least. That is not nothing.`,
        `The fourth circle — ${circleCost(4)} Learning Points. You wait better than you did. The ice has noticed … so have I.`,
        `The fifth. ${circleCost(5)} Learning Points. Few climb this far without shattering. You have not shattered. I am … mildly impressed.`,
        `The sixth and last. ${circleCost(6)} Learning Points. Beyond it there is nothing but stillness, and you have earned the right to knock. Politely.`
      ][next - 1]!
      d.npc(`DIA_VYLAN_CIRCLE_ASK_C${cur}_02`, line)
    }
  },

  // ── Circle training — the live label carries ordinal + LP price ──
  {
    id: 'DIA_VYLAN_CIRCLE_LEARN',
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
      d.hero('DIA_VYLAN_CIRCLE_LEARN_01', `Teach me the ${ORDINAL[next - 1]} circle.`)
      if (trainCircle()) {
        d.npc('DIA_VYLAN_CIRCLE_LEARN_OK_01', 'There. Feel how quiet it is inside you now … that quiet is the circle. Do not squander it.')
      } else {
        d.npc('DIA_VYLAN_CIRCLE_LEARN_NOLP_01', `(cold) With what? The ${ORDINAL[next - 1]} circle costs ${circleCost(next)} Learning Points, and you are short. Come back when you are not … I will still be here. I am always here.`)
      }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_VYLAN_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you to your frost. (END)',
    run: (d) => d.end()
  }
]
