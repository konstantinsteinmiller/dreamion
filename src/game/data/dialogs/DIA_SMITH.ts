import type { DialogueDef, DialogueApi } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'
import { startQuest, setQuestState } from '../../systems/quests'
import { grantApproval, hasApproval, isApprenticeOf } from '../../systems/apprentice'
import { inventory } from '../../systems/inventory'
import { itemDef } from '../../data/items'
import { isSelfSourcedItem, jobSellRate } from '../../systems/trade'
import { apprenticeAskInfos } from './apprenticeShared'
import { playerStats } from '../../stats'

/**
 * DIA_SMITH — Smith Gorlan, the town smithy in the Artisans' district (his
 * world spot lives in `dreamisWorld.ts`, merchant `smith`). He beats iron: ore
 * in one end, blades out the other. Thirty years at the anvil have left him
 * half-deaf and wholly without patience for soft hands — but a man who can put
 * good ore on his bench earns a nod, and Gorlan's nods are not cheap.
 *
 * THE PROVING (`q_apprentice_smith`) — his one gate to the apprenticeship arc.
 * He does not care what you say; he cares what you can dig up. Bring him SIX
 * good iron ore (mined in the depths) and he vouches for you (`grantApproval`).
 * Flag `sap_stage`: 0/undefined = not yet asked, 1 = ore fetch underway. The
 * approval itself (not the flag) is the permanent "he vouched" record, so the
 * shared apprentice topic — spread in below via `apprenticeAskInfos` — tallies
 * him among the three masters the player needs.
 *
 * Once committed as HIS apprentice (`isApprenticeOf('smith')`), two things open:
 *  • the weapon-proficiency perk on every blade forged (see `crafting.ts`), and
 *  • the "pay me for what I forged" topic below — he buys back your own
 *    self-sourced weapons at the apprentice rate (`jobSellRate('smith', …)` =
 *    0.8 of face), outside the normal trade cart.
 *
 * He deliberately never states his own name in a line that would contradict the
 * world spot's "Smith Gorlan"; the register is grudging, testing, earned — see
 * the g2-speech-model (blunt craftsman sizing up your hands, never gushing).
 */

const npcId = 'smith'

/** How many iron ore the proving fetch wants. */
const ORE_NEEDED = 6

/** Is this item id a weapon (something the smith would recognise as his trade)? */
const isWeapon = (id: string): boolean => {
  const k = itemDef(id)?.equipKind
  return k === 'melee' || k === 'ranged'
}

/** Weapon ids the player holds that they made themselves (self-sourced). */
const heldForgedWeapons = (): string[] =>
  inventory.value
    .filter((e) => e.count > 0 && isWeapon(e.id) && isSelfSourcedItem(e.id))
    .map((e) => e.id)

/** camelCase item id → spoken words, e.g. `itmw_swordShort` → `sword short`. */
const prettyId = (id: string): string =>
  id.replace(/^it[a-z]{2}_/, '') // strip the itmw_/itrw_/… category prefix first
    .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Z])/g, (m) => m.toLowerCase()).trim()

