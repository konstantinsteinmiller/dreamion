/**
 * Typed game event bus — the TypeScript stand-in for Gothic's perception
 * broadcasts and engine callbacks (see gothic2-implementation-plan.md,
 * "Daedalus → project code-style mapping").
 *
 * Systems publish facts ("a minute passed", "the player interacted with X");
 * interested systems subscribe. Later phases add perception events
 * (`percept:weaponDrawn`, `percept:theft`, …) to the same map so NPC sensory
 * filters are just typed subscriptions with radius/LOS checks at the
 * subscriber side.
 */

import type { StationKind } from '@/game/data/recipes'
import type { CustomSpell } from '@/game/systems/spellcraft'

export interface GameEventMap {
  'clock:minute': { day: number; hour: number; minute: number }
  'clock:hour': { day: number; hour: number }
  'clock:day': { day: number }
  'focus:change': { id: string | null }
  'interact': { id: string; kind: string }
  'toast': { text: string }
  /** Request a scene change (portals / the return scroll). */
  'travel': { dest: 'dungeon' | 'town' | 'floor2' }
  /** Open the Adventurers' Guild board (from the receptionist dialogue). */
  'guild:open': Record<string, never>
  /**
   * Open a teacher's learning menu (from a "Can you teach me something?"
   * dialogue topic). Gothic 2 learns through conversation: the NPC answers with
   * a line, and the menu opens once that line has finished — so the DIA emits
   * this from `onFinished`, never from `run`. `id` keys `TRAINERS`.
   */
  'trainer:open': { id: string }
  /**
   * Fired by TrainerPanel right after a successful purchase, so a scene can run
   * a follow-up (e.g. Haynold's scroll-writing intro dialogue + quest once the
   * `scrollwriting` skill is bought). `id` keys `TRAINERS`; `kind`/`what`
   * identify the offer that was just learned.
   */
  'trainer:learned': { id: string; kind: string; what?: string; recipeId?: string }
  /**
   * Open the CraftPanel scoped to a crafting station `kind` (from an
   * editor-placed station prop — see `STATION_PROP_KINDS` in
   * `game/systems/levelEditor.ts`). The hard-built town stations open the panel
   * directly; a placed prop has no scene wiring, so it emits this and the scene
   * (WorldScene / GauntletScene) opens the panel, exactly like `guild:open`.
   */
  'craft:open': { kind: StationKind }
  /** Party membership changed (join/leave/betray) — partyScene.ts rebuilds the
   *  companion bodies live (guild idler ⇄ follower). */
  'party:changed': Record<string, never>
  /**
   * Sleep in an editor-placed BED (any prop in the `beds` category). Rest is
   * universal — every bed in the world is sleepable — but a placed bed has no
   * scene wiring, so it emits this and the scene opens the SleepOverlay, exactly
   * like `craft:open`. `id` is the placement id (placed beds have no owner, so
   * there is no trespass grumble). The hard-built town beds open the overlay
   * directly via `world.beds`.
   */
  'bed:sleep': { id: string }
  /**
   * Open a PLACED chest's container panel (deposit/withdraw storage). Emitted by
   * both placement paths — a LevelEditor `chest`/`dresser` prop and a
   * HousingEditor furniture chest — since neither has scene wiring. `id` is the
   * position-stable `chestMobsiId(...)` so the contents survive reloads. The
   * hard-built town/dungeon chests open the panel directly via `w.containers`.
   */
  'chest:open': { id: string }
  /** Open a parchment map overlay by id (from using a map item in the inventory). */
  'map:open': { mapId: string }
  /** Open the book / message-scroll reader by id (from using a book item). */
  'book:open': { bookId: string }
  /**
   * A "FOR SALE" house sign post was read (outside editor mode). The housing
   * system resolves the nearest house to (x,z) and opens the buy / sell +
   * furniture-shop panel. Emitted from an editor-placed `houseSign` prop, exactly
   * as an editor-placed quest board emits `guild:open`.
   */
  'house:sign': { x: number; z: number }
  /**
   * A SUMMON spell was cast (usePlayerCombat) — the scene spawns a friendly
   * ally near (x,z) using its agent/monster systems and despawns it after
   * `duration` seconds. `summonId` matches `SpellDef.summonId`.
   */
  'spell:summon': { summonId: string; duration: number; x: number; z: number }
  /**
   * A spell/rune/scroll was just READIED (drawn to hand) — via the inventory or a
   * number-key hotbar switch. The scene flashes the spell's NAME at the top of the
   * screen for a moment so the player sees what they've drawn. `spellId` keys
   * `spellDef`; scene resolves the localized name.
   */
  'spell:readied': { spellId: string }
  /**
   * A night-locked PLACEMENT door (a placed rich house — see `wireDoor` in
   * `game/systems/levelEditor.ts`) wants the lockpick minigame. The scene shows
   * the same L/R panel the town doors use with `doorLockSequence(id)`, and on
   * success calls `markDoorPicked(id)` + `openPlacedDoor(id)`.
   */
  'door:pick': { id: string }
  /**
   * A pickpocket attempt was CAUGHT (the dex check failed). WorldScene turns the
   * target NPC (spot id) hostile via `registerAssault`, which draws weapons, calls
   * the same-guild NPCs to assist, and levies the town fine (→ wanted state).
   */
  'pickpocket:caught': { spotId: string }
  /**
   * SPELLCRAFT (declared by the scene-wiring side; systems/spellcraft.ts owns
   * the CustomSpell shape — if that module later lands its own declarations,
   * keep a single copy). Emitted by SpellCraftPanel's [Test spell]: the scene
   * readies `spell` for FREE casting (no mana, no item) for ~20 s so the player
   * can try it on the practice dummies, then restores the previous selection.
   */
  'spellcraft:test': { spell: CustomSpell }
  /**
   * A LIGHT-effect custom spell was cast (emitted by the spellcraft cast path).
   * The scene spawns a soft glowing orb in the spell's blended `color` that
   * follows the player at head height for `duration` seconds.
   */
  'spellcraft:lightorb': { duration: number; color: number }
}

type Handler<K extends keyof GameEventMap> = (payload: GameEventMap[K]) => void

class TypedEmitter {
  private listeners = new Map<keyof GameEventMap, Set<Handler<never>>>()

  on<K extends keyof GameEventMap>(event: K, handler: Handler<K>): () => void {
    let set = this.listeners.get(event)
    if (!set) {
      set = new Set()
      this.listeners.set(event, set)
    }
    set.add(handler as Handler<never>)
    return () => this.off(event, handler)
  }

  off<K extends keyof GameEventMap>(event: K, handler: Handler<K>): void {
    this.listeners.get(event)?.delete(handler as Handler<never>)
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event)
    if (!set) return
    for (const handler of [...set]) {
      try {
        ;(handler as Handler<K>)(payload)
      } catch (e) {
        console.warn(`[events] handler for "${String(event)}" threw`, e)
      }
    }
  }

  /** Test/teardown helper — drops every subscription. */
  clear(): void {
    this.listeners.clear()
  }
}

export const gameEvents = new TypedEmitter()
