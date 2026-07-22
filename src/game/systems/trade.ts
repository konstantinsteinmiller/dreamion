import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MERCHANTS_KEY, G2_MERCHANT_GOLD_KEY, G2_VERA_KEY } from '@/keys'
import { clockDay } from '../clock'
import { guildRankIdx } from './guild'
import type { InvEntry } from './inventory'
import { inventory, countOf, addItem, removeItem, goldCount, addGold } from './inventory'
import { itemDef, migrateItemId, GOLD_ID } from '../data/items'
import { merchantDef, MERCHANTS } from '../data/merchants'
import { currentJob, MASTER_MERCHANT_ID, type MasterId } from './apprentice'

/**
 * Trading — Gothic 2's two-side value balance. Items the player is buying
 * pile into the "buy cart" (merchant → player), items being sold pile into
 * the "sell cart" (player → merchant). The deal is valid when the player's
 * side value (sell + available gold) covers the merchant's side; on confirm
 * the exact gold difference changes hands. Gold is just an item (G2).
 *
 * Live merchant stock is materialized from `data/merchants.ts` on first
 * trade and persisted in `g2_merchants` so purchases deplete stock until a
 * chapter/time restock.
 */

type MerchantStore = Record<string, InvEntry[]>

/** Migrate legacy (pre-prefix-rename) ids inside a merchant's persisted stock
 *  forward, dropping anything still unresolvable and merging stacks that
 *  collapse onto the same id after migration (mirrors inventory.ts#load). */
const migrateStock = (stock: InvEntry[]): InvEntry[] => {
  const out: InvEntry[] = []
  for (const e of stock) {
    if (!e || typeof e.id !== 'string' || typeof e.count !== 'number' || e.count <= 0) continue
    const id = migrateItemId(e.id)
    if (!itemDef(id)) continue
    const existing = out.find((x) => x.id === id)
    if (existing) existing.count += e.count
    else out.push({ id, count: e.count })
  }
  return out
}

const loadStore = (): MerchantStore => {
  const raw = getState<MerchantStore>(G2_MERCHANTS_KEY, {})
  if (!raw || typeof raw !== 'object') return {}
  const out: MerchantStore = {}
  for (const [id, stock] of Object.entries(raw)) out[id] = Array.isArray(stock) ? migrateStock(stock) : stock
  return out
}

const store = ref<MerchantStore>(loadStore())
const persist = (): void => setState(G2_MERCHANTS_KEY, store.value)

/** Merchant's current stock (materialized from the def on first access). */
const ensureStock = (merchantId: string): InvEntry[] => {
  if (!store.value[merchantId]) {
    const def = merchantDef(merchantId)
    store.value = { ...store.value, [merchantId]: (def?.stock ?? []).map((e) => ({ ...e })) }
    persist()
  }
  return store.value[merchantId]!
}

