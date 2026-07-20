import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { startQuest, setQuestState, hasQuest } from '../../systems/quests'
import { grantApproval, hasApproval, isApprenticeOf } from '../../systems/apprentice'
import { apprenticeAskInfos } from './apprenticeShared'

/**
 * DIA_ISOLDE — Isolde, the goldsmith on the rich terrace (npcId `fine-trader`,
 * world spot in `dreamisWorld.ts`). Both a MERCHANT — her own jewellery stock
 * (`isolde` in `data/merchants.ts`: gold ore and oddments, NOT gems, which no
 * one can simply buy) — and a TRAINER, but a jealous one: she teaches her two
 * masterwork recipes to NO ONE but her committed apprentice.
 *
 * A connoisseur of fine things with the clipped hauteur of the terrace: she
 * prices a man at a glance the way she prices a stone, and finds most of them
 * wanting. No warmth is given a stranger — but a good eye earns a grudging
 * respect from her, and that is the game of the apprenticeship arc
 * (`systems/apprentice.ts`). Her proving is `q_apprentice_jeweler`; once you
 * serve her, self-sourced goods sell at her elevated 40% straight in the normal
 * trade window (`systems/trade.ts`).
 *
 * She replaces the generic `town-merchant` chatter this spot used to carry.
 * Her trainer is keyed `jeweler` (the MasterId, not her npcId) so the panel's
 * `isApprenticeOf` gate resolves — she emits `trainer:open { id: 'jeweler' }`.
 *
 * The proving (`apr_jeweler_stage`: 0 = not offered, 1 = underway, 2 = done):
 * a goldsmith is nothing without an eye for material, so she asks the player to
 * bring her three good measures of gold ore — raw, unrefined, so she can judge
 * whether he can tell metal from mud.
 */

const npcId = 'fine-trader'
const PROVE_ORE = 3

