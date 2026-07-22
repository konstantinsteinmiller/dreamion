import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { apprenticeAskInfos } from './apprenticeShared'
import { trophyTeachInfos } from './trophyTeachShared'
import { hasApproval, grantApproval, isApprenticeOf } from '../../systems/apprentice'
import { startQuest, setQuestState, hasQuest, questState } from '../../systems/quests'
import { jobSellRate, isSelfSourcedItem } from '../../systems/trade'
import { inventory, countOf } from '../../systems/inventory'
import { itemDef } from '../items'
import { gt } from '@/i18n'

/**
 * DIA_ARMORER — the Armoury's craftsman, next door to Smith Gorlan.
 *
 * A practical man who works hide and plate. Where the smith beats iron, he
 * works the animal: skin it, cut the trophy off it, tan the hide, harden it,
 * and stitch the result onto a man so it comes back. Talks about materials the
 * way other people talk about the weather — constantly, and with opinions.
 *
 * He teaches the entire hide chain: the trophy-taking skills, `tanning`,
 * `hardening` — and his nine armour PATTERNS (recipes for LP, crafted at a
 * forge): the leather line, the adventurer line, and the three hero
 * masterworks he keeps for his committed apprentice. See armorer-job.md.
 *
 * He deliberately never says his own name — the world spot's display name is
 * set in `dreamisWorld.ts` and these lines must not contradict it.
 *
 * See DIA_THEODOR for why `trainer:open` is emitted from `onFinished`.
 */

const npcId = 'armorer'

/** Dorn's proving quest — bring raw skins off your own kills (skinning already
 *  works, and the trade is literally hide-work, so this fits his craft). */
const QUEST_ID = 'q_apprentice_armorer'
const SKINS_NEEDED = 8

/** Held armour the player made themselves — the only goods Dorn pays full
 *  worth for. Merchant-stocked armour (e.g. `armorLeather`) is excluded by
 *  `isSelfSourcedItem`, so only the workbench-crafted tiers ever qualify. */
const heldSelfMadeArmor = (): string[] =>
  inventory.value
    .filter((e) => itemDef(e.id)?.category === 'armor' && isSelfSourcedItem(e.id) && countOf(e.id) > 0)
    .map((e) => e.id)

