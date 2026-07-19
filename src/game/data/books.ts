/**
 * BOOKS & MESSAGE SCROLLS — readable in-world text (lore, notices, quest hints).
 * Opening a book/scroll item draws it from the pocket and shows a full-screen
 * parchment reader (see BookOverlay.vue + the `book:open` event).
 *
 * ADDING ONE is deliberately trivial — the whole point is that quest/world text is
 * cheap to author:
 *   1. add a `BookDef` here (title key + one i18n key per page),
 *   2. add those keys under `dream.books.<id>` in EVERY locale (English first),
 *   3. add an inventory item with `use: { kind: 'openBook', bookId: '<id>' }`
 *      (category `docs`; a `book`-icon book or a `scroll`-icon note).
 * Nothing else is wired per-book.
 */

export interface BookDef {
  id: string
  /** 'book' → bound tome (two-page spread); 'scroll' → a single unfurled sheet. */
  kind: 'book' | 'scroll'
  /** i18n key (under `dream.books`) for the title shown on the reader. */
  titleKey: string
  /** One i18n key per page (under `dream.books`). A scroll usually has one. */
  pageKeys: string[]
}

export const BOOKS: readonly BookDef[] = [
  {
    id: 'bookFounding',
    kind: 'book',
    titleKey: 'bookFounding.title',
    pageKeys: ['bookFounding.p1', 'bookFounding.p2']
  },
  {
    id: 'bookDescents',
    kind: 'book',
    titleKey: 'bookDescents.title',
    pageKeys: ['bookDescents.p1', 'bookDescents.p2']
  },
  {
    id: 'noticeBounty',
    kind: 'scroll',
    titleKey: 'noticeBounty.title',
    pageKeys: ['noticeBounty.p1']
  },
  {
    // TEST world-lore book bound to the readable bookstand in the Adventurers'
    // Guild hall (see worldFurnishings.ts `registerBookStand`). Only the TITLE is
    // translated per-locale; the page body lives in en.ts and falls back, exactly
    // like the other books.
    id: 'bookWorld',
    kind: 'book',
    titleKey: 'bookWorld.title',
    pageKeys: ['bookWorld.p1']
  }
]

export const bookById = (id: string): BookDef | undefined => BOOKS.find((b) => b.id === id)
