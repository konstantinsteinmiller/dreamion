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
      d.npc('DIA_ALCHEMIST_HELLO_01', 'Hands off the bench — some of that is still working. What do you want?')
      d.hero('DIA_ALCHEMIST_HELLO_02', 'You are the alchemist?')
      d.npc('DIA_ALCHEMIST_HELLO_03', 'Vera. I distil what the herb women only dream of. Flasks, potions, elixirs that change a man for good — IF you can pay. Can you?')
    }
  },

  // ── The teaching topic — the user's flow, in her voice ──
  {
    id: 'DIA_ALCHEMIST_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'What can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_TEACH_01', 'What can you teach me?')
      d.npc('DIA_ALCHEMIST_TEACH_02', 'Teach YOU? Any farmhand can bruise a herb into a healing draught. Everything after that is craft — mine.')
      d.npc('DIA_ALCHEMIST_TEACH_03', 'Mana in a flask, a strong healing brew, and — if you last that long — the permanent elixirs. Strength, dexterity, life, mana.')
      d.npc('DIA_ALCHEMIST_TEACH_04', 'Every recipe costs Learning Points, and you brew it yourself at the alchemy bench. I do not repeat myself. So — what will it be?')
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
    text: 'Show me your wares. (Trade)',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_TRADE_01', 'Show me your wares.')
      d.npc('DIA_ALCHEMIST_TRADE_02', 'Flasks, a few finished potions, what plants I have not yet reduced. The flask price STANDS — nobody else in this town blows them true.')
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
      d.npc('DIA_ALCHEMIST_ELIXIRS_02', 'A potion you drink ONCE. It does not wear off — it remakes you. Stronger arms, quicker hands, more life, deeper mana.')
      d.npc('DIA_ALCHEMIST_ELIXIRS_03', 'The catch is the King\'s Sorrel. Worthless to eat, grows only in the deep dark — one plant, one elixir. That is why they are dear, and why I do not waste them on just anyone.')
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
      d.say('DIA_ALCHEMIST_FLASKS_02 // (dry) Because a brew is only as good as the glass that holds it, and a cracked flask spoils a day\'s work. I would rather sell you a good one than smell your failures.')
      d.say('DIA_ALCHEMIST_FLASKS_03 // You bring the plants, you pay for the glass, we both keep our fingers. That is the whole arrangement.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_ALCHEMIST_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll let you work. (END)',
    run: (d) => d.end()
  }
]
