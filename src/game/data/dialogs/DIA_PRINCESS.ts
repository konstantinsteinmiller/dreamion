import type { DialogueDef } from '../../defs/DialogueDef'
import { guild } from '../../systems/guild'
import { playerStats } from '../../stats'
import { startQuest, addQuestEntry, setQuestState } from '../../systems/quests'

/**
 * DIA_PRINCESS — Princess Ravenna, heir to the crown, pacing the castle gate
 * like it is a fencing yard. Blunt, blade-mad, allergic to ceremony: the
 * guard bow instead of parrying, the court flatters instead of fighting, and
 * she is BORED. Respect from her is earned in bruises, never granted.
 *
 * THE HEIR'S GAUNTLET (`q_heirsGauntlet`) — a training/combat ladder,
 * sequential via `hg_stage` (0..4):
 *
 *   1. WORTH TWENTY-FIVE — bring strength OR dexterity to 25 (Theodor and
 *      Leoniras teach at the guild; elixirs and rings count — she checks the
 *      arm you swing with, not the receipts).
 *   2. THE WOLF MONTH — eight wargs from the Mountain dark, counted against
 *      the guild's lifetime kill ledger from the stage's start (`hg_warg_base`).
 *   3. TEETH OF THE ICE — four ice wolves from the Frozen Waste, same ledger
 *      (`hg_ice_base`): faster, colder, and they hunt back.
 *   4. Her verdict — and her own victor's draught (`elixirStr`).
 *
 * Voice-over: `public/speech/<locale>/princess/<LINE_ID>.ogg`. German
 * parallel script: `DIA_PRINCESS.de.ts`.
 */

const npcId = 'princess'

const wargsFelled = (base: number): number => Math.max(0, (guild.value.kills['warg'] ?? 0) - base)
const iceWolvesFelled = (base: number): number => Math.max(0, (guild.value.kills['iceWolf'] ?? 0) - base)
const WARG_NEED = 8
const ICE_NEED = 4
/** Stage 1's bar: one martial attribute at 25 (base 10; trained, ringed or brewed). */
const provedArm = (): boolean => playerStats.value.strength >= 25 || playerStats.value.dexterity >= 25

