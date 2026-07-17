import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'

/**
 * DIA_ALCHEMIST — Alchemist Vera, in the Artisans' district next to the smithy.
 *
 * She is both a MERCHANT (the only source of flasks, plus plants and elixirs —
 * see merchants.ts) and a TRAINER: she teaches every brew beyond the free
 * starter healing potion, for Learning Points. The teaching flow mirrors the
 * armourer: a "What can you teach me?" topic answers in her voice and then, in
 * `onFinished`, emits `trainer:open` so `TrainerPanel` opens AFTER the line
 * plays (never from `run` — see DIA_THEODOR / DIA_ARMORER for why).
 *
 * A precise, slightly impatient woman who measures everything and trusts no one
 * with her flasks. The trainer table of what she teaches lives in
 * `data/trainers.ts` (`alchemist`); the recipes she unlocks live in
 * `data/recipes/alchemy.ts`.
 *
 * She deliberately never states her own name — the world spot's display name
 * ("Alchemist Vera") is set in `dreamisWorld.ts` and these lines must agree.
 */

const npcId = 'alchemist'

export const DIA_ALCHEMIST: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_ALCHEMIST_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_ALCHEMIST_HELLO_01', 'Careful — mind the bench, some of that is still working. What do you need?')
      d.hero('DIA_ALCHEMIST_HELLO_02', 'You are the alchemist?')
      d.npc('DIA_ALCHEMIST_HELLO_03', 'Vera. I distil what the herb women only dream about. Flasks, potions, and elixirs that change a person for good — if they can pay and can listen.')
    }
  },

  // ── The teaching topic — the user's flow, in her voice ──
  {
    id: 'DIA_ALCHEMIST_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'What can you teach me?',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_TEACH_01', 'What can you teach me?')
      d.npc('DIA_ALCHEMIST_TEACH_02', 'Yes, of course — I am a teacher of alchemy. Anyone can bruise a herb into a healing draught; the real craft is everything after that.')
      d.npc('DIA_ALCHEMIST_TEACH_03', 'I will show you how to draw mana into a flask, how to brew a strong healing potion, and — when you are ready — how to distil the permanent elixirs of strength, dexterity, life and mana.')
      d.npc('DIA_ALCHEMIST_TEACH_04', 'Each recipe I teach for Learning Points, and you brew it yourself at the alchemy bench. So — what would you like to learn?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'alchemist' }) }
  },

  // ── Trade — she still sells flasks, plants and elixirs (C_INFO.trade) ──
  {
    id: 'DIA_ALCHEMIST_TRADE',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Show me your wares.',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_TRADE_01', 'Show me your wares.')
      d.npc('DIA_ALCHEMIST_TRADE_02', 'Empty flasks, a few finished potions, and what plants I have not yet reduced. Do not haggle over the flasks — I am the only one in town who blows them true.')
      d.trade()
    }
  },

  // ── Flavour: what an elixir actually does ──
  {
    id: 'DIA_ALCHEMIST_ELIXIRS',
    npcId,
    nr: 4,
    permanent: true,
    text: 'What is a permanent elixir?',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_ELIXIRS_01', 'What is a permanent elixir?')
      d.npc('DIA_ALCHEMIST_ELIXIRS_02', 'A potion you only ever need to drink once. It does not wear off — it remakes you. Stronger arms, a quicker hand, more life in the chest, deeper wells of mana.')
      d.npc('DIA_ALCHEMIST_ELIXIRS_03', 'The catch is the King\'s Sorrel. Worthless to eat, and it only grows in the deep dark. One plant, one elixir. That is why they are dear, and why I do not waste them.')
    }
  },

  // ── Flavour: the flasks ──
  {
    id: 'DIA_ALCHEMIST_FLASKS',
    npcId,
    nr: 5,
    permanent: true,
    text: 'Why do you sell the flasks?',
    run: (d) => {
      d.say('DIA_ALCHEMIST_FLASKS_01 // > Why sell the flasks at all? You could brew everything yourself.')
      d.say('DIA_ALCHEMIST_FLASKS_02 // Because a brew is only as good as what holds it, and a cracked flask spoils a day\'s work. I would rather sell you a good one than smell your failures.')
      d.say('DIA_ALCHEMIST_FLASKS_03 // Bring me the plants, I will sell you the glass, and we both keep our fingers. Fair trade.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_ALCHEMIST_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I will let you work. (END)',
    run: (d) => d.end()
  }
]
