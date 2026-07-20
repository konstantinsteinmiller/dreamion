import type { DialogueDef } from '../../defs/DialogueDef'
import { guild } from '../../systems/guild'
import { playerStats } from '../../stats'
import { startQuest, addQuestEntry, setQuestState } from '../../systems/quests'

/**
 * DIA_PRINCESS — Princess Ravenna, heir to the crown, pacing the castle gate
 * like it is a fencing yard. Haughty, blade-mad, amused-mocking: the guard
 * bow instead of parrying, the court flatters instead of fighting, and she
 * is BORED. Respect from her is earned in bruises, never granted.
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
      d.npc('DIA_PRINCESS_HELLO_01', 'So they let anything up the stairs now. At least you walk like you\'ve been hit before.')
      d.hero('DIA_PRINCESS_HELLO_02', 'Highness. I was told to bow.')
      d.npc('DIA_PRINCESS_HELLO_03', 'The guard bow. That is why they are furniture. I care whether you can FIGHT — nothing else.')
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
      d.hero('DIA_PRINCESS_ABOUT_01', 'What does an heir do all day up here?')
      d.npc('DIA_PRINCESS_ABOUT_02', 'Waits. So I drill — footwork on the parapet at dawn. The drop keeps you honest.')
      d.npc('DIA_PRINCESS_ABOUT_03', 'One day something big climbs out of that dungeon. The crown had better still know how to hold a sword.')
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
      d.hero('DIA_PRINCESS_GAUNTLET_01', 'Test me, then.')
      d.npc('DIA_PRINCESS_GAUNTLET_02', '(amused) You? Well — it would make a change from furniture. My gauntlet: three rungs, no bowing.')
      d.npc('DIA_PRINCESS_GAUNTLET_03', 'Rung one: come back worth twenty-five. Strength or dexterity, I am not particular — Theodor and Leoniras teach at the guild.')
      d.npc('DIA_PRINCESS_GAUNTLET_04', 'Most quit at rung one. You look like most.')
      d.choice('DIA_PRINCESS_GAUNTLET_YES // I\'ll take it.', (a) => {
        a.hero('DIA_PRINCESS_GAUNTLET_ACCEPT', 'I\'ll take your gauntlet.')
        a.npc('DIA_PRINCESS_GAUNTLET_ACCEPT_REPLY', 'We shall see. Go sweat — and don\'t come back softer than you left.')
        a.setFlag('hg_stage', 1)
        startQuest('q_heirsGauntlet', 'quest.heirsGauntlet.name', 'quest.heirsGauntlet.e1')
      })
      d.choice('DIA_PRINCESS_GAUNTLET_NO // Some other time.', (a) => {
        a.hero('DIA_PRINCESS_GAUNTLET_DECLINE', 'Some other time.')
        a.npc('DIA_PRINCESS_GAUNTLET_DECLINE_REPLY', 'Mm. The guard say that too. Right before they bow.')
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
      d.hero('DIA_PRINCESS_GAUNTLET_1_01', 'Measure me again.')
      d.npc('DIA_PRINCESS_GAUNTLET_1_02', 'Stand still. Grip … stance … twenty-five and change. So the drifter can sweat after all.')
      d.npc('DIA_PRINCESS_GAUNTLET_1_03', 'Rung two: wargs, in the Mountain dark below. Eight, by your own hand — the guild\'s ledger will vouch.')
      d.hero('DIA_PRINCESS_GAUNTLET_1_04', 'Eight wargs. Anything for style?')
      d.npc('DIA_PRINCESS_GAUNTLET_1_05', 'Style is keeping both arms. Go.')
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
      d.npc('DIA_PRINCESS_WARG_WAIT_02', 'Eight. The number was not a suggestion. Back down the hole with you.')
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
      d.hero('DIA_PRINCESS_GAUNTLET_2_01', 'Eight wargs. Count them.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_02', 'I read the ledger before you opened your mouth. Eight, clean — not bad, for a commoner.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_03', 'Last rung: the Frozen Waste. Ice wolves — faster than wargs, and they hunt YOU back. Four will do.')
      d.hero('DIA_PRINCESS_GAUNTLET_2_04', 'Wolves again. You have a theme.')
      d.npc('DIA_PRINCESS_GAUNTLET_2_05', 'Wolves respect nothing and test everything. Dress warm.')
    },
    onFinished: (d) => {
      d.giveItem('itmi_gold', 150)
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
      d.hero('DIA_PRINCESS_GAUNTLET_3_01', 'Four ice wolves. Done.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_02', '(grudging) Three rungs, no bowing. Fine — you are not furniture. Few hear that from me.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_03', 'Take this — my victor\'s draught, brewed for whoever beat the gauntlet. I expected to drink it myself.')
      d.hero('DIA_PRINCESS_GAUNTLET_3_04', 'Then I\'ll drink it slowly.')
      d.npc('DIA_PRINCESS_GAUNTLET_3_05', 'Drink it FAST and get stronger. Next time you climb those stairs, we spar.')
    },
    onFinished: (d) => {
      d.giveItem('itpo_elixirStr', 1)
      d.giveItem('itmi_gold', 150)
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
      d.hero('DIA_PRINCESS_SPAR_01', 'Ready for that spar?')
      d.npc('DIA_PRINCESS_SPAR_02', 'Always. But Mother calls skewering the crown\'s champion "poor statecraft". Soon. Keep your guard up.')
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
