import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { addNote } from '../../systems/quests'
import { knowsRecipe } from '../../systems/cookbook'
import { circleCost, currentCircle, trainCircle } from '@/game/systems/progression'

/**
 * DIA_ZYRON — Zyron, mage of the LIGHTNING.
 *
 * Crackling impatience: he interrupts himself mid-sentence, finishes thoughts
 * out of order, and measures everything in night imagery — he sleeps by day
 * and watches storms from the tower top. Teaches the lightning runecraft
 * recipes (runecraftZap, runecraftThunderbolt) and the magic circles — each
 * circle a question of SPEED.
 *
 * Structure follows DIA_HAYNOLD: (Learn) topic → `trainer:open` from
 * `onFinished`; RUNELEARN is the once-only important follow-up gated on
 * knowing one of HIS recipes.
 */

const npcId = 'zyron'

/** Ordinal names for the six circles (index = the circle being named). */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export const DIA_ZYRON: DialogueDef[] = [
  // ── The rune-path hand-off — fires once, after his first recipe is learned ──
  // NOTE: WorldScene's `trainer:learned` reopen is Haynold-specific; this fires
  // on the next conversation instead. See the integrator note.
  {
    id: 'DIA_ZYRON_RUNELEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      (knowsRecipe('runecraftZap') || knowsRecipe('runecraftThunderbolt')) &&
      !d.knowsDia('DIA_ZYRON_RUNELEARN'),
    run: (d) => {
      d.npc('DIA_ZYRON_RUNELEARN_01', 'You have it — the recipe, in your head, where it rattles around with — never mind. Listen, this part matters.')
      d.npc('DIA_ZYRON_RUNELEARN_02', 'A BLANK rune stone. The reagents the recipe names. Take both to the rune shrine — the brass orrery, this tower, you cannot miss it, it hums. It binds the spell into the stone.')
      d.npc('DIA_ZYRON_RUNELEARN_03', 'And then — this is the good part — the rune never runs dry. It casts forever, off your mana, quick as thought. If your circle allows the spell. If not, it is a pretty rock.')
      d.npc('DIA_ZYRON_RUNELEARN_04', 'Stone, reagents, shrine. Go. The night is short — well, it is not, but GO.')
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
    id: 'DIA_ZYRON_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_ZYRON_HELLO_01', 'Quiet — no, too late, you have already ruined it. Do you know how long I waited for that stormfront? Of course you don\'t.')
      d.hero('DIA_ZYRON_HELLO_02', 'I only just walked in.')
      d.npc('DIA_ZYRON_HELLO_03', 'And the sky noticed. Zyron. Lightning. I sleep by day and work when honest fools are snoring — so whatever you want, want it QUICKLY.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  {
    id: 'DIA_ZYRON_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Which spells can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_ZYRON_TEACH_01', 'Which spells can you teach me?')
      d.npc('DIA_ZYRON_TEACH_02', 'The lightning runes — the zap, which stings, and the thunderbolt, which — you will see what the thunderbolt does. Everyone sees. Briefly.')
      d.npc('DIA_ZYRON_TEACH_03', 'Learning Points, up front. Lightning does not wait and neither do I.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'zyron' }) }
  },

  // ── Circle counsel — his judgement follows the player's current circle ──
  {
    id: 'DIA_ZYRON_CIRCLE_ASK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Am I ready for the next magic circle?',
    run: (d) => {
      d.hero('DIA_ZYRON_CIRCLE_ASK_01', 'Am I ready for the next magic circle?')
      const cur = currentCircle()
      if (cur >= 6) {
        d.npc('DIA_ZYRON_CIRCLE_ASK_C6_01', 'There is nothing above the sixth — believe me, I have stood on the roof in a storm and CHECKED. You are done climbing.')
        return
      }
      const next = cur + 1
      const line = [
        `Ready? You could not catch a spark in a bucket. The first circle: ${circleCost(1)} Learning Points. Find them — tonight, tomorrow, I do not care, but find them.`,
        `The second: ${circleCost(2)} Learning Points. You survived the first, which — fine, that surprised me. Slightly.`,
        `The third: ${circleCost(3)} Learning Points. You are quicker than you were. Still slower than the sky. Everyone is slower than the sky.`,
        `The fourth: ${circleCost(4)} Learning Points. You would almost be worth waking up for. Almost.`,
        `The fifth: ${circleCost(5)} Learning Points. I watched a storm walk the ridge last night and thought — well, I thought of you. Take that however you like.`,
        `The sixth. The last one — ${circleCost(6)} Learning Points. After that there is only the storm itself, and the storm takes no students. It barely takes ME.`
      ][next - 1]!
      d.npc(`DIA_ZYRON_CIRCLE_ASK_C${cur}_02`, line)
    }
  },

  // ── Circle training — the live label carries ordinal + LP price ──
  {
    id: 'DIA_ZYRON_CIRCLE_LEARN',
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
      d.hero('DIA_ZYRON_CIRCLE_LEARN_01', `Teach me the ${ORDINAL[next - 1]} circle.`)
      if (trainCircle()) {
        d.npc('DIA_ZYRON_CIRCLE_LEARN_OK_01', 'There — feel it? That prickle behind the eyes. That is the circle settling in. Do not scratch at it.')
      } else {
        d.npc('DIA_ZYRON_CIRCLE_LEARN_NOLP_01', `(irritated) You woke me for THIS? The ${ORDINAL[next - 1]} circle costs ${circleCost(next)} Learning Points and your pockets are empty. Come back when — just come back later.`)
      }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_ZYRON_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll let you get back to your sky. (END)',
    run: (d) => d.end()
  }
]
