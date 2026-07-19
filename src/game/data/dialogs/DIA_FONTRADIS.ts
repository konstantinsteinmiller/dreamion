import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { addNote } from '../../systems/quests'
import { knowsRecipe } from '../../systems/cookbook'
import { circleCost, currentCircle, trainCircle } from '@/game/systems/progression'

/**
 * DIA_FONTRADIS — Fontradis, mage of HEALING and the general arts.
 *
 * The least hostile of the five teachers — weary kindness with an edge. He
 * spends his days closing wounds on beggars and dock hands and has no
 * illusions left about adventurers: he knows exactly how they get the wounds
 * he mends. Teaches the healing runecraft recipes (runecraftHealLight,
 * runecraftHeal) and the magic circles — because MERCY has ranks too.
 *
 * Structure follows DIA_HAYNOLD: (Learn) topic → `trainer:open` from
 * `onFinished`; RUNELEARN is the once-only important follow-up gated on
 * knowing one of HIS recipes.
 */

const npcId = 'fontradis'

/** Ordinal names for the six circles (index = the circle being named). */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export const DIA_FONTRADIS: DialogueDef[] = [
  // ── The rune-path hand-off — fires once, after his first recipe is learned ──
  // NOTE: WorldScene's `trainer:learned` reopen is Haynold-specific; this fires
  // on the next conversation instead. See the integrator note.
  {
    id: 'DIA_FONTRADIS_RUNELEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      (knowsRecipe('runecraftHealLight') || knowsRecipe('runecraftHeal')) &&
      !d.knowsDia('DIA_FONTRADIS_RUNELEARN'),
    run: (d) => {
      d.npc('DIA_FONTRADIS_RUNELEARN_01', 'So the recipe sits in your head now. That is the easy half. Sit still a moment longer and I will give you the other half.')
      d.npc('DIA_FONTRADIS_RUNELEARN_02', 'You need a BLANK rune stone and the reagents the recipe names. Carry both to the rune shrine — the brass orrery in this tower. It binds the spell into the stone, and it does the work properly, which is more than I can say for most of my patients.')
      d.npc('DIA_FONTRADIS_RUNELEARN_03', 'A finished rune is yours for life. It casts forever, drawing on your mana — as far as your circle reaches, and not a finger further.')
      d.npc('DIA_FONTRADIS_RUNELEARN_04', 'That is the whole of it. Go make your rune. And try to need the healing less often than I expect you will.')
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
    id: 'DIA_FONTRADIS_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_FONTRADIS_HELLO_01', '(sighs) Nothing broken, nothing bleeding. Then you are the rarest thing to walk in here all week.')
      d.hero('DIA_FONTRADIS_HELLO_02', 'You sound disappointed.')
      d.npc('DIA_FONTRADIS_HELLO_03', 'Relieved. I am Fontradis — I mend what the town breaks, and the town is diligent. Say your piece; the next split skull is never far behind you people.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  {
    id: 'DIA_FONTRADIS_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Which spells can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_FONTRADIS_TEACH_01', 'Which spells can you teach me?')
      d.npc('DIA_FONTRADIS_TEACH_02', 'The healing runes — the light touch that closes a cut, and the true healing that pulls a man back from the edge. Learn them and you will spare me some work.')
      d.npc('DIA_FONTRADIS_TEACH_03', 'It costs Learning Points. Yes, even mercy has a price — I stopped apologizing for that years ago.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'fontradis' }) }
  },

  // ── Circle counsel — his judgement follows the player's current circle ──
  {
    id: 'DIA_FONTRADIS_CIRCLE_ASK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Am I ready for the next magic circle?',
    run: (d) => {
      d.hero('DIA_FONTRADIS_CIRCLE_ASK_01', 'Am I ready for the next magic circle?')
      const cur = currentCircle()
      if (cur >= 6) {
        d.npc('DIA_FONTRADIS_CIRCLE_ASK_C6_01', 'There is nothing above the sixth. Whatever still ails you now, no circle will cure it. Believe an old healer.')
        return
      }
      const next = cur + 1
      const line = [
        `Ready? You can barely keep yourself in one piece, and you want to start on magic. The first circle costs ${circleCost(1)} Learning Points. Earn them first.`,
        `The second circle — ${circleCost(2)} Learning Points. You survived the first, which puts you ahead of half my patients. Faint praise, I know.`,
        `The third. ${circleCost(3)} Learning Points. Your hands have steadied. I notice hands; it is the trade.`,
        `The fourth circle — ${circleCost(4)} Learning Points. You have walked in here on your own feet every time so far. In my experience that is genuine talent.`,
        `The fifth. ${circleCost(5)} Learning Points. I patch up plenty of heroes. Very few of them get this far, and fewer deserve to. You might.`,
        `The sixth — the last, ${circleCost(6)} Learning Points. After this I will have nothing left to teach you, and honestly … it will be a quiet sort of pride.`
      ][next - 1]!
      d.npc(`DIA_FONTRADIS_CIRCLE_ASK_C${cur}_02`, line)
    }
  },

  // ── Circle training — the live label carries ordinal + LP price ──
  {
    id: 'DIA_FONTRADIS_CIRCLE_LEARN',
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
      d.hero('DIA_FONTRADIS_CIRCLE_LEARN_01', `Teach me the ${ORDINAL[next - 1]} circle.`)
      if (trainCircle()) {
        d.npc('DIA_FONTRADIS_CIRCLE_LEARN_OK_01', 'There. Done. Use it to close wounds now and then, not only to make them — humour an old man.')
      } else {
        d.npc('DIA_FONTRADIS_CIRCLE_LEARN_NOLP_01', `The ${ORDINAL[next - 1]} circle costs ${circleCost(next)} Learning Points, and you are short of them. I treat the penniless for free; I do not TEACH them for free. Off you go.`)
      }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_FONTRADIS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Stay off your feet, healer. (END)',
    run: (d) => d.end()
  }
]
