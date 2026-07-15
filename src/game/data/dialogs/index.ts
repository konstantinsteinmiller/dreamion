import type { DialogueDef } from '../../defs/DialogueDef'
import { DIA_GUILDMASTER } from './DIA_GUILDMASTER'

// Translation tables (parallel scripts) — a bare side-effect import registers
// each locale's `{ ID: text }` map with the dialogue translation registry. Add a
// `DIA_<NPC>.<locale>.ts` file and import it here; text + voice-over then switch
// with the UI language. `pnpm dia:translate <locale>` emits the ID stubs.
import './DIA_GUILDMASTER.de'

/**
 * Registry of the hand-authored, voice-over-ready NPC dialogs (Gothic-2 inline
 * style). Add a new `DIA_<NPC>.ts` file and import it here — that's the only
 * wiring needed; registration + the voice-over tooling pick it up automatically.
 */
export const NPC_DIALOGS: DialogueDef[] = [
  ...DIA_GUILDMASTER
]