export const DIA_SMITH: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_SMITH_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_SMITH_HELLO_01', '(over the ring of the hammer) Speak up and stand clear of the sparks. What do you want?')
      d.hero('DIA_SMITH_HELLO_02', 'You are the smith?')
      d.npc('DIA_SMITH_HELLO_03', 'Gorlan. I take iron and give back edges. Buy one, or leave me to my fire — either way, do it quick.')
    }
  },

  // ── Trade (he is a merchant, spot `merchant: 'smith'`) ──
  {
    id: 'DIA_SMITH_TRADE',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Show me your wares. (Trade)',
    run: (d) => {
      d.hero('DIA_SMITH_TRADE_01', 'Show me your wares.')
      d.npc('DIA_SMITH_TRADE_02', 'Blades, and the odd tool. Honest steel, honest price — I do not haggle and I do not cheat. Look.')
      d.trade()
    }
  },

  // ── The teaching topic — his thirteen weapon patterns (Gothic-2 flow:
  //    he answers first, the trainer menu opens from `onFinished`) ──
  {
    id: 'DIA_SMITH_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me to forge weapons. (Learn)',
    run: (d) => {
      d.hero('DIA_SMITH_TEACH_01', 'Teach me to forge weapons.')
      d.npc('DIA_SMITH_TEACH_02', 'Hm. My PATTERNS. Thirteen of them — five swords, five for the axe-and-maul men, three lances. Each one costs you learning, and the finest of every line I keep for my own apprentice.')
      d.npc('DIA_SMITH_TEACH_03', 'The work is four honest steps, same as ever: three ore to a bar at the FORGE. Bar to blade at the ANVIL. The glowing piece into the TROUGH — steel that is not quenched is a bent nail waiting to happen.')
      d.npc('DIA_SMITH_TEACH_04', 'Then the wheel puts the edge on, and THEN it is a weapon. Skip a step and I will hear about it from whoever buries you. So — which pattern?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'smith' }) }
  },

  // ── His two GATHERING talents — a miner's eye + a woodsman's, 2 LP each, each
  //    DOUBLING the per-swing haul. Opens the same trainer menu as the patterns. ──
  {
    id: 'DIA_SMITH_TEACH_CRAFT',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Teach me to work ore and wood. (Learn)',
    run: (d) => {
      d.hero('DIA_SMITH_CRAFT_01', 'Teach me to work ore and wood.')
      d.npc('DIA_SMITH_CRAFT_02', 'Hm. You swing a pick like a man beating a carpet — all sweat, half the ore. (gruff) There is a CRAFT to it. Read the seam, strike where the rock wants to break. Same with a trunk.')
      d.npc('DIA_SMITH_CRAFT_03', 'Two things I can put behind your eyes — a miner\'s and a woodsman\'s. Learn either and you carry twice the haul off the same sweat. Costs you learning, mind. Nothing worth knowing comes free.')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'smith' }) }
  },

  // ── THE PROVING: the "looking for work" opener + fetch offer (stage 0 → 1) ──
  {
    id: 'DIA_SMITH_PROVE',
    npcId,
    nr: 3,
    permanent: true,
    text: "I'm looking for work.",
    condition: (d) => !hasApproval('smith') && d.getFlag<number>('sap_stage', 0) === 0,
    run: (d) => {
      d.hero('DIA_SMITH_PROVE_01', "I'm looking for work.")
      d.npc('DIA_SMITH_PROVE_02', '(snorts) Work. Everyone with empty pockets is LOOKING for work. Few of them are worth the fire.')
      d.npc('DIA_SMITH_PROVE_03', 'Tell you what. A smith is only as good as his iron, and mine comes up short more days than not.')
      d.npc('DIA_SMITH_PROVE_04', 'Go down into the depths and bring me SIX good iron ore. Do that and I will know your hands can find honest metal. Then we talk.')
      d.choice('DIA_SMITH_PROVE_YES // I\'ll bring you the ore.', (a) => {
        a.hero('DIA_SMITH_PROVE_ACCEPT', "I'll bring you the ore.")
        a.npc('DIA_SMITH_PROVE_ACCEPT_REPLY', 'Then stop talking and start digging. Six. And I know iron from rust, so do not try me.')
        a.setFlag('sap_stage', 1)
        startQuest('q_apprentice_smith', 'quest.apprenticeSmith.name', 'quest.apprenticeSmith.e1', { n: ORE_NEEDED })
      })
      d.choice('DIA_SMITH_PROVE_NO // Later.', (a) => {
        a.hero('DIA_SMITH_PROVE_DECLINE', 'Later.')
        a.npc('DIA_SMITH_PROVE_DECLINE_REPLY', 'Hm. The forge will still be here. So will the iron I need. Suit yourself.')
      })
    }
  },

  // ── proving in progress: still short of the ore ──
  {
    id: 'DIA_SMITH_PROVE_WAIT',
    npcId,
    nr: 4,
    permanent: true,
    text: 'About that iron…',
    condition: (d) => d.getFlag<number>('sap_stage', 0) === 1 && !d.hasItem('itmi_ironOre', ORE_NEEDED),
    run: (d) => {
      d.hero('DIA_SMITH_PROVE_WAIT_01', 'About that iron…')
      d.npc('DIA_SMITH_PROVE_WAIT_02', 'Six good ore, I said. Come back when your pack is heavy, not when your mouth is.')
    }
  },

  // ── proving turn-in: six iron ore on the bench → he vouches ──
  {
    id: 'DIA_SMITH_PROVE_DONE',
    npcId,
    nr: 3,
    text: 'Here is your iron.',
    condition: (d) => d.getFlag<number>('sap_stage', 0) === 1 && d.hasItem('itmi_ironOre', ORE_NEEDED),
    run: (d) => {
      d.hero('DIA_SMITH_PROVE_DONE_01', 'Six iron ore, straight from the deep. Here.')
      d.npc('DIA_SMITH_PROVE_DONE_02', '(weighs a lump, thumbs the grain) … Good iron. No rot in it. You did not just kick over the first rock you saw.')
      d.npc('DIA_SMITH_PROVE_DONE_03', 'All right. You have a smith\'s word from me — Gorlan vouches for you. That means something in this town, whatever you do with it.')
    },
    onFinished: (d) => {
      d.takeItem('itmi_ironOre', ORE_NEEDED)
      d.giveItem('itmi_gold', 120)
      d.grantXp(150)
      d.setFlag('sap_stage', 2)
      grantApproval('smith')
      setQuestState('q_apprentice_smith', 'success', 'quest.apprenticeSmith.done')
    }
  },

  // ── apprentice-only: "I forged a weapon, pay me" (outside the trade cart) ──
  {
    id: 'DIA_SMITH_PAYME',
    npcId,
    nr: 5,
    permanent: true,
    text: 'I forged a weapon. I want my pay.',
    condition: () => isApprenticeOf('smith'),
    run: (d) => {
      d.hero('DIA_SMITH_PAYME_01', 'I forged a weapon. I want my pay.')
      const held = heldForgedWeapons()
      if (held.length === 0) {
        d.npc('DIA_SMITH_PAYME_EMPTY', '(glances at your empty hands) Forged with WHAT? Come back when you have steel to show, not talk. Then I pay.')
        return
      }
      d.npc('DIA_SMITH_PAYME_02', 'Let me see it, then. If the work is honest the coin is honest. Which one?')
      for (const id of held) {
        const def = itemDef(id)
        if (!def) continue
        const rate = jobSellRate('smith', id) ?? 0.8
        const pay = Math.round(def.value * rate)
        d.choice('DIA_SMITH_PAYME_' + id + ' // The ' + prettyId(id) + ' (' + pay + ' gold)', (a) => {
          a.hero('DIA_SMITH_PAYME_PICK_' + id, 'This one. My own work.')
          if (a.takeItem(id, 1)) {
            a.giveItem('itmi_gold', pay)
            a.npc('DIA_SMITH_PAYME_PAID', '(turns it once in the light) Fine work — clean edge, no wobble. Here is your pay. Keep at it.')
          }
        })
      }
    }
  },

  // ── flavour: the smith on his trade ──
  {
    id: 'DIA_SMITH_TRADE_TALK',
    npcId,
    nr: 6,
    permanent: true,
    text: 'How is a sword made?',
    run: (d) => {
      d.hero('DIA_SMITH_TRADE_TALK_01', 'How is a sword made?')
      d.npc('DIA_SMITH_TRADE_TALK_02', 'From the ground up. Ore to the forge, smelt it to steel. Heat it, hammer it to a blade on the anvil, then grind the edge on the wheel.')
      d.npc('DIA_SMITH_TRADE_TALK_03', 'Four honest steps, no shortcuts. Skip one and you carry a length of scrap that gets you killed. Do it right and it keeps you alive.')
    }
  },

  // ── MINING how-to — auto-runs ONCE the first time you speak to him after
  //    buying the Mining talent (his yield tips, in-world) ──
  {
    id: 'DIA_SMITH_LEARN_MINING',
    npcId,
    nr: 97,
    important: true,
    permanent: true,
    text: '…',
    condition: (d) => playerStats.value.skills.mining >= 1 && !d.getFlag('taught_mining', false),
    run: (d) => {
      d.npc('DIA_LEARN_MINING_01', 'Now you have the eye for it. Do not hammer the rock\'s FACE — find the fault, the crack the mountain already put there, and strike THAT. The ore falls into your hand instead of dust in your eye.')
      d.npc('DIA_LEARN_MINING_02', 'Twice the metal off every seam now. So work a vein clean before you wander off — a patient pick empties the wall, a greedy one leaves half of it for the next fool.')
      d.setFlag('taught_mining', true)
      d.end()
    }
  },

  // ── TREE-CUTTING how-to — auto-runs ONCE after buying the Tree Cutting talent ──
  {
    id: 'DIA_SMITH_LEARN_TREECUTTING',
    npcId,
    nr: 96,
    important: true,
    permanent: true,
    text: '…',
    condition: (d) => playerStats.value.skills.treeCutting >= 1 && !d.getFlag('taught_treeCutting', false),
    run: (d) => {
      d.npc('DIA_LEARN_TREECUTTING_01', 'Timber is the same trade as ore, only softer. Cut the NOTCH deep on the side it leans, then let the tree\'s own weight fell it. Flail at the bark like a townsman and you waste half the log in splinters.')
      d.npc('DIA_LEARN_TREECUTTING_02', 'Done right, twice the wood off every trunk. Done wrong — a bruised shin and a blunt axe, and you paid me for the privilege.')
      d.setFlag('taught_treeCutting', true)
      d.end()
    }
  },

  // ── shared apprenticeship ask / tally / commit topic ──
  ...apprenticeAskInfos('smith', 'smith', 'Smith Gorlan'),

  // ── EXIT ──
  {
    id: 'DIA_SMITH_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I\'ll let you work. (END)',
    run: (d: DialogueApi) => d.end()
  }
]
