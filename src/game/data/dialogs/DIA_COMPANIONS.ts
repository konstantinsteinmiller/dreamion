import type { DialogueDef } from '../../defs/DialogueDef'
import { startQuest, setQuestState, questState } from '../../systems/quests'
import { COMPANIONS, type CompanionDef } from '../companions'
import { canJoin, joinParty, leaveParty, isPartyMember, isBetrayed, isCompanionUnlocked, unlockCompanion } from '../../systems/party'
import { pickpocketInfo } from './pickpocketShared'

/**
 * DIA_COMPANIONS — the five recruitable adventurers on the guild mezzanine.
 * One generated file: the FLOW (quest → join → release → betrayed) is
 * identical for all five, the LINES are each their own voice.
 *
 * g2-speech-model: fellow underdogs (§4's friendly-soul exception applies
 * between guildmates), but never impressed by the player — they weigh him
 * like any adventurer weighs a rope he must hang his life on. The betrayed
 * greeting is the earned-contempt register at full force.
 */

interface CompanionLines {
  hello: [string, string, string] // npc, hero, npc
  taskOffer: [string, string] // npc pitch, npc detail
  taskDone: [string, string] // hero handover, npc thanks (unlocks joining)
  joinOk: string
  needRank: string
  full: string
  release: string
  betrayed: string
}

