import type { DialogueDef } from '../../defs/DialogueDef'
import { startQuest, setQuestState, hasQuest } from '../../systems/quests'
import { grantApproval, hasApproval } from '../../systems/apprentice'
import { apprenticeAskInfos } from './apprenticeShared'

/**
 * DIA_TRADER — Bartok, the general-goods trader on the harbour market
 * (npcId `merchant-trader`, world spot in `dreamisWorld.ts`). He sells the
 * everyday stuff — provisions, ammunition, lockpicks, torches, the town's maps
 * and cooking staples (stock: `trader` in `data/merchants.ts`).
 *
 * A trader of the G2 school: no welcome, no flattery, the counter IS the
 * relationship. Dry, concrete, quick to talk margins and the state of the roads
 * — and, underneath the grumbling, a shrewd judge of whether a body can turn a
 * coin. He is one of the five craft-masters of the apprenticeship arc (see
 * `systems/apprentice.ts`): his proving is `q_apprentice_trader`, and once you
 * serve him, self-sourced goods sell at his elevated 50% rate straight in the
 * normal trade window (`systems/trade.ts` — no special payout dialogue needed).
 *
 * He replaces the generic `town-merchant` chatter this spot used to carry, so
 * this file re-provides his basic greet / trade flow as well as the proving and
 * the shared apprentice topic.
 *
 * The proving (`apr_trader_stage`: 0 = not offered, 1 = underway, 2 = done):
 * a trader lives on turning coin into more coin, so Bartok sets a trader's test
 * — bring him 250 gold you EARNED yourself. He hands it back with interest;
 * the point was never the coin, it was whether you can make it.
 */

const npcId = 'merchant-trader'
const PROVE_GOLD = 250

export const DIA_TRADER: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_TRADER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_TRADER_HELLO_01', '(not looking up) Mind the crates. What do you want?')
      d.hero('DIA_TRADER_HELLO_02', 'You are Bartok, the trader?')
      d.npc('DIA_TRADER_HELLO_03', 'The only one on this market worth the name. Provisions, picks, torches, arrows, charts of the deep — if it moves and it sells, I stock it. Money first, then we talk.')
    }
  },

  // ── Trade ──
  {
    id: 'DIA_TRADER_TRADE',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Show me your wares. (Trade)',
    run: (d) => {
      d.hero('DIA_TRADER_TRADE_01', 'Show me your wares.')
      d.npc('DIA_TRADER_TRADE_02', 'Everything laid out plain. No haggling faces, boy — the price is the price. Take your time, but don\'t breathe on the maps.')
      d.trade()
    }
  },

  // ── the PROVING offer (stage 0 → 1) ──
  {
    id: 'DIA_TRADER_PROVE',
    npcId,
    nr: 3,
    permanent: true,
    text: 'They say you take on apprentices.',
    condition: (d) => !hasApproval('trader') && d.getFlag<number>('apr_trader_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_TRADER_PROVE_01', 'They say you take on apprentices.')
      d.npc('DIA_TRADER_PROVE_02', '(snorts) Do they. Half this market would call itself a trader if you let it. Selling\'s the easy part — any fool can shout a price.')
      d.npc('DIA_TRADER_PROVE_03', 'A trader turns coin into MORE coin. That\'s the whole art. So here\'s your test: bring me 250 gold you earned with your own two hands.')
      d.hero('DIA_TRADER_PROVE_04', 'You want me to just hand you 250 gold?')
      d.npc('DIA_TRADER_PROVE_05', 'I want to SEE it in your palm, and know you made it — not begged it, not dug it out of a corpse\'s pocket. Do that, and I\'ll give it straight back, with a little on top. The coin was never the point.')
      d.choice('DIA_TRADER_PROVE_YES // Fair enough. I\'ll earn it.', (a) => {
        a.hero('DIA_TRADER_PROVE_ACCEPT', 'Fair enough. I\'ll earn it.')
        a.npc('DIA_TRADER_PROVE_ACCEPT_REPLY', 'Then go earn it. And don\'t come back light — I count fast.')
        a.setFlag('apr_trader_stage', 1)
        startQuest('q_apprentice_trader', 'quest.apprenticeTrader.name', 'quest.apprenticeTrader.e1')
      })
      d.choice('DIA_TRADER_PROVE_NO // I\'ve better uses for my coin.', (a) => {
        a.hero('DIA_TRADER_PROVE_DECLINE', 'I\'ve better uses for my coin.')
        a.npc('DIA_TRADER_PROVE_DECLINE_REPLY', '(shrugs) Then you\'ve answered your own question. Off you go.')
      })
    }
  },

  // ── still underway: he wants to see the coin ──
  {
    id: 'DIA_TRADER_PROVE_WAIT',
    npcId,
    nr: 3,
    permanent: true,
    text: 'About that 250 gold…',
    condition: (d) => d.getFlag<number>('apr_trader_stage', 0) === 1 && !d.hasItem('itmi_gold', PROVE_GOLD),
    run: (d) => {
      d.hero('DIA_TRADER_PROVE_WAIT_01', 'About that 250 gold…')
      d.npc('DIA_TRADER_PROVE_WAIT_02', 'Show me two hundred and fifty, all at once, or don\'t waste my breath. Sell something. Hunt something. That\'s the lesson.')
    }
  },

  // ── turn-in (stage 1 → 2): the coin is in his hand ──
  {
    id: 'DIA_TRADER_PROVE_DONE',
    npcId,
    nr: 3,
    text: 'Count it. 250 gold, earned.',
    condition: (d) => d.getFlag<number>('apr_trader_stage', 0) === 1 && d.hasItem('itmi_gold', PROVE_GOLD),
    run: (d) => {
      d.hero('DIA_TRADER_PROVE_DONE_01', 'Count it. 250 gold, earned.')
      d.npc('DIA_TRADER_PROVE_DONE_02', '(counts, quick) …two forty, two fifty. Even weight, no clipped coin. And you didn\'t flinch handing it over — that\'s the part most never manage.')
      d.npc('DIA_TRADER_PROVE_DONE_03', 'Here — yours back, and fifty on top for the lesson. You\'ve a trader\'s nerve, boy. I\'ll speak for you when the time comes.')
      d.hero('DIA_TRADER_PROVE_DONE_04', 'That\'s all it took?')
      d.npc('DIA_TRADER_PROVE_DONE_05', 'That\'s everything, and you\'ll spend a life learning it. Now stop grinning and let me work.')
    },
    onFinished: (d) => {
      d.takeItem('itmi_gold', PROVE_GOLD)
      d.giveItem('itmi_gold', PROVE_GOLD + 50)
      d.grantXp(250)
      d.setFlag('apr_trader_stage', 2)
      grantApproval('trader')
      if (hasQuest('q_apprentice_trader')) setQuestState('q_apprentice_trader', 'success', 'quest.apprenticeTrader.done')
    }
  },

  // ── the shared "take me on as your apprentice" topic + ongoing flavour ──
  ...apprenticeAskInfos(npcId, 'trader', 'Bartok'),

  // ── EXIT ──
  {
    id: 'DIA_TRADER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll leave you to it. (END)',
    run: (d) => d.end()
  }
]
