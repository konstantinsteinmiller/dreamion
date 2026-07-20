import type { DialogueDef } from '../../defs/DialogueDef'
import { deepestFloor } from '../../systems/dungeonProgress'
import { guild } from '../../systems/guild'
import { startQuest, addQuestEntry, setQuestState } from '../../systems/quests'
import { clockHour } from '../../clock'
import { inLockWindow } from '../../systems/doorLocks'

/**
 * DIA_KING — King Osmund, holding court before the castle gate on the rich
 * plateau. Granite and ledgers: he speaks in short declaratives, weighs people
 * like a quartermaster weighs grain, and never spends a word he could keep.
 *
 * THE KING'S PROVING (`q_kingsProving`) — a four-stage worth-proving chain,
 * strictly sequential via the `kp_stage` flag (0 = not offered/declined-able,
 * 1..3 = stage underway, 4 = done):
 *
 *   1. THE NINTH DEPTH — descend to the Rotting Mire (floor 9) and cut a horn
 *      from the deep beasts (`monsterHorn` — hornCutting is taught at the
 *      Armoury; the floor gate is `deepestFloor`).
 *   2. THE SCREAMING MIRE — six harpies, tracked against the guild's lifetime
 *      kill ledger (`guild.kills`): the baseline is stamped into
 *      `kp_cull_base` when the stage opens, so only NEW kills count.
 *   3. THE NIGHT WRIT — carry a sealed writ to Mayor Aldric strictly by night
 *      (22:00–08:00, `inLockWindow`), when every town door is locked and wants
 *      picking. The delivery info lives on `town-mayor` below and merges with
 *      the mayor's generic chatter in the shared dialogue registry.
 *   4. THE AUDIENCE — the naming, and the King's signet (`kingsSignet`).
 *
 * Every line carries a stable LINE_ID = its voice-over file at
 * `public/speech/<locale>/king/<LINE_ID>.ogg`. German parallel script:
 * `DIA_KING.de.ts`.
 */

const npcId = 'king'

/** New harpy kills since the cull stage opened (guild ledger − baseline). */
const harpiesFelled = (base: number): number => Math.max(0, (guild.value.kills['harpy'] ?? 0) - base)
const CULL_NEED = 6

