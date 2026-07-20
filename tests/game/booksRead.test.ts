// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, reloadEpicState, flushPersist } from '@/use/useEpicState'
import { resetPlayerStats, playerStats } from '@/game/stats'
import {
  awardFirstRead, markBookRead, hasReadBook, reloadBooksRead, __resetBooksRead,
  FIRST_READ_XP
} from '@/game/systems/booksRead'

/**
 * First-read XP: a book pays the fixed bonus exactly ONCE (whichever source
 * opened it — the bookstand and the inventory both funnel through the same
 * `awardFirstRead`), and the "already read" state survives a reload.
 */

beforeEach(() => {
  __resetEpicState()
  __resetBooksRead()
  resetPlayerStats()
})

describe('books-read — the one-time first-read bonus', () => {
  it('the FIRST read grants exactly FIRST_READ_XP and marks the book read', () => {
    expect(hasReadBook('bookWorld')).toBe(false)
    const xp0 = playerStats.value.xp
    const award = awardFirstRead('bookWorld')
    expect(award).not.toBeNull()
    expect(award!.xp).toBe(FIRST_READ_XP)
    expect(playerStats.value.xp).toBe(xp0 + FIRST_READ_XP)
    expect(hasReadBook('bookWorld')).toBe(true)
  })

  it('every LATER read of the same book pays nothing', () => {
    awardFirstRead('bookWorld')
    const xpAfterFirst = playerStats.value.xp
    expect(awardFirstRead('bookWorld')).toBeNull()
    expect(awardFirstRead('bookWorld')).toBeNull()
    expect(playerStats.value.xp).toBe(xpAfterFirst) // no further XP
  })

  it('different books each pay their own first-read bonus', () => {
    const a = awardFirstRead('bookWorld')
    const b = awardFirstRead('itwr_bookFounding')
    expect(a).not.toBeNull()
    expect(b).not.toBeNull()
    expect(playerStats.value.xp).toBe(FIRST_READ_XP * 2)
  })

  it('reports the level-ups the grant caused (a 50-XP read never levels from 0)', () => {
    const award = awardFirstRead('bookWorld')
    expect(award!.levels).toBe(0) // 50 < 500 to reach level 1
  })

  it('markBookRead is idempotent — true only the first time', () => {
    expect(markBookRead('x')).toBe(true)
    expect(markBookRead('x')).toBe(false)
    expect(markBookRead('x')).toBe(false)
  })
})

describe('books-read — persistence', () => {
  it('a book read once stays read across a reload (and pays no second bonus)', () => {
    awardFirstRead('bookWorld')
    flushPersist()
    reloadEpicState()
    reloadBooksRead()
    expect(hasReadBook('bookWorld')).toBe(true)
    const xp = playerStats.value.xp
    expect(awardFirstRead('bookWorld')).toBeNull()
    expect(playerStats.value.xp).toBe(xp)
  })
})
