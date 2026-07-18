import type { DialogueDef } from '../../defs/DialogueDef'
import { startQuest, addQuestEntry, setQuestState } from '../../systems/quests'

/**
 * DIA_QUEEN — Queen Ysolde, at the castle gate beside the King. Silk over
 * steel: perfect courtesy, precise irony, and a ledger of favours where the
 * King keeps a ledger of weights. She notices everything — mud, manners,
 * and exactly what a favour costs.
 *
 * THE QUEEN'S FAVOUR (`q_queensFavour`) — a social/procurement chain through
 * the town's own economy, sequential via `qf_stage` (0..4):
 *
 *   1. THE CROWN'S FLOWER — one King's Sorrel. Alchemist Vera keeps a single
 *      stem under glass (500g); the dungeon's depths grow more, for the brave
 *      or the broke. The Queen settles the account at 550 — the crown pays
 *      its debts with interest.
 *   2. THE ALMS SHELF — three Essences of Healing for the poorhouse by the
 *      harbour (Bartok and Vera both stock them).
 *   3. A CLOAK FOR WINTER — one bear's fell. Bears keep them; the Armoury
 *      teaches the skinning that takes them; the furrier will not sell his.
 *   4. Her keepsake: the amulet from her own throat, plus coin and standing.
 *
 * Voice-over: `public/speech/<locale>/queen/<LINE_ID>.ogg`. German parallel
 * script: `DIA_QUEEN.de.ts`.
 */

const npcId = 'queen'

