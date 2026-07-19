import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_BOOKS_READ_KEY } from '@/keys'
import { grantXp } from './progression'

/**
 * BOOKS-READ ledger — the one-time first-read XP bonus (mirrors `mining.ts`'s
 * tiny persisted store). Reading any book/scroll for the FIRST time — from a
 * physical bookstand OR from the inventory — pays a fixed bonus; every later
 * read of the same book pays nothing.
 *
 * The mark + grant live here, behind `awardFirstRead`, so the two `openBook`
 * choke points (WorldScene / DungeonScene) can't diverge and the bonus can't be
 * double-paid: the id is recorded BEFORE the XP is granted, so a re-entrant open
 * sees it as already read.
 *
 * Persistence: one `g2_books_read` record — a string[] of bookIds. A book read
 * once stays read across reloads.
 */

/** Fixed XP paid the first time a given book is read. */
export const FIRST_READ_XP = 50

const load = (): string[] => {
  const raw = getState<string[]>(G2_BOOKS_READ_KEY, [])
  return Array.isArray(raw) ? raw : []
}

export const booksReadStore = ref<string[]>(load())

const persist = (): void => {
  setState(G2_BOOKS_READ_KEY, booksReadStore.value)
}

/** Has this book already been read at least once? */
export const hasReadBook = (bookId: string): boolean => booksReadStore.value.includes(bookId)

/** Record a book as read. Returns true only the FIRST time (so the caller pays
 *  the bonus exactly once); false if it was already in the ledger. */
export const markBookRead = (bookId: string): boolean => {
  if (booksReadStore.value.includes(bookId)) return false
  booksReadStore.value = [...booksReadStore.value, bookId]
  persist()
  return true
}

/**
 * First-read hook the scenes call from `openBook`. On the FIRST read of a book
 * it records it and grants the fixed bonus, returning `{ xp, levels }` (levels =
 * how many level-ups the grant caused, for the toast). On any later read it
 * records nothing and returns null — no XP.
 */
export const awardFirstRead = (bookId: string): { xp: number; levels: number } | null => {
  if (!markBookRead(bookId)) return null
  const levels = grantXp(FIRST_READ_XP)
  return { xp: FIRST_READ_XP, levels }
}

export const reloadBooksRead = (): void => {
  booksReadStore.value = load()
}

/** Test/debug helper. */
export const __resetBooksRead = (): void => {
  booksReadStore.value = []
  persist()
}
