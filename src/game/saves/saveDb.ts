/**
 * Save-slot storage — the IndexedDB layer under the Gothic-style save system.
 *
 * Slots live OUTSIDE `dreamion_state` on purpose: localStorage is a single
 * synchronous blob with a ~5 MB budget shared with the live game, while a
 * playthrough's 13 snapshots (auto + auto backup + quick + 10 slots) can grow
 * well past that. IndexedDB stores each record as a structured clone in its
 * own async transaction — writes never block the render loop, and a torn
 * write can only ever lose the one record being written, never the store.
 *
 * The driver is swappable so unit tests (and environments without IndexedDB)
 * run against an in-memory map with identical semantics.
 */

export const SAVE_VERSION = 1

/** Fixed slot ids. `auto_bak` holds the previous autosave (rotated before
 *  every new autosave) so a crash mid-write can always fall back one step. */
export type SlotId = 'auto' | 'auto_bak' | 'quick' | `slot${number}`
export const SAVE_SLOT_COUNT = 10
export const slotIds = (): SlotId[] => Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => `slot${i + 1}` as SlotId)

export interface SavePos {
  route: 'dreamis' | 'dungeon'
  floor?: number
  ch?: string
  x: number
  z: number
  /** feet elevation — required to land back on raised terrain (e.g. the West
   *  Terrace); without it the player restores at ground 0 under the platform and
   *  gets shoved out. Optional so pre-elevation saves still load. */
  y?: number
  yaw: number
}

export interface SaveMeta {
  day: number
  hour: number
  minute: number
  level: number
  chapter: number
}

export interface SaveRecord {
  id: SlotId
  title: string
  savedAt: number // epoch ms
  version: number
  meta: SaveMeta
  pos: SavePos | null
  /** Settings-filtered snapshot of the `dreamion_state` fields. */
  data: Record<string, unknown>
}

export interface SaveDriver {
  get(id: string): Promise<SaveRecord | null>
  put(rec: SaveRecord): Promise<void>
  remove(id: string): Promise<void>
  list(): Promise<SaveRecord[]>
}

/** A structurally valid record — the gate every read passes before the game
 *  trusts it (guards against a corrupted/foreign import, not just IDB). */
export const isValidRecord = (r: unknown): r is SaveRecord => {
  if (!r || typeof r !== 'object') return false
  const rec = r as Partial<SaveRecord>
  return typeof rec.id === 'string' && typeof rec.savedAt === 'number' &&
    typeof rec.version === 'number' && !!rec.data && typeof rec.data === 'object'
}

// ── IndexedDB driver ──────────────────────────────────────────────────────
const DB_NAME = 'dreamion_saves'
const STORE = 'slots'

// A broken/blocked IndexedDB (private mode, an env stub whose requests never
// fire) must degrade to the in-memory driver — a hung open() would otherwise
// wedge every save operation forever.
const OPEN_TIMEOUT_MS = 2000

const openDb = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('indexedDB open timed out')), OPEN_TIMEOUT_MS)
    let req: IDBOpenDBRequest
    try {
      req = indexedDB.open(DB_NAME, 1)
    } catch (e) {
      clearTimeout(timer)
      reject(e)
      return
    }
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    req.onsuccess = () => { clearTimeout(timer); resolve(req.result) }
    req.onerror = () => { clearTimeout(timer); reject(req.error) }
  })

const idbDriver = (): SaveDriver => {
  // resolves to the real IDB store, or to a memory fallback on open failure
  let backendP: Promise<SaveDriver | IDBDatabase> | null = null
  const backend = (): Promise<SaveDriver | IDBDatabase> =>
    (backendP ??= openDb().catch((e) => {
      console.warn('[save] indexedDB unavailable — saves will not persist this session', e)
      return memoryDriver()
    }))
  const wrap = <T>(req: IDBRequest<T>): Promise<T> =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  const store = (db: IDBDatabase, mode: IDBTransactionMode): IDBObjectStore => db.transaction(STORE, mode).objectStore(STORE)
  const isFallback = (b: SaveDriver | IDBDatabase): b is SaveDriver => typeof (b as SaveDriver).get === 'function'
  return {
    async get(id) {
      const b = await backend()
      if (isFallback(b)) return b.get(id)
      const rec = await wrap(store(b, 'readonly').get(id))
      return isValidRecord(rec) ? rec : null
    },
    async put(rec) {
      const b = await backend()
      if (isFallback(b)) return b.put(rec)
      await wrap(store(b, 'readwrite').put(rec))
    },
    async remove(id) {
      const b = await backend()
      if (isFallback(b)) return b.remove(id)
      await wrap(store(b, 'readwrite').delete(id))
    },
    async list() {
      const b = await backend()
      if (isFallback(b)) return b.list()
      const all = await wrap(store(b, 'readonly').getAll())
      return (all as unknown[]).filter(isValidRecord)
    }
  }
}

// ── in-memory driver (tests + IDB-less environments) ──────────────────────
export const memoryDriver = (): SaveDriver => {
  const map = new Map<string, SaveRecord>()
  return {
    get: async (id) => {
      const r = map.get(id)
      return r ? (structuredClone(r) as SaveRecord) : null
    },
    put: async (rec) => {
      map.set(rec.id, structuredClone(rec) as SaveRecord)
    },
    remove: async (id) => {
      map.delete(id)
    },
    list: async () => [...map.values()].map((r) => structuredClone(r) as SaveRecord)
  }
}

let driver: SaveDriver | null = null

/** The active driver — IndexedDB in the browser, memory fallback elsewhere. */
export const saveDriver = (): SaveDriver =>
  (driver ??= typeof indexedDB !== 'undefined' ? idbDriver() : memoryDriver())

/** Test hook: swap the backend (pass null to restore the default). */
export const __setSaveDriver = (d: SaveDriver | null): void => {
  driver = d
}
