import type { DialogueDef } from '../../defs/DialogueDef'
import { gameEvents } from '../../events'

/**
 * DIA_ARMORER — the Armoury's craftsman, next door to Smith Gorlan.
 *
 * A practical man who works hide and plate. Where the smith beats iron, he
 * works the animal: skin it, cut the trophy off it, tan the hide, harden it,
 * and stitch the result onto a man so it comes back. Talks about materials the
 * way other people talk about the weather — constantly, and with opinions.
 *
 * He teaches the entire hide chain: `skinning`, `hornCutting`, `tanning`,
 * `hardening` and the tiered `armorCraft` (light → medium → heavy).
 *
 * He deliberately never says his own name — the world spot's display name is
 * set in `dreamisWorld.ts` and these lines must not contradict it.
 *
 * See DIA_THEODOR for why `trainer:open` is emitted from `onFinished`.
 */

const npcId = 'armorer'

export const DIA_ARMORER: DialogueDef[] = [
  // ── IMPORTANT greeting ──
  {
    id: 'DIA_ARMORER_HELLO',
    npcId,
    nr: 1,
    important: true,
    text: 'Good day.',
    run: (d) => {
      d.npc('DIA_ARMORER_HELLO_01', 'Mind the rack — that hide is still wet. Step round it, there is room.')
      d.hero('DIA_ARMORER_HELLO_02', 'You are the armourer?')
      d.npc('DIA_ARMORER_HELLO_03', 'I am. Gorlan next door does the iron and takes all the credit. I do the leather, and the leather is what keeps you breathing.')
    }
  },

  // ── The teaching topic — the user's flow, in his own voice ──
  {
    id: 'DIA_ARMORER_TEACH',
    npcId,
    nr: 2,
    permanent: true,
    text: 'Can you teach me something?',
    run: (d) => {
      d.hero('DIA_ARMORER_TEACH_01', 'Can you teach me something?')
      d.npc('DIA_ARMORER_TEACH_02', 'Of course. I am a teacher of leather work and of assembling armour — the whole road, from the beast to the buckle.')
      d.npc('DIA_ARMORER_TEACH_03', 'I will show you how to take a skin off a carcass without ruining it, how to cut a horn free clean, how to tan a hide into leather and how to harden it.')
      d.npc('DIA_ARMORER_TEACH_04', 'And when your hands are ready, how to build armour out of it — light, then medium, then heavy. So. What would you like to learn?')
      d.end()
    },
    onFinished: () => { gameEvents.emit('trainer:open', { id: 'armorer' }) }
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
      d.npc('DIA_ARMORER_LEATHER_02', 'Slowly, and it stinks. You take the raw skin, you tan it on the rack — that makes leather. Three good skins to a piece, and no, you cannot rush it.')
      d.npc('DIA_ARMORER_LEATHER_03', 'Leather alone stops a claw. For a tooth you want it hardened — boiled and set until it goes stiff as a plank. That is the stuff I sew into the heavy pieces.')
      d.npc('DIA_ARMORER_LEATHER_04', 'Then it is the workbench, a great deal of thread, and a man who knows where a blade actually lands. That last part is me.')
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
      d.npc('DIA_ARMORER_HIDES_02', 'Anything with hide or fur on it. Bears above all — one bear is three skins and a pelt I will pay properly for. Wolves and the like, two. Vermin, one, and hardly worth the knife.')
      d.npc('DIA_ARMORER_HIDES_03', 'What you do not skin is a golem. I have watched a lad try. He blunted a good blade and looked very foolish doing it.')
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

  // ── EXIT ──
  {
    id: 'DIA_ARMORER_EXIT',
    npcId,
    nr: 999,
    permanent: true,
    text: 'I will let you work. (END)',
    run: (d) => d.end()
  }
]
