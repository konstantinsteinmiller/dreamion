import type { DialogueDef } from '../../defs/DialogueDef'
import { ARMS_FINE, KILL_FINE, townFine, townWanted, canPayTownFine, payTownFine } from '../../systems/townArms'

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
const payTopic = (): string => `I am here to pay the fine (${townFine.value} gold).`

export const DIA_BARRACKS_OFFICER: DialogueDef[] = [
  // ── IMPORTANT greeting — first meeting only ──
  {
    id: 'DIA_BARRACKS_OFFICER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Officer.',
    run: (d) => {
      d.npc('DIA_BARRACKS_OFFICER_HELLO_01', 'Barracks. State it plainly, I have a roster to fill.')
      d.hero('DIA_BARRACKS_OFFICER_HELLO_02', 'And you are?')
      d.npc('DIA_BARRACKS_OFFICER_HELLO_03', 'Officer of the watch. I sign the rosters, I hold the keys, and I keep the book. Your name is either in it or it is not.')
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
      d.npc('DIA_BARRACKS_OFFICER_WANTED_01', 'You. Your name is in the book, and the ink is not dry. Settle it or stand outside.')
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
      d.hero('DIA_BARRACKS_OFFICER_PAYFINE_01', 'I am here to pay the fine.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_02', 'Count it out on the desk. I will count it again — nothing personal, I count everything twice.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_03', 'It is good you pay for your deeds. I will spread the word of your retribution.')
      d.npc('DIA_BARRACKS_OFFICER_PAYFINE_04', 'Your name comes off the book. Keep it off.')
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
      d.hero('DIA_BARRACKS_OFFICER_NOGOLD_01', 'I am here to pay the fine.')
      d.npc('DIA_BARRACKS_OFFICER_NOGOLD_02', 'Are you. I count coins for a living, and there are not enough of them on you.')
      d.npc('DIA_BARRACKS_OFFICER_NOGOLD_03', 'Come back when you have enough gold. The sum does not shrink, and it does not wait.')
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
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_02', `Because the book says so. ${ARMS_FINE} gold for baring steel among honest people — that is the standing rate, and it is cheap.`)
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_03', `${KILL_FINE} more for every one of them you left cold. That part is not a fine so much as a mercy, and it is the only one you will get from me.`)
      d.npc('DIA_BARRACKS_OFFICER_WHYFINE_04', 'Pay it and it is done. Walk out owing and every militiaman in this town knows your face by supper.')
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
      d.say('DIA_BARRACKS_OFFICER_BARRACKS_02 // Rosters. Recruits. The cells out back, when a man earns one. Nothing worth your curiosity.')
      d.say('DIA_BARRACKS_OFFICER_BARRACKS_03 // The recruits drill in the yard. Watch them if you like — mind you stand where they can see you, they swing before they think.')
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
      d.say('DIA_BARRACKS_OFFICER_LAW_02 // Steel out where people are trying to live. Hands in what is not yours. Blood on the stones. In that order of paperwork.')
      d.say('DIA_BARRACKS_OFFICER_LAW_03 // Sheathe your blade in the streets and we will never have a conversation like this again. That is the whole law, the rest is detail.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_BARRACKS_OFFICER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'That is all. (END)',
    run: (d) => d.end()
  }
]