const L: Record<string, CompanionLines> = {
  'comp-sylvie': {
    hello: [
      '(does not look up from a scorched notebook) Mind the sleeve. It is still smouldering, and it is my last good one.',
      'You are one of the guild adventurers?',
      'Sylvie. Fire work — the kind the tower mages call vulgar because it actually kills things. You want something, or you are standing in my light.'
    ],
    taskOffer: [
      'You could be of use, actually. My reserves are ash — literally. Fire eats mana herb like a forge eats coal.',
      'Bring me FIVE mana herbs and I will consider you a colleague instead of furniture. Deal?'
    ],
    taskDone: [
      'Five mana herbs. Try not to burn them all at once.',
      '(sniffs one, nods) Clean-picked. Good. You keep your side of a bargain — that is rarer in this guild than talent. Ask me about raiding sometime.'
    ],
    joinOk: 'Down the dark with a competent partner for once? Fine. I walk behind you — everything in FRONT of you will be on fire.',
    needRank: 'You are not even rank E. The guild will not clear you for a party raid, and I do not burn mana on the unranked. Climb first.',
    full: 'Three at your back is already a crowd — one more robe and we would be a parade. Come back with an empty slot.',
    release: 'Back to the mezzanine, then. Do not die without me — it would look bad on my record.',
    betrayed: '(does not look up) You. My notebook says one word next to your name, and it is written in ash. Go.'
  },
  'comp-borgar': {
    hello: [
      '(grins over a shield the size of a door) Careful in the swing of this thing. I dented a recruit last week. He is fine. Mostly.',
      'You are a guild fighter?',
      'Borgar. I stand in front of things — monsters, arrows, bad decisions. Best in the guild at it. Hitting back … that part is still in training.'
    ],
    taskOffer: [
      'Want to be useful? My plate drinks rivets like the tavern drinks me. The smith laughs when I ask for credit.',
      'TEN iron ore off your own pick and the armourers stop laughing. Do that and you and I are square.'
    ],
    taskDone: [
      'Ten iron ore. Your plate can stop laughing now.',
      '(hefts the sack, beams) Solid weight! Ha! You dig like a man who means it. Right — when you want a wall between you and the teeth, you know my name.'
    ],
    joinOk: 'HA! Yes. You run in, I stand in front, everyone lives. Mostly. Let us go.',
    needRank: 'Guild law, friend — no party raids below rank E. I would go anyway, but the Guildmistress collects fines like trophies. Rank up first.',
    full: 'Three companions already? Where would I even STAND? Free a spot and I am your wall.',
    release: 'Back to my post upstairs. Shout if something big needs standing in front of.',
    betrayed: '(the grin is gone) I stood in FRONT of you. Never again. Walk away while I still remember why I liked you.'
  },
  'comp-fenn': {
    hello: [
      'Twelve. That is how many paces you took from the stairs. Heavy on the left foot — old boots or an old wound.',
      'You count strangers\' footsteps?',
      'I count everything. Fenn. Arrows loosed, arrows recovered, kills confirmed. The numbers keep an archer honest — and alive.'
    ],
    taskOffer: [
      'You want my bow at your side someday? Then solve my supply problem. The fletcher shorts the guild every single month.',
      'FIFTEEN arrows, good ones. I will count them, you understand. Every. Single. One.'
    ],
    taskDone: [
      'Fifteen arrows. Counted twice.',
      '(counts them anyway) … fourteen, fifteen. All true shafts. You deliver exact — that is the highest praise I give. Ask me about the deep floors.'
    ],
    joinOk: 'Confirmed. I will hold the back line — anything that blinks at you inside fifteen metres grows feathers.',
    needRank: 'The board says rank E before party raids. I checked. Twice. Come back with the rank and I will come with the bow.',
    full: 'Party of four, counting you — full by guild arithmetic. Numbers are numbers. Free a slot.',
    release: 'Understood. Returning to the mezzanine. Final tally will be on your board, paid or otherwise.',
    betrayed: 'One. That is how many chances a person gets with me. You spent yours. Subject closed.'
  },
  'comp-lix': {
    hello: [
      '(appears at your elbow without a sound) Nice purse. Heavier on the left hip — you favour gold over rations. Relax, I only WEIGHED it.',
      'And you are?',
      'Lix. Locks, pockets, and getting out of rooms before the shouting starts. The guild keeps me for the doors nobody else can open.'
    ],
    taskOffer: [
      'Tell you what — bring me three lockpicks and I will call it a job interview. Mine keep … wandering off. Occupational irony.',
      'THREE picks, guild quality. The trader stocks them, or whittle your own if your hands are worth anything.'
    ],
    taskDone: [
      'Three lockpicks. Try to keep these.',
      '(they vanish somewhere inside her coat) Gone already — see? Safe. You do favours and don\'t ask questions. My favourite kind of colleague.'
    ],
    joinOk: 'Deal. I go where you go, half a shadow behind. Chests open themselves when I am in a good mood.',
    needRank: 'No rank E, no party raid — and unlike me, that rule is one thing in this town I cannot pick. Go climb the board.',
    full: 'Three shadows behind you already. A fourth just trips over the other three. Make room first.',
    release: 'Back to the balcony it is. If your pockets feel lighter later — that was a JOKE. Probably.',
    betrayed: '(no smile, for once) I steal from marks. Not from crew. You made me a mark. We are finished — and count your fingers on the way out.'
  },
  'comp-mirael': {
    hello: [
      '(calm, hands folded) You are not bleeding. Give it a week in this trade — then come find me quickly.',
      'You are a healer?',
      'Mirael. I close what the dark opens, and I call an old friend through the veil when the fighting turns. One friend at a time — the veil has rules, and so do I.'
    ],
    taskOffer: [
      'If you would earn my trust, earn it the way that matters: with the herbs that keep this guild breathing.',
      'FIVE healing herbs, whole and unbruised. Every one of them is somebody\'s worst day made survivable.'
    ],
    taskDone: [
      'Five healing herbs — picked whole.',
      '(turns each leaf gently) Unbruised, all five. You gathered these with care, which tells me more about you than any bounty tally. We will speak of the deep floors whenever you wish.'
    ],
    joinOk: 'Then I walk with you. Keep breathing, all of you — the rest, the light and I will manage.',
    needRank: 'The guild does not clear the unranked for party raids, and I will not carry a rule-breaker\'s wounds. Reach rank E; I will be here.',
    full: 'Your party is whole already — three is what the light and I can hold together. Come back when there is room.',
    release: 'Very well. I will be on the mezzanine. Mind the old wound in your side — yes, I noticed.',
    betrayed: '(quietly) I would have carried you out of the dark on my back. Remember that, whenever your wounds go unclosed from now on. Do not speak to me again.'
  }
}

// per-companion pickpocket difficulty (npcDex): Lix all but impossible early
const DEX: Record<string, number> = { 'comp-sylvie': 28, 'comp-borgar': 18, 'comp-fenn': 38, 'comp-lix': 60, 'comp-mirael': 26 }

