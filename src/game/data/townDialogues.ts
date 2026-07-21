import type { DialogueDef } from '../defs/DialogueDef'
import { startQuest, hasQuest, addNote } from '../systems/quests'
import { pendingRescue, clearPendingRescue } from '../systems/rescue'
import { deepestFloor } from '../systems/dungeonProgress'
import { gameEvents } from '../events'
import { guildRank, guildPoints, nextRankThreshold, canRankUp, isMaxRank } from '../systems/guild'

/**
 * Generic town conversations for Dreamis. NPCs share a dialogue by their
 * `dialogue` id (several citizens reuse `town-citizen`), so a handful of
 * definitions populate the whole town. Merchants/smiths open the trade
 * screen via `api.trade()`; the scene routes it to that NPC's stock.
 */

const chatter = (npcId: string, greetKey: string, replyKey: string, talkChoice = 'town.talkChoice'): DialogueDef[] => [
  {
    id: `${npcId}-hello`, npcId, nr: 1, important: true,
    run: (api) => api.say('npc', greetKey), descriptionKey: `town.${talkChoice.split('.')[1]}`
  },
  {
    id: `${npcId}-talk`, npcId, nr: 2, permanent: true, descriptionKey: talkChoice,
    run: (api) => { api.say('npc', greetKey); api.say('hero', replyKey) }
  },
  { id: `${npcId}-exit`, npcId, nr: 999, permanent: true, descriptionKey: 'dia.exit', run: (api) => api.end() }
]

const trader = (npcId: string, greetKey: string): DialogueDef[] => [
  {
    id: `${npcId}-hello`, npcId, nr: 1, important: true,
    run: (api) => api.say('npc', greetKey), descriptionKey: 'town.tradeChoice'
  },
  {
    id: `${npcId}-trade`, npcId, nr: 2, permanent: true, trade: true, descriptionKey: 'town.tradeChoice',
    run: (api) => { api.say('npc', 'town.tradeLine'); api.trade() }
  },
  { id: `${npcId}-exit`, npcId, nr: 999, permanent: true, descriptionKey: 'dia.exit', run: (api) => api.end() }
]

/** The dungeon warden: explains the dungeon and hands over the first Scroll
 *  of Return (once). */
const dungeonGuide: DialogueDef[] = [
  {
    id: 'dungeon-guide-hello', npcId: 'dungeon-guide', nr: 1, important: true, descriptionKey: 'town.talkChoice',
    run: (api) => { api.say('npc', 'dungeon.intro1'); api.say('npc', 'dungeon.intro3') }
  },
  {
    id: 'dungeon-guide-scroll', npcId: 'dungeon-guide', nr: 2, descriptionKey: 'dungeon.enter',
    condition: () => !hasQuest('q_dungeonScroll'),
    run: (api) => {
      api.say('npc', 'dungeon.intro2')
      api.giveItem('itmi_scrollReturn', 1)
      api.say('hero', 'dungeon.gotScroll')
      startQuest('q_dungeonScroll', 'dungeon.enter', 'dungeon.intro1')
    }
  },
  {
    // SHORTCUT fast-travel: once you've entered the dungeon, the warden can open
    // the portal straight to any floor you've reached. One choice per floor,
    // generated from `deepestFloor` — auto-extends as new floors are added.
    id: 'dungeon-guide-travel', npcId: 'dungeon-guide', nr: 3, permanent: true, descriptionKey: 'dungeon.jumpAsk',
    condition: () => hasQuest('q_dungeonScroll'),
    run: (api) => {
      api.say('npc', 'dungeon.jumpIntro')
      for (let f = 1; f <= deepestFloor.value; f++) api.choice('dungeon.jumpFloor', (a) => a.travel(f), { floor: f })
      api.choice('dia.exit', (a) => a.end())
    }
  },
  { id: 'dungeon-guide-exit', npcId: 'dungeon-guide', nr: 999, permanent: true, descriptionKey: 'dia.exit', run: (api) => api.end() }
]

/** The Adventurers' Guild receptionist: greets, explains the rank ladder, opens
 *  the notice board, and briefs the rank-up trial when the player is eligible. */
