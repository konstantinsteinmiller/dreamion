<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { bookById } from '@/game/data/books'

/**
 * Gothic-2-style reader for books & message scrolls. A `book` opens as a two-page
 * parchment spread with a page-turn; a `scroll` is a single unfurled sheet. Text
 * comes from i18n keys (see books.ts) so content is translatable and cheap to add.
 */
const props = defineProps<{ open: boolean; bookId: string | null }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const def = computed(() => (props.bookId ? bookById(props.bookId) : undefined))
const title = computed(() => (def.value ? t(`dream.books.${def.value.titleKey}`) : ''))
const pages = computed(() => (def.value ? def.value.pageKeys.map((k) => t(`dream.books.${k}`)) : []))
const isBook = computed(() => def.value?.kind === 'book')

// a "leaf" is 2 pages for a book, 1 for a scroll
const perLeaf = computed(() => (isBook.value ? 2 : 1))
const leafCount = computed(() => Math.max(1, Math.ceil(pages.value.length / perLeaf.value)))
const leaf = ref(0)
watch(() => props.bookId, () => { leaf.value = 0 })
watch(() => props.open, (o) => { if (o) leaf.value = 0 })

const leftText = computed(() => pages.value[leaf.value * perLeaf.value] ?? '')
const rightText = computed(() => (isBook.value ? pages.value[leaf.value * perLeaf.value + 1] ?? '' : ''))
const canPrev = computed(() => leaf.value > 0)
const canNext = computed(() => leaf.value < leafCount.value - 1)
const prev = (): void => { if (canPrev.value) leaf.value-- }
const next = (): void => { if (canNext.value) leaf.value++ }
</script>

<template lang="pug">
transition(name="book-fade")
  .book-overlay(v-if="open" @click="emit('close')")
    .book(:class="{ 'is-scroll': !isBook }" @click.stop)
      .book-title {{ title }}
      //- BOOK: two leaves bound in a leather cover (the cover peeks around the
      //-   pages and shows through their worn/torn edges → reads as a real book)
      .book-cover(v-if="isBook")
        .book-spread
          .book-page.left
            p.book-text {{ leftText }}
          .book-spine
          .book-page.right
            p.book-text {{ rightText }}
      //- SCROLL: a single unfurled sheet
      .book-spread(v-else)
        .book-page.single
          p.book-text {{ leftText }}
      .book-nav
        button.book-btn(v-if="isBook" :disabled="!canPrev" @click="prev") ‹
        span.book-pageno(v-if="leafCount > 1") {{ leaf + 1 }} / {{ leafCount }}
        button.book-btn(v-if="isBook" :disabled="!canNext" @click="next") ›
      .book-hint {{ t('dream.books.close') }}
</template>

<style scoped>
.book-overlay {
  position: fixed;
  inset: 0;
  z-index: 121;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(ellipse at center, rgba(6, 4, 2, 0.74), rgba(2, 1, 0, 0.92));
  cursor: pointer;
  /* Perlin (feTurbulence) parchment layers, shared by every page:
   *  --grain : fine high-frequency tooth  ·  --blotch : soft low-frequency
   *  worn patches  ·  --torn : a rounded rect displaced by fractal noise, used
   *  as a mask so the leaf edges are ragged/hand-cut. */
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='2' seed='11' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='linear' slope='0.5' intercept='0.35'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
  --blotch: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='420'%3E%3Cfilter id='b'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.018' numOctaves='3' seed='4'/%3E%3CfeColorMatrix type='matrix' values='0 0 0 0 0.42  0 0 0 0 0.28  0 0 0 0 0.12  0 0 0 0.6 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23b)'/%3E%3C/svg%3E");
  --torn: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='t'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='7' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='8' y='6' width='304' height='428' rx='7' fill='%23fff' filter='url(%23t)'/%3E%3C/svg%3E");
  /* A BOOK leaf is torn only on its 3 OUTER edges — the spine edge is straight,
   * bound into the binding. Each mask rect runs PAST the spine side (off the
   * 320-wide canvas), so displacement never reaches it and it clips to a clean
   * vertical edge there, while the outer + top + bottom edges stay ragged. */
  --torn-l: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='tl'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='7' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='8' y='6' width='348' height='428' rx='7' fill='%23fff' filter='url(%23tl)'/%3E%3C/svg%3E");
  --torn-r: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='tr'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='13' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='-36' y='6' width='348' height='428' rx='7' fill='%23fff' filter='url(%23tr)'/%3E%3C/svg%3E");
}
.book {
  cursor: default;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.7rem;
  max-width: 92vw;
}
.book-title {
  font-family: 'Cinzel', Georgia, serif;
  font-size: clamp(1.1rem, 3vmin, 1.9rem);
  letter-spacing: 0.06em;
  color: #f3e4c0;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.9);
}
.book-spread {
  display: flex;
  filter: drop-shadow(0 1.4rem 2.4rem rgba(0, 0, 0, 0.7));
}
/* the bound leather cover behind the two leaves — tooled dark hide with a
 * gilt keyline; it sits a touch larger than the spread so it frames the pages
 * and shows through their worn edges, telling the reader this is a BOOK. */
