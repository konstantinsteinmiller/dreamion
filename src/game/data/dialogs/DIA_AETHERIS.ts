import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { addNote } from '../../systems/quests'
import { knowsRecipe } from '../../systems/cookbook'
import { circleCost, currentCircle, trainCircle } from '@/game/systems/progression'

/**
 * DIA_AETHERIS — Aetheris, mage of SUMMONING.
 *
 * Distant, unsettlingly serene. Half of what he says is addressed to
 * something in the room that no one else can see, and he speaks of the
 * beyond the way other men speak of a neighbouring village. Teaches the
 * summoning runecraft recipes (runecraftSummonWolf, runecraftSummonIceGolem)
 * and the magic circles — each circle a step closer to THE VEIL.
 *
 * Structure follows DIA_HAYNOLD: (Learn) topic → `trainer:open` from
 * `onFinished`; RUNELEARN is the once-only important follow-up gated on
 * knowing one of HIS recipes.
 */

const npcId = 'aetheris'

/** Ordinal names for the six circles (index = the circle being named). */
const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export const DIA_AETHERIS: DialogueDef[] = [
  // ── The rune-path hand-off — fires once, after his first recipe is learned ──
  // NOTE: WorldScene's `trainer:learned` reopen is Haynold-specific; this fires
  // on the next conversation instead. See the integrator note.
  {
    id: 'DIA_AETHERIS_RUNELEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      (knowsRecipe('runecraftSummonWolf') || knowsRecipe('runecraftSummonIceGolem')) &&
      !d.knowsDia('DIA_AETHERIS_RUNELEARN'),
    run: (d) => {
      d.npc('DIA_AETHERIS_RUNELEARN_01', 'The recipe rests in your head now. Something on the other side has already read it over your shoulder. Pay that no mind.')
      d.npc('DIA_AETHERIS_RUNELEARN_02', 'The calling needs a door. Bring a BLANK rune stone and the reagents the recipe names to the rune shrine — the brass orrery in this tower. It turns as the spheres turn, and it binds the spell into the stone.')
      d.npc('DIA_AETHERIS_RUNELEARN_03', 'A finished rune is a door that never closes. It casts forever, drawn from your mana — and the veil opens only as wide as your circle allows. No wider. Be grateful for that.')
      d.npc('DIA_AETHERIS_RUNELEARN_04', 'Go, then. You are expected. I did not say by whom.')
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
    id: 'DIA_AETHERIS_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_AETHERIS_HELLO_01', '(not looking at you) Hush. It is counting. It always loses its place when the living barge in.')
      d.hero('DIA_AETHERIS_HELLO_02', 'There\'s nothing there.')
      d.npc('DIA_AETHERIS_HELLO_03', 'How comforting for you. I am Aetheris. I call things across the veil, and they come. Say what you want — we are both listening.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  {
    id: 'DIA_AETHERIS_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Which spells can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_AETHERIS_TEACH_01', 'Which spells can you teach me?')
      d.npc('DIA_AETHERIS_TEACH_02', 'The summoning runes. A wolf, to begin — the beyond parts with its wolves easily. And a golem of ice, which it parts with less easily.')
      d.npc('DIA_AETHERIS_TEACH_03', 'The price is Learning Points. Every calling has a price. Yours is merely the smallest one in the room.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'aetheris' }) }
  },

  // ── Circle counsel — his judgement follows the player's current circle ──
  {
    id: 'DIA_AETHERIS_CIRCLE_ASK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Am I ready for the next magic circle?',
    run: (d) => {
      d.hero('DIA_AETHERIS_CIRCLE_ASK_01', 'Am I ready for the next magic circle?')
      const cur = currentCircle()
      if (cur >= 6) {
        d.npc('DIA_AETHERIS_CIRCLE_ASK_C6_01', 'There is nothing above the sixth. Beyond it there is only the veil itself, and one does not learn the veil. One is learned BY it.')
        return
      }
      const next = cur + 1
      const line = [
        `Ready? The veil does not know your name yet. The first circle asks ${circleCost(1)} Learning Points. A small toll, for a door that big.`,
        `The second circle. ${circleCost(2)} Learning Points. The other side has begun to notice you — the way one notices a moth. Do not be flattered.`,
        `The third. ${circleCost(3)} Learning Points. You cast a longer shadow on that side than you did. It suits you better than this one.`,
        `The fourth circle — ${circleCost(4)} Learning Points. Things beyond the veil speak of you now, quietly. Some of what they say is even kind.`,
        `The fifth. ${circleCost(5)} Learning Points. When you enter a room, the unseen make way. That is more respect than most of the living will ever earn.`,
        `The sixth, the last — ${circleCost(6)} Learning Points. Stand at that height and the veil is thin as breath. You have come far. Both of us think so.`
      ][next - 1]!
      d.npc(`DIA_AETHERIS_CIRCLE_ASK_C${cur}_02`, line)
    }
  },

  // ── Circle training — the live label carries ordinal + LP price ──
  {
    id: 'DIA_AETHERIS_CIRCLE_LEARN',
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
      d.hero('DIA_AETHERIS_CIRCLE_LEARN_01', `Teach me the ${ORDINAL[next - 1]} circle.`)
      if (trainCircle()) {
        d.npc('DIA_AETHERIS_CIRCLE_LEARN_OK_01', 'It is done. Somewhere on the other side, a door has been unbolted for you. Try not to think about what bolted it.')
      } else {
        d.npc('DIA_AETHERIS_CIRCLE_LEARN_NOLP_01', `The ${ORDINAL[next - 1]} circle asks ${circleCost(next)} Learning Points, and you do not carry them. The veil is patient. So am I. Return when you are heavier.`)
      }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_AETHERIS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you two alone. (END)',
    run: (d) => d.end()
  }
]
