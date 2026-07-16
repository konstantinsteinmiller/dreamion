import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'

/**
 * DIA_THEODOR — Theodor, the guild's weapons master.
 *
 * Gruff, blunt, allergic to talk. He measures people by their grip and thinks
 * every problem is a footwork problem. Teaches strength, one-handed and
 * two-handed.
 *
 * The teaching topic is the Gothic-2 flow: the player ASKS, Theodor ANSWERS,
 * and only then does the learning menu open — the `trainer:open` emit sits in
 * `onFinished`, which fires exactly when the queued lines drain (`run` would
 * pop the panel over the still-playing subtitle).
 */

const npcId = 'theodor'

export const DIA_THEODOR: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_THEODOR_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Theodor.',
    run: (d) => {
      d.npc('DIA_THEODOR_HELLO_01', 'Hm. Another one who thinks a sword is heavy.')
      d.hero('DIA_THEODOR_HELLO_02', 'And who are you?')
      d.npc('DIA_THEODOR_HELLO_03', 'Theodor. I hit things, and I teach others to hit things properly. That is the whole of it.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_THEODOR_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something?',
    run: (d) => {
      d.hero('DIA_THEODOR_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_THEODOR_TEACH_02', 'I can. Strength first — a blade you cannot swing is a stick you cannot swing either.')
      d.npc('DIA_THEODOR_TEACH_03', 'After that, one-handed or two-handed. Pick one and stop wasting my time. What will it be?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'theodor' }) }
  },

  // ── Flavour: his opinion of the blade, and of the player ──
  {
    id: 'DIA_THEODOR_STYLE',
    npcId,
    nr: 3,
    permanent: true,
    text: 'One blade or two hands — which is better?',
    run: (d) => {
      d.hero('DIA_THEODOR_STYLE_01', 'One blade or two hands — which is better?')
      d.npc('DIA_THEODOR_STYLE_02', 'Better. Ha. A one-hander leaves you a shield and your wits. A two-hander leaves you neither, but the thing in front of you stops moving.')
      d.npc('DIA_THEODOR_STYLE_03', 'I have buried good men who swore by both. Learn the one that suits your arms, not the one that suits your mouth.')
    }
  },

  // ── Flavour/lore: where the scars came from ──
  {
    id: 'DIA_THEODOR_SCARS',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Where did you learn to fight?',
    run: (d) => {
      d.say('DIA_THEODOR_SCARS_01 // > Where did you learn to fight?')
      d.say('DIA_THEODOR_SCARS_02 // Down there. Same as you will, if you last.')
      d.say('DIA_THEODOR_SCARS_03 // I went into the dark with eleven men and came back with a limp and a lesson. The lesson was cheaper than the men.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_THEODOR_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Enough talk. (END)',
    run: (d) => d.end()
  }
]