.book-cover {
  padding: 0.7rem 0.8rem;
  border-radius: 8px;
  background:
    linear-gradient(160deg, #5a3418 0%, #43260f 55%, #341c0a 100%);
  box-shadow:
    0 1.4rem 2.4rem rgba(0, 0, 0, 0.7),
    inset 0 0 0 2px rgba(190, 140, 60, 0.35),
    inset 0 0 0 4px rgba(40, 22, 8, 0.6);
}
.book-cover .book-spread { filter: none; }
.book-page {
  position: relative;
  width: min(38vmin, 42vw);
  height: min(56vmin, 68vh);
  padding: clamp(1rem, 3.4vmin, 2.4rem);
  overflow-y: auto;
  /* aged parchment: warm base wash under a Perlin grain + blotch overlay */
  background:
    radial-gradient(ellipse at 50% 30%, #f3e6c6 0%, #e7d2a6 62%, #d8bf8c 100%);
  box-shadow: inset 0 0 4rem rgba(120, 84, 40, 0.35), inset 0 0 0.5rem rgba(90, 60, 26, 0.4);
  /* torn/worn outline: a rounded rect displaced by fractal noise nibbles the
   * edges; the dark cover shows through the bites → old, hand-cut leaves */
  -webkit-mask: var(--torn) center / 100% 100% no-repeat;
  mask: var(--torn) center / 100% 100% no-repeat;
}
/* the noise layer — feTurbulence IS Perlin noise: a fine grain plus soft
 * low-frequency blotches, multiplied over the parchment so it reads worn */
.book-page::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: var(--grain), var(--blotch);
  background-size: 180px 240px, 100% 100%;
  background-blend-mode: multiply;
  mix-blend-mode: multiply;
  opacity: 0.5;
}
.book-page > * { position: relative; z-index: 1; }
/* two-page spread: the spine-facing edge is straight (bound), only the outer
 * edges tear. A scroll (single) keeps the all-around torn mask. */
.book-page.left {
  border-radius: 6px 0 0 6px;
  -webkit-mask: var(--torn-l) center / 100% 100% no-repeat;
  mask: var(--torn-l) center / 100% 100% no-repeat;
}
.book-page.right {
  border-radius: 0 6px 6px 0;
  -webkit-mask: var(--torn-r) center / 100% 100% no-repeat;
  mask: var(--torn-r) center / 100% 100% no-repeat;
}
.book-page.single { border-radius: 6px; width: min(52vmin, 78vw); }
.book-spine {
  width: 0.6rem;
  background: linear-gradient(to right, rgba(30, 18, 8, 0.8), rgba(120, 84, 40, 0.1), rgba(30, 18, 8, 0.8));
}
.book-text {
  font-family: 'Cormorant Garamond', Georgia, serif;
  font-size: clamp(0.85rem, 2vmin, 1.15rem);
  line-height: 1.55;
  color: #3a2a16;
  white-space: pre-line;
  text-align: justify;
}
.is-scroll .book-page.single {
  background: linear-gradient(to bottom, #ecdcb4 0%, #f3e6c6 12%, #f3e6c6 88%, #ecdcb4 100%);
  border-radius: 3px;
  box-shadow: inset 0 0 3rem rgba(120, 84, 40, 0.3), 0 0 0 0.5rem #d8bf8c, 0 0 0 0.6rem rgba(90, 60, 26, 0.5);
}
.book-nav {
  display: flex;
  align-items: center;
  gap: 1.2rem;
}
.book-btn {
  font-size: 1.6rem;
  line-height: 1;
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 50%;
  border: 1px solid rgba(243, 228, 192, 0.4);
  background: rgba(30, 22, 12, 0.6);
  color: #f3e4c0;
  cursor: pointer;
  transition: background 0.15s ease;
}
.book-btn:hover:not(:disabled) { background: rgba(80, 58, 30, 0.8); }
.book-btn:disabled { opacity: 0.3; cursor: default; }
.book-pageno {
  font-family: Georgia, serif;
  font-size: 0.9rem;
  color: rgba(243, 228, 192, 0.85);
}
.book-hint {
  font-family: Georgia, serif;
  font-size: 0.85rem;
  color: rgba(243, 228, 192, 0.7);
  text-shadow: 0 1px 3px #000;
}
.book-fade-enter-active,
.book-fade-leave-active { transition: opacity 0.22s ease; }
.book-fade-enter-from,
.book-fade-leave-to { opacity: 0; }
.book-fade-enter-active .book { transition: transform 0.24s cubic-bezier(0.2, 0.9, 0.3, 1.2); }
.book-fade-enter-from .book { transform: scale(0.93); }
</style>