export const DIA_PRINCESS: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_PRINCESS_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Highness.',
    run: (d) => {
      d.npc('DIA_PRINCESS_HELLO_01', 'Finally. Someone who walks like they have been hit before. Do you know what the castle guard do when I ask for a sparring match? They BOW.')
      d.hero('DIA_PRINCESS_HELLO_02', 'Highness. Bowing is safer. I have met your father.')
      d.npc('DIA_PRINCESS_HELLO_03', 'Father weighs people. Mother prices them. I only care whether they can FIGHT — everything else is furniture.')
    }
  },

  // ── PERMANENT topic: the heir's lot ──
  {
    id: 'DIA_PRINCESS_ABOUT',
    npcId,
    nr: 2,
    permanent: true,
    text: 'What does an heir do all day?',
    run: (d) => {
      d.hero('DIA_PRINCESS_ABOUT_01', 'What does an heir do all day, up here above the town?')
      d.npc('DIA_PRINCESS_ABOUT_02', 'Waits. For a throne I do not want yet and a war nobody schedules. So I drill. Footwork on the parapet at dawn — the drop keeps you honest.')
      d.npc('DIA_PRINCESS_ABOUT_03', 'One day something will climb out of that dungeon bigger than the guild\'s notice board. When it does, the crown had better still know which end of a sword is which.')
    }
  },

  // ── THE GAUNTLET: the offer (stage 0 → 1) ──
  {
    id: 'DIA_PRINCESS_GAUNTLET',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Test me, then.',
    condition: (d) => d.getFlag<number>('hg_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_PRINCESS_GAUNTLET_01', 'Test me, then. Unless the heir only spars with furniture.')
      d.npc('DIA_PRINCESS_GAUNTLET_02', 'Oh, I LIKE you. Very well — my gauntlet, three rungs, no bowing.')
      d.npc('DIA_PRINCESS_GAUNTLET_03', 'Rung one: come back worth twenty-five. Arm or eye — strength or dexterity, I am not particular. Theodor and Leoniras teach at the guild for anyone willing to sweat.')
      d.npc('DIA_PRINCESS_GAUNTLET_04', 'A blade is a promise, adventurer. Rung one is proving your body can keep it.')
      d.choice('DIA_PRINCESS_GAUNTLET_YES // I\'ll take your gauntlet.', (a) => {
        a.hero('DIA_PRINCESS_GAUNTLET_ACCEPT', 'I\'ll take your gauntlet. All three rungs.')
        a.npc('DIA_PRINCESS_GAUNTLET_ACCEPT_REPLY', 'Then go sweat. And do NOT come back rounder than you left — I will check.')
        a.setFlag('hg_stage', 1)
        startQuest('q_heirsGauntlet', 'quest.heirsGauntlet.name', 'quest.heirsGauntlet.e1')
      })
      d.choice('DIA_PRINCESS_GAUNTLET_NO // Some other time.', (a) => {
        a.hero('DIA_PRINCESS_GAUNTLET_DECLINE', 'Some other time.')
        a.npc('DIA_PRINCESS_GAUNTLET_DECLINE_REPLY', 'Mm. That is what the guard say. Right before they bow.')
      })
    }
  },

  // ── stage 1 turn-in: worth twenty-five ──
  {
    id: 'DIA_PRINCESS_GAUNTLET_1',
    npcId,
    nr: 3,
    text: 'Measure me again, Highness.',
    condition: (d) => d.getFlag<number>('hg_stage', 0) === 1 && provedArm(),
    run: (d) => {
      d.hero('DIA_PRINCESS_GAUNTLET_1_01', 'Measure me again, Highness. The training yard sends its regards.')
      d.npc('DIA_PRINCESS_GAUNTLET_1_02', 'Stand still. Shoulders… grip… stance. Twenty-five and change. You actually DID it — the guard usually retire to the tavern around rung one.')
      d.npc('DIA_PRINCESS_GAUNTLET_1_03', 'Rung two: wargs. The Mountain dark below keeps a pack of them, all teeth and bad intentions. Eight, by your own hand — the guild\'s ledger will vouch, they count everything.')
      d.hero('DIA_PRINCESS_GAUNTLET_1_04', 'Eight wargs. Any style points on offer?')
      d.npc('DIA_PRINCESS_GAUNTLET_1_05', 'Style is what I call still having both arms afterwards. Go.')
    },
    onFinished: (d) => {
      d.grantXp(150)
      d.setFlag('hg_stage', 2)
      d.setFlag('hg_warg_base', guild.value.kills['warg'] ?? 0)
      addQuestEntry('q_heirsGauntlet', 'quest.heirsGauntlet.e2')
    }
  },

  // ── stage 2, in progress ──
  {
    id: 'DIA_PRINCESS_WARG_WAIT',
    npcId,
    nr: 4,
    permanent: true,
    text: 'About the wargs…',
    condition: (d) => d.getFlag<number>('hg_stage', 0) === 2 && wargsFelled(d.getFlag<number>('hg_warg_base', 0)) < WARG_NEED,
    run: (d) => {
      d.hero('DIA_PRINCESS_WARG_WAIT_01', 'About the wargs…')
      d.npc('DIA_PRINCESS_WARG_WAIT_02', 'Eight, adventurer. If the number were negotiable, it would be a court matter, and you would be bowing. Back down the hole with you.')
    }
  },

  // ── stage 2 turn-in: the wolf month ──
  {
    id: 'DIA_PRINCESS_GAUNTLET_2',
    npcId,
    nr: 3,
    text: 'Eight wargs, Highness.',
    condition: (d) => d.getFlag<number>('hg_stage', 0) === 2 && wargsFelled(d.getFlag<number>('hg_warg_base', 0)) >= WARG_NEED,
    run: (d) => {
      d.hero('DIA_PRINCESS_GAUNTLET_2_01', 'Eight wargs, Highness. The Mountain dark is short one pack.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_02', 'I checked the guild\'s ledger before you opened your mouth. Eight, clean. You are turning out to be terrible news for furniture everywhere.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_03', 'Last rung, and it bites back: the Frozen Waste. Ice wolves — faster than wargs, colder than the court, and they hunt YOU while you hunt them. Four will do.')
      d.hero('DIA_PRINCESS_GAUNTLET_2_04', 'Wargs, then ice wolves. Your gauntlet has a theme, Highness.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_05', 'Wolves respect nothing and test everything. Exactly like an heir. Dress warm.')
    },
    onFinished: (d) => {
      d.giveItem('gold', 150)
      d.grantXp(200)
      d.setFlag('hg_stage', 3)
      d.setFlag('hg_ice_base', guild.value.kills['iceWolf'] ?? 0)
      addQuestEntry('q_heirsGauntlet', 'quest.heirsGauntlet.e3')
    }
  },

  // ── stage 3 turn-in → the verdict ──
  {
    id: 'DIA_PRINCESS_GAUNTLET_3',
    npcId,
    nr: 3,
    text: 'The ice wolves are done.',
    condition: (d) => d.getFlag<number>('hg_stage', 0) === 3 && iceWolvesFelled(d.getFlag<number>('hg_ice_base', 0)) >= ICE_NEED,
    run: (d) => {
      d.hero('DIA_PRINCESS_GAUNTLET_3_01', 'Four ice wolves, Highness. The Frozen Waste bites softer tonight.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_02', 'Strength, a wolf pack, and the ice. Three rungs, no bowing, no excuses. Congratulations — you are officially not furniture.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_03', 'Take this. My victor\'s draught — I brewed it for whoever finally beat my gauntlet. I confess I expected to drink it myself out of spite.')
      d.hero('DIA_PRINCESS_GAUNTLET_3_04', 'Then I\'ll drink it slowly, Highness. Out of respect.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_05', 'Drink it FAST and get stronger. Next time you climb those stairs, we spar. And I do not bow either.')
    },
    onFinished: (d) => {
      d.giveItem('elixirStr', 1)
      d.giveItem('gold', 150)
      d.grantXp(300)
      d.setFlag('hg_stage', 4)
      setQuestState('q_heirsGauntlet', 'success', 'quest.heirsGauntlet.done')
    }
  },

  // ── PERMANENT epilogue ──
  {
    id: 'DIA_PRINCESS_SPAR',
    npcId,
    nr: 5,
    permanent: true,
    text: 'Ready for that spar, Highness?',
    condition: (d) => d.getFlag<number>('hg_stage', 0) >= 4,
    run: (d) => {
      d.hero('DIA_PRINCESS_SPAR_01', 'Ready for that spar, Highness?')
      d.npc('DIA_PRINCESS_SPAR_02', 'Always. But Mother says running the crown\'s champion through before breakfast is "poor statecraft". Soon, adventurer. Keep your guard up on the stairs.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_PRINCESS_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Keep your guard up, Highness. (END)',
    run: (d) => d.end()
  }
]