// ─── merchant gold pool ─────────────────────────────────────────────────────
const loadGold = (): Record<string, number> => {
  const raw = getState<Record<string, number>>(G2_MERCHANT_GOLD_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}
const goldStore = ref<Record<string, number>>(loadGold())
const persistGold = (): void => setState(G2_MERCHANT_GOLD_KEY, goldStore.value)

const ensureGold = (merchantId: string): number => {
  if (goldStore.value[merchantId] === undefined) {
    const def = merchantDef(merchantId)
    goldStore.value = { ...goldStore.value, [merchantId]: def?.gold ?? 0 }
    persistGold()
  }
  return goldStore.value[merchantId]!
}

/** Gold the given merchant can still pay out. */
export const merchantGold = (merchantId: string): number => ensureGold(merchantId)

/**
 * Reset a merchant to its defined stock and refill its gold pool (chapter/
 * time restock). `goldMultiplier` scales the base pool so a merchant carries
 * a bigger stash in later chapters (passed the chapter number).
 */
export const restockMerchant = (merchantId: string, goldMultiplier = 1): void => {
  const def = merchantDef(merchantId)
  if (!def) return
  store.value = { ...store.value, [merchantId]: def.stock.map((e) => ({ ...e })) }
  goldStore.value = { ...goldStore.value, [merchantId]: Math.round(def.gold * Math.max(1, goldMultiplier)) }
  persist()
  persistGold()
}

// ─── ALCHEMIST VERA — bespoke daily-brew + rank-gated restock ────────────────
// She doesn't reset like the others (chapter `restockMerchant`); instead her
// shelf is TOPPED UP lazily whenever the player opens her trade, reflecting what
// she'd have gathered/brewed since the last visit. Pull-based on `clockDay`, the
// same "check on access" pattern as the guild board / dungeon respawn — so a new
// in-game DAY (midnight) is the earliest she replenishes, and re-opening the same
// day is a no-op. Rank milestones grant their one-time bonuses on the visit AFTER
// the rank is reached.
/** Daily-guaranteed empty-flask floor — she never sells below this many so the
 *  player can't buy themselves out of every future brew (flasks are hers alone). */
const VERA_FLASK_FLOOR = 20
const VERA_MINOR_HERBS = ['itfo_healPlant', 'itfo_healHerb', 'itfo_manaNettle', 'itfo_manaHerb', 'itfo_swiftLeaf', 'itfo_herb']
const VERA_ROOT_HERBS = ['itfo_healRoot', 'itfo_manaRoot'] // the top-tier (deep-only) plants — scarcer
const VERA_ELIXIRS = ['itpo_elixirStr', 'itpo_elixirDex', 'itpo_elixirHp', 'itpo_elixirMana'] // the 4 permanent elixirs
interface VeraState { lastDay: number; ranks: number[] }
const randInt = (lo: number, hi: number): number => lo + Math.floor(Math.random() * (hi - lo + 1))

export const veraRestock = (): void => {
  const st = getState<VeraState>(G2_VERA_KEY, { lastDay: -1, ranks: [] })
  const stock = ensureStock('alchemist').map((e) => ({ ...e }))
  const entry = (id: string): InvEntry => {
    let e = stock.find((x) => x.id === id)
    if (!e) { e = { id, count: 0 }; stock.push(e) }
    return e
  }
  let changed = false

  // ── DAILY: gather herbs + brew potions (once per new in-game day) ──
  const day = clockDay.value
  if (day > st.lastDay) {
    // brew accumulates across skipped days (up to the caps); herbs are a fresh
    // gather each day regardless. Clamp the multiplier so a long absence can't
    // overshoot before the min-cap bites.
    const days = st.lastDay < 0 ? 1 : Math.min(4, day - st.lastDay)
    // FLASKS: she is the ONLY source of the alchemy enabler, so top up to a
    // floor of 20 each new day (never reduce a larger stock). This guarantees
    // the player can never be hard-locked out of brewing by buying her out.
    { const e = entry('itmi_flask'); e.count = Math.max(e.count, VERA_FLASK_FLOOR) }
    // MINOR herbs → collect to a fresh 5–12 of each (never reduce what she has)
    for (const id of VERA_MINOR_HERBS) { const e = entry(id); e.count = Math.max(e.count, randInt(5, 12)) }
    // TOP-TIER herbs (fire root / healing root) → only 2–3, they're scarce
    for (const id of VERA_ROOT_HERBS) { const e = entry(id); e.count = Math.max(e.count, randInt(2, 3)) }
    // ESSENCES (the basic HP/mana potions) → brews 10/day, up to a full shelf of 30
    for (const id of ['itpo_potionHp', 'itpo_potionMana']) { const e = entry(id); e.count = Math.min(30, e.count + 10 * days) }
    // STRONGER potions → smaller brew + smaller cap (harder reagents, fewer buyers):
    //   extracts (2× essence) cap 12, big potions (root-tier) cap 6
    for (const id of ['itpo_extractHp', 'itpo_extractMana']) { const e = entry(id); e.count = Math.min(12, e.count + 4 * days) }
    for (const id of ['itpo_potionHpBig', 'itpo_potionManaBig']) { const e = entry(id); e.count = Math.min(6, e.count + 2 * days) }
    st.lastDay = day
    changed = true
  }

  // ── RANK MILESTONES: each grants its bonus ONCE, on the visit after the rank
  //    is reached. Ranks: F0 E1 D2 C3 B4 A5 S6 SS7. ──
  const rank = guildRankIdx.value
  const applied = new Set(st.ranks)
  const grant = (idx: number, fn: () => void): void => {
    if (rank >= idx && !applied.has(idx)) { fn(); applied.add(idx); changed = true }
  }
  // C / A / SS → one more of every permanent elixir
  for (const idx of [3, 5, 7]) grant(idx, () => { for (const id of VERA_ELIXIRS) entry(id).count += 1 })
  // B → another King's Sorrel + one more permanent STR and DEX elixir
  grant(4, () => { entry('itfo_kingsSorrel').count += 1; entry('itpo_elixirStr').count += 1; entry('itpo_elixirDex').count += 1 })
  st.ranks = [...applied]

  if (changed) {
    store.value = { ...store.value, alchemist: stock.filter((e) => e.count > 0) }
    setState(G2_VERA_KEY, st)
    persist()
  }
}

// ─── active trade session ───────────────────────────────────────────────────
export const tradeActive = ref(false)
export const tradeMerchantId = ref<string | null>(null)
export const tradeMerchantName = ref('')
/** Items the player takes (id → count). */
export const buyCart = ref<Record<string, number>>({})
/** Items the player gives (id → count). */
export const sellCart = ref<Record<string, number>>({})

const valueOf = (id: string): number => itemDef(id)?.value ?? 0

// ─── apprenticeship sell bonuses ────────────────────────────────────────────
/**
 * True when NO merchant in the game stocks this item id — i.e. the only way to
 * own one is to find / mine / harvest / craft it. The apprenticeship sell
 * bonuses only ever apply to these ids, because the flat `{id,count}` inventory
 * model cannot otherwise tell a BOUGHT unit from a FOUND one of the same
 * purchasable id. Every id this system cares about (ore, skins, leather, gems,
 * and every newly-crafted weapon/armour/jewellery/potion) is definitionally
 * never merchant-stocked, so this is airtight rather than a heuristic.
 */
export const isSelfSourcedItem = (id: string): boolean =>
  !Object.values(MERCHANTS).some((m) => m.stock?.some((e) => e.id === id))

/** A job's elevated sell rate for its own master's self-sourced goods (fraction
 *  of face value). The armourer pays full value on the hide-work he taught you;
 *  the trader's edge is thinner (he lives on margin, so 1/2 face). */
export const JOB_SELL_RATE: Readonly<Record<MasterId, number>> = {
  smith: 0.8,
  trader: 0.5,
  jeweler: 0.4,
  armorer: 1.0,
  alchemist: 0.7
}

/**
 * Elevated sell rate for a job's own master, self-sourced items ONLY. Returns
 * `null` for anything that does not qualify (not the player's job, or a
 * merchant-stocked id), so the caller falls back to the normal 1/5 rate.
 *
 * A clean standalone function: the smith's and armourer's dialogue-triggered
 * "I have crafted this, pay me" payout flow calls it directly from a DIA `run`
 * handler — `Math.round(valueOf(id) * jobSellRate(...))` — entirely outside the
 * normal sell-cart UI.
 */
export const jobSellRate = (masterId: MasterId, itemId: string): number | null => {
  if (currentJob() !== masterId) return null
  if (!isSelfSourcedItem(itemId)) return null
  return JOB_SELL_RATE[masterId]
}

/**
 * SELL RATE — what a merchant actually pays the player for an item (G2's
 * Verkaufswert). Every NORMAL item sells at a fifth of its face value, floored,
 * with a 1-gold minimum so nothing sellable is literally worthless:
 *     sell = max(1, floor(value / 5))
 * Buying stays at full face `value` (the barter markup). Deliberately stingy so
 * the player can't get rich dumping raw loot — real gold comes from PROCESSING
 * (smithing/armouring, alchemy, trophy hunting), where each craft step multiplies
 * value before the /5 bites. (woodStem 10 → 2 sold raw; split to 20 sticks,
 * fletch to arrows at value 5 → 1 each, i.e. 20 gold of arrows from one stem.)
 *
 * ONE exception: when the ACTIVE trade window belongs to the player's own job
 * master and the item is self-sourced, the job's elevated rate replaces the /5
 * floor (`round(value * rate)`). Any other item — job mismatch, no job, no open
 * trade, or a merchant-stocked id — falls straight through to the /5 behaviour,
 * so normal trading is untouched.
 */
export const sellUnitValue = (id: string): number => {
  const v = valueOf(id)
  if (v <= 0) return 0
  const job = currentJob()
  if (job !== null && tradeMerchantId.value === MASTER_MERCHANT_ID[job]) {
    const rate = jobSellRate(job, id)
    if (rate !== null) return Math.max(1, Math.round(v * rate))
  }
  return Math.max(1, Math.floor(v / 5))
}

/** Live merchant stock minus what's already in the buy cart. */
export const merchantOffer = computed<InvEntry[]>(() => {
  const id = tradeMerchantId.value
  if (!id) return []
  return ensureStock(id)
    .map((e) => ({ id: e.id, count: e.count - (buyCart.value[e.id] ?? 0) }))
    .filter((e) => e.count > 0)
})

/** Player inventory minus what's already in the sell cart (gold excluded —
 *  it's the settlement currency, not tradeable stock). */
export const playerOffer = computed<InvEntry[]>(() =>
  inventory.value
    .filter((e) => e.id !== GOLD_ID)
    .map((e) => ({ id: e.id, count: e.count - (sellCart.value[e.id] ?? 0) }))
    .filter((e) => e.count > 0)
)

export const buyValue = computed(() =>
  Object.entries(buyCart.value).reduce((sum, [id, n]) => sum + valueOf(id) * n, 0)
)
export const sellValue = computed(() =>
  Object.entries(sellCart.value).reduce((sum, [id, n]) => sum + sellUnitValue(id) * n, 0)
)
/** Positive = player pays this much gold; negative = player receives. */
export const tradeBalance = computed(() => buyValue.value - sellValue.value)
/** Gold the active merchant can still pay out. */
export const activeMerchantGold = computed(() =>
  tradeMerchantId.value ? merchantGold(tradeMerchantId.value) : 0
)
/**
 * Confirmable when the player can pay a positive balance AND the merchant can
 * cover a negative balance (it never conjures coin — real NPC pockets).
 */
export const canConfirm = computed(() => {
  if (goldCount.value < tradeBalance.value) return false
  if (tradeBalance.value < 0 && activeMerchantGold.value < -tradeBalance.value) return false
  return true
})
/** True when the deal is blocked only because the merchant is out of coin. */
export const merchantBroke = computed(() =>
  tradeBalance.value < 0 && activeMerchantGold.value < -tradeBalance.value
)

const canSellItem = (id: string): boolean => {
  const wontBuy = tradeMerchantId.value ? merchantDef(tradeMerchantId.value)?.wontBuy : undefined
  const cat = itemDef(id)?.category
  return !(wontBuy && cat && wontBuy.includes(cat))
}

export const isSellable = (id: string): boolean => valueOf(id) > 0 && canSellItem(id)

export const addToBuy = (id: string, count = 1): void => {
  const merchantId = tradeMerchantId.value
  if (!merchantId) return
  const available = (ensureStock(merchantId).find((e) => e.id === id)?.count ?? 0) - (buyCart.value[id] ?? 0)
  const n = Math.min(count, available) // clamp so Shift+click adds all that's left
  if (n <= 0) return
  buyCart.value = { ...buyCart.value, [id]: (buyCart.value[id] ?? 0) + n }
}

export const removeFromBuy = (id: string, count = 1): void => {
  const cur = buyCart.value[id] ?? 0
  if (cur <= count) {
    const next = { ...buyCart.value }
    delete next[id]
    buyCart.value = next
  } else {
    buyCart.value = { ...buyCart.value, [id]: cur - count }
  }
}

export const addToSell = (id: string, count = 1): void => {
  if (!isSellable(id)) return
  const available = countOf(id) - (sellCart.value[id] ?? 0)
  const n = Math.min(count, available) // clamp so Shift+click adds the whole stack
  if (n <= 0) return
  sellCart.value = { ...sellCart.value, [id]: (sellCart.value[id] ?? 0) + n }
}

export const removeFromSell = (id: string, count = 1): void => {
  const cur = sellCart.value[id] ?? 0
  if (cur <= count) {
    const next = { ...sellCart.value }
    delete next[id]
    sellCart.value = next
  } else {
    sellCart.value = { ...sellCart.value, [id]: cur - count }
  }
}

/** Settle the deal: move items both ways and adjust gold by the balance. */
export const confirmTrade = (): boolean => {
  const merchantId = tradeMerchantId.value
  if (!merchantId || !canConfirm.value) return false
  if (Object.keys(buyCart.value).length === 0 && Object.keys(sellCart.value).length === 0) return false

  const stock = ensureStock(merchantId).map((e) => ({ ...e }))
  // player → merchant (sells)
  for (const [id, n] of Object.entries(sellCart.value)) {
    if (!removeItem(id, n)) continue
    const s = stock.find((e) => e.id === id)
    if (s) s.count += n
    else stock.push({ id, count: n })
  }
  // merchant → player (buys)
  for (const [id, n] of Object.entries(buyCart.value)) {
    const s = stock.find((e) => e.id === id)
    if (!s || s.count < n) continue
    s.count -= n
    addItem(id, n)
  }
  // gold settlement (exact both ways) — the merchant's pool moves opposite
  // to the player's: it GAINS when the player pays, SPENDS when it buys
  addGold(-tradeBalance.value)
  goldStore.value = {
    ...goldStore.value,
    [merchantId]: Math.max(0, ensureGold(merchantId) + tradeBalance.value)
  }
  persistGold()

  store.value = { ...store.value, [merchantId]: stock.filter((e) => e.count > 0) }
  persist()
  clearCarts()
  return true
}

export const clearCarts = (): void => {
  buyCart.value = {}
  sellCart.value = {}
}

export const startTrade = (merchantId: string, merchantName: string): void => {
  ensureStock(merchantId)
  if (merchantId === 'alchemist') veraRestock() // top up her daily brew + rank bonuses
  tradeMerchantId.value = merchantId
  tradeMerchantName.value = merchantName
  clearCarts()
  tradeActive.value = true
}

export const closeTrade = (): void => {
  tradeActive.value = false
  tradeMerchantId.value = null
  clearCarts()
}

export const reloadMerchants = (): void => {
  store.value = loadStore()
  goldStore.value = loadGold()
}

/** Test/debug helper. */
export const __resetMerchants = (): void => {
  store.value = {}
  goldStore.value = {}
  setState(G2_VERA_KEY, { lastDay: -1, ranks: [] }) // clear Vera's daily/rank bookkeeping too
  persist()
  persistGold()
}
