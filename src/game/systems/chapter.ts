import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_CHAPTER_KEY } from '@/keys'
import { restockMerchant } from './trade'
import { MERCHANTS } from '../data/merchants'

/**
 * Chapter progression — Gothic's chapter variable (design doc "Chapter
 * Progression"). Advancing a chapter shows a full-screen title card and
 * triggers world updates: merchants restock their trade inventory (P7's
 * `B_GiveTradeInv` re-run) and NPC routines can branch on the chapter. The
 * value persists in `g2_chapter`.
 */

export const chapter = ref<number>(getState<number>(G2_CHAPTER_KEY, 1))

/** Full-screen chapter card state (the scene renders it). */
export const chapterCard = ref<{ visible: boolean; chapter: number }>({ visible: false, chapter: 1 })

/** Advance to `next` (or +1). Restocks merchants, shows the card. Returns
 *  the new chapter, or the current one if `next` isn't higher. */
export const advanceChapter = (next?: number): number => {
  const target = next ?? chapter.value + 1
  if (target <= chapter.value) return chapter.value
  chapter.value = target
  setState(G2_CHAPTER_KEY, target)
  // world updates on chapter change: merchants restock stock AND carry a
  // bigger gold stash each chapter (real NPCs accumulate coin over time)
  for (const id of Object.keys(MERCHANTS)) restockMerchant(id, target)
  chapterCard.value = { visible: true, chapter: target }
  return target
}

export const dismissChapterCard = (): void => {
  chapterCard.value = { ...chapterCard.value, visible: false }
}

export const reloadChapter = (): void => { chapter.value = getState<number>(G2_CHAPTER_KEY, 1) }

/** Test/debug helper. */
export const __resetChapter = (): void => {
  chapter.value = 1
  setState(G2_CHAPTER_KEY, 1)
  chapterCard.value = { visible: false, chapter: 1 }
}
