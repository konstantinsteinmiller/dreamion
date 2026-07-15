/**
 * SVM — the "Sound Voice Module": Gothic 2's ambient MONOLOG one-liners that
 * NPCs and monsters bark outside of a conversation (greetings, aggro shouts,
 * pain, victory, idle mutterings). Each line has a stable LINE_ID that is also
 * its voice-over file name, played the same drag-and-drop way as dialogue:
 *   `public/speech/<locale>/svm/<SVM_ID>.ogg`
 *
 * Add a line here → it shows up in `voice-over-todo.md` and speaks the moment
 * you drop the matching .ogg in. `category` only groups the todo list.
 */

export type SvmCategory = 'greeting' | 'combat' | 'idle' | 'monster'

export interface SvmLine {
  /** LINE_ID — the voice-over file base name (…/svm/<id>.ogg). */
  id: string
  /** Inline subtitle text (the source, also the fallback caption). */
  text: string
  category: SvmCategory
}

export const SVM_LINES: SvmLine[] = [
  // ── generic townsfolk greetings (barked when the hero comes near) ──
  { id: 'SVM_GREETING_01', text: 'Well met, traveller.', category: 'greeting' },
  { id: 'SVM_GREETING_02', text: 'Good to see a friendly face.', category: 'greeting' },
  { id: 'SVM_GREETING_03', text: 'Mind how you go.', category: 'greeting' },

  // ── guard / militia barks ──
  { id: 'SVM_GUARD_WATCH', text: "I've got my eye on you.", category: 'greeting' },
  { id: 'SVM_GUARD_MOVE', text: 'Move along, adventurer.', category: 'idle' },

  // ── idle mutterings ──
  { id: 'SVM_IDLE_01', text: 'Another cold day in Dreamis.', category: 'idle' },
  { id: 'SVM_IDLE_02', text: 'The portals have been restless of late.', category: 'idle' },

  // ── the hero's own combat barks ──
  { id: 'SVM_HERO_AGGRO', text: 'Come on, then!', category: 'combat' },
  { id: 'SVM_HERO_HIT', text: 'Argh!', category: 'combat' },
  { id: 'SVM_HERO_VICTORY', text: 'Is that all you had?', category: 'combat' },

  // ── monster aggro roars (the dungeon; drives floor-8 ice beasts) ──
  { id: 'SVM_MONSTER_AGGRO', text: '*a hungry snarl*', category: 'monster' },
  { id: 'SVM_WOLF_HOWL', text: '*a rising howl*', category: 'monster' },
  { id: 'SVM_ICEGOLEM_AGGRO', text: '*the ice groans and cracks as it wakes*', category: 'monster' },
  { id: 'SVM_ICEBEAR_ROAR', text: '*a frost-throated roar*', category: 'monster' }
]
