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
      d.npc('DIA_LEONIRAS_HELLO_01', 'Stand there. No — half a pace left. Thank you. Now you are out of my line.')
      d.hero('DIA_LEONIRAS_HELLO_02', 'You loose arrows indoors?')
      d.npc('DIA_LEONIRAS_HELLO_03', 'I loose arrows wherever there is a target and no fool standing in front of it. I am Leoniras.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_LEONIRAS_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something?',
    run: (d) => {
      d.hero('DIA_LEONIRAS_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_LEONIRAS_TEACH_02', 'I teach three things, and in this order: the hand, the bow, the crossbow. Quick fingers first — everything else is built on them.')
      d.npc('DIA_LEONIRAS_TEACH_03', 'The bow rewards patience. The crossbow forgives none but rewards the impatient. Which shall it be?')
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
      d.npc('DIA_LEONIRAS_AIM_02', 'Breath. Everyone thinks it is the eye. The eye only reports. The breath decides.')
      d.npc('DIA_LEONIRAS_AIM_03', 'Draw. Half a breath out. Hold. Loose between two heartbeats. Do that ten thousand times and you will not need to think about it — which is the entire point.')
    }
  },

  // ── Flavour/lore: what the dark does to archery ──
  {
    id: 'DIA_LEONIRAS_DARK',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Does a bow serve down in the dungeon?',
    run: (d) => {
      d.say('DIA_LEONIRAS_DARK_01 // > Does a bow serve down in the dungeon?')
      d.say('DIA_LEONIRAS_DARK_02 // It serves for exactly one shot per corridor. Make it count, then have something sharp for what is left.')
      d.say('DIA_LEONIRAS_DARK_03 // And carry more arrows than you think you need. I have watched a man count his last three. He counted quite slowly.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_LEONIRAS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I will let you shoot. (END)',
    run: (d) => d.end()
  }
]
