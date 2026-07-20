import type { DialogueDef } from '../defs/DialogueDef'
import { startQuest, addQuestEntry, setQuestState, questState, hasQuest } from '../systems/quests'

/**
 * P6 test dialogues for the Feature Gauntlet's station 6. They exercise the
 * mechanics the design doc calls out: nr ordering, condition gating,
 * permanent-vs-once infos, important auto-greeting, sub-choices, item + XP
 * side effects, flag-driven branching, and the EXIT info.
 *
 * These stand in for the modkit's `DIA_*.d`; text keys resolve under
 * `dream.dia.*`.
 */

const KEY_QUEST_FLAG = 'gwen_bracelet_returned'

export const GAUNTLET_DIALOGUES: DialogueDef[] = [
  // ── Gwen: a small fetch quest + branching ──
  {
    id: 'gwen_hello',
    npcId: 'npc-gwen',
    nr: 1,
    important: true, // auto-greets on first approach
    run: (api) => {
      api.say('npc', 'gwen.hello1')
      api.say('hero', 'gwen.hello2')
    },
    descriptionKey: 'dia.gwen.helloChoice'
  },
  {
    id: 'gwen_quest',
    npcId: 'npc-gwen',
    nr: 5,
    condition: (api) => !api.getFlag(KEY_QUEST_FLAG, false),
    descriptionKey: 'dia.gwen.questChoice',
    run: (api) => {
      api.say('npc', 'gwen.quest1')
      api.say('npc', 'gwen.quest2')
      api.choice('dia.gwen.acceptChoice', (a) => {
        a.say('hero', 'gwen.accept')
        a.say('npc', 'gwen.acceptReply')
        a.setFlag('gwen_quest_active', true)
      })
      api.choice('dia.gwen.declineChoice', (a) => {
        a.say('hero', 'gwen.decline')
        a.say('npc', 'gwen.declineReply')
      })
    }
  },
  {
    id: 'gwen_turnin',
    npcId: 'npc-gwen',
    nr: 4,
    // only appears once the quest is active AND you hold the bracelet
    condition: (api) =>
      api.getFlag('gwen_quest_active', false) &&
      !api.getFlag(KEY_QUEST_FLAG, false) &&
      api.hasItem('itri_ringDex'),
    descriptionKey: 'dia.gwen.turninChoice',
    run: (api) => {
      api.takeItem('itri_ringDex', 1)
      api.say('hero', 'gwen.turnin')
      api.say('npc', 'gwen.turninReply')
      api.giveItem('itmi_gold', 100)
      api.grantXp(150)
      api.setFlag(KEY_QUEST_FLAG, true)
    }
  },
  {
    id: 'gwen_done',
    npcId: 'npc-gwen',
    nr: 5,
    condition: (api) => api.getFlag(KEY_QUEST_FLAG, false),
    descriptionKey: 'dia.gwen.thanksChoice',
    permanent: true,
    run: (api) => {
      api.say('npc', 'gwen.thanks')
    }
  },
  {
    id: 'gwen_exit',
    npcId: 'npc-gwen',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  },

  // ── Rook: a permanent smalltalk NPC (proves permanent stays selectable) ──
  {
    id: 'rook_talk',
    npcId: 'npc-rook',
    nr: 1,
    permanent: true,
    descriptionKey: 'dia.rook.talkChoice',
    run: (api) => {
      api.say('npc', 'rook.talk1')
      api.say('hero', 'rook.talk2')
    }
  },
  {
    id: 'rook_exit',
    npcId: 'npc-rook',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  },

  // ── Edgar: a merchant (proves the C_INFO.trade flag opens the trade UI) ──
  {
    id: 'edgar_hello',
    npcId: 'npc-edgar',
    nr: 1,
    important: true,
    run: (api) => {
      api.say('npc', 'edgar.hello1')
    },
    descriptionKey: 'dia.edgar.helloChoice'
  },
  {
    id: 'edgar_trade',
    npcId: 'npc-edgar',
    nr: 2,
    permanent: true,
    descriptionKey: 'dia.edgar.tradeChoice',
    run: (api) => {
      api.say('npc', 'edgar.trade1')
      api.trade()
    }
  },
  {
    id: 'edgar_exit',
    npcId: 'npc-edgar',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  },

  // ── Warden: the authority who takes fines (P10) ──
  {
    id: 'warden_hello',
    npcId: 'npc-warden',
    nr: 1,
    important: true,
    run: (api) => api.say('npc', 'warden.hello1'),
    descriptionKey: 'dia.warden.helloChoice'
  },
  {
    id: 'warden_payfine',
    npcId: 'npc-warden',
    nr: 2,
    permanent: true,
    descriptionKey: 'dia.warden.payChoice',
    // the run body is replaced at registration by the scene (needs live
    // crime state + payFine); this is a placeholder that the scene overrides.
    run: (api) => api.say('npc', 'warden.noCrime')
  },
  {
    id: 'warden_exit',
    npcId: 'npc-warden',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  },

  // ── Quest A (fetch): Mara wants the lost ring returned (journal) ──
  {
    id: 'mara_hello',
    npcId: 'npc-mara',
    nr: 1,
    important: true,
    run: (api) => api.say('npc', 'mara.hello1'),
    descriptionKey: 'dia.mara.helloChoice'
  },
  {
    id: 'mara_quest',
    npcId: 'npc-mara',
    nr: 2,
    condition: () => !hasQuest('q_lostRing'),
    descriptionKey: 'dia.mara.questChoice',
    run: (api) => {
      api.say('npc', 'mara.quest1')
      api.say('hero', 'mara.accept')
      startQuest('q_lostRing', 'quest.lostRing.name', 'quest.lostRing.e1')
    }
  },
  {
    id: 'mara_turnin',
    npcId: 'npc-mara',
    nr: 2,
    condition: (api) => questState('q_lostRing') === 'running' && api.hasItem('itri_ringDex'),
    descriptionKey: 'dia.mara.turninChoice',
    run: (api) => {
      api.takeItem('itri_ringDex', 1)
      api.say('hero', 'mara.turnin')
      api.say('npc', 'mara.turninReply')
      api.giveItem('itmi_gold', 120)
      api.grantXp(200)
      addQuestEntry('q_lostRing', 'quest.lostRing.e2')
      setQuestState('q_lostRing', 'success', 'quest.lostRing.done')
    }
  },
  {
    id: 'mara_exit',
    npcId: 'npc-mara',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  },

  // ── Quest B (kill): Bran wants the wolf threat cleared (scene completes it) ──
  {
    id: 'bran_hello',
    npcId: 'npc-bran',
    nr: 1,
    important: true,
    run: (api) => api.say('npc', 'bran.hello1'),
    descriptionKey: 'dia.bran.helloChoice'
  },
  {
    id: 'bran_quest',
    npcId: 'npc-bran',
    nr: 2,
    condition: () => !hasQuest('q_wolfHunt'),
    descriptionKey: 'dia.bran.questChoice',
    run: (api) => {
      api.say('npc', 'bran.quest1')
      api.say('hero', 'bran.accept')
      startQuest('q_wolfHunt', 'quest.wolfHunt.name', 'quest.wolfHunt.e1')
    }
  },
  {
    id: 'bran_turnin',
    npcId: 'npc-bran',
    nr: 2,
    // the scene flips this quest to 'success' once the wolves are dead; here
    // the player collects the reward after it's marked done
    condition: () => questState('q_wolfHunt') === 'success' && !hasQuest('q_wolfHunt_paid'),
    descriptionKey: 'dia.bran.turninChoice',
    run: (api) => {
      api.say('hero', 'bran.turnin')
      api.say('npc', 'bran.turninReply')
      api.giveItem('itmi_gold', 200)
      api.grantXp(300)
      startQuest('q_wolfHunt_paid', 'quest.wolfHunt.name', 'quest.wolfHunt.done')
      setQuestState('q_wolfHunt_paid', 'success')
    }
  },
  {
    id: 'bran_exit',
    npcId: 'npc-bran',
    nr: 999,
    permanent: true,
    descriptionKey: 'dia.exit',
    run: (api) => api.end()
  }
]
