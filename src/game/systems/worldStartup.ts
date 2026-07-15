import { getState, setState } from '@/use/useEpicState'
import { DREAM_WORLD_STARTUP_KEY } from '@/keys'
import { gameEvents } from '@/game/events'

/**
 * Per-world STARTUP hooks — the TypeScript stand-in for Gothic 2's
 * `Startup.d` (`STARTUP_<Level>` / `INIT_<Level>`).
 *
 * Every world the game offers (the town `dreamis`, each `dungeon` floor, the
 * `challenge` trials, the `gauntlet` test scene) gets a startup slot that runs
 * EVERY time the player enters that world scene. A startup function can:
 *   • spawn monsters / NPCs at scripted spots        (ctx.spawnMonster / spawnNpc)
 *   • change a live NPC's AI routine                  (ctx.setRoutine)
 *   • fire game events / show feedback                (ctx.emit / ctx.toast)
 *   • check conditions (level, floor, time, flags)    (ctx.playerLevel, …)
 *   • persist scripted world flags across sessions    (ctx.getFlag / setFlag)
 *
 * Gothic's STARTUP-vs-INIT split (first entry only vs every entry) is exposed
 * as `ctx.firstVisit` — the hook itself always runs; branch on `firstVisit`
 * for one-shot scripted content.
 *
 * The SCENE builds the capability closures (only it knows how to spawn into its
 * own entity systems) and calls `runWorldStartup` at the end of `onMounted`;
 * the concrete per-world scripts live in `src/game/data/worldStartups.ts`.
 */

export type WorldId = 'dreamis' | 'dungeon' | 'challenge' | 'gauntlet' | (string & {})

/** Extra options when a startup spawns an entity. */
export interface StartupSpawnOpts { id?: string; tint?: number; routine?: unknown }

/** Everything a per-world startup function can see and do. Capabilities a scene
 *  cannot provide are simply absent — scripts guard with `ctx.spawnMonster?.(…)`. */
export interface WorldStartupContext {
  worldId: WorldId
  /** Gothic STARTUP semantics: true ONLY the first time this world is entered. */
  firstVisit: boolean
  /** How many times this world has been entered (1 on the first visit). */
  visitCount: number
  /** Optional instance discriminator (dungeon floor / challenge tier). */
  variant?: string | number

  // ── conditions the script can check ──
  playerLevel: number
  deepestFloor: number
  clockHour: number

  // ── capabilities (scene-provided; may be undefined) ──
  /** Spawn a monster of `kind` at world (x,z). Returns its id, or null if the
   *  kind is unknown / the scene can't spawn monsters. */
  spawnMonster?: (kind: string, x: number, z: number, opts?: StartupSpawnOpts) => string | null
  /** Spawn an NPC; `spot` matches the scene's NPC-spot shape. */
  spawnNpc?: (spot: Record<string, unknown>) => string | null
  /** Swap a live NPC's AI routine (array of routine entries). */
  setRoutine?: (npcId: string, routine: unknown) => void
  /** Where the player arrives in this world (spawn / entrance). */
  spawnPoint?: { x: number; z: number }
  /** A point `dist` metres directly in front of the player right now — handy for
   *  dropping a scripted encounter into the path ahead. */
  spawnAhead?: (dist: number) => { x: number; z: number }

  // ── engine / world handles (loosely typed to avoid scene coupling) ──
  engine: unknown
  world: unknown

  // ── flags (persisted across sessions) ──
  getFlag: (key: string) => number
  setFlag: (key: string, value: number) => void

  // ── events + feedback ──
  emit: typeof gameEvents.emit
  /** Already-localised text (scenes route this through their `t()` toast). */
  toast: (text: string) => void
}

export type WorldStartupFn = (ctx: WorldStartupContext) => void

const GLOBAL: WorldId = '*'
const registry = new Map<WorldId, WorldStartupFn[]>()

/** Register a startup for a world. Multiple may register; they run in order. */
export const registerWorldStartup = (worldId: WorldId, fn: WorldStartupFn): void => {
  const list = registry.get(worldId)
  if (list) list.push(fn)
  else registry.set(worldId, [fn])
}

/** A GLOBAL startup runs for EVERY world, before its own (Gothic STARTUP_GLOBAL). */
export const registerGlobalStartup = (fn: WorldStartupFn): void => registerWorldStartup(GLOBAL, fn)

interface StartupBlob { visits: Record<string, number>; flags: Record<string, number> }
const load = (): StartupBlob => {
  const b = getState<Partial<StartupBlob>>(DREAM_WORLD_STARTUP_KEY, {})
  return { visits: b.visits ?? {}, flags: b.flags ?? {} }
}
const save = (b: StartupBlob): void => setState(DREAM_WORLD_STARTUP_KEY, b)

export const worldVisitCount = (worldId: WorldId): number => load().visits[worldId] ?? 0
export const getWorldFlag = (key: string): number => load().flags[key] ?? 0
export const setWorldFlag = (key: string, value: number): void => { const b = load(); b.flags[key] = value; save(b) }

/** Fields the SCENE supplies; the rest of the context is filled in here. */
export type WorldStartupProvide = Omit<
  WorldStartupContext,
  'worldId' | 'firstVisit' | 'visitCount' | 'getFlag' | 'setFlag' | 'emit'
>

/** Run the registered startup(s) for a world, bumping its visit counter first so
 *  `firstVisit` is accurate. Called by each scene at the end of `onMounted`. */
export const runWorldStartup = (worldId: WorldId, provide: WorldStartupProvide): void => {
  const blob = load()
  const prior = blob.visits[worldId] ?? 0
  const visitCount = prior + 1
  blob.visits[worldId] = visitCount
  save(blob)

  const ctx: WorldStartupContext = {
    ...provide,
    worldId,
    firstVisit: prior === 0,
    visitCount,
    getFlag: getWorldFlag,
    setFlag: setWorldFlag,
    emit: gameEvents.emit.bind(gameEvents)
  }
  const run = (fn: WorldStartupFn): void => {
    try { fn(ctx) } catch (e) { console.warn(`[worldStartup] "${worldId}" hook threw`, e) }
  }
  for (const fn of registry.get(GLOBAL) ?? []) run(fn)
  for (const fn of registry.get(worldId) ?? []) run(fn)
}

/** Test-only: drop all registered hooks + persisted visits/flags. */
export const __resetWorldStartup = (): void => {
  registry.clear()
  setState(DREAM_WORLD_STARTUP_KEY, { visits: {}, flags: {} })
}