export const DIA_ARMORER: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_ARMORER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_ARMORER_HELLO_01', '(gruff) Oi — mind the rack, that hide is still wet. Step round it or step out.')
      d.hero('DIA_ARMORER_HELLO_02', 'You are the armourer?')
      d.npc('DIA_ARMORER_HELLO_03', 'I am. Gorlan next door beats iron and takes all the credit. I work the leather — and leather is what keeps the likes of YOU breathing.')
    }
  },

  // ── The teaching topic — the user's flow, in his own voice ──
  {
    id: 'DIA_ARMORER_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something? (Learn)',
    run: (d) => {
      d.hero('DIA_ARMORER_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_ARMORER_TEACH_02', 'Hm. Soft hands. I teach leather work and armour-making — the whole road, beast to buckle. Whether YOU walk it is another matter.')
      d.npc('DIA_ARMORER_TEACH_03', 'Taking a skin off a carcass without ruining it. Cutting a horn free clean. Tanning a hide into leather, and hardening it.')
      d.npc('DIA_ARMORER_TEACH_04', 'And if your hands stop shaking — my PATTERNS. Nine of them, leather to plate, each one paid for in learning. The last three I teach nobody but my own apprentice. So. What\'ll it be?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'armorer' }) }
  },

  // ── The nine patterns — what each line is and where the work happens ──
  {
    id: 'DIA_ARMORER_PATTERNS',
    npcId,
    nr: 6,
    permanent: true,
    text: 'Tell me about your patterns.',
    run: (d) => {
      d.hero('DIA_ARMORER_PATTERNS_01', 'These patterns of yours — what am I looking at?')
      d.npc('DIA_ARMORER_PATTERNS_02', 'Three lines, three pieces each. Leather first — light, medium, hardened. Any fool with a rack and some patience can walk that far.')
      d.npc('DIA_ARMORER_PATTERNS_03', 'Then the adventurer pieces: hardened hide riveted on a steel frame. You will be smelting steel or buying it off Gorlan, and cutting fur and claw off things that object to it.')
      d.npc('DIA_ARMORER_PATTERNS_04', '(taps the doorpost) The last three are masterworks, and they stay in this house — apprentice only. A robe that shrugs off spellfire. A ranger\'s leather no arrow likes. And a knight\'s plate.')
      d.npc('DIA_ARMORER_PATTERNS_05', 'The plate wants SCALES, boy. And scales grow on nothing friendly.')
      d.hero('DIA_ARMORER_PATTERNS_06', 'And where do I do the work?')
      d.npc('DIA_ARMORER_PATTERNS_07', 'The forge — mine outside the door, or Gorlan\'s, I care not. Fire sets the rivets. The rack tans, the forge builds. Remember the order and you will not embarrass us both.')
    }
  },

  // ── Flavour: the craftsman explains his trade ──
  {
    id: 'DIA_ARMORER_LEATHER',
    npcId,
    nr: 3,
    permanent: true,
    text: 'How does a skin become armour?',
    run: (d) => {
      d.hero('DIA_ARMORER_LEATHER_01', 'How does a skin become armour?')
      d.npc('DIA_ARMORER_LEATHER_02', 'Slowly, and it stinks. Raw skin goes on the rack and gets tanned — that makes leather. Three good skins to a piece, and no, you cannot rush it.')
      d.npc('DIA_ARMORER_LEATHER_03', 'Leather stops a claw. For a tooth you want it hardened — boiled and set until it is stiff as a plank. That goes into the heavy pieces.')
      d.npc('DIA_ARMORER_LEATHER_04', 'Then the workbench, a great deal of thread, and a man who knows where a blade actually lands. That man is me — not you.')
    }
  },

  // ── Flavour: which beasts are worth skinning ──
  {
    id: 'DIA_ARMORER_HIDES',
    npcId,
    nr: 4,
    permanent: true,
    text: 'Which beasts are worth skinning?',
    run: (d) => {
      d.hero('DIA_ARMORER_HIDES_01', 'Which beasts are worth skinning?')
      d.npc('DIA_ARMORER_HIDES_02', 'Anything with hide or fur on it. Bears above all — three skins and a pelt I pay proper coin for. Wolves and the like, two. Vermin, one — hardly worth the knife.')
      d.npc('DIA_ARMORER_HIDES_03', 'What you do NOT skin is a golem. Watched a lad try once. Ruined a good blade and looked a fool doing it.')
    }
  },

  // ── Flavour/lore: the professional grudge ──
  {
    id: 'DIA_ARMORER_SMITH',
    npcId,
    nr: 5,
    permanent: true,
    text: 'What about Gorlan?',
    run: (d) => {
      d.say('DIA_ARMORER_SMITH_01 // > What about Gorlan, next door?')
      d.say('DIA_ARMORER_SMITH_02 // Good hands. Terrible ears — thirty years at an anvil will do that. Buy your blades off him, he does not cheat.')
      d.say('DIA_ARMORER_SMITH_03 // But he will tell you plate is the only armour worth wearing. Ask him how it swims. Go on, ask him.')
    }
  },

  // ═════ THE PROVING — q_apprentice_armorer. Dorn takes a man on his work,
  //       not his word: bring him raw skins cut off beasts you hunted and
  //       skinned yourself. Turn-in calls grantApproval('armorer'). ═════

  // ── the offer (not yet vouched, quest not yet running) ──
  {
    id: 'DIA_ARMORER_PROVE',
    npcId,
    nr: 6,
    permanent: true,
    text: 'Set me a task. I want to learn your trade.',
    condition: () => !hasApproval('armorer') && !hasQuest(QUEST_ID),
    run: (d) => {
      d.hero('DIA_ARMORER_PROVE_01', 'Set me a task. I want to learn your trade.')
      d.npc('DIA_ARMORER_PROVE_02', '(sets down his knife) My trade starts long before the workbench, boy. It starts with a dead beast and a steady hand.')
      d.npc('DIA_ARMORER_PROVE_03', 'So bring me hide. EIGHT skins — off beasts YOU hunted and skinned, not bought off some trapper. A ruined skin I\'ll know at a glance, so take them clean.')
      d.npc('DIA_ARMORER_PROVE_04', 'Do that and I\'ll know your hands can feed my bench. Fail, and you\'ve only lost a little blood. Well?')
      d.choice('DIA_ARMORER_PROVE_YES // Eight skins. You\'ll have them.', (a) => {
        a.hero('DIA_ARMORER_PROVE_ACCEPT', 'Eight skins. You\'ll have them.')
        a.npc('DIA_ARMORER_PROVE_ACCEPT_REPLY', 'Then stop talking and go bloody your knife. Come back when your pack stinks of it.')
        startQuest(QUEST_ID, 'quest.apprenticeArmorer.name', 'quest.apprenticeArmorer.e1')
      })
      d.choice('DIA_ARMORER_PROVE_NO // Not yet.', (a) => {
        a.hero('DIA_ARMORER_PROVE_DECLINE', 'Not yet.')
        a.npc('DIA_ARMORER_PROVE_DECLINE_REPLY', '(shrugs) The beasts aren\'t going anywhere. Neither am I.')
      })
    }
  },

  // ── in progress, not enough skins yet ──
  {
    id: 'DIA_ARMORER_PROVE_WAIT',
    npcId,
    nr: 6,
    permanent: true,
    text: 'About those skins…',
    condition: () =>
      hasQuest(QUEST_ID) && questState(QUEST_ID) === 'running' && !hasApproval('armorer') && countOf('itmi_skin') < SKINS_NEEDED,
    run: (d) => {
      d.hero('DIA_ARMORER_PROVE_WAIT_01', 'About those skins…')
      d.npc(
        'DIA_ARMORER_PROVE_WAIT_02',
        '(glances at your pack) Eight I said, and I count ' + countOf('itmi_skin') + '. Come back when your knife\'s earned the rest.'
      )
    }
  },

  // ── the turn-in (enough skins in hand) ──
  {
    id: 'DIA_ARMORER_PROVE_DONE',
    npcId,
    nr: 6,
    text: 'Here — eight skins, off my own kills.',
    condition: () =>
      hasQuest(QUEST_ID) && questState(QUEST_ID) === 'running' && !hasApproval('armorer') && countOf('itmi_skin') >= SKINS_NEEDED,
    run: (d) => {
      d.hero('DIA_ARMORER_PROVE_DONE_01', 'Here — eight skins, off my own kills.')
      d.npc('DIA_ARMORER_PROVE_DONE_02', '(turns each one over slowly) … Cut clean. No knife-scores, no rot. You didn\'t rush them.')
      d.npc('DIA_ARMORER_PROVE_DONE_03', 'Hm. Better hands than half the men I\'ve trained, and they had a year on you. That\'s worth something.')
      d.npc('DIA_ARMORER_PROVE_DONE_04', 'You want to learn my trade? Then you\'ve got my word — I\'ll vouch for you. Now take your coin and let me work.')
    },
    onFinished: (d) => {
      d.takeItem('itmi_skin', SKINS_NEEDED)
      d.giveItem('itmi_gold', 120)
      d.grantXp(200)
      grantApproval('armorer')
      setQuestState(QUEST_ID, 'success', 'quest.apprenticeArmorer.done')
    }
  },

  // ── PAYOUT: the committed apprentice sells Dorn his own hide-work at full
  //    worth (jobSellRate('armorer', …) === 1.0 for self-sourced armour). ──
  {
    id: 'DIA_ARMORER_PAY',
    npcId,
    nr: 22,
    permanent: true,
    text: 'I have crafted an armour. I need my pay.',
    condition: () => isApprenticeOf('armorer'),
    run: (d) => {
      d.hero('DIA_ARMORER_PAY_01', 'I have crafted an armour. I need my pay.')
      const held = heldSelfMadeArmor()
      if (held.length === 0) {
        d.npc('DIA_ARMORER_PAY_NONE', '(snorts) Pay for WHAT? Your pack\'s empty of my work. Stitch something at the bench first, then come see me about coin.')
        return
      }
      d.npc('DIA_ARMORER_PAY_02', '(nods at your pack) Lay it out, then. You\'re my apprentice — I pay you the FULL worth, not the fifth a fence would rob you for. Which piece?')
      for (const id of held) {
        const def = itemDef(id)!
        const rate = jobSellRate('armorer', id) ?? 0
        const pay = Math.round((def.value ?? 0) * rate)
        const name = gt('dream.items.' + def.nameKey)
        d.choice('DIA_ARMORER_PAY_PICK_' + id + ' // ' + name + ' — ' + pay + ' gold', (a) => {
          if (!a.takeItem(id, 1)) {
            a.npc('DIA_ARMORER_PAY_GONE', '(frowns) It\'s not in your pack. Don\'t waste my time.')
            return
          }
          a.giveItem('itmi_gold', pay)
          a.npc('DIA_ARMORER_PAY_OK', '(counts out ' + pay + ' and slaps it down) Honest work, honest coin. Bring me more and there\'s always more where that came from.')
        })
      }
      d.choice('DIA_ARMORER_PAY_KEEP // On second thought, I\'ll keep them.', (a) => {
        a.hero('DIA_ARMORER_PAY_KEEP_01', 'On second thought, I\'ll keep them.')
        a.npc('DIA_ARMORER_PAY_KEEP_02', 'Suit yourself. A man should wear good armour before he sells it.')
      })
    }
  },

  // ── shared apprenticeship topic (ask / tally / commit + ongoing flavour) ──
  ...apprenticeAskInfos('armorer', 'armorer', 'Armourer Dorn'),

  // ── the 8 trophy-skill "how to cut it" teach infos (auto-run on purchase) ──
  ...trophyTeachInfos('armorer'),

  // ── EXIT ──
  {
    id: 'DIA_ARMORER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll let you work. (END)',
    run: (d) => d.end()
  }
]
