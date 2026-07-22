import type { DialogueDef } from '../../defs/DialogueDef'
import { playerStats } from '../../stats'
import { effectiveStat } from '../../systems/equipment'
import { townWanted } from '../../systems/townArms'
import { gameEvents } from '../../events'
import { dialogueLocale } from '../../systems/dialogueLang'
import { betrayCompanion } from '../../systems/party'
import {
  pickpocketTier, pickpocketGold, pickpocketSucceeds,
  pickpocketDone, markPickpocketDone, ppTarget, type PickpocketTier
} from '../../systems/pickpocket'

/**
 * SHARED pickpocket topic — one "Pickpocket (difficulty)" top-level info per town
 * NPC spot, registered by WorldScene over `world.npcSpots`. There are NO spoken
 * lines (Gothic-2 style): clicking the topic goes straight to a Slip-your-hand /
 * Leave-it choice.
 *
 * The topic shows only when you KNOW the skill, you're facing THIS spot
 * (`ppTarget()` is set by WorldScene before each conversation, so a topic
 * registered under a shared dialogue id like 'town-citizen' only appears for the
 * NPC actually being robbed), you haven't attempted this NPC yet, and you're not
 * already a wanted thief. The difficulty label + gold band come from the mark's
 * dexterity (captured at registration); the attempt is a deterministic dex check.
 */

const TIER_LABEL: Readonly<Record<PickpocketTier, string>> = {
  easy: 'easy', normal: 'normal', hard: 'hard', extreme: 'extremely hard'
}
// German difficulty words. The topic label is DYNAMIC (built from the mark's
// tier), so it can't live in the static `menuLabels.de` table — it localises
// ITSELF via `dialogueLocale()` at render time (the documented pattern for
// `get text()` labels). Sub-choices are static and DO live in `menuLabels.de`.
const TIER_LABEL_DE: Readonly<Record<PickpocketTier, string>> = {
  easy: 'leicht', normal: 'normal', hard: 'schwer', extreme: 'sehr schwer'
}

/** Build the pickpocket topic for one NPC spot (dex captured now). */
export const pickpocketInfo = (spotId: string, dialogueId: string, npcDex: number): DialogueDef => {
  const tier = pickpocketTier(npcDex)
  return {
    id: 'DIA_PP_' + spotId,
    npcId: dialogueId,
    nr: 8, // a normal topic; the greeting (nr 1) still plays first
    permanent: true,
    get text() {
      return dialogueLocale() === 'de'
        ? 'Taschendiebstahl (' + TIER_LABEL_DE[tier] + ')'
        : 'Pickpocket (' + TIER_LABEL[tier] + ')'
    },
    condition: () =>
      playerStats.value.skills.pickpocket >= 1 &&
      ppTarget() === spotId &&
      !pickpocketDone(spotId) &&
      !townWanted.value,
    run: (d) => {
      // straight to the choice — no dialog lines (G2 pickpocket)
      // shared choice ids (not per-spot) so the German labels live as ONE entry
      // each in menuLabels.de; the callbacks are per-run, so sharing ids is safe
      d.choice('DIA_PP_GO // Slip your hand into his purse.', (a) => {
        if (pickpocketSucceeds(effectiveStat('dexterity'), npcDex)) {
          const gold = pickpocketGold(tier)
          a.giveItem('itmi_gold', gold)
          markPickpocketDone(spotId) // the topic is gone forever now
          // robbing a COMPANION burns him forever, clean lift or not — he
          // counts his purse sooner or later, and he knows your hands
          betrayCompanion(spotId)
          a.hero('DIA_PP_WIN_' + spotId, '(lifts ' + gold + ' gold, clean and unseen)')
        } else {
          markPickpocketDone(spotId) // caught — no second try on this mark
          gameEvents.emit('pickpocket:caught', { spotId }) // WorldScene turns him (and his guild) hostile
          a.end() // the talk is over — the street draws steel
        }
      })
      d.choice('DIA_PP_ABORT // Leave it.', (a) => {
        a.hero('DIA_PP_ABORT_' + spotId, '(thinks better of it)') // back to the menu; the topic stays
      })
    }
  }
}
