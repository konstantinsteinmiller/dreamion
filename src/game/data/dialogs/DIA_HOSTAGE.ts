import type { DialogueDef } from '../../defs/DialogueDef'
import { addGold } from '../../systems/inventory'
import { setQuestState } from '../../systems/quests'

/**
 * DIA_HOSTAGE — the girl the bandits caged in the floor-3 forest camp. The
 * rescue info auto-runs the first time the player approaches her AFTER the cage
 * is open (DungeonScene gates the trigger on all camp bandits being dead), and
 * pays out the quest reward once via `onFinished`.
 *
 * Voice: a frightened, grateful child — the g2-speech-model's "rare friendly
 * soul" exception (§4), NOT the earned-contempt register. Short, spoken,
 * relieved. The hero stays laconic and a touch gruff-kind.
 */

const npcId = 'hostage-girl'
const XP_REWARD = 150
const GOLD_REWARD = 120

export const DIA_HOSTAGE: DialogueDef[] = [
  // ── the rescue — important, auto-runs on approach, rewards once ──
  {
    id: 'DIA_HOSTAGE_RESCUE',
    npcId,
    nr: 1,
    important: true,
    text: '…',
    run: (d) => {
      d.npc('DIA_HOSTAGE_RESCUE_01', 'Thanks for helping me, stranger! I was so scared — I thought I would never see my family again.')
      d.hero('DIA_HOSTAGE_RESCUE_02', '(calm) You are safe now. Who were they?')
      d.npc('DIA_HOSTAGE_RESCUE_03', 'Bandits. They took me off the forest road two days ago — said my father would pay to have me back. I heard them laughing about it through the bars.')
      d.hero('DIA_HOSTAGE_RESCUE_04', 'Your father keeps his gold. Can you walk?')
      d.npc('DIA_HOSTAGE_RESCUE_05', 'I can. There is a blue light back up the trail — I will follow it home from there. Here, take this. It is everything I have on me, and you have more than earned it.')
      d.npc('DIA_HOSTAGE_RESCUE_06', 'I will not forget your face. Not ever.')
      d.end()
    },
    onFinished: (d) => {
      d.grantXp(XP_REWARD)
      addGold(GOLD_REWARD)
      setQuestState('q_hostage', 'success', 'dungeon.hostageDone')
    }
  },

  // ── who took her ──
  {
    id: 'DIA_HOSTAGE_BANDITS',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Tell me about the bandits.',
    run: (d) => {
      d.hero('DIA_HOSTAGE_BANDITS_01', 'The men who took you — how many?')
      d.npc('DIA_HOSTAGE_BANDITS_02', 'A handful. The big one with the scar gave the orders — he kept the key on his belt and would not let the others near me. You have seen to him now.')
      d.npc('DIA_HOSTAGE_BANDITS_03', 'They said the woods are full of their kind. Please — be careful out there.')
    }
  },

  // ── where home is ──
  {
    id: 'DIA_HOSTAGE_HOME',
    npcId,
    nr: 3,
    permanent: true,
    text: 'Where is home?',
    run: (d) => {
      d.hero('DIA_HOSTAGE_HOME_01', 'Where will you go?')
      d.npc('DIA_HOSTAGE_HOME_02', 'A farmstead, past the town. My mother will be at the gate — she always is. I know the way from the blue light; I am not afraid of the road anymore.')
    }
  },

  // ── EXIT ──
  {
    id: 'DIA_HOSTAGE_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'Go on, then. Stay safe. (END)',
    run: (d) => d.end()
  }
]