const guildReceptionist: DialogueDef[] = [
  {
    id: 'guild-recep-hello', npcId: 'guild-receptionist', nr: 1, important: true, descriptionKey: 'town.talkChoice',
    run: (api) => { api.say('npc', 'guild.hello1'); api.say('npc', 'guild.hello2') }
  },
  {
    id: 'guild-recep-board', npcId: 'guild-receptionist', nr: 2, permanent: true, descriptionKey: 'guild.seeBoard',
    run: (api) => { api.say('npc', 'guild.boardLine'); gameEvents.emit('guild:open', {}); api.end() }
  },
  {
    id: 'guild-recep-rank', npcId: 'guild-receptionist', nr: 3, permanent: true, descriptionKey: 'guild.askRank',
    run: (api) => {
      api.say('npc', 'guild.rankInfo', { rank: guildRank.value, pts: guildPoints.value, next: nextRankThreshold.value ?? guildPoints.value })
      if (isMaxRank.value) api.say('npc', 'guild.rankMax')
      else if (canRankUp.value) api.say('npc', 'guild.rankReady')
    }
  },
  {
    // the rank-up trial briefing — only while eligible
    id: 'guild-recep-trial', npcId: 'guild-receptionist', nr: 4, permanent: true, descriptionKey: 'guild.askTrial',
    condition: () => canRankUp.value,
    run: (api) => {
      api.say('npc', 'guild.trialBrief')
      api.say('npc', 'guild.trialGo')
      gameEvents.emit('guild:open', {})
      api.end()
    }
  },
  {
    // ── ADVENTURERS' REGISTRATION — one-time: signs the newcomer onto the roster
    //    and issues the guild's starter kit (short sword + shortbow + 20 arrows).
    //    Non-permanent, so the topic drops off once told → grants exactly once. ──
    id: 'guild-recep-register', npcId: 'guild-receptionist', nr: 5, text: 'Sign me onto the roster. (Signup)',
    run: (api) => {
      api.hero('GUILD_REG_HERO', 'Sign me onto the roster.')
      api.npc('GUILD_REG_01', "(finally looks up) Fresh blood, is it. Fine — a name in the ledger and you're guild. We always need bodies for the deep.")
      api.npc('GUILD_REG_02', "Here. A short sword, a shortbow, a score of arrows — GUILD issue. We don't send new blood down there bare-handed. Lose them and that's your worry, not mine.")
      api.giveItem('itmw_swordShort', 1)
      api.giveItem('itrw_bowShort', 1)
      api.giveItem('itmu_arrow', 20)
      // ── the RESCUE deal (the death mechanic Aria explains at signup) ──
      api.npc('GUILD_REG_03', "And another thing — start dying down there and you won't end up in some beast's belly. The guild hauls its own out before the jaws close. We look after the names on the ledger.")
      api.npc('GUILD_REG_04', "It costs you, mind. A TENTH of every coin you're carrying, skimmed when we drag you back up. Cheap, for your hide. A fair deal, I'd say.")
    }
  },
  {
    // ── GUILD RESCUE arrival: auto-runs (important, lowest nr) when the dungeon
    //    death-rescue drops the player at the desk with a pending rescue. Comments
    //    on the 10%-gold toll, clears the pending rescue, then releases the player.
    //    Gated on `pendingRescue()`, so it is invisible on every ordinary talk. ──
    id: 'guild-recep-rescue', npcId: 'guild-receptionist', nr: 0, important: true, permanent: true,
    text: 'What happened?',
    condition: () => pendingRescue() !== null,
    run: (api) => {
      const g = pendingRescue() ?? 0
      if (g > 0) {
        api.npc('GUILD_RESCUE_01', `(glances up from the ledger) Back in one piece — near enough. That's ${g} coins the lighter for the hauling — the guild's fee, just as I told you. No refunds, before you ask.`)
      } else {
        api.npc('GUILD_RESCUE_01', "(glances up from the ledger) Back in one piece — near enough. Not a coin on you worth the taking, so the hauling's on the house this once. Don't make a habit of it.")
      }
      api.npc('GUILD_RESCUE_02', "Now off with you. The deep won't clear itself, and I've a ledger to keep.")
      clearPendingRescue()
      api.end()
    }
  },
  {
    // ── "How can I become stronger?" — points to the guild's three teachers and
    //    files a journal note with their names + what each trains. ──
    id: 'guild-recep-stronger', npcId: 'guild-receptionist', nr: 6, permanent: true, text: 'How can I become stronger?',
    run: (api) => {
      api.hero('GUILD_STR_HERO', 'How can I become stronger?')
      api.npc('GUILD_STR_01', "(dry) Muscle, aim or magic — you don't grow those swinging at air. We keep teachers for it, under this very roof.")
      api.npc('GUILD_STR_02', 'Theodor drills strength and the blade. Leoniras, the bow and a quick hand. Konstantin, mana and the circles. Pay them in Learning Points — and you earn THOSE killing things in the deep.')
      if (!hasQuest('n_trainers')) addNote('n_trainers', 'note.trainers.name', 'note.trainers.text')
    }
  },
  {
    // ── "Where do I start?" — the two roads: brave the portal now, or earn an
    //    apprentice's place first. Opens the umbrella apprenticeship quest; the
    //    craftsmen's own apprentice topics open it too (startQuest is idempotent). ──
    id: 'guild-recep-start', npcId: 'guild-receptionist', nr: 7, permanent: true, text: 'Where do I start?',
    run: (api) => {
      api.hero('GUILD_START_HERO', 'Where do I start?')
      api.npc('GUILD_START_01', "(shrugs) Depends how fond you are of your skin. If you're brave — or stupid — the portal's right there. Straight down into the dungeon. That sort we mostly don't see twice.")
      api.npc('GUILD_START_02', "The careful ones make themselves useful up here first. Talk to the craftsmen in town, do their work, earn an apprentice's place. Better gear, a full belly and a master at your back before you ever meet a monster. Your choice.")
      startQuest('q_apprenticeship', 'quest.apprenticeship.name', 'quest.apprenticeship.e1')
    }
  },
  { id: 'guild-recep-exit', npcId: 'guild-receptionist', nr: 999, permanent: true, descriptionKey: 'dia.exit', run: (api) => api.end() }
]

export const TOWN_DIALOGUES: DialogueDef[] = [
  ...dungeonGuide,
  ...guildReceptionist,
  ...trader('town-merchant', 'town.merchant1'),
  ...trader('town-smith', 'town.smith1'),
  ...trader('town-bjoern', 'town.bjoern1'),
  ...chatter('town-citizen', 'town.citizen1', 'town.citizen2'),
  // NOTE: guards ('town-guard') now use the hand-authored DIA_TOWN_GUARD
  // (money / work / news, G2-voiced) registered via NPC_DIALOGS — not this
  // generic two-line chatter, which would double up under the same npcId.
  ...chatter('town-noble', 'town.noble1', 'town.noble2'),
  ...chatter('town-mayor', 'town.mayor1', 'town.mayor2')
]
