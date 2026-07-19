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
      d.npc('DIA_THEODOR_HELLO_01', '(looks you up and down) What do you want? You hold a sword like a broom.')
      d.hero('DIA_THEODOR_HELLO_02', 'And you are?')
      d.npc('DIA_THEODOR_HELLO_03', 'Theodor. I make fighters out of men. Out of YOU — we\'ll see.')
    }
  },

  // ── The teaching topic ──
  {
    id: 'DIA_THEODOR_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me to fight. (Learn)',
    run: (d) => {
      d.hero('DIA_THEODOR_TEACH_01', 'Teach me to fight.')
      d.npc('DIA_THEODOR_TEACH_02', 'Why should I waste my time on you? Because you PAY for it, that\'s why. Strength first — you can\'t swing what you can\'t lift.')
      d.npc('DIA_THEODOR_TEACH_03', 'Then one hand or two. Pick one. I don\'t stand here for my health.')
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
    text: 'One-hander or two-hander — which is better?',
    run: (d) => {
      d.hero('DIA_THEODOR_STYLE_01', 'One-hander or two-hander — which is better?')
      d.npc('DIA_THEODOR_STYLE_02', '(snorts) Better. One hand leaves you a shield. Two hands leave you a corpse in front of you.')
      d.npc('DIA_THEODOR_STYLE_03', 'I\'ve buried men who swore by both. Take the one that fits your arms, not your big mouth.')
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
      d.say('DIA_THEODOR_SCARS_02 // Down there. Where else? You\'ll learn the same way — if you last a week.')
      d.say('DIA_THEODOR_SCARS_03 // Went into the dark with eleven men. Came back with a limp. The limp was the cheap part.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_THEODOR_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'m off. (END)',
    run: (d) => d.end()
  }
]
