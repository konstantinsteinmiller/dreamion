import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'

/**
 * DIA_LEONIRAS — Leoniras, the guild's archer.
 *
 * Precise to the point of pedantry. Counts things: paces, breaths, grains of
 * draw weight. Where Theodor shouts, Leoniras corrects. Teaches dexterity, bow
 * and crossbow.
 *
 * See DIA_THEODOR for why `trainer:open` is emitted from `onFinished`.
 */

const npcId = 'leoniras'

export const DIA_LEONIRAS: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_LEONIRAS_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Leoniras.',
    run: (d) => {
      d.npc('DIA_LEONIRAS_HELLO_01', 'Stop. Half a pace left. NOW you\'re out of my line.')
      d.hero('DIA_LEONIRAS_HELLO_02', 'You shoot indoors?')
      d.npc('DIA_LEONIRAS_HELLO_03', 'I shoot wherever no fool stands in front of the target. Today you were the fool. Leoniras.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_LEONIRAS_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me to shoot. (Learn)',
    run: (d) => {
      d.hero('DIA_LEONIRAS_TEACH_01', 'Teach me to shoot.')
      d.npc('DIA_LEONIRAS_TEACH_02', 'With THOSE hands? Fingers first, then bow, then crossbow. In that order, or not at all.')
      d.npc('DIA_LEONIRAS_TEACH_03', 'The bow wants patience. The crossbow wants gold. You\'ll pay either way. Well?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'leoniras' }) }
  },

  // ── Flavour: the archer's creed ──
  {
    id: 'DIA_LEONIRAS_AIM',
    npcId,
    nr: 3,
    permanent: true,
    text: 'What makes a good shot?',
    run: (d) => {
      d.hero('DIA_LEONIRAS_AIM_01', 'What makes a good shot?')
      d.npc('DIA_LEONIRAS_AIM_02', 'Breath. Everyone thinks it\'s the eye. The eye only watches. The BREATH decides.')
      d.npc('DIA_LEONIRAS_AIM_03', 'Draw, breathe out, loose between two heartbeats. Ten thousand times. Then come back and ask again.')
    }
  },

  // ── Flavour/lore: what the dark does to archery ──
  {
    id: 'DIA_LEONIRAS_DARK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Is a bow any use down in the dungeon?',
    run: (d) => {
      d.say('DIA_LEONIRAS_DARK_01 // > Is a bow any use down in the dungeon?')
      d.say('DIA_LEONIRAS_DARK_02 // One shot per corridor. Make it count, then have something sharp ready for the rest.')
      d.say('DIA_LEONIRAS_DARK_03 // And take more arrows than you think you need. I watched a man count his last three. He counted very slowly ...')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_LEONIRAS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you to it. (END)',
    run: (d) => d.end()
  }
]
