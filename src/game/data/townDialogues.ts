import type { DialogueDef } from '../defs/DialogueDef'
import { startQuest, hasQuest } from '../systems/quests'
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
