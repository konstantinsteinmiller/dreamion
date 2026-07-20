import type { DialogueDef } from '../../defs/DialogueDef'

/**
 * DIA_TOWN_GUARD — the shared conversation for EVERY town guard (an ambient
 * militia NPC). All guard world-spots open `startDialogue({ npcId: 'town-guard' })`,
 * so one script serves them all; each speaks under its own display name.
 *
 * Voice: the watch. Suspicion is the job — curt, weary, condescending to a
 * nobody, judges by the look of you, no welcome and no flattery (see the
 * g2-speech-model skill, §4 guards). Three permanent topics, no auto-greeting
 * (guards are everywhere — an `important` hello would fire on every sighting).
 *
 * NOTE the guard only reaches this script when the player is UNARMED and owes
 * no fine — WorldScene gates a drawn blade / an open fine ahead of it (a guard
 * barks you down or points you to the barracks instead of chatting).
 */

const npcId = 'town-guard'

// The four bored answers to "Anything new in town?" — one is picked at random
// per ask. Kept as stable LINE_IDs so each can carry its own voice-over. The
// dungeon pointer is deliberately first (the one line the design wants heard).
const NEWS_ANSWERS: Array<[string, string]> = [
  ['DIA_TOWN_GUARD_NEWS_DUNGEON', 'There\'s a dungeon under this town. You get into it through the blue portal — you\'ll find it yourself, I don\'t doubt. But that\'s hardly NEW, is it.'],
  ['DIA_TOWN_GUARD_NEWS_TAXES', '(snorts) New? Same walls, same watch, same taxes. If anything NEW happened in Dreamis I expect I\'d have slept through it.'],
  ['DIA_TOWN_GUARD_NEWS_CART', 'Nothing that concerns your sort. A cart threw a wheel on the market street and held up the fish. That\'s the day\'s excitement, boy.'],
  ['DIA_TOWN_GUARD_NEWS_GOSSIP', 'Do I look like I trade in gossip? Ask the fishwives at the harbour — talk\'s their trade. I watch the gate.']
]

export const DIA_TOWN_GUARD: DialogueDef[] = [
  // ── 1. money ──
  {
    id: 'DIA_TOWN_GUARD_MONEY',
    npcId,
    nr: 1,
    permanent: true,
    text: 'How can I make money?',
    run: (d) => {
      d.hero('DIA_TOWN_GUARD_MONEY_01', 'How can I make money around here?')
      d.npc('DIA_TOWN_GUARD_MONEY_02', '(gruff) The same way as everyone else, boy — you WORK for it. Nobody in this town presses coin into a stranger\'s hand for his pretty face.')
      d.npc('DIA_TOWN_GUARD_MONEY_03', 'Kill something that needs killing and bring back the hide or the horns — that fetches a price. Or take honest work off someone. Gold doesn\'t come looking for YOU.')
    }
  },

  // ── 2. work ──
  {
    id: 'DIA_TOWN_GUARD_WORK',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Where can I find work?',
    run: (d) => {
      d.hero('DIA_TOWN_GUARD_WORK_01', 'Where can I find work?')
      d.npc('DIA_TOWN_GUARD_WORK_02', 'The Adventurers\' Guild. That\'s where your sort goes — they hand out bounties to anyone desperate enough to take them. Start there.')
      d.npc('DIA_TOWN_GUARD_WORK_03', 'Past that, ask the tradesfolk. Smith Gorlan always wants a back that isn\'t his, and he\'s not the only one. Make yourself useful and they\'ll remember it. Or don\'t, and they won\'t.')
    }
  },

  // ── 3. news — a random one of four bored answers ──
  {
    id: 'DIA_TOWN_GUARD_NEWS',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Anything new in town?',
    run: (d) => {
      d.hero('DIA_TOWN_GUARD_NEWS_01', 'Anything new in town?')
      const [id, text] = NEWS_ANSWERS[Math.floor(Math.random() * NEWS_ANSWERS.length)]!
      d.npc(id, text)
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_TOWN_GUARD_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Nothing. (END)',
    run: (d) => d.end()
  }
]
