import type { DialogueDef } from '../../defs/DialogueDef'
import { startQuest, setQuestState } from '../../systems/quests'
import {
  type MasterId,
  MASTER_IDS,
  APPROVALS_NEEDED,
  hasApproval,
  approvalCount,
  approvedMasters,
  currentJob,
  isApprenticeOf,
  chooseJob
} from '../../systems/apprentice'

/**
 * SHARED apprenticeship dialogue — the "Take me on as your apprentice" topic
 * spliced into every master's own DIA_<MASTER>.ts, so the ask / tally / commit
 * logic lives in ONE place rather than five copies.
 *
 * Each master's DIA file calls `apprenticeAskInfos(npcId, masterId, masterName)`
 * and spreads the result into its `DialogueDef[]`. The per-master proving quest,
 * its turn-in (which calls `grantApproval(masterId)`), the teaching offers and
 * the sell-bonus payout are authored by that master's own file — this helper
 * owns only the shared apprenticeship conversation.
 *
 * Tone (per the g2-speech-model): these masters have already watched the player
 * prove themselves once, so the register is grudging, earned respect — blunt,
 * transactional, testing, never gushing and never demeaning. A craftsman does
 * not fawn; he sizes up your hands and decides whether to spend his time.
 */

/** Canonical display names for the tally narration (must agree with the world
 *  spots in `dreamisWorld.ts`). */
export const MASTER_NAMES: Readonly<Record<MasterId, string>> = {
  smith: 'Smith Gorlan',
  trader: 'Bartok',
  jeweler: 'Isolde',
  armorer: 'Armourer Dorn',
  alchemist: 'Alchemist Vera'
}

/** Join a list of names in spoken English: "A", "A and B", "A, B and C". */
const nameList = (names: string[]): string => {
  if (names.length === 0) return 'no one yet'
  if (names.length === 1) return names[0]!
  return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1]!
}

/**
 * The shared "Take me on as your apprentice" topic (plus a small ongoing
 * flavour line once you serve this master). Splice into a master's DIA array:
 *
 *   export const DIA_SMITH: DialogueDef[] = [
 *     …master's own greeting / trade / teach / proving topics…,
 *     ...apprenticeAskInfos('smith', 'smith', 'Smith Gorlan'),
 *     …exit…
 *   ]
 *
 * @param npcId       the master NPC's spot/dialogue id (see MASTER_NPC_ID — it
 *                    is NOT always the masterId: trader = 'merchant-trader',
 *                    jeweler = 'fine-trader').
 * @param masterId    this master's canonical MasterId.
 * @param masterName  this master's display name, for the acceptance flavour.
 */
export const apprenticeAskInfos = (
  npcId: string,
  masterId: MasterId,
  masterName: string
): DialogueDef[] => {
  const PFX = 'DIA_' + masterId.toUpperCase() + '_APPR'
  return [
    // ── the ask / tally / commit topic ──
    {
      id: PFX + '_ASK',
      npcId,
      nr: 20,
      permanent: true,
      text: 'Take me on as your apprentice.',
      // stops appearing once you already serve THIS master
      condition: () => !isApprenticeOf(masterId),
      run: (d) => {
        d.hero(PFX + '_ASK_01', 'Take me on as your apprentice.')

        const job = currentJob()
        // The apprenticeship arc is one umbrella journal quest; opening it from ANY
        // master's ask mirrors the receptionist's "Where do I start?" opener (both
        // idempotent, both gated to before you've committed). See townDialogues.ts.
        if (job === null) startQuest('q_apprenticeship', 'quest.apprenticeship.name', 'quest.apprenticeship.e1')
        // ── already committed to another master ──
        if (job !== null && job !== masterId) {
          d.npc(
            PFX + '_ASK_OTHER',
            "(shrugs) You've already got " + MASTER_NAMES[job] + "'s dust on your hands. A man serves ONE master, not five. No hard feelings — go do them proud."
          )
          return
        }

        // ── this master hasn't vouched for you yet ──
        if (!hasApproval(masterId)) {
          d.npc(
            PFX + '_ASK_UNPROVEN',
            "Apprentice, is it? I don't take a man on his word — I take him on his work. Prove yourself to me first, and then we'll talk."
          )
          return
        }

        const count = approvalCount()
        // ── vouched for, but not yet three masters behind you ──
        if (count < APPROVALS_NEEDED) {
          const backing = nameList(approvedMasters().map((id) => MASTER_NAMES[id]))
          d.npc(
            PFX + '_ASK_TALLY',
            'Your work sits well with me, I\'ll grant you that. So far ' + backing + ' will speak for you.'
          )
          d.npc(
            PFX + '_ASK_TALLY_2',
            'But I don\'t hand my trade to a man on one good day. Get THREE masters to vouch for you, then come back and ask me proper.'
          )
          return
        }

        // ── three or more masters vouch, no job yet: the offer ──
        d.npc(
          PFX + '_ASK_OFFER',
          'Three masters speak for you. That\'s not nothing — half the town wouldn\'t vouch for their own brother.'
        )
        d.npc(
          PFX + '_ASK_OFFER_2',
          'If it\'s MY trade you want, say the word. But know this — pick me, and that\'s the end of it. No running off to another bench when the work gets hard.'
        )
        d.choice(PFX + '_ASK_COMMIT // Take me on. I\'ll learn your trade.', (a) => {
          a.hero(PFX + '_COMMIT_01', 'Take me on. I\'ll learn your trade.')
          const res = chooseJob(masterId)
          if (res.ok) {
            setQuestState('q_apprenticeship', 'success') // arc complete — close the umbrella quest (no extra entry needed)
            a.npc(
              PFX + '_COMMIT_YES',
              '(nods) Good. You wanted ' + masterName + '\'s trade — now you\'ll sweat for it. Grab an apron; we start when I say, and not before.'
            )
          } else {
            // defensive: state changed between showing the offer and choosing
            a.npc(PFX + '_COMMIT_NO', 'Hm. Something\'s changed since you asked. Come back when you\'ve sorted it out.')
          }
        })
        d.choice(PFX + '_ASK_LATER // Let me think on it.', (a) => {
          a.hero(PFX + '_LATER_01', 'Let me think on it.')
          a.npc(PFX + '_LATER_02', 'Sensible. It\'s not a thing to rush. I\'ll be here.')
        })
      }
    },

    // ── ongoing flavour once you serve THIS master (optional colour) ──
    {
      id: PFX + '_ONGOING',
      npcId,
      nr: 21,
      permanent: true,
      text: 'How goes the work, master?',
      condition: () => isApprenticeOf(masterId),
      run: (d) => {
        d.hero(PFX + '_ONGOING_01', 'How goes the work, master?')
        d.npc(
          PFX + '_ONGOING_02',
          '(grunts) Same as ever — too much of it and not enough hands. Lucky I took you on. Now stop talking and make yourself useful.'
        )
      }
    }
  ]
}
