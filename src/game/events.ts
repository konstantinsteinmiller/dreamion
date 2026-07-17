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
   * Open the CraftPanel scoped to a crafting station `kind` (from an
   * editor-placed station prop — see `STATION_PROP_KINDS` in
   * `game/systems/levelEditor.ts`). The hard-built town stations open the panel
   * directly; a placed prop has no scene wiring, so it emits this and the scene
   * (WorldScene / GauntletScene) opens the panel, exactly like `guild:open`.
   */
  'craft:open': { kind: StationKind }
  /** Open a parchment map overlay by id (from using a map item in the inventory). */
  'map:open': { mapId: string }
  /** Open the book / message-scroll reader by id (from using a book item). */
  'book:open': { bookId: string }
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
