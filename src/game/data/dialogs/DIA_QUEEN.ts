import type { DialogueDef } from '../../defs/DialogueDef'
import { startQuest, addQuestEntry, setQuestState } from '../../systems/quests'

/**
 * DIA_QUEEN — Queen Ysolde, at the castle gate beside the King. Silk over
 * steel: cool, measured, courtesies rationed. She notices everything — mud,
 * manners, and exactly what a favour costs — and spends warmth on no one.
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
      d.npc('DIA_QUEEN_HELLO_01', 'So this is the adventurer the town is so loud about. You bring the Mire\'s mud onto my cobbles.')
      d.hero('DIA_QUEEN_HELLO_02', 'Your Grace. I didn\'t dress for court.')
      d.npc('DIA_QUEEN_HELLO_03', 'Plainly. My husband weighs men, my daughter bruises them — I merely note which ones are USEFUL.')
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
      d.npc('DIA_QUEEN_ABOUT_02', 'Well enough. A harbour that gossips, a guild that brags, and no other queens.')
      d.npc('DIA_QUEEN_ABOUT_03', 'Osmund watches what climbs from the deep. I watch what climbs at court. Mine bite more often.')
    }
  },

  // ── THE FAVOUR: the offer (stage 0 → 1) ──
  {
    id: 'DIA_QUEEN_FAVOUR',
    npcId,
    nr: 3,
    permanent: true,
    text: 'You have work for me?',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_01', 'You have work for me?')
      d.npc('DIA_QUEEN_FAVOUR_02', 'Blunt. But yes — the crown requires certain things, and crowns are not seen HAGGLING.')
      d.npc('DIA_QUEEN_FAVOUR_03', 'First: a stem of King\'s Sorrel. Vera the alchemist keeps one under glass — five hundred gold, last I asked. The deep grows more, if your purse objects.')
      d.npc('DIA_QUEEN_FAVOUR_04', 'Bring it, and the crown settles the account. With interest.')
      d.choice('DIA_QUEEN_FAVOUR_YES // I\'ll fetch it.', (a) => {
        a.hero('DIA_QUEEN_FAVOUR_ACCEPT', 'I\'ll fetch it.')
        a.npc('DIA_QUEEN_FAVOUR_ACCEPT_REPLY', 'Of course you will. That is why I asked you and not the guard.')
        a.setFlag('qf_stage', 1)
        startQuest('q_queensFavour', 'quest.queensFavour.name', 'quest.queensFavour.e1')
      })
      d.choice('DIA_QUEEN_FAVOUR_NO // Not now.', (a) => {
        a.hero('DIA_QUEEN_FAVOUR_DECLINE', 'Not now.')
        a.npc('DIA_QUEEN_FAVOUR_DECLINE_REPLY', '(cool) Then go. I rarely ask twice.')
      })
    }
  },

  // ── stage 1 turn-in: the King's Sorrel ──
  {
    id: 'DIA_QUEEN_FAVOUR_1',
    npcId,
    nr: 3,
    text: 'Your flower, Your Grace.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 1 && d.hasItem('itfo_kingsSorrel'),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_1_01', 'One stem of King\'s Sorrel.')
      d.npc('DIA_QUEEN_FAVOUR_1_02', 'Unbruised. Acceptable — and Vera will sulk, which alone was worth the coin.')
      d.npc('DIA_QUEEN_FAVOUR_1_03', 'Next: the poorhouse by the harbour coughs all winter. Three Essences of Healing — Bartok stocks them, so does Vera.')
    },
    onFinished: (d) => {
      d.takeItem('itfo_kingsSorrel', 1)
      d.giveItem('itmi_gold', 550)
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
    text: 'The healing draughts.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 2 && d.hasItem('itpo_potionHp', 3),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_2_01', 'Three Essences of Healing. For the poorhouse.')
      d.npc('DIA_QUEEN_FAVOUR_2_02', 'Seals intact — yes, I checked. The harbour will cough less. Good.')
      d.npc('DIA_QUEEN_FAVOUR_2_03', 'Last: winter climbs these stairs, and my mantle must meet it. Bring me a bear\'s fell — the Armoury teaches the skinning, if you lack the knife-work.')
      d.hero('DIA_QUEEN_FAVOUR_2_04', 'You\'re sending me to argue with a bear over its coat.')
      d.npc('DIA_QUEEN_FAVOUR_2_05', 'I am sending you to WIN the argument. Mind the difference.')
    },
    onFinished: (d) => {
      d.takeItem('itpo_potionHp', 3)
      d.giveItem('itmi_gold', 120)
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
    text: 'The bear\'s fell.',
    condition: (d) => d.getFlag<number>('qf_stage', 0) === 3 && d.hasItem('ittr_fur'),
    run: (d) => {
      d.hero('DIA_QUEEN_FAVOUR_3_01', 'One bear\'s fell. The bear objected.')
      d.npc('DIA_QUEEN_FAVOUR_3_02', 'Thick enough. It will do — and from me, that is high praise.')
      d.npc('DIA_QUEEN_FAVOUR_3_03', 'A flower, mercy, and a bear. Take the amulet from my throat — the crown pays its debts where all can see.')
      d.hero('DIA_QUEEN_FAVOUR_3_04', 'Then we\'re settled.')
      d.npc('DIA_QUEEN_FAVOUR_3_05', 'Settled — and noted. I remember the useful ones.')
    },
    onFinished: (d) => {
      d.takeItem('ittr_fur', 1)
      d.giveItem('itam_amuletMana', 1)
      d.giveItem('itmi_gold', 150)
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
    text: 'Any further errands, Your Grace?',
    condition: (d) => d.getFlag<number>('qf_stage', 0) >= 4,
    run: (d) => {
      d.hero('DIA_QUEEN_COURT_01', 'Any further errands?')
      d.npc('DIA_QUEEN_COURT_02', 'None today. Enjoy the calm; I rarely let it last.')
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
