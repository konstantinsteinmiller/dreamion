/**
 * TypeScript port of Gothic's `C_INFO` dialogue class (see the modkit's
 * `Content\Story\Dialoge\DIA_*.d` and `Gothic 2 game design.md`).
 *
 * Mapping:
 *   C_INFO.npc         → `npcId`         (host NPC)
 *   C_INFO.nr          → `nr`            (ascending sort; EXIT = 999)
 *   C_INFO.important   → `important`     (auto-runs on perception)
 *   C_INFO.permanent   → `permanent`    (stays selectable after being told)
 *   C_INFO.condition() → `condition(api)`  (returns boolean)
 *   C_INFO.information()→ `run(api)`     (queues AI_Output lines / choices /
 *                                          end / item + flag side effects)
 *   C_INFO.description → `descriptionKey` (i18n key shown in the choice list)
 *   C_INFO.trade       → `trade`         (opens the trade screen — P7)
 *
 * Daedalus quirks NOT replicated: case-insensitivity, the `self`/`other`
 * globals (passed explicitly via the api), var-only declarations.
 */

export interface DialogueApi {
  /** Queue a spoken line (AI_Output). `speaker` drives the name tag. */
  say(speaker: 'npc' | 'hero', textKey: string, params?: Record<string, unknown>): void
  /** Add a sub-choice (Info_AddChoice) shown after this info's lines play.
   *  `params` interpolate into the choice's i18n label (e.g. `{ floor: 3 }`). */
  choice(descriptionKey: string, handler: (api: DialogueApi) => void, params?: Record<string, unknown>): void
  /** End the conversation (AI_StopProcessInfos). */
  end(): void
  /** Fast-travel to a dungeon floor (the portal warden's shortcut). The scene
   *  supplies the actual navigation via `startDialogue({ onTravel })`. */
  travel(floor: number): void
  /** Open the merchant trade screen after the lines play (C_INFO.trade). */
  trade(): void
  /** Persistent dialogue/quest flags (stored in `g2_dialogue`). */
  setFlag(key: string, value: unknown): void
  getFlag<T = unknown>(key: string, fallback: T): T
  /** Inventory side effects. */
  giveItem(id: string, count?: number): void
  takeItem(id: string, count?: number): boolean
  hasItem(id: string, count?: number): boolean
  /** XP reward (B_GiveInvItem-style helpers become these). */
  grantXp(amount: number): void
}

export interface DialogueDef {
  id: string
  npcId: string
  nr: number
  important?: boolean
  permanent?: boolean
  trade?: boolean
  descriptionKey: string
  condition?: (api: DialogueApi) => boolean
  run: (api: DialogueApi) => void
}