export const DIA_QUEEN: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_QUEEN_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Your Grace.',
    run: (d) => {
      d.npc('DIA_QUEEN_HELLO_01', 'And here is the adventurer everyone is being so loud about. You track the Mire across my cobbles, dear. It rather suits you.')
      d.hero('DIA_QUEEN_HELLO_02', 'Your Grace. I would have dressed for court, had I known the court moved uphill.')
      d.npc('DIA_QUEEN_HELLO_03', 'The court moves where I stand; do keep up. My husband collects proofs and my daughter collects bruises — I collect USEFUL people. We shall see which collection you join.')
    }
  },

  // ── PERMANENT topic: the queen's view of Dreamis ──
  {
    id: 'DIA_QUEEN_ABOUT',
    npcId,
    nr: 2,
    permanent: true,
    text: 'How does Dreamis suit a queen?',
    run: (d) => {
      d.hero('DIA_QUEEN_ABOUT_01', 'How does Dreamis suit a queen?')
      d.npc('DIA_QUEEN_ABOUT_02', 'Splendidly. A harbour that gossips, a guild that brags, a dungeon that keeps everyone humble — and no other queens. I have summered in far worse.')
      d.npc('DIA_QUEEN_ABOUT_03', 'Osmund watches what climbs out of the deep. I watch what climbs socially. Mine bite more often, I assure you.')
    }
  },

  // ── THE FAVOUR: the offer (stage 0 → 1) ──
  {
    id: 'DIA_QUEEN_FAVOUR',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Might I be of service, Your Grace?',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_01', 'Might I be of service, Your Grace?')
      d.npc('DIA_QUEEN_FAVOUR_02', 'What a beautifully dangerous question. Yes. The crown requires certain fine things, and crowns cannot be seen HAGGLING.')
      d.npc('DIA_QUEEN_FAVOUR_03', 'First: a stem of King\'s Sorrel. Vera the alchemist keeps precisely one under glass and prices it like a sin — five hundred, last I inquired. The deep grows more, if your purse is braver than your sword arm is tired.')
      d.npc('DIA_QUEEN_FAVOUR_04', 'Bring it, and the crown settles its accounts. With interest. I am extravagant that way.')
      d.choice('DIA_QUEEN_FAVOUR_YES // Consider it done, Your Grace.', (a) => {
        a.hero('DIA_QUEEN_FAVOUR_ACCEPT', 'Consider it done, Your Grace.')
        a.npc('DIA_QUEEN_FAVOUR_ACCEPT_REPLY', 'I always do, dear. That is what makes it a favour and not a hope.')
        a.setFlag('qf_stage', 1)
        startQuest('q_queensFavour', 'quest.queensFavour.name', 'quest.queensFavour.e1')
      })
      d.choice('DIA_QUEEN_FAVOUR_NO // My hands are full at present.', (a) => {
        a.hero('DIA_QUEEN_FAVOUR_DECLINE', 'My hands are full at present.')
        a.npc('DIA_QUEEN_FAVOUR_DECLINE_REPLY', 'Then empty them of something less profitable. I shall be here, being patient. It is one of my better performances.')
      })
    }
  },

  // ── stage 1 turn-in: the King's Sorrel ──
  {
    id: 'DIA_QUEEN_FAVOUR_1',
    npcId,
    nr: 3,
    text: 'Your flower, Your Grace.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 1 && d.hasItem('kingsSorrel'),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_1_01', 'Your flower, Your Grace. One stem of King\'s Sorrel.')
      d.npc('DIA_QUEEN_FAVOUR_1_02', 'Unbruised, even. Vera will sulk for a week — the crown\'s florist, outdone by a sellsword. Delicious.')
      d.npc('DIA_QUEEN_FAVOUR_1_03', 'Next: charity, which is expensive and therefore mine. The poorhouse by the harbour coughs all winter. Three Essences of Healing — Bartok stocks them, so does Vera, and neither will dare overcharge you NOW.')
    },
    onFinished: (d) => {
      d.takeItem('kingsSorrel', 1)
      d.giveItem('gold', 550)
      d.grantXp(150)
      d.setFlag('qf_stage', 2)
      addQuestEntry('q_queensFavour', 'quest.queensFavour.e2')
    }
  },

  // ── stage 2 turn-in: the alms draughts ──
  {
    id: 'DIA_QUEEN_FAVOUR_2',
    npcId,
    nr: 3,
    text: 'The healing draughts, as asked.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 2 && d.hasItem('potionHp', 3),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_2_01', 'Three Essences of Healing, as asked. For the poorhouse.')
      d.npc('DIA_QUEEN_FAVOUR_2_02', 'And not a drop skimmed — I checked the seals, dear, do not look wounded. The harbour will cough less and gossip more. A fair trade.')
      d.npc('DIA_QUEEN_FAVOUR_2_03', 'Last, and dearest: winter is coming up those stairs, and my mantle must meet it properly. A bear\'s fell — the great pelts. Bears wear them; brave people with skinning knives take them; the Armoury teaches the knife-work, if you lack it.')
      d.hero('DIA_QUEEN_FAVOUR_2_04', 'You send me to argue with a bear over its coat.')
      d.npc('DIA_QUEEN_FAVOUR_2_05', 'I send you to WIN the argument. Do mind the difference.')
    },
    onFinished: (d) => {
      d.takeItem('potionHp', 3)
      d.giveItem('gold', 120)
      d.grantXp(150)
      d.setFlag('qf_stage', 3)
      addQuestEntry('q_queensFavour', 'quest.queensFavour.e3')
    }
  },

  // ── stage 3 turn-in → the keepsake ──
  {
    id: 'DIA_QUEEN_FAVOUR_3',
    npcId,
    nr: 3,
    text: 'A fell for the winter mantle.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 3 && d.hasItem('fell'),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_3_01', 'One bear\'s fell, Your Grace. The bear argued. I won.')
      d.npc('DIA_QUEEN_FAVOUR_3_02', 'So I see — it is MAGNIFICENT. Thick enough to shame every fur on this plateau, which was, of course, the entire point.')
      d.npc('DIA_QUEEN_FAVOUR_3_03', 'A flower, mercy, and a bear. You have outfitted a crown, dear, and crowns pay their debts in full view. Take the amulet from my own throat — power, prettily set. Let them ALL see where you stand with me.')
      d.hero('DIA_QUEEN_FAVOUR_3_04', 'Your Grace. I hardly know which collection I have joined.')
      d.npc('DIA_QUEEN_FAVOUR_3_05', 'The useful one, dear. The other collections envy it terribly.')
    },
    onFinished: (d) => {
      d.takeItem('fell', 1)
      d.giveItem('amuletMana', 1)
      d.giveItem('gold', 150)
      d.grantXp(250)
      d.setFlag('qf_stage', 4)
      setQuestState('q_queensFavour', 'success', 'quest.queensFavour.done')
    }
  },

  // ── PERMANENT epilogue ──
  {
    id: 'DIA_QUEEN_COURT',
    npcId,
    nr: 5,
    permanent: true,
    text: 'Any further favours, Your Grace?',
    condition: (d) => d.getFlag<number>('qf_stage', 0) >= 4,
    run: (d) => {
      d.hero('DIA_QUEEN_COURT_01', 'Any further favours, Your Grace?')
      d.npc('DIA_QUEEN_COURT_02', 'None today — which should frighten you more than an errand. Enjoy the calm, dear. I never let it last.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_QUEEN_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'By your leave, Your Grace. (END)',
    run: (d) => d.end()
  }
]
