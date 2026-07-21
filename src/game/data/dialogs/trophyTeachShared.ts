import type { DialogueDef } from '../../defs/DialogueDef'
import { playerStats, type SkillId } from '../../stats'

/**
 * SHARED trophy-teaching dialogue — one short "how to cut it without ruining it"
 * info per trophy skill, spliced into BOTH the Armourer's and Tropher's DIA files
 * (both teach the trophy skills). Modelled on Gothic 2's skinning explanations.
 *
 * Each info is `important` + high-`nr`, so it AUTO-RUNS the instant the player
 * pays for the skill and the trainer re-opens (WorldScene's `trainer:learned`
 * handler closes the panel and re-opens the teacher — see DIA_HAYNOLD for the
 * canonical pattern). It gates on a SHARED persisted flag `taught_<skill>` (not a
 * per-NPC `knowsDia`), so the how-to plays exactly ONCE total no matter which
 * teacher you bought it from.
 *
 * Tone per the g2-speech-model: a blunt craftsman explaining his trade, matter-
 * of-fact about grim work, no flattery — "do it this way, or the trophy is worth
 * nothing".
 */

/** The 8 per-trophy skills that carry a teach dialog (used by WorldScene to
 *  decide when to re-open a teacher after a purchase). */
export const TROPHY_TEACH_SKILL_IDS: readonly SkillId[] = [
  'teethCutting', 'clawCutting', 'furCutting', 'wingCutting',
  'hideSkinning', 'hornCutting', 'hearthCutting', 'poisonMilking'
]

interface TeachDef { skill: SkillId; nr: number; line: string }

// The how-to for each trophy — the FIRST thing the teacher says once you've paid.
const TEACH: readonly TeachDef[] = [
  { skill: 'teethCutting', nr: 90, line: "(taps a fang) Teeth, you never yank. Work the point in behind the gum, ease the root, and the whole tooth lifts out clean. Snap one and it is worth nothing to a buyer." },
  { skill: 'clawCutting', nr: 91, line: "A claw's worth is in the curve. Cut at the knuckle joint and sever the tendon — it slides free unbroken. Chip the tip and you have halved its price." },
  { skill: 'furCutting', nr: 92, line: "For a good pelt you skin WITH the grain — long strokes, the blade laid flat, never a nick. A fur full of holes fetches a beggar's coin." },
  { skill: 'wingCutting', nr: 93, line: "A wing is membrane and strut. Take it at the shoulder joint and keep it stretched. Let it fold up wet and it cracks — dry it flat, or it is rubbish." },
  { skill: 'hideSkinning', nr: 94, line: "Hide and scale, same hand. Open the belly, peel from the seam, keep the blade between skin and meat. On a scaled thing, work UNDER the plates so they stay set. A torn hide is no use to a tanner." },
  { skill: 'hornCutting', nr: 95, line: "A horn you take at the base, where it meets the skull — saw slow and straight. Rush it and the whole thing splinters. Patience buys a clean horn; haste buys shards." },
  { skill: 'hearthCutting', nr: 96, line: "The heart-stone sits deep in a golem or a great beast — a hard, hot core. Cut AROUND it, never into it, and lift it whole. Same for any gem set in the flesh: pry it clean, or you shatter it." },
  { skill: 'poisonMilking', nr: 97, line: "Venom is the dangerous one. Find the sac behind the fang or in the gut, press — do NOT pierce — and let it bleed into the vial. Puncture it and you poison yourself, not fill a flask." }
]

/** The 8 trophy-skill teach infos for a teacher `npcId` (spread into their DIA). */
export const trophyTeachInfos = (npcId: string): DialogueDef[] =>
  TEACH.map(({ skill, nr, line }) => ({
    id: `DIA_${npcId.toUpperCase()}_LEARN_${skill.toUpperCase()}`,
    npcId,
    nr,
    important: true,
    permanent: true, // stays registered, but the flag gate makes it play once
    text: '…',
    condition: (d) => playerStats.value.skills[skill] >= 1 && !d.getFlag(`taught_${skill}`, false),
    run: (d) => {
      d.npc(`DIA_LEARN_${skill.toUpperCase()}`, line) // shared VO id — same line from either teacher
      d.setFlag(`taught_${skill}`, true)
      d.end()
    }
  }))