export const DIA_ISOLDE: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_ISOLDE_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_ISOLDE_HELLO_01', '(glances up, unimpressed) Gloves off before you touch anything. Well? You don\'t look like a buyer.')
      d.hero('DIA_ISOLDE_HELLO_02', 'You are the goldsmith?')
      d.npc('DIA_ISOLDE_HELLO_03', 'Isolde. I work gold and set stones, and I do it better than anyone this side of the castle. Fine work, fine prices. If that frightens your purse, the market\'s downhill.')
    }
  },

  // ── Trade ──
  {
    id: 'DIA_ISOLDE_TRADE',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Show me your wares. (Trade)',
    run: (d) => {
      d.hero('DIA_ISOLDE_TRADE_01', 'Show me your wares.')
      d.npc('DIA_ISOLDE_TRADE_02', 'Gold ore by weight, and a few oddments. The finished pieces are spoken for — I sell material to those who can work it, and buy back what\'s worth buying. Bring me a gem and we\'ll both smile.')
      d.trade()
    }
  },

  // ── the teaching topic — jealously gated: her craft is her apprentice's alone ──
  {
    id: 'DIA_ISOLDE_TEACH',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Teach me the goldsmith\'s craft. (Learn)',
    run: (d) => {
      d.hero('DIA_ISOLDE_TEACH_01', 'Teach me the goldsmith\'s craft.')
      if (isApprenticeOf('jeweler')) {
        d.npc('DIA_ISOLDE_TEACH_MINE_01', 'You\'re mine now, so — yes. There are two pieces I\'ve shown no living soul: the Solitaire, and the Heart of the Deep. Bench-work beyond anything you\'ve tried.')
        d.npc('DIA_ISOLDE_TEACH_MINE_02', 'They cost dear to learn, and dearer to make. Attend, and don\'t make me say it twice.')
      } else {
        d.npc('DIA_ISOLDE_TEACH_NO_01', 'Teach YOU? I teach my apprentice, and I have none. My best work I hand to one pair of hands only — never a stranger\'s.')
        d.npc('DIA_ISOLDE_TEACH_NO_02', 'Prove you\'ve an eye worth training. Then ask me again — properly.')
      }
    },
    onFinished: () => { if (isApprenticeOf('jeweler')) gameEvents.emit('trainer:open', { id: 'jeweler' }) }
  },

  // ── the PROVING offer (stage 0 → 1) ──
  {
    id: 'DIA_ISOLDE_PROVE',
    npcId,
    nr: 4,
    permanent: true,
    text: 'What would it take to prove myself to you?',
    condition: (d) => !hasApproval('jeweler') && d.getFlag<number>('apr_jeweler_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_ISOLDE_PROVE_01', 'What would it take to prove myself to you?')
      d.npc('DIA_ISOLDE_PROVE_02', 'An eye. It\'s the whole trade — a goldsmith who can\'t tell true metal from fool\'s dross beggars himself in a season.')
      d.npc('DIA_ISOLDE_PROVE_03', 'So: bring me three good measures of gold ore. Raw, unwashed, straight from the rock. I want to see whether YOU can tell the gold from the mud, not whether some assayer did it for you.')
      d.choice('DIA_ISOLDE_PROVE_YES // Three measures of gold ore. You\'ll have them.', (a) => {
        a.hero('DIA_ISOLDE_PROVE_ACCEPT', 'Three measures of gold ore. You\'ll have them.')
        a.npc('DIA_ISOLDE_PROVE_ACCEPT_REPLY', 'Good ore, mind. Bring me pyrite and we\'re finished before we\'ve begun.')
        a.setFlag('apr_jeweler_stage', 1)
        startQuest('q_apprentice_jeweler', 'quest.apprenticeJeweler.name', 'quest.apprenticeJeweler.e1')
      })
      d.choice('DIA_ISOLDE_PROVE_NO // Another time.', (a) => {
        a.hero('DIA_ISOLDE_PROVE_DECLINE', 'Another time.')
        a.npc('DIA_ISOLDE_PROVE_DECLINE_REPLY', 'As you like. The rock isn\'t going anywhere, and neither am I.')
      })
    }
  },

  // ── still underway ──
  {
    id: 'DIA_ISOLDE_PROVE_WAIT',
    npcId,
    nr: 4,
    permanent: true,
    text: 'About your gold ore…',
    condition: (d) => d.getFlag<number>('apr_jeweler_stage', 0) === 1 && !d.hasItem('itmi_goldOre', PROVE_ORE),
    run: (d) => {
      d.hero('DIA_ISOLDE_PROVE_WAIT_01', 'About your gold ore…')
      d.npc('DIA_ISOLDE_PROVE_WAIT_02', 'Three measures. You\'ll find it in the deep, or from anyone who swings a pick. Come back when your hands are full, not before.')
    }
  },

  // ── turn-in (stage 1 → 2) ──
  {
    id: 'DIA_ISOLDE_PROVE_DONE',
    npcId,
    nr: 4,
    text: 'Three measures of gold ore, as asked.',
    condition: (d) => d.getFlag<number>('apr_jeweler_stage', 0) === 1 && d.hasItem('itmi_goldOre', PROVE_ORE),
    run: (d) => {
      d.hero('DIA_ISOLDE_PROVE_DONE_01', 'Three measures of gold ore, as asked.')
      d.npc('DIA_ISOLDE_PROVE_DONE_02', '(turns a piece to the light) …Hm. Not a fleck of pyrite in it. Heavy, clean, well-chosen. You didn\'t just grab the shiniest lump — you WEIGHED them.')
      d.npc('DIA_ISOLDE_PROVE_DONE_03', 'That\'s an eye, and an eye can be taught the rest. Keep the ore — you earned the knowing of it. I\'ll speak for you when the day comes.')
      d.hero('DIA_ISOLDE_PROVE_DONE_04', 'High praise, from you.')
      d.npc('DIA_ISOLDE_PROVE_DONE_05', 'Don\'t let it swell your head. It\'s a long road from a good eye to good hands.')
    },
    onFinished: (d) => {
      d.grantXp(250)
      d.giveItem('itmi_gold', 100)
      d.setFlag('apr_jeweler_stage', 2)
      grantApproval('jeweler')
      if (hasQuest('q_apprentice_jeweler')) setQuestState('q_apprentice_jeweler', 'success', 'quest.apprenticeJeweler.done')
    }
  },

  // ── the shared "take me on as your apprentice" topic + ongoing flavour ──
  ...apprenticeAskInfos(npcId, 'jeweler', 'Isolde'),

  // ── EXIT ──
  {
    id: 'DIA_ISOLDE_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll let you work. (END)',
    run: (d) => d.end()
  }
]
