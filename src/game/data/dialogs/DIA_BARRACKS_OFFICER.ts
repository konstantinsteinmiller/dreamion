import type { DialogueDef } from '../../defs/DialogueDef'
import {
  ARMS_FINE, KILL_FINE, townFine, townWanted, canPayTownFine, payTownFine,
  canBorrowFine, borrowFine, townDebt, canRepayDebt, repayDebt,
  canTeachLumber, markLumberTaught, canSellWood, WOOD_STEM_PRICE
} from '../../systems/townArms'
import { countOf, removeItem, addItem, addGold } from '../../systems/inventory'
import { LUMBER_AXE_ITEM, STEM_ITEM } from '../../systems/lumber'
import { startQuest, setQuestState, addNote } from '../../systems/quests'

/**
 * DIA_BARRACKS_OFFICER — the officer of the watch, behind the desk at the
 * barracks. He is where the town's raised-arms fine gets settled.
 *
 * A procedural man. He does not moralise, he does not threaten, he keeps a
 * book: names go on it, gold comes off it. Everything he says is either the
 * roster, the ledger or the law, and he says it in as few words as the matter
 * deserves. He is NOT a teacher and he sells nothing.
 *
 * The paying flow is two INFOS with opposite conditions rather than one info
 * with an `if` inside `run` (Gothic did the same — see the modkit's paired
 * C_INFOs). Three reasons:
 *   • the topic label reads identically either way, so the player never learns
 *     from the MENU whether he can afford it — the officer tells him;
 *   • `run` stays branch-free, so the voice-over dry-run recorder walks every
 *     line (a branch inside `run` would hide one side from the checklist);
 *   • the affordability rule stays in `townArms.canPayTownFine()` — the DIA
 *     never does gold maths of its own.
 *
 * The transaction itself sits in `onFinished`, not `run`: `run` executes BEFORE
 * a single word is played, and the purse must not empty until the officer has
 * actually taken it. `payTownFine()` is the authority for the transfer; it
 * no-ops when the gold is not there, so the branch can never leak coins.
 *
 * The topic label carries the LIVE amount via a `get text()` — the choice list
 * re-reads `def.text` on every menu refresh, so the number follows `townFine`
 * as kills stack it up.
 */

const npcId = 'barracks-officer'

/** The user-facing topic, with the live amount owed: the same label whether or
 *  not the purse can cover it (see the header). */
const payTopic = (): string => `I'm here to pay the fine (${townFine.value} gold).`

