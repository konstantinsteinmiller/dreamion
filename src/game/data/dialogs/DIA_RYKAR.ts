import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { playerStats } from '../../stats'
import { spellcraftEnabled } from '../../systems/spellcraft'

/**
 * DIA_RYKAR — Rykar, the tower's SPELL-SHAPER.
 *
 * The sixth mage: not a teacher of any one element but the one who studies how
 * NEW spells are MADE. An obsessive experimenter — he thinks in half-finished
 * formulas, breaks off mid-sentence to correct his own numbers, and regards a
 * visitor first and foremost as unlabelled test material. Where Zyron
 * interrupts himself about storms, Rykar interrupts himself about MEASUREMENTS;
 * where Aetheris talks past you to the veil, Rykar talks past you to his notes.
 *
 * Trainer hand-off follows DIA_HAYNOLD: the (Learn) topic answers in his
 * voice, then `onFinished` emits `trainer:open` (never from `run`). The
 * SPELLCRAFT_LEARN info mirrors DIA_HAYNOLD_SCROLLWRITING_LEARN — an
 * important, once-only follow-up after the talent is bought, pointing the
 * pupil at the crystal ball on the top deck. Deliberately NO journal note and
 * NO quest: spell-shaping is an experimental feature behind the
 * VITE_OBLIVION_SPELL_CREATION flag, and both teaching topics are gated on it
 * — with the flag off Rykar remains a harmless flavour NPC muttering formulas.
 */

const npcId = 'rykar'

/** The talent tier once bought from the trainer panel (skills.spellcraft is
 *  the flag-gated custom-spell talent — see systems/spellcraft.ts). */
const spellcraftTier = (): number => playerStats.value.skills.spellcraft

export const DIA_RYKAR: DialogueDef[] = [
  // ── The spell-shaping hand-off — fires once, after the talent is bought ──
  // (mirrors DIA_HAYNOLD_SCROLLWRITING_LEARN: important, lowest nr, retired by
  // `!knowsDia(own id)`). No note, no quest — the crystal ball explains itself.
  {
    id: 'DIA_RYKAR_SPELLCRAFT_LEARN',
    npcId,
    nr: 99,
    important: true,
    condition: (d) =>
      spellcraftEnabled() && spellcraftTier() >= 1 && !d.knowsDia('DIA_RYKAR_SPELLCRAFT_LEARN'),
    run: (d) => {
      d.npc('DIA_RYKAR_SPELLCRAFT_LEARN_01', 'Good. The theory is in you — now the apparatus. The CRYSTAL BALL beside my dummies opens the shaping. Stand before it, press your hand to it, and it will show you the working.')
      d.npc('DIA_RYKAR_SPELLCRAFT_LEARN_02', 'Up to THREE runes braid into one spell — no more, the lattice tears at four, I have the scorch marks to prove it. Range and duration you set yourself. The STRENGTH you do not set: it grows from your own mana pool. A shallow well casts shallow spells.')
      d.npc('DIA_RYKAR_SPELLCRAFT_LEARN_03', 'Loose the test casts at the practice dummies. That is what they are FOR — they complain less than my last assistant did.')
      d.npc('DIA_RYKAR_SPELLCRAFT_LEARN_04', 'When the thing holds, seal it: as a one-use scroll, or as a NAMED rune — and a named rune\'s scroll recipe lives at the writing desk from then on. Go. Shape something worth measuring.')
      d.end()
    }
  },

  // ── IMPORTANT greeting ──
  {
    id: 'DIA_RYKAR_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_RYKAR_HELLO_01', 'Hold still. Height … reach … mana pool, shallow — no matter, the ratio holds. You will do as a baseline.')
      d.hero('DIA_RYKAR_HELLO_02', 'A baseline for what?')
      d.npc('DIA_RYKAR_HELLO_03', 'For the work, boy. Rykar. The others down there teach spells someone ELSE already made — I study the making itself. Say what you want; the figures will not wait.')
    }
  },

  // ── The teaching topic — opens the trainer AFTER the lines play ──
  // gated on the experiment flag: with it off, the shaping cannot be learned
  {
    id: 'DIA_RYKAR_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    condition: () => spellcraftEnabled(),
    text: 'Can you teach me to shape spells? (Learn)',
    run: (d) => {
      d.hero('DIA_RYKAR_TEACH_01', 'Can you teach me to shape spells?')
      d.npc('DIA_RYKAR_TEACH_02', 'Shape? You can barely HOLD one. And yet … a raw subject, no habits to unlearn. Take the runes apart, weigh what is inside, put them together into something no circle has a name for. That is the discipline.')
      d.npc('DIA_RYKAR_TEACH_03', 'It costs Learning Points — knowledge is bought, the price is in the ledger, the ledger is never wrong. Well? My notes are getting cold.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'rykar' }) }
  },

  // ── Flavour: a glimpse of the current (failed) experiment ──
  {
    id: 'DIA_RYKAR_WORK',
    npcId,
    nr: 3,
    permanent: true,
    text: 'What are you working on?',
    run: (d) => {
      d.hero('DIA_RYKAR_WORK_01', 'What are you working on?')
      d.npc('DIA_RYKAR_WORK_02', 'A frost bolt that heals what it hits. Third braid this week. The first one boiled. The SECOND one — (glances at the scorched dummy) — we do not speak of the second one.')
      d.npc('DIA_RYKAR_WORK_03', 'The error is in the fourth term, I am certain. Or the fifth. Come back when you can carry more mana — I will need a sturdier baseline by then.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_RYKAR_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you to your figures. (END)',
    run: (d) => d.end()
  }
]