export const DIA_KING: DialogueDef[] = [
  // ── IMPORTANT greeting — the first audience ──
  {
    id: 'DIA_KING_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Your Majesty.',
    run: (d) => {
      d.npc('DIA_KING_HELLO_01', 'Stop there. You stand before Osmund, King over Dreamis — and you reek of the dungeon.')
      d.hero('DIA_KING_HELLO_02', 'So I see. No one told me there was a crown up here.')
      d.npc('DIA_KING_HELLO_03', 'No one asked you to climb, either. Say what you want — briefly.')
    }
  },

  // ── PERMANENT topic: why a king sits above a dungeon town ──
  {
    id: 'DIA_KING_ABOUT',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Why does the crown sit in Dreamis?',
    run: (d) => {
      d.hero('DIA_KING_ABOUT_01', 'Why does the crown sit in Dreamis?')
      d.npc('DIA_KING_ABOUT_02', 'Because of what sits UNDER it. Nine depths, every one of them hungry.')
      d.npc('DIA_KING_ABOUT_03', 'The guild counts coin, the mayor counts votes. Someone must count what climbs out.')
    }
  },

  // ── THE PROVING: the offer (stage 0 → 1) ──
  {
    id: 'DIA_KING_PROVING',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Give me a task.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_KING_PROVING_01', 'Give me a task.')
      d.npc('DIA_KING_PROVING_02', '(contemptuous) You? The crown does not hand its work to every drifter who finds the stairs.')
      d.npc('DIA_KING_PROVING_03', 'Still — prove me wrong. Descend to the Ninth Depth, the Rotting Mire, and cut me a horn from the beasts there.')
      d.npc('DIA_KING_PROVING_04', 'Do that, and I may spend more words on you. Not before.')
      d.choice('DIA_KING_PROVING_YES // I\'ll do it.', (a) => {
        a.hero('DIA_KING_PROVING_ACCEPT', 'I\'ll do it.')
        a.npc('DIA_KING_PROVING_ACCEPT_REPLY', 'Then go. The Mire does not care whose colours you wear — nor do I, yet.')
        a.setFlag('kp_stage', 1)
        startQuest('q_kingsProving', 'quest.kingsProving.name', 'quest.kingsProving.e1')
      })
      d.choice('DIA_KING_PROVING_NO // Not now.', (a) => {
        a.hero('DIA_KING_PROVING_DECLINE', 'Not now.')
        a.npc('DIA_KING_PROVING_DECLINE_REPLY', 'As you like … Do not climb these stairs again without a reason.')
      })
    }
  },

  // ── stage 1 turn-in: the ninth depth + the horn ──
  {
    id: 'DIA_KING_PROVING_1',
    npcId,
    nr: 3,
    text: 'I have your horn.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 1 && deepestFloor.value >= 9 && d.hasItem('ittr_horn'),
    run: (d) => {
      d.hero('DIA_KING_PROVING_1_01', 'The Rotting Mire. Here — a horn, cut from the deep.')
      d.npc('DIA_KING_PROVING_1_02', 'Still wet from the bog. So you can walk and cut. More than I expected.')
      d.npc('DIA_KING_PROVING_1_03', 'Next: the Mire keeps harpies, and their screaming robs my sentries of sleep. Silence six of them.')
      d.hero('DIA_KING_PROVING_1_04', 'Six harpies. Anything else?')
      d.npc('DIA_KING_PROVING_1_05', 'When they are dead. Not before.')
    },
    onFinished: (d) => {
      d.takeItem('ittr_horn', 1)
      d.giveItem('itmi_gold', 150)
      d.grantXp(200)
      d.setFlag('kp_stage', 2)
      d.setFlag('kp_cull_base', guild.value.kills['harpy'] ?? 0)
      addQuestEntry('q_kingsProving', 'quest.kingsProving.e2')
    }
  },

  // ── stage 2, in progress: the king keeps his ledger open ──
  {
    id: 'DIA_KING_CULL_WAIT',
    npcId,
    nr: 4,
    permanent: true,
    text: 'About the harpies…',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 2 && harpiesFelled(d.getFlag<number>('kp_cull_base', 0)) < CULL_NEED,
    run: (d) => {
      d.hero('DIA_KING_CULL_WAIT_01', 'About the harpies…')
      d.npc('DIA_KING_CULL_WAIT_02', 'I still hear them at night. Six, I said. Go and count.')
    }
  },

  // ── stage 2 turn-in: six new harpies on the guild's ledger ──
  {
    id: 'DIA_KING_PROVING_2',
    npcId,
    nr: 3,
    text: 'The harpies are dead.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 2 && harpiesFelled(d.getFlag<number>('kp_cull_base', 0)) >= CULL_NEED,
    run: (d) => {
      d.hero('DIA_KING_PROVING_2_01', 'Six harpies. The Mire is quiet.')
      d.npc('DIA_KING_PROVING_2_02', 'So my sentries report. Then you are not entirely useless.')
      d.npc('DIA_KING_PROVING_2_03', 'The third task wants discretion, not steel. This writ bears my seal — it goes to Mayor Aldric, into his hands ALONE.')
      d.npc('DIA_KING_PROVING_2_04', 'Deliver it by NIGHT, when the town has barred its doors. Take these picks — a locked door is no excuse for a royal courier.')
      d.hero('DIA_KING_PROVING_2_05', 'A king handing out lockpicks.')
      d.npc('DIA_KING_PROVING_2_06', 'A king learning which of his walls hold. Break the seal, and you need not climb back up.')
    },
    onFinished: (d) => {
      d.giveItem('itmi_gold', 250)
      d.grantXp(300)
      d.giveItem('itwr_royalWrit', 1)
      d.giveItem('itmi_lockpick', 2)
      d.setFlag('kp_stage', 3)
      addQuestEntry('q_kingsProving', 'quest.kingsProving.e3')
    }
  },

  // ── stage 3 turn-in → THE AUDIENCE (the writ has reached the mayor) ──
  {
    id: 'DIA_KING_PROVING_3',
    npcId,
    nr: 3,
    text: 'The writ is delivered.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 3 && d.getFlag('kp_writ_delivered', false),
    run: (d) => {
      d.hero('DIA_KING_PROVING_3_01', 'The writ is in Aldric\'s hands. By night, seal unbroken.')
      d.npc('DIA_KING_PROVING_3_02', 'I know. His complaint arrived before you did — you woke him. Good.')
      d.npc('DIA_KING_PROVING_3_03', 'Kneel. Depth, steel, discretion — three times weighed, and the scale held.')
      d.npc('DIA_KING_PROVING_3_04', 'Rise, Sword of the Court. Take my signet; doors will open for it. For the rest, you have picks.')
      d.hero('DIA_KING_PROVING_3_05', 'I\'ll try to be worth it.')
      d.npc('DIA_KING_PROVING_3_06', 'You cost me a horn, six harpies and a mayor\'s temper. See that you are.')
    },
    onFinished: (d) => {
      d.giveItem('itri_kingsSignet', 1)
      d.giveItem('itmi_gold', 500)
      d.grantXp(500)
      d.setFlag('kp_stage', 4)
      setQuestState('q_kingsProving', 'success', 'quest.kingsProving.done')
    }
  },

  // ── PERMANENT epilogue for the named champion ──
  {
    id: 'DIA_KING_SWORD',
    npcId,
    nr: 5,
    permanent: true,
    text: 'Any orders for the Sword of the Court?',
    condition: (d) => d.getFlag<number>('kp_stage', 0) >= 4,
    run: (d) => {
      d.hero('DIA_KING_SWORD_01', 'Any orders?')
      d.npc('DIA_KING_SWORD_02', 'Stay alive and stay within call. Proven blades are dear to replace.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_KING_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'By your leave. (END)',
    run: (d) => d.end()
  },

  // ═════ the NIGHT WRIT delivery — hosted on the MAYOR (npcId 'town-mayor',
  //       merged with his generic chatter in the shared dialogue registry).
  //       By day the HERO withholds the writ (the King's own instruction);
  //       by night (22:00–08:00, the door-lock window — his manor wants
  //       picking) the delivery lands and stage 3 completes. ═════
  {
    id: 'DIA_MAYOR_ROYAL_WRIT',
    npcId: 'town-mayor',
    nr: 2,
    permanent: true,
    text: 'I carry a writ under the King\'s seal.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 3 && !d.getFlag('kp_writ_delivered', false) && d.hasItem('itwr_royalWrit'),
    run: (d) => {
      if (!inLockWindow(clockHour.value)) {
        d.hero('DIA_MAYOR_WRIT_DAY_01', 'I carry a writ under the King\'s seal … but not by daylight. Forget I spoke.')
        d.npc('DIA_MAYOR_WRIT_DAY_02', '(indignant) Forget? You name a royal seal before the town\'s FIRST office and — oh, very well. I heard nothing.')
      } else {
        d.hero('DIA_MAYOR_WRIT_NIGHT_01', 'Mayor Aldric. A writ under the King\'s seal — into your hands alone, by night. As ordered.')
        d.npc('DIA_MAYOR_WRIT_NIGHT_02', 'By all the saints — my door was LOCKED. … Yes, that is his seal. Give it here.')
        d.npc('DIA_MAYOR_WRIT_NIGHT_03', 'Hm. A boy at noon would have served. Instead the mayor of Dreamis finds a shadow in his bedchamber — tell His Majesty his point is made.')
        d.hero('DIA_MAYOR_WRIT_NIGHT_04', 'Sleep well, Mayor.')
        d.takeItem('itwr_royalWrit', 1)
        d.setFlag('kp_writ_delivered', true)
        addQuestEntry('q_kingsProving', 'quest.kingsProving.e4')
      }
    }
  }
]