export const DIA_BARRACKS_OFFICER: DialogueDef[] = [
  // ── IMPORTANT greeting — first meeting only ──
  {
    id: 'DIA_BARRACKS_OFFICER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Officer.',
    run: (d) => {
      d.npc('DIA_BARRACKS_OFFICER_HELLO_01', 'What do you want here? This is the barracks, not a poorhouse.')
      d.hero('DIA_BARRACKS_OFFICER_HELLO_02', 'And you are?')
      d.npc('DIA_BARRACKS_OFFICER_HELLO_03', 'Officer of the watch. I keep the book. Your name goes in it the moment you cause trouble — remember that.')
    }
  },

  // ── IMPORTANT: he opens with the ledger every time you owe ──
  {
    id: 'DIA_BARRACKS_OFFICER_WANTED',
    npcId,
    nr: 2,
    important: true,
    permanent: true,
    condition: () => townWanted.value,
    text: 'Officer.',
    run: (d) => {
      d.npc('DIA_BARRACKS_OFFICER_WANTED_01', 'YOU. Your name is in the book, and the ink is still wet. Pay up, or get out of my barracks.')
    }
  },

  // ── Paying: enough gold ──
  {
    id: 'DIA_BARRACKS_OFFICER_PAYFINE',
    npcId,
    nr: 3,
    permanent: true,
    condition: () => townWanted.value && canPayTownFine(),
    get text() { return payTopic() },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_PAYFINE_01', 'I\'m here to pay the fine.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_02', 'On the desk. I\'ll count it twice — I count everything twice with your sort.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_03', 'So you pay for your deeds. Good. The watch will hear the matter is settled.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_04', 'Your name comes off the book. See that it stays off ...')
    },
    // AFTER the last line: the gold moves once he has spoken, never before.
    // `payTownFine` is the authority — it clears the fine and the town's anger
    // with it (the scene stands the militia down as soon as nothing is owed).
    onFinished: () => { payTownFine() }
  },

  // ── Paying: not enough gold — nothing is taken ──
  {
    id: 'DIA_BARRACKS_OFFICER_PAYFINE_SHORT',
    npcId,
    nr: 4,
    permanent: true,
    condition: () => townWanted.value && !canPayTownFine(),
    get text() { return payTopic() },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_NOGOLD_01', 'I\'m here to pay the fine.')
      d.npc('DIA_BARRACKS_OFFICER_NOGOLD_02', '(contemptuous) With WHAT? I count coins for a living, and you don\'t have enough on you.')
      d.npc('DIA_BARRACKS_OFFICER_NOGOLD_03', 'Come back with the gold. The sum doesn\'t shrink, and neither does my patience.')
    }
  },

  // ── What the sum is made of ──
  {
    id: 'DIA_BARRACKS_OFFICER_WHYFINE',
    npcId,
    nr: 5,
    permanent: true,
    condition: () => townWanted.value,
    get text() { return `Why do I owe ${townFine.value} gold?` },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_WHYFINE_01', 'Why do I owe anything at all?')
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_02', `Because the book says so. ${ARMS_FINE} gold for baring steel among honest folk. That\'s the rate, and it\'s cheap.`)
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_03', `${KILL_FINE} more for every man you left cold. Call it mercy — it\'s the only kind you\'ll get from me.`)
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_04', 'Pay and it\'s done. Walk out owing, and every militiaman in town knows your face by supper.')
    }
  },

  // ── Flavour: the barracks ──
  {
    id: 'DIA_BARRACKS_OFFICER_BARRACKS',
    npcId,
    nr: 6,
    permanent: true,
    text: 'What goes on here?',
    run: (d) => {
      d.say('DIA_BARRACKS_OFFICER_BARRACKS_01 // > What goes on here?')
      d.say('DIA_BARRACKS_OFFICER_BARRACKS_02 // Rosters. Recruits. Cells out back for those who earn one. None of it your business.')
      d.say('DIA_BARRACKS_OFFICER_BARRACKS_03 // The recruits drill in the yard. Stand where they can see you — they swing before they think.')
    }
  },

  // ── Flavour/lore: the law, in his own flat words ──
  {
    id: 'DIA_BARRACKS_OFFICER_LAW',
    npcId,
    nr: 7,
    permanent: true,
    text: 'What counts as a crime in this town?',
    run: (d) => {
      d.say('DIA_BARRACKS_OFFICER_LAW_01 // > What counts as a crime in this town?')
      d.say('DIA_BARRACKS_OFFICER_LAW_02 // Steel out in the streets. Hands in what isn\'t yours. Blood on the stones. In that order of paperwork.')
      d.say('DIA_BARRACKS_OFFICER_LAW_03 // Keep your blade sheathed and we\'ll never speak again. Draw it, and you\'ll wish we hadn\'t ...')
    }
  },

  // ── The one-time bail-out: he covers the fine as a LOAN (breaks the soft-lock
  //    where a wanted, broke player can't trade to earn the fine) ──
  {
    id: 'DIA_BARRACKS_OFFICER_BORROW',
    npcId,
    nr: 8,
    permanent: true,
    condition: () => canBorrowFine(),
    text: 'I can\'t pay. Is there another way?',
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_BORROW_01', 'I can\'t pay. Not a coin on me.')
      d.npc('DIA_BARRACKS_OFFICER_BORROW_02', '(flat) Can\'t pay, can\'t leave it owing. That\'s a problem — MINE now, and I hate problems.')
      d.npc('DIA_BARRACKS_OFFICER_BORROW_03', 'So, once — ONCE — I mark the book paid out of my own strongbox. You walk free. And you owe ME, to the last coin. Well?')
      d.choice('DIA_BARRACKS_OFFICER_BORROW_YES // I accept. You\'ll get it back.', (c) => {
        const lent = borrowFine() // guarded: no-op unless he can actually lend now
        if (lent > 0) startQuest('q_officerLoan', 'quest.officerLoan.name', 'quest.officerLoan.e1', { n: lent })
        c.hero('DIA_BARRACKS_OFFICER_BORROW_YES_01', 'Agreed. You\'ll have it back.')
        c.npc('DIA_BARRACKS_OFFICER_BORROW_YES_02', 'See that I do. I don\'t chase debtors — I just remember them. Now get out of my sight and earn it.')
      })
      d.choice('DIA_BARRACKS_OFFICER_BORROW_NO // No. I\'ll find the gold myself.', (c) => {
        c.hero('DIA_BARRACKS_OFFICER_BORROW_NO_01', 'Keep your strongbox. I\'ll find it myself.')
        c.npc('DIA_BARRACKS_OFFICER_BORROW_NO_02', '(shrugs) Then the door\'s behind you. The sum doesn\'t wait fondly.')
      })
    }
  },

  // ── Repaying the loan: enough gold ──
  {
    id: 'DIA_BARRACKS_OFFICER_REPAY',
    npcId,
    nr: 9,
    permanent: true,
    condition: () => townDebt.value > 0 && canRepayDebt(),
    get text() { return `I've come to repay what I owe (${townDebt.value} gold).` },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_REPAY_01', 'Your gold. All of it.')
      d.npc('DIA_BARRACKS_OFFICER_REPAY_02', '(counts twice) ... to the coin. Good. The strongbox forgets you — and so, near enough, do I.')
    },
    onFinished: () => { if (repayDebt() > 0) setQuestState('q_officerLoan', 'success', 'quest.officerLoan.done') }
  },

  // ── Repaying the loan: still short — nothing is taken ──
  {
    id: 'DIA_BARRACKS_OFFICER_REPAY_SHORT',
    npcId,
    nr: 10,
    permanent: true,
    condition: () => townDebt.value > 0 && !canRepayDebt(),
    get text() { return `About the ${townDebt.value} gold I owe you ...` },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_REPAY_SHORT_01', 'About what I owe you ...')
      d.npc('DIA_BARRACKS_OFFICER_REPAY_SHORT_02', '(cuts in) You\'re short. To the LAST coin, I said. Come back with all of it, or don\'t come back about it at all.')
    }
  },

  // ── Honest work: broke AGAIN after the loan → he hands over the axe + the job ──
  {
    id: 'DIA_BARRACKS_OFFICER_LUMBER',
    npcId,
    nr: 11,
    permanent: true,
    condition: () => canTeachLumber(),
    text: 'I\'m broke again and can\'t pay. What now?',
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_LUMBER_01', 'Broke again. And I can\'t pay.')
      d.npc('DIA_BARRACKS_OFFICER_LUMBER_02', '(sighs) Again. I\'ve already bled my strongbox for you once — there\'s no second loan. So you\'ll WORK.')
      d.npc('DIA_BARRACKS_OFFICER_LUMBER_03', 'Take this axe. There\'s timber past the walls, more than the town can burn. Fell it, cut it to stems, and bring the stems here.')
      d.npc('DIA_BARRACKS_OFFICER_LUMBER_04', 'Ten gold a stem, counted at this desk. Slow, honest, and more than a man in your boots has earned. Now get out and swing.')
    },
    // hand over the axe + log the job so the player can re-read how it works
    onFinished: () => {
      if (!canTeachLumber()) return // guard: keeps the VO recorder from firing it
      markLumberTaught()
      if (countOf(LUMBER_AXE_ITEM) < 1) addItem(LUMBER_AXE_ITEM, 1)
      addNote('n_honestWork', 'note.honestWork.name', 'note.honestWork.text')
    }
  },

  // ── Selling the wood — only while genuinely broke (see `canSellWood`) ──
  {
    id: 'DIA_BARRACKS_OFFICER_SELLWOOD',
    npcId,
    nr: 12,
    permanent: true,
    condition: () => canSellWood() && countOf(STEM_ITEM) > 0,
    get text() { return `Here's the wood I cut. (${countOf(STEM_ITEM)} stems · ${countOf(STEM_ITEM) * WOOD_STEM_PRICE} gold)` },
    run: (d) => {
      d.hero('DIA_BARRACKS_OFFICER_SELLWOOD_01', 'Wood to sell. Cut it myself.')
      d.npc('DIA_BARRACKS_OFFICER_SELLWOOD_02', '(counts the stems) Wood\'s wood. Ten a stem, same as the book. There\'s your gold — spend it wiser than you earn it.')
    },
    onFinished: () => {
      if (!canSellWood()) return // guard: no-op under the VO recorder
      const n = countOf(STEM_ITEM)
      if (n > 0) { removeItem(STEM_ITEM, n); addGold(n * WOOD_STEM_PRICE) }
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_BARRACKS_OFFICER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'That\'s all. (END)',
    run: (d) => d.end()
  }
]
