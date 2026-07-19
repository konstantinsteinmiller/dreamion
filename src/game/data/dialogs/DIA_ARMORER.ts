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
      d.npc('DIA_ARMORER_TEACH_04', 'And if your hands stop shaking, building armour out of it — light, then medium, then heavy. So. What\'ll it be?')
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