const companionDialogue = (def: CompanionDef): DialogueDef[] => {
  const l = L[def.id]!
  const U = def.id.replace('comp-', '').toUpperCase()
  const P = `DIA_COMP_${U}`
  const q = def.quest
  return [
    // ── betrayed: the only greeting he/she has left for you ──
    {
      id: `${P}_BURNED`,
      npcId: def.id,
      nr: 1,
      important: true,
      permanent: true,
      text: '…',
      condition: () => isBetrayed(def.id),
      run: (d) => {
        d.npc(`${P}_BURNED_01`, l.betrayed)
        d.end()
      }
    },
    // ── first meeting ──
    {
      id: `${P}_HELLO`,
      npcId: def.id,
      nr: 1,
      important: true,
      text: 'Well met.',
      condition: () => !isBetrayed(def.id),
      run: (d) => {
        d.npc(`${P}_HELLO_01`, l.hello[0])
        d.hero(`${P}_HELLO_02`, l.hello[1])
        d.npc(`${P}_HELLO_03`, l.hello[2])
      }
    },
    // ── the personal errand (offer) ──
    {
      id: `${P}_TASK`,
      npcId: def.id,
      nr: 2,
      permanent: true,
      text: 'Is there something you need?',
      condition: (d) => !isBetrayed(def.id) && !isCompanionUnlocked(def.id) && !(questState(q.id) === 'running' && d.hasItem(q.itemId, q.count)),
      run: (d) => {
        d.hero(`${P}_TASK_01`, 'Is there something you need?')
        d.npc(`${P}_TASK_02`, l.taskOffer[0])
        d.npc(`${P}_TASK_03`, l.taskOffer[1])
        if (questState(q.id) !== 'running') startQuest(q.id, `quest.${q.nameKey}.name`, `quest.${q.nameKey}.e1`)
      }
    },
    // ── the errand turn-in — unlocks recruiting ──
    {
      id: `${P}_TASK_DONE`,
      npcId: def.id,
      nr: 2,
      text: 'I have what you asked for.',
      condition: (d) => !isBetrayed(def.id) && !isCompanionUnlocked(def.id) && questState(q.id) === 'running' && d.hasItem(q.itemId, q.count),
      run: (d) => {
        d.hero(`${P}_DONE_01`, l.taskDone[0])
        d.npc(`${P}_DONE_02`, l.taskDone[1])
      },
      onFinished: (d) => {
        d.takeItem(q.itemId, q.count)
        d.grantXp(q.xp)
        unlockCompanion(def.id)
        setQuestState(q.id, 'success', `quest.${q.nameKey}.done`)
      }
    },
    // ── the ask: join the raid ──
    {
      id: `${P}_JOIN`,
      npcId: def.id,
      nr: 3,
      permanent: true,
      text: 'Join my party for a dungeon raid.',
      condition: () => !isBetrayed(def.id) && isCompanionUnlocked(def.id) && !isPartyMember(def.id),
      run: (d) => {
        d.hero(`${P}_JOIN_01`, 'Join my party for a dungeon raid.')
        const verdict = canJoin(def.id)
        if (verdict === 'rank') { d.npc(`${P}_JOIN_RANK`, l.needRank); return }
        if (verdict === 'full') { d.npc(`${P}_JOIN_FULL`, l.full); return }
        if (verdict === 'ok' && joinParty(def.id)) d.npc(`${P}_JOIN_OK`, l.joinOk)
      }
    },
    // ── the release: back to the guild ──
    {
      id: `${P}_LEAVE`,
      npcId: def.id,
      nr: 4,
      permanent: true,
      text: 'Return to the guild — I go on alone.',
      condition: () => isPartyMember(def.id),
      run: (d) => {
        d.hero(`${P}_LEAVE_01`, 'Return to the guild — I go on alone.')
        d.npc(`${P}_LEAVE_02`, l.release)
        d.end()
      },
      onFinished: () => leaveParty(def.id)
    },
    // ── quick fingers work on companions too — at your own peril ──
    pickpocketInfo(def.id, def.id, DEX[def.id] ?? 30),
    // ── EXIT ──
    {
      id: `${P}_EXIT`,
      npcId: def.id,
      nr: 999,
      permanent: true,
      text: 'Later. (END)',
      run: (d) => d.end()
    }
  ]
}

export const DIA_COMPANIONS: DialogueDef[] = COMPANIONS.flatMap((def) => companionDialogue(def))
