import type { DialogueDef } from '../../defs/DialogueDef'
import { deepestFloor } from '../../systems/dungeonProgress'

/**
 * DIA_GUILDMASTER — Guildmaster Aldwin, upstairs in the Adventurers Guild.
 *
 * A worked example of the whole dialogue system, authored Gothic-2 style with
 * inline text + per-line LINE_IDs (each is a drag-and-drop voice-over file at
 * `public/speech/<locale>/guildmaster/<LINE_ID>.ogg`). It demonstrates:
 *   • an IMPORTANT greeting that auto-plays the first time you approach
 *   • PERMANENT topics that stay selectable (about, rumours)
 *   • a quest with accept / decline SUB-CHOICES and CONDITION gating
 *   • a turn-in that only appears once you've reached floor 8, paying out in
 *     `onFinished` (runs after the lines finish)
 *   • the Daedalus one-liner form  `d.say('LINE_ID // > text')`
 *   • the EXIT info calling `d.end()` (AI_StopProcessInfos)
 */

const npcId = 'guildmaster'

export const DIA_GUILDMASTER: DialogueDef[] = [
  // ── IMPORTANT greeting — auto-runs the first time you talk to him ──
  {
    id: 'DIA_GUILDMASTER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Greetings again, Guildmaster.',
    run: (d) => {
      d.npc('DIA_GUILDMASTER_HELLO_01', 'Well met. I am Aldwin, master of this guild.')
      d.hero('DIA_GUILDMASTER_HELLO_02', 'A pleasure. I am looking for honest work.')
      d.npc('DIA_GUILDMASTER_HELLO_03', 'Honest work is all we deal in here. Ask, and I shall answer.')
    }
  },

  // ── PERMANENT topic: about the guild (repeatable) ──
  {
    id: 'DIA_GUILDMASTER_ABOUT',
    npcId,
    nr: 2,
    permanent: true,
    text: 'What is this guild?',
    run: (d) => {
      d.hero('DIA_GUILDMASTER_ABOUT_01', 'What is this guild, exactly?')
      d.npc('DIA_GUILDMASTER_ABOUT_02', 'The Adventurers Guild. We send the brave into the depths below Dreamis, and we pay for what they bring back.')
      d.npc('DIA_GUILDMASTER_ABOUT_03', 'Clear a floor of the dungeon, and your name rises with it.')
    }
  },

  // ── QUEST offer: condition-gated, with accept / decline sub-choices ──
  {
    id: 'DIA_GUILDMASTER_TASK',
    npcId,
    nr: 5,
    text: 'Do you have work for me?',
    permanent: true,
    condition: (d) => !d.getFlag('gm_task_active', false) && !d.getFlag('gm_task_done', false),
    run: (d) => {
      d.hero('DIA_GUILDMASTER_TASK_01', 'Do you have work for me?')
      d.npc('DIA_GUILDMASTER_TASK_02', 'As it happens — the 8th floor, the Frozen Waste, crawls with ice beasts. An Ice Golem holds its heart.')
      d.npc('DIA_GUILDMASTER_TASK_03', 'Thin out their numbers, and the guild will pay you well.')
      // sub-choices carry a stable CHOICE_ID (before the `//`) so they localise
      // like a line — see DIA_GUILDMASTER.de.ts
      d.choice('DIA_GUILDMASTER_TASK_YES // I accept the task.', (a) => {
        a.hero('DIA_GUILDMASTER_TASK_ACCEPT', 'Consider it done.')
        a.npc('DIA_GUILDMASTER_TASK_ACCEPT_REPLY', 'Good. Speak to the Warden by the portal — she will send you down.')
        a.setFlag('gm_task_active', true)
      })
      d.choice('DIA_GUILDMASTER_TASK_NO // Not right now.', (a) => {
        a.hero('DIA_GUILDMASTER_TASK_DECLINE', 'Not right now.')
        a.npc('DIA_GUILDMASTER_TASK_DECLINE_REPLY', 'The offer stands. The ice is patient.')
      })
    }
  },

  // ── QUEST turn-in: only shows once accepted AND you've reached floor 8.
  //    The reward is paid in onFinished, after the lines finish playing. ──
  {
    id: 'DIA_GUILDMASTER_TURNIN',
    npcId,
    nr: 4,
    text: 'About that frost-beast task…',
    condition: (d) => d.getFlag('gm_task_active', false) && !d.getFlag('gm_task_done', false) && deepestFloor.value >= 8,
    run: (d) => {
      d.hero('DIA_GUILDMASTER_TURNIN_01', 'The frost beasts are thinned. Their ice is a little quieter now.')
      d.npc('DIA_GUILDMASTER_TURNIN_02', 'Ha! Word travels fast — they say the Golem itself fell silent. Here is your due, and the guild remembers a debt.')
    },
    onFinished: (d) => {
      d.giveItem('itmi_gold', 250)
      d.grantXp(200)
      d.setFlag('gm_task_done', true)
    }
  },

  // ── Test
  {
    id: 'DIA_GUILDMASTER_RANKUP',
    npcId,
    nr: 4,
    text: 'Whats the best way to rank up?',
    condition: (d) => true,
    run: (d) => {
      d.hero('DIA_GUILDMASTER_RANKUP_01', 'Whats the best way to rank up?')
      d.npc('DIA_GUILDMASTER_RANKUP_02', `That's a little bit tricky. There are multiple ways.`)
      d.npc('DIA_GUILDMASTER_RANKUP_03', `Basically the easiest way to get experience and guild points is to collect mushrooms and raw meat from low monsters.`)
      d.npc('DIA_GUILDMASTER_RANKUP_04', `Once you grew stronger and have acquired some additional strength or dexterity, you can start hunting bigger monsters for higher rewards.`)
    },
    onFinished: (d) => {
      d.grantXp(10)
    }
  },

  // ── PERMANENT topic authored in the Daedalus one-liner form ──
  {
    id: 'DIA_GUILDMASTER_RUMOR',
    npcId,
    nr: 6,
    permanent: true,
    text: 'Any rumours worth hearing?',
    run: (d) => {
      d.say('DIA_GUILDMASTER_RUMOR_01 // > Any rumours worth hearing?')
      d.say('DIA_GUILDMASTER_RUMOR_02 // They say the frozen sea hides a gate that shows itself only to those who walk the long way round.')
    }
  },

  // ── EXIT — AI_StopProcessInfos ──
  {
    id: 'DIA_GUILDMASTER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I must be going. (END)',
    run: (d) => d.end()
  }
]
