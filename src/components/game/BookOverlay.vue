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
      //- BOOK: two-page spread with a central spine
      .book-spread(v-if="isBook")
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
.book-page {
  position: relative;
  width: min(38vmin, 42vw);
  height: min(56vmin, 68vh);
  padding: clamp(1rem, 3.4vmin, 2.4rem);
  overflow-y: auto;
  /* aged parchment */
  background:
    radial-gradient(ellipse at 50% 30%, #f3e6c6 0%, #e7d2a6 62%, #d8bf8c 100%);
  box-shadow: inset 0 0 4rem rgba(120, 84, 40, 0.35), inset 0 0 0.5rem rgba(90, 60, 26, 0.4);
}
.book-page.left { border-radius: 6px 0 0 6px; }
.book-page.right { border-radius: 0 6px 6px 0; }
.book-page.single { border-radius: 6px; width: min(52vmin, 78vw); }
.book-spine {
  width: 0.5rem;
  background: linear-gradient(to right, rgba(60, 38, 16, 0.55), rgba(120, 84, 40, 0.15), rgba(60, 38, 16, 0.55));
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
