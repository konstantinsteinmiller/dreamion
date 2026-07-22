import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { grantApproval, hasApproval } from '../../systems/apprentice'
import { startQuest, setQuestState, hasQuest, questState } from '../../systems/quests'
import { knowsRecipe, learnRecipe } from '../../systems/cookbook'
import { gt } from '../../../i18n'
import { apprenticeAskInfos } from './apprenticeShared'

/** Vera's proving quest: she tests whether the player truly knows their herbs
 *  by asking for a clean-picked measure of both a healing and a mana herb. */
const PROVE_HEAL = 'itfo_healHerb'
const PROVE_MANA = 'itfo_manaHerb'
const PROVE_N = 5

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

  // ── The free basics: she hands over both essence recipes with open disdain —
  //    they are beneath charging for. One-shot; gone once told. ──
  {
    id: 'DIA_ALCHEMIST_BASICS',
    npcId,
    nr: 2,
    text: 'Show me the basics of alchemy.',
    condition: () => !knowsRecipe('brewHealing') || !knowsRecipe('brewMana'),
    run: (d) => {
      d.hero('DIA_ALCHEMIST_BASICS_01', 'Show me the basics of alchemy.')
      d.npc('DIA_ALCHEMIST_BASICS_02', '(waves at the bench) The basics are free — charging for them would be beneath me. Two clean herbs, one flask, steady heat. Essence of healing.')
      d.npc('DIA_ALCHEMIST_BASICS_03', 'Mana nettle instead, same flask, same patience. Essence of mana. Any farmhand manages it by the third try.')
      d.npc('DIA_ALCHEMIST_BASICS_04', 'There. Now you know what every herb woman on this coast knows. The CRAFT begins where the free lessons end.')
    },
    onFinished: () => {
      learnRecipe('brewHealing')
      learnRecipe('brewMana')
      gameEvents.emit('toast', { text: gt('dream.craft.learnedRecipe', { recipe: gt('dream.craft.brewHealing') }) })
      gameEvents.emit('toast', { text: gt('dream.craft.learnedRecipe', { recipe: gt('dream.craft.brewMana') }) })
    }
  },

  // ── The teaching topic — the user's flow, in her voice ──
  {
    id: 'DIA_ALCHEMIST_TEACH',
    npcId,
    nr: 3,
    permanent: true,
    text: 'What can you teach me? (Learn)',
    run: (d) => {
      d.hero('DIA_ALCHEMIST_TEACH_01', 'What can you teach me?')
      d.npc('DIA_ALCHEMIST_TEACH_02', 'Teach YOU? Any farmhand can bruise a herb into a healing draught. Everything after that is craft — mine.')
      d.npc('DIA_ALCHEMIST_TEACH_03', 'Extracts that double an essence, the big field flasks, draughts for battle — and if you last that long, the permanent elixirs. Strength, dexterity, life, mana.')
      d.npc('DIA_ALCHEMIST_TEACH_04', 'Every recipe costs Learning Points, and you brew it yourself at the alchemy bench. I do not repeat myself. So — what will it be?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'alchemist' }) }
  },

  // ── Trade — she still sells flasks, plants and elixirs (C_INFO.trade) ──
  {
    id: 'DIA_ALCHEMIST_TRADE',
    npcId,
    nr: 4,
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
    nr: 5,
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
    nr: 6,
    permanent: true,
    text: 'Why do you sell the flasks?',
    run: (d) => {
      d.say('DIA_ALCHEMIST_FLASKS_01 // > Why sell the flasks at all? You could brew everything yourself.')
      d.say('DIA_ALCHEMIST_FLASKS_02 // (dry) Because a brew is only as good as the glass that holds it, and a cracked flask spoils a day\'s work. I would rather sell you a good one than smell your failures.')
      d.say('DIA_ALCHEMIST_FLASKS_03 // You bring the plants, you pay for the glass, we both keep our fingers. That is the whole arrangement.')
    }
  },

  // ── APPRENTICE PROVING: the offer (before she has vouched, quest not open) ──
  {
    id: 'DIA_ALCHEMIST_PROVE',
    npcId,
    nr: 7,
    permanent: true,
    text: 'I want to earn my place at your bench.',
    condition: () => !hasApproval('alchemist') && !hasQuest('q_apprentice_alchemist'),
    run: (d) => {
      d.hero('DIA_ALCHEMIST_PROVE_01', 'I want to earn my place at your bench.')
      d.npc('DIA_ALCHEMIST_PROVE_02', '(looks up) Do you now. Half the fools who say that cannot tell a healing herb from a weed that would kill them.')
      d.npc('DIA_ALCHEMIST_PROVE_03', 'So show me your eye, not your tongue. Bring me FIVE healing herbs and FIVE fire herbs — picked clean, no bruised leaves, no wilt.')
      d.npc('DIA_ALCHEMIST_PROVE_04', 'Any oaf can pull a fistful of green. I want to see you knew which green to pull. Do that, and we will talk properly.')
      d.choice('DIA_ALCHEMIST_PROVE_YES // I know my herbs. You\'ll have them.', (a) => {
        a.hero('DIA_ALCHEMIST_PROVE_ACCEPT', 'I know my herbs. You\'ll have them.')
        a.npc('DIA_ALCHEMIST_PROVE_ACCEPT_REPLY', 'We shall see. Bring them to this bench — I\'ll know a bruised leaf the moment I touch it.')
        startQuest('q_apprentice_alchemist', 'quest.apprenticeAlchemist.name', 'quest.apprenticeAlchemist.e1')
      })
      d.choice('DIA_ALCHEMIST_PROVE_NO // Later.', (a) => {
        a.hero('DIA_ALCHEMIST_PROVE_DECLINE', 'Later.')
        a.npc('DIA_ALCHEMIST_PROVE_DECLINE_REPLY', 'The herbs will keep, and so will I. Come back when your basket is full.')
      })
    }
  },

  // ── PROVING in progress: she nudges you until the herbs are in hand ──
  {
    id: 'DIA_ALCHEMIST_PROVE_WAIT',
    npcId,
    nr: 7,
    permanent: true,
    text: 'About your herbs…',
    condition: (d) =>
      questState('q_apprentice_alchemist') === 'running' &&
      !(d.hasItem(PROVE_HEAL, PROVE_N) && d.hasItem(PROVE_MANA, PROVE_N)),
    run: (d) => {
      d.hero('DIA_ALCHEMIST_PROVE_WAIT_01', 'About your herbs…')
      d.npc('DIA_ALCHEMIST_PROVE_WAIT_02', 'Five healing, five fire. Clean. When your basket holds all ten and not before — do not waste my afternoon with half a handful.')
    }
  },

  // ── PROVING turn-in: the herbs are in hand → her approval ──
  {
    id: 'DIA_ALCHEMIST_PROVE_DONE',
    npcId,
    nr: 7,
    text: 'Here — five healing herbs, five fire herbs.',
    condition: (d) =>
      questState('q_apprentice_alchemist') === 'running' &&
      d.hasItem(PROVE_HEAL, PROVE_N) && d.hasItem(PROVE_MANA, PROVE_N),
    run: (d) => {
      d.hero('DIA_ALCHEMIST_PROVE_DONE_01', 'Here — five healing herbs, five fire herbs. Picked clean.')
      d.npc('DIA_ALCHEMIST_PROVE_DONE_02', '(turns each leaf over slowly) … Cut at the stem, not torn. No rot, no grubs. And you took the fire herb before it flowered — good, it is worthless after.')
      d.npc('DIA_ALCHEMIST_PROVE_DONE_03', 'Hm. You DO have an eye. That is rarer than a steady hand, and it cannot be taught — only proven. It is proven.')
      d.npc('DIA_ALCHEMIST_PROVE_DONE_04', 'I will speak for you. Whatever you are chasing with these masters — my word is in it now. Do not make me regret it.')
    },
    onFinished: (d) => {
      d.takeItem(PROVE_HEAL, PROVE_N)
      d.takeItem(PROVE_MANA, PROVE_N)
      d.grantXp(150)
      grantApproval('alchemist')
      setQuestState('q_apprentice_alchemist', 'success', 'quest.apprenticeAlchemist.done')
    }
  },

  // ── the shared "take me on as your apprentice" topic (ask / tally / commit) ──
  ...apprenticeAskInfos('alchemist', 'alchemist', 'Alchemist Vera'),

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
