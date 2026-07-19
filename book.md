# Books & Message-Scroll System

A Gothic 2–style reading system for Dreamion: hand-authored **books** (bound
tomes, multi-page) and **message scrolls** (single unfurled sheets) that deliver
lore, history, notices and quest hints. Each one opens a full-screen **aged-
parchment reader**. Text lives in i18n keys, so books are cheap to author and
fully translatable. A book can be read two ways — **from the inventory** (a
`docs` item) or **from a physical BOOKSTAND** in the world (a `lectern` you walk
up to and press `[E]`, exactly like a Gothic 2 book pedestal). The **first** time
you read any book — from either source — you earn a fixed one-time XP bonus.

---

## 1. Overview — the two ways to read

There is exactly one reader (`BookOverlay.vue`) and exactly one event
(`book:open`). Everything routes through them, so both entry points behave
identically (same reader, same first-read XP):

- **(a) Inventory item** — a `docs`-category item whose `use` is
  `{ kind: 'openBook', bookId }`. Using it in the inventory draws the book from
  your pocket and opens the reader. The item is **not consumed** (you can re-read
  it). Examples: `bookFounding`, `bookDescents` (books), `noticeBounty` (scroll).
- **(b) Physical BOOKSTAND** — a `lectern` prop placed in the world whose
  `seedId` has been **registered** as readable via `registerBookStand`. Outside
  editor mode, its `[E]` emits the same `book:open` event and the reader opens.
  An un-registered lectern (the mage tower's, any player-placed one) stays pure
  decor.

Both paths end at:

```ts
gameEvents.emit('book:open', { bookId })
```

The active scene (`WorldScene.vue` / `DungeonScene.vue`) subscribes, awards the
first-read XP, plays the item-draw animation, and shows `BookOverlay`.

---

## 2. Data model

### `BookDef` (`src/game/data/books.ts`)

| field       | meaning                                                                 |
|-------------|-------------------------------------------------------------------------|
| `id`        | unique book id (referenced by items and bookstands)                     |
| `kind`      | `'book'` → bound tome, two-page spread with a page-turn; `'scroll'` → a single unfurled sheet |
| `titleKey`  | i18n key **under `dream.books`** for the title shown on the reader      |
| `pageKeys`  | one i18n key per page **under `dream.books`**; a scroll usually has one  |

```ts
export interface BookDef {
  id: string
  kind: 'book' | 'scroll'
  titleKey: string
  pageKeys: string[]
}
```

The catalog is the `BOOKS` array; look one up with:

```ts
import { bookById } from '@/game/data/books'
const def = bookById('bookFounding')   // BookDef | undefined
```

### The reader (`src/components/game/BookOverlay.vue`)

`BookOverlay` takes `open` and `bookId` props and emits `close`. It resolves the
title from `dream.books.<titleKey>` and each page from `dream.books.<pageKey>`
via `vue-i18n`. A **leaf** is 2 pages for a `book` (left/right spread with a
central spine) or 1 page for a `scroll`; the `‹` / `›` buttons turn leaves and
a `n / N` counter shows progress. Page bodies honour `\n` line breaks
(`white-space: pre-line`). Clicking the backdrop (or the close hint) closes it.

The scenes gate the overlay behind an item-draw animation, so on open you see
the book/scroll drawn from the pocket before the parchment appears.

---

## 3. How to add a book

The whole point is that authoring lore is cheap — nothing is wired per-book
beyond these steps (also summarised in the header comment of `books.ts`).

### Step 1 — add the `BookDef`

Add an entry to `BOOKS` in `src/game/data/books.ts`:

```ts
{
  id: 'bookHarbor',
  kind: 'book',
  titleKey: 'bookHarbor.title',
  pageKeys: ['bookHarbor.p1', 'bookHarbor.p2']
}
```

### Step 2 — add the i18n keys

Keys live under `dream.books.<id>` in `src/i18n/locales/*.ts`. Per the project
i18n rule, **add to the English source (`en.ts`) first, then propagate to EVERY
locale the project ships**:

```ts
// en.ts → dream.books
'bookHarbor': {
  'title': 'The Harbor Master\'s Ledger',
  'p1': 'The first line of the first page…\n\nA blank line becomes a paragraph break.',
  'p2': 'The second page.'
}
```

- The **title** must be translated in every locale (it is the label the reader
  and the bookstand focus show).
- The **page body** need only exist in `en.ts`: a missing page key falls back to
  the English source, so translating page bodies is optional and incremental.
  (The `bookWorld` test book ships title-only translations for exactly this
  reason — see §7.) Long-form books are typically shipped English-body-first and
  translated later.

> **Ukrainian apostrophe trap (`ʼ`).** Ukrainian titles/text often contain an
> apostrophe (e.g. "Девʼять" — *nine*). Do **not** type a straight ASCII `'`
> inside the single-quoted `uk.ts` string — it terminates the JS string literal
> and breaks the file. Use the Unicode apostrophe (`ʼ` / `’`), as the existing
> `uk.ts` entries do (`'bookDescents': { 'title': 'Про Девʼять Сходжень' }`).

### Step 3 — make it readable (pick one or both)

- **As an inventory item** — see below.
- **As a bookstand** — see §4.

### Wiring an inventory item (`src/game/data/items.ts`)

Add a `docs`-category item with an `openBook` use-effect. Make it non-consumable
so it survives re-reading:

```ts
{ id: 'bookHarbor', nameKey: 'bookHarbor', category: 'docs', value: 45,
  icon: 'book', use: { kind: 'openBook', bookId: 'bookHarbor' }, consumable: false },
```

Use `icon: 'book'` for tomes and `icon: 'note'` for scrolls. `useItem` handles
`openBook` by emitting `book:open`; `openBook`/`openMap`/`read` are all in the
non-consuming set, so using them never destroys the item. (Existing examples:
`bookFounding`, `bookDescents`, `noticeBounty`.)

---

## 4. How to add a readable bookstand

A bookstand is a `lectern` prop bound to a book. There are two ways to bind it:
the **in-editor** way (bind live while placing, no code) and the **source** way
(`registerBookStand`, for a shipped default). Either sets the binding the same
`spawnPlacement` reads.

### The easy way — bind in the Level Editor (aim + R)

1. Toggle the editor (`cmonc`), find **`Lesepult (Bücherstand)`** in the palette
   (prop `lectern`) and place it (`Ctrl`+Click / G).
2. Aim at the placed lectern and press **R** — a picker lists every book (and a
   *Decorative (no book)* option). Pick one; the binding rides on the placement
   descriptor (`Placement.bookId`).
3. Hit **💾 Save to code** — the `bookId` is written into
   `data/world-placements.json` and loads for every player (see
   [dev persistence](#8-file-map)). No source edit needed.

Per-placement `bookId` takes priority over the registry below, so a lectern bound
in the editor is readable immediately (the interactable reads the binding live).

### The source way — `registerBookStand` (shipped defaults)

For a bookstand you want hard-authored in `worldFurnishings.ts`: place the prop
with a stable `seedId`, then register that seedId against a book.

### Step 1 — place the lectern (`src/dream/worldFurnishings.ts`)

```ts
p('lectern', 13, -47, S, 'gd-bookstand'),   // x, z, facing, STABLE seedId
```

The `seedId` must be stable — it is the handle `registerBookStand` binds the book
to, and it is what re-seeds the placement across saves. Facing matters: orient the
reading side toward where the player approaches.

### Step 2 — register it (`registerBookStand`)

At module scope (import time, before `restorePlacements()` spawns anything):

```ts
import { registerBookStand } from '@/game/systems/levelEditor'

registerBookStand('gd-bookstand', 'bookHarbor')   // seedId → bookId
```

That's all. `registerBookStand(seedId, bookId)` records the seedId in the
`readableLecterns` map. When `spawnPlacement` builds a `lectern` whose
`seedId` is in that map, its interactable becomes **functional**: outside editor
mode `[E]` emits `book:open` with the bound book — the exact same event an
inventory book fires, so the reader and the first-read XP behave identically.

- **Un-registered lecterns stay pure decor.** A lectern with no binding (the
  mage tower's, any player-placed one) falls through to the plain prop
  label/usage — it is not readable.
- **Focus label + prompt.** The scene injects an i18n resolver via
  `setBookStandTexts(fn)`, mirroring `setDoorTexts`. It supplies the book's
  translated **title** as the focus label and an `[E] Read` prompt. In
  `WorldScene.vue`:

  ```ts
  setBookStandTexts((bookId) => {
    const def = bookById(bookId)
    return { title: def ? t(`dream.books.${def.titleKey}`) : '', prompt: `[E] ${t('dream.actions.read')}` }
  })
  ```

  If no resolver is set (or the book is unknown), the bookstand falls back to the
  bare prop name (`[E] Lectern`).

---

## 5. First-read XP

Reading any book/scroll **for the first time** grants a fixed **50 XP** once;
every later read of the same book grants nothing. This is intentional lore-
reading encouragement, not a farm.

- The store is `src/game/systems/booksRead.ts`. `FIRST_READ_XP = 50`.
- `awardFirstRead(bookId)` records the id, grants the XP, and returns
  `{ xp, levels }` on the first read — or `null` on any later read. The id is
  recorded **before** the XP is granted, so a re-entrant open can never
  double-pay.
- It is called from **both** scenes' `openBook` handlers (`WorldScene.vue`,
  `DungeonScene.vue`) — the single choke point both entry points funnel through,
  so a bookstand read and an inventory read award identically:

  ```ts
  const award = awardFirstRead(bookId)
  if (award) lootToast(award.levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: award.xp }))
  ```

- **Persistence.** The ledger is a `string[]` of bookIds saved under
  `G2_BOOKS_READ_KEY = 'g2_books_read'` (`src/keys.ts`). A book read once stays
  read across reloads. `hasReadBook(id)` queries it; `__resetBooksRead()` is a
  test/debug helper.

---

## 6. Message scrolls

A scroll is just a `BookDef` with `kind: 'scroll'`. Differences from a book:

- **Reader layout.** The overlay renders a single unfurled sheet (one page per
  leaf, no spine, no page-turn arrows) with the scroll's rolled-edge styling,
  instead of the two-page bound spread.
- **Draw animation.** On open the scene plays the `'note'` draw animation
  (a scroll pulled from the pocket) rather than the `'book'` animation — the
  scene picks it from `kind`:

  ```ts
  playDrawThen(bookById(bookId)?.kind === 'scroll' ? 'note' : 'book', () => { showBook.value = true })
  ```

- **Icon.** Scroll inventory items use `icon: 'note'` (books use `icon: 'book'`).

Everything else — i18n keys, `book:open`, first-read XP, bookstands — is
identical. Scrolls are the natural fit for notices and one-page quest hints
(e.g. `noticeBounty`, the militia's "no blades in town" notice).

---

## 7. Worked example — the test bookstand

The readable bookstand shipped in the Adventurers' Guild hall exercises the whole
pipeline end to end.

1. **The book** (`books.ts`) — `bookWorld` ("The Dreaming Land"), a one-page
   `kind: 'book'` with `titleKey: 'bookWorld.title'`, `pageKeys: ['bookWorld.p1']`.
2. **i18n** — `en.ts` carries both `dream.books.bookWorld.title` and `.p1` (the
   full lore paragraph). Other locales carry the **title only**
   (`'bookWorld': { 'title': '…' }`); the page body falls back to English —
   demonstrating the title-required / body-optional rule from §3.
3. **The placement** (`worldFurnishings.ts`) — a lectern is seeded in the open
   hall, facing `+z` so an adventurer entering from the south steps up to the
   reading side:

   ```ts
   p('lectern', 13, -47, S, 'gd-bookstand'),
   ```

4. **The binding** (`worldFurnishings.ts`, module scope) —

   ```ts
   registerBookStand('gd-bookstand', 'bookWorld')
   ```

Walk up to it in town, press `[E]`, and "The Dreaming Land" opens on parchment;
the first read pays 50 XP. (Adding this bookstand also required bumping
`WORLD_FURNISH_BASE_VERSION` so existing saves re-seed the new placement — a
furnishing-versioning concern, not part of the book system itself.)

---

## 8. File map

| file                                          | role                                                        |
|-----------------------------------------------|-------------------------------------------------------------|
| `src/game/data/books.ts`                      | `BookDef` type, `BOOKS` catalog, `bookById` (add books here)|
| `src/components/game/BookOverlay.vue`         | the aged-parchment reader (book spread / scroll sheet)      |
| `src/game/events.ts`                          | the `book:open` typed event                                 |
| `src/game/systems/useItem.ts`                 | `openBook` use-effect → emits `book:open` (non-consuming)   |
| `src/game/data/items.ts`                      | the `docs` book/scroll items (`use.kind === 'openBook'`)    |
| `src/game/systems/levelEditor.ts`             | `registerBookStand`, `setBookStandTexts`, `spawnPlacement`  |
| `src/game/systems/booksRead.ts`               | first-read ledger + `awardFirstRead` (50 XP, persisted)     |
| `src/dream/worldFurnishings.ts`               | the seeded test bookstand + its `registerBookStand` call    |
| `src/views/WorldScene.vue` / `DungeonScene.vue` | subscribe to `book:open`, award XP, mount `BookOverlay`   |
| `src/i18n/locales/*.ts`                        | `dream.books.<id>.*` titles + page bodies                   |

---

## 9. Naming convention

```
book<Topic>        book id           e.g. bookFounding, bookWorld
notice<Topic>      scroll id         e.g. noticeBounty
gd-bookstand       bookstand seedId  (stable; bound via registerBookStand)
```

- The book `id`, its inventory item `id`, and the `bookId` inside
  `use: { kind: 'openBook', bookId }` should match, so one name threads the whole
  chain.
- i18n keys mirror the id: `dream.books.<id>.title`, `dream.books.<id>.p1`, `…`.
- Bookstand seedIds are prop-scene identifiers (`gd-` = Guild hall); keep them
  stable once shipped — the binding and save re-seeding both key off them.
