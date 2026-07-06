import type { DialogueDef } from '../defs/DialogueDef'
import { startQuest, hasQuest } from '../systems/quests'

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
      api.giveItem('scrollReturn', 1)
      api.say('hero', 'dungeon.gotScroll')
      startQuest('q_dungeonScroll', 'dungeon.enter', 'dungeon.intro1')
    }
  },
  { id: 'dungeon-guide-exit', npcId: 'dungeon-guide', nr: 999, permanent: true, descriptionKey: 'dia.exit', run: (api) => api.end() }
]

export const TOWN_DIALOGUES: DialogueDef[] = [
  ...dungeonGuide,
  ...trader('town-merchant', 'town.merchant1'),
  ...trader('town-smith', 'town.smith1'),
  ...chatter('town-citizen', 'town.citizen1', 'town.citizen2'),
  ...chatter('town-guard', 'town.guard1', 'town.guard2'),
  ...chatter('town-noble', 'town.noble1', 'town.noble2'),
  ...chatter('town-mayor', 'town.mayor1', 'town.mayor2')
]
