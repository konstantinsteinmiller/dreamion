import { gameEvents } from './events'

/**
 * Interactable registry + focus picking — the TS port of Gothic's focus
 * system: the nearest usable thing in front of the player gets a floating
 * name label and an action prompt, and the interact key acts on it.
 *
 * Gothic's pickup rule (design doc): interaction distance 150-200 cm from
 * the player root — our default radius is 2.0 m, individual interactables
 * can widen it (signs, NPCs). Focus additionally requires the target to be
 * inside the view cone so players act on what they LOOK at, not what they
 * stand next to.
 */

export type InteractableKind = 'item' | 'prop' | 'npc' | 'mobsi' | 'sign'

export interface Interactable {
  id: string
  kind: InteractableKind
  x: number
  z: number
  /** Height (m) at which the floating focus label anchors. */
  labelY: number
  /** Floor height (feet y) the object sits on. When set, it can only be focused
   *  from (roughly) the same floor — so you can't talk to an NPC one storey up. */
  y?: number
  /** Focus display name — a closure so i18n/locale switches stay live. */
  focusName: () => string
  /** Action verb for the "[E] …" prompt; omit for look-only objects. */
  prompt?: () => string
  /** Interact distance in meters (default 2.0 — G2's 150-200 cm). */
  radius?: number
  /** Return false to hide from focus temporarily (e.g. consumed, disabled). */
  enabled?: () => boolean
  onInteract?: () => void
}

const registry = new Map<string, Interactable>()

export const registerInteractable = (def: Interactable): () => void => {
  registry.set(def.id, def)
  return () => registry.delete(def.id)
}

export const unregisterInteractable = (id: string): void => {
  registry.delete(id)
}

export const clearInteractables = (): void => {
  registry.clear()
}

export const getInteractable = (id: string): Interactable | undefined => registry.get(id)

const DEFAULT_RADIUS = 2.0
const VIEW_CONE_COS = Math.cos((40 * Math.PI) / 180)

/**
 * Pick the focused interactable for a player at (px,pz) looking along
 * `yaw` (0 = -Z). Candidates must be enabled, within their radius, and
 * inside the view cone; the best-aligned one wins, distance breaks ties.
 */
export const findFocus = (px: number, pz: number, yaw: number, py = 0): Interactable | null => {
  const fx = -Math.sin(yaw)
  const fz = -Math.cos(yaw)
  let best: Interactable | null = null
  let bestScore = -Infinity
  for (const it of registry.values()) {
    if (it.enabled && !it.enabled()) continue
    // floor-aware: a y-placed object (e.g. an upstairs NPC) is only reachable
    // from the same storey — no talking to someone 3.9 m overhead
    if (it.y !== undefined && Math.abs(it.y - py) > 1.6) continue
    const dx = it.x - px
    const dz = it.z - pz
    const dist = Math.hypot(dx, dz)
    const radius = it.radius ?? DEFAULT_RADIUS
    if (dist > radius) continue
    // standing (almost) on top of it counts regardless of view direction
    let align = 1
    if (dist > 0.35) {
      align = (dx * fx + dz * fz) / dist
      if (align < VIEW_CONE_COS) continue
    }
    // alignment dominates; nearer wins among equally-aligned targets
    const score = align * 2 - dist / radius
    if (score > bestScore) {
      bestScore = score
      best = it
    }
  }
  return best
}

/** Fire an interactable's action (called by the engine on the interact key
 *  / mobile button). Emits the `interact` event for cross-system listeners
 *  (theft perception etc. hook here in later phases). */
export const triggerInteract = (it: Interactable): void => {
  if (it.enabled && !it.enabled()) return
  gameEvents.emit('interact', { id: it.id, kind: it.kind })
  it.onInteract?.()
}
