import { ref, computed } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MERCHANTS_KEY, G2_MERCHANT_GOLD_KEY } from '@/keys'
import type { InvEntry } from './inventory'
import { inventory, countOf, addItem, removeItem, goldCount, addGold } from './inventory'
import { itemDef, GOLD_ID } from '../data/items'
import { merchantDef } from '../data/merchants'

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

const loadStore = (): MerchantStore => {
  const raw = getState<MerchantStore>(G2_MERCHANTS_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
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

// ─── active trade session ───────────────────────────────────────────────────
export const tradeActive = ref(false)
export const tradeMerchantId = ref<string | null>(null)
export const tradeMerchantName = ref('')
/** Items the player takes (id → count). */
export const buyCart = ref<Record<string, number>>({})
/** Items the player gives (id → count). */
export const sellCart = ref<Record<string, number>>({})

const valueOf = (id: string): number => itemDef(id)?.value ?? 0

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
 */
export const sellUnitValue = (id: string): number => {
  const v = valueOf(id)
  return v > 0 ? Math.max(1, Math.floor(v / 5)) : 0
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
  persist()
  persistGold()
}
