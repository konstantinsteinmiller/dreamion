import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { playerStats } from '../../stats'
import { trophyTeachInfos } from './trophyTeachShared'

/**
 * DIA_TROPHER — Tropher, the Adventurers' Guild trophy master.
 *
 * A weathered old poacher-turned-instructor who "cuts the worth out of dead
 * things". Teaches every trophy-taking skill (the Armourer teaches them too) and
 * — for the right coin and nerve — the two quiet trades: lockpicking and
 * pickpocket. Blunt, transactional, faintly shady; per the g2-speech-model he
 * sizes up your hands before he wastes breath on you.
 *
 * The trophy how-to lines live in `trophyTeachShared` (shared with the Armourer,
 * one-time via `taught_<skill>` flags). The lockpicking/pickpocket how-tos are
 * his alone. All the LEARN infos are `important` + gated, so they AUTO-RUN the
 * instant the skill is bought and WorldScene re-opens him (see DIA_HAYNOLD /
 * DIA_THEODOR for the `trainer:open` / re-open pattern).
 */

const npcId = 'tropher'

export const DIA_TROPHER: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_TROPHER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Tropher.',
    run: (d) => {
      d.npc('DIA_TROPHER_HELLO_01', '(takes one look at your hands) Soft. You\'ve never taken a trophy in your life, have you. Well — everyone starts somewhere.')
      d.hero('DIA_TROPHER_HELLO_02', 'You are Tropher?')
      d.npc('DIA_TROPHER_HELLO_03', 'Tropher. I cut the worth out of dead things — teeth, horn, hide, the lot. And a few... quieter trades, if your nerve is up to it.')
    }
  },

  // ── The teaching topic → opens the trainer menu (Gothic-2 flow) ──
  {
    id: 'DIA_TROPHER_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me your trade. (Learn)',
    run: (d) => {
      d.hero('DIA_TROPHER_TEACH_01', 'Teach me your trade.')
      d.npc('DIA_TROPHER_TEACH_02', 'Every part of a carcass is coin to the man who knows the cut. Teeth, claws, fur, hide, horn, the heart-stone, even the venom — each its own skill, each its own knack.')
      d.npc('DIA_TROPHER_TEACH_03', 'And if you\'ve the stomach: locks, and other men\'s pockets. Pick what you\'ll pay for. I\'ll tell you the trick of it once the coin\'s in my hand.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'tropher' }) }
  },

  // ── Flavour: where the coin is ──
  {
    id: 'DIA_TROPHER_MONEY',
    npcId,
    nr: 3,
    permanent: true,
    text: 'What\'s the money in trophies?',
    run: (d) => {
      d.hero('DIA_TROPHER_MONEY_01', 'What\'s the money in trophies?')
      d.npc('DIA_TROPHER_MONEY_02', 'Steady coin, is what. The deep is full of things nobody wants to fight and everybody wants to buy a piece of. Kill it, cut it clean, sell it in town. A trapper never starves.')
      d.npc('DIA_TROPHER_MONEY_03', 'The trick is the CUT — ruin the trophy and you\'ve carried a corpse up all those stairs for nothing. That\'s what I sell you: the knowing.')
    }
  },

  // ── the 8 trophy-skill teach infos (auto-run on purchase; shared how-tos) ──
  ...trophyTeachInfos('tropher'),

  // ── LOCKPICKING how-to (auto-runs on purchase) ──
  {
    id: 'DIA_TROPHER_LEARN_LOCKPICKING',
    npcId,
    nr: 98,
    important: true,
    permanent: true,
    text: '…',
    condition: (d) => playerStats.value.skills.lockpicking >= 1 && !d.getFlag('taught_lockpicking', false),
    run: (d) => {
      d.npc('DIA_LEARN_LOCKPICKING', 'A lock is just tumblers waiting to be told a story. Feel each pin catch, turn WITH the resistance — never against it. Force it and you snap your pick, and the pick is the cheap part. Slow hands open more doors than strong ones.')
      d.setFlag('taught_lockpicking', true)
      d.end()
    }
  },

  // ── PICKPOCKET how-to (auto-runs on purchase) ──
  {
    id: 'DIA_TROPHER_LEARN_PICKPOCKET',
    npcId,
    nr: 99,
    important: true,
    permanent: true,
    text: '…',
    condition: (d) => playerStats.value.skills.pickpocket >= 1 && !d.getFlag('taught_pickpocket', false),
    run: (d) => {
      d.npc('DIA_LEARN_PICKPOCKET_01', 'Lifting a purse is nerve, not speed. Keep his eye on your face and your hand light, and take only what a glance won\'t miss.')
      d.npc('DIA_LEARN_PICKPOCKET_02', 'Read the mark first — a sharp one feels your fingers before you feel his gold. Get caught and the whole street draws steel on you. So pick the dull, the drunk, and the slow.')
      d.setFlag('taught_pickpocket', true)
      d.end()
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_TROPHER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Later. (END)',
    run: (d) => d.end()
  }
]
