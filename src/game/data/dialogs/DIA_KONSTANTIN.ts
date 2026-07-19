import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'

/**
 * DIA_KONSTANTIN — Konstantin, the guild's magus.
 *
 * Aloof, unhurried, faintly amused by everyone. Speaks of mana the way a
 * scholar speaks of a river he has measured but never swum. Teaches maximum
 * mana and the magic circles.
 *
 * See DIA_THEODOR for why `trainer:open` is emitted from `onFinished`.
 */

const npcId = 'konstantin'

export const DIA_KONSTANTIN: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_KONSTANTIN_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Konstantin.',
    run: (d) => {
      d.npc('DIA_KONSTANTIN_HELLO_01', 'You have that look. The look that wants to burn something from across a room.')
      d.hero('DIA_KONSTANTIN_HELLO_02', 'You can tell by looking?')
      d.npc('DIA_KONSTANTIN_HELLO_03', 'By listening. You are very loud, and you have said nothing yet. I am Konstantin. Speak, or go.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_KONSTANTIN_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me the art. (Learn)',
    run: (d) => {
      d.hero('DIA_KONSTANTIN_TEACH_01', 'Teach me the art.')
      d.npc('DIA_KONSTANTIN_TEACH_02', '(faintly amused) Teach YOU. Very well — the vessel, which holds your mana, and the circles, which decide what you may pour from it.')
      d.npc('DIA_KONSTANTIN_TEACH_03', 'Widen the vessel or climb a circle. Knowledge has its price — I trust you brought it.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'konstantin' }) }
  },

  // ── Flavour: what a circle actually is ──
  {
    id: 'DIA_KONSTANTIN_CIRCLES',
    npcId,
    nr: 3,
    permanent: true,
    text: 'What is a circle of magic?',
    run: (d) => {
      d.hero('DIA_KONSTANTIN_CIRCLES_01', 'What is a circle of magic?')
      d.npc('DIA_KONSTANTIN_CIRCLES_02', 'A permission. Not a skill — a PERMISSION. The runes do not care how clever you think you are.')
      d.npc('DIA_KONSTANTIN_CIRCLES_03', 'Six circles. Each demands more than the last. Most men stop at three and call it wisdom. It is fatigue.')
    }
  },

  // ── Flavour/lore: the aloof warning ──
  {
    id: 'DIA_KONSTANTIN_MANA',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Where does mana come from?',
    run: (d) => {
      d.say('DIA_KONSTANTIN_MANA_01 // > Where does mana come from?')
      d.say('DIA_KONSTANTIN_MANA_02 // From beneath. The same place your monsters crawl out of. That troubles the pious. It does not trouble me.')
      d.say('DIA_KONSTANTIN_MANA_03 // Go deep enough and the air grows heavy with it. The mages who went deepest came back powerful ... and not entirely themselves.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_KONSTANTIN_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ve heard enough. (END)',
    run: (d) => d.end()
  }
]
