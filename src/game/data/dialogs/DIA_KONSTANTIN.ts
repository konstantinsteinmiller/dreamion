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
      d.npc('DIA_KONSTANTIN_HELLO_01', 'Ah. You have that look — the one that wants to set something on fire from across a room.')
      d.hero('DIA_KONSTANTIN_HELLO_02', 'You can tell that by looking?')
      d.npc('DIA_KONSTANTIN_HELLO_03', 'I can tell it by listening. You are very loud, and you have not said anything yet. I am Konstantin.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_KONSTANTIN_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something?',
    run: (d) => {
      d.hero('DIA_KONSTANTIN_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_KONSTANTIN_TEACH_02', 'I teach the two halves of the art. The vessel — how much mana you may hold before it spills — and the circles, which decide what you are permitted to pour out of it.')
      d.npc('DIA_KONSTANTIN_TEACH_03', 'Widen the vessel or climb a circle. Both, in time, if you live that long. What would you learn?')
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
      d.hero('DIA_KONSTANTIN_CIRCLES_01', 'What is a circle of magic, exactly?')
      d.npc('DIA_KONSTANTIN_CIRCLES_02', 'A permission. Not a skill — a permission. The runes do not care how clever you are; they care whether you have been made ready to hold them.')
      d.npc('DIA_KONSTANTIN_CIRCLES_03', 'Six circles. Each one asks more of you than the last, and gives more than you asked. Most stop at three and call it wisdom. It is not wisdom. It is fatigue.')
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
      d.say('DIA_KONSTANTIN_MANA_02 // From beneath. The same place your monsters come from. That troubles the pious rather more than it troubles me.')
      d.say('DIA_KONSTANTIN_MANA_03 // Go deep enough and the air itself grows heavy with it. The mages who went deepest came back very powerful, and not entirely themselves.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_KONSTANTIN_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I will leave you to your studies. (END)',
    run: (d) => d.end()
  }
]
