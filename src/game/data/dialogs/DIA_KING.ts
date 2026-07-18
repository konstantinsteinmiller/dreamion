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
      d.npc('DIA_KING_HELLO_01', 'Stop there. You stand before Osmund, King above Dreamis — and you smell of the dungeon.')
      d.hero('DIA_KING_HELLO_02', 'Your Majesty. I did not expect a crown at the top of those stairs.')
      d.npc('DIA_KING_HELLO_03', 'No one does. That is rather the point of stairs. Speak plainly and briefly; the plateau wind does the flattery for everyone.')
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
      d.hero('DIA_KING_ABOUT_01', 'Why does the crown sit in Dreamis, of all places?')
      d.npc('DIA_KING_ABOUT_02', 'Because of what sits UNDER Dreamis. Nine depths, each hungrier than the one above it. A kingdom does not build above a wound and then look away.')
      d.npc('DIA_KING_ABOUT_03', 'So I watch. The guild counts its coins, the mayor counts his votes — someone must count the things that climb.')
    }
  },

  // ── THE PROVING: the offer (stage 0 → 1) ──
  {
    id: 'DIA_KING_PROVING',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Give me a task worthy of a king.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_KING_PROVING_01', 'Give me a task worthy of a king.')
      d.npc('DIA_KING_PROVING_02', 'Bold. I have buried bold men. What I need is a PROVEN one — the crown keeps no sword it has not weighed.')
      d.npc('DIA_KING_PROVING_03', 'Hear the terms of the Proving. First: the Ninth Depth, the Rotting Mire. Walk it, and cut me a horn from the beasts of the deep as proof your boots have stood where you claim.')
      d.npc('DIA_KING_PROVING_04', 'Pass that, and there will be harder. There is always harder.')
      d.choice('DIA_KING_PROVING_YES // I accept the Proving.', (a) => {
        a.hero('DIA_KING_PROVING_ACCEPT', 'I accept the Proving. Weigh me.')
        a.npc('DIA_KING_PROVING_ACCEPT_REPLY', 'Then descend. The Mire does not care whose colours you wear — which is precisely why I trust its verdict.')
        a.setFlag('kp_stage', 1)
        startQuest('q_kingsProving', 'quest.kingsProving.name', 'quest.kingsProving.e1')
      })
      d.choice('DIA_KING_PROVING_NO // Another day, perhaps.', (a) => {
        a.hero('DIA_KING_PROVING_DECLINE', 'Another day, perhaps.')
        a.npc('DIA_KING_PROVING_DECLINE_REPLY', 'Days are the one coin I do not lend. Come back when yours are worth spending.')
      })
    }
  },

  // ── stage 1 turn-in: the ninth depth + the horn ──
  {
    id: 'DIA_KING_PROVING_1',
    npcId,
    nr: 3,
    text: 'I have walked the Rotting Mire.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 1 && deepestFloor.value >= 9 && d.hasItem('monsterHorn'),
    run: (d) => {
      d.hero('DIA_KING_PROVING_1_01', 'I have walked the Rotting Mire. Here — a horn, cut from the deep.')
      d.npc('DIA_KING_PROVING_1_02', 'Still wet from the bog. Good. Paper lies, courtiers lie — a horn does not.')
      d.npc('DIA_KING_PROVING_1_03', 'Second weighing, then. The Mire keeps harpies; their screaming carries up the cliffs at night and my sentries miss their sleep. Silence six of them.')
      d.hero('DIA_KING_PROVING_1_04', 'Six harpies. The Mire will be quieter than your court.')
      d.npc('DIA_KING_PROVING_1_05', 'My court is never quiet. Aim lower and you may succeed.')
    },
    onFinished: (d) => {
      d.takeItem('monsterHorn', 1)
      d.giveItem('gold', 150)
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
      d.npc('DIA_KING_CULL_WAIT_02', 'I still hear them, so you are not finished. Six, adventurer. I count screams the way other men count sheep.')
    }
  },

  // ── stage 2 turn-in: six new harpies on the guild's ledger ──
  {
    id: 'DIA_KING_PROVING_2',
    npcId,
    nr: 3,
    text: 'The Mire has gone quiet.',
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 2 && harpiesFelled(d.getFlag<number>('kp_cull_base', 0)) >= CULL_NEED,
    run: (d) => {
      d.hero('DIA_KING_PROVING_2_01', 'The Mire has gone quiet. Six harpies will scream no more.')
      d.npc('DIA_KING_PROVING_2_02', 'So my sentries report. They slept. I did not — I was weighing you, and you weigh heavier than you did.')
      d.npc('DIA_KING_PROVING_2_03', 'The third weighing is not of your arm. Take this writ. Its seal is mine; its words are for Mayor Aldric ALONE, and for no eye that keeps daylight hours.')
      d.npc('DIA_KING_PROVING_2_04', 'You will put it in his hands by NIGHT, when the town has barred its doors. If a locked door stops a royal courier, the crown has misjudged — take these picks, and do not make me regret the lesson.')
      d.hero('DIA_KING_PROVING_2_05', 'A king who hands out lockpicks. Dreamis is stranger than it looks.')
      d.npc('DIA_KING_PROVING_2_06', 'A king who is CURIOUS which of his walls hold. Go. And if you break the seal, do not bother climbing back up these stairs.')
    },
    onFinished: (d) => {
      d.giveItem('gold', 250)
      d.grantXp(300)
      d.giveItem('royalWrit', 1)
      d.giveItem('lockpick', 2)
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
      d.hero('DIA_KING_PROVING_3_01', 'The writ is in Aldric\'s hands. Delivered by night, seal unbroken.')
      d.npc('DIA_KING_PROVING_3_02', 'I know. The mayor\'s complaint arrived before you did — you woke him. Excellent. A man reads more honestly in his nightshirt.')
      d.npc('DIA_KING_PROVING_3_03', 'Kneel. Depth, steel, and discretion: three weighings, and the scale did not tip against you once.')
      d.npc('DIA_KING_PROVING_3_04', 'Rise, Sword of the Court. Take my signet — strength and cunning in one band. Doors will open for it. The ones it cannot open, you have picks for.')
      d.hero('DIA_KING_PROVING_3_05', 'Your Majesty. I will try to be worth the metal.')
      d.npc('DIA_KING_PROVING_3_06', 'You already cost me a horn, six harpies and a mayor\'s good temper. Be worth THAT.')
    },
    onFinished: (d) => {
      d.giveItem('kingsSignet', 1)
      d.giveItem('gold', 500)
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
      d.hero('DIA_KING_SWORD_01', 'Any orders for the Sword of the Court?')
      d.npc('DIA_KING_SWORD_02', 'Stand where I can see you and stay alive. Proven blades are expensive to replace — I have checked.')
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
    condition: (d) => d.getFlag<number>('kp_stage', 0) === 3 && !d.getFlag('kp_writ_delivered', false) && d.hasItem('royalWrit'),
    run: (d) => {
      if (!inLockWindow(clockHour.value)) {
        d.hero('DIA_MAYOR_WRIT_DAY_01', 'I carry a writ under the King\'s seal… but not for daylight hours. Forget I spoke.')
        d.npc('DIA_MAYOR_WRIT_DAY_02', 'Forget you spoke? You announce a royal seal in my parlour and — oh, very well. I heard nothing. Osmund and his theatre…')
      } else {
        d.hero('DIA_MAYOR_WRIT_NIGHT_01', 'Mayor Aldric. A writ under the King\'s seal — into your hands alone, by night, as ordered.')
        d.npc('DIA_MAYOR_WRIT_NIGHT_02', 'By every saint — it is past midnight bells, my door was LOCKED, and… yes, yes, that is his seal. Give it here.')
        d.npc('DIA_MAYOR_WRIT_NIGHT_03', 'Mm. Mm-hm. He could have sent this at noon with a boy and a biscuit. Instead I get a shadow in my bedchamber. Tell His Majesty his point is made — and his courier is TERRIFYING.')
        d.hero('DIA_MAYOR_WRIT_NIGHT_04', 'He will be delighted to hear both. Sleep well, Mayor.')
        d.takeItem('royalWrit', 1)
        d.setFlag('kp_writ_delivered', true)
        addQuestEntry('q_kingsProving', 'quest.kingsProving.e4')
      }
    }
  }
]
