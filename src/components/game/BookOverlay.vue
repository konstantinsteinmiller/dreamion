<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { bookById } from '@/game/data/books'

/**
 * Gothic-2-style reader for books & message scrolls. A `book` opens as a two-page
 * parchment spread bound in a hard cover; a `scroll` is a single unfurled sheet.
 *
 * Pages behave like a REAL book — never scroll. The full text is REFLOWED into
 * fitted pages by measuring how much fits in a page box (see `relayout`), so a
 * page is exactly as full as it can be and the text spills onto the next page /
 * the right leaf rather than into a scrollbar. Content comes from i18n keys.
 */
const props = defineProps<{ open: boolean; bookId: string | null }>()
const emit = defineEmits<{ close: [] }>()

const { t } = useI18n()

const def = computed(() => (props.bookId ? bookById(props.bookId) : undefined))
const title = computed(() => (def.value ? t(`dream.books.${def.value.titleKey}`) : ''))
const isBook = computed(() => def.value?.kind === 'book')

// the authored text as a flat PARAGRAPH stream (page breaks in the source are
// just paragraph breaks now — real pagination happens by measured fit below)
const paragraphs = computed<string[]>(() => {
  if (!def.value) return []
  const joined = def.value.pageKeys.map((k) => t(`dream.books.${k}`)).join('\n\n')
  return joined.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)
})

// ── measured pagination ──────────────────────────────────────────────────────
const measureEl = ref<HTMLElement | null>(null)
const laidOut = ref<string[]>([]) // each entry is one page's text, guaranteed to fit

/** Greedily pack paragraphs into pages using a hidden page-sized measurer, so
 *  each page holds as much as fits and nothing overflows (a paragraph taller
 *  than a page is split across pages by words). */
const relayout = (): void => {
  const el = measureEl.value
  const p = el?.querySelector('.book-text') as HTMLElement | undefined
  if (!el || !p) { laidOut.value = paragraphs.value; return }
  const fits = (text: string): boolean => { p.textContent = text; return el.scrollHeight <= el.clientHeight + 1 }
  const out: string[] = []
  let cur = ''
  for (const para of paragraphs.value) {
    const trial = cur ? `${cur}\n\n${para}` : para
    if (fits(trial)) { cur = trial; continue }
    if (cur) { out.push(cur); cur = '' }
    if (fits(para)) { cur = para; continue }
    // a single paragraph too tall for a page → break it across pages by words
    let line = ''
    for (const w of para.split(' ')) {
      const t2 = line ? `${line} ${w}` : w
      if (fits(t2)) { line = t2 } else { if (line) out.push(line); line = w }
    }
    cur = line
  }
  if (cur) out.push(cur)
  laidOut.value = out.length ? out : ['']
}

const perLeaf = computed(() => (isBook.value ? 2 : 1))
const leafCount = computed(() => Math.max(1, Math.ceil(laidOut.value.length / perLeaf.value)))
const leaf = ref(0)
const leftText = computed(() => laidOut.value[leaf.value * perLeaf.value] ?? '')
const rightText = computed(() => (isBook.value ? laidOut.value[leaf.value * perLeaf.value + 1] ?? '' : ''))
const canPrev = computed(() => leaf.value > 0)
const canNext = computed(() => leaf.value < leafCount.value - 1)
const prev = (): void => { if (canPrev.value) leaf.value-- }
const next = (): void => { if (canNext.value) leaf.value++ }

const refresh = async (): Promise<void> => { leaf.value = 0; await nextTick(); relayout() }
watch(() => props.bookId, () => { if (props.open) void refresh() })
watch(() => props.open, (o) => { if (o) void refresh() })

let resizeTimer: ReturnType<typeof setTimeout> | null = null
const onResize = (): void => {
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => { const at = leaf.value; relayout(); leaf.value = Math.min(at, leafCount.value - 1) }, 150)
}
onMounted(() => window.addEventListener('resize', onResize))
onUnmounted(() => { window.removeEventListener('resize', onResize); if (resizeTimer) clearTimeout(resizeTimer) })
</script>

<template lang="pug">
transition(name="book-fade")
  .book-overlay(v-if="open" @click="emit('close')")
    .book(:class="{ 'is-scroll': !isBook }" @click.stop)
      .book-title {{ title }}
      //- BOOK: two leaves sewn into a hard leather cover, meeting at the binding
      .book-cover(v-if="isBook")
        .book-spread
          .book-page.left
            p.book-text {{ leftText }}
          .book-page.right
            p.book-text {{ rightText }}
      //- SCROLL: a single unfurled sheet
      .book-spread(v-else)
        .book-page.single
          p.book-text {{ leftText }}
      //- hidden page-sized measurer for the fit-to-page reflow
      .book-page.book-measure(:class="{ single: !isBook }" aria-hidden="true" ref="measureEl")
        p.book-text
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
   *  --grain : fine high-frequency tooth  ·  --blotch : soft low-frequency worn
   *  patches  ·  --torn-* : a rounded rect displaced by fractal noise, used as a
   *  mask so a leaf's OUTER edges are ragged/hand-cut while the spine edge stays
   *  straight (bound into the binding). */
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='240'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='2' seed='11' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='linear' slope='0.5' intercept='0.35'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E");
  --blotch: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='420'%3E%3Cfilter id='b'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.018' numOctaves='3' seed='4'/%3E%3CfeColorMatrix type='matrix' values='0 0 0 0 0.42  0 0 0 0 0.28  0 0 0 0 0.12  0 0 0 0.6 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23b)'/%3E%3C/svg%3E");
  --torn-l: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='tl'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='7' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='8' y='6' width='348' height='428' rx='7' fill='%23fff' filter='url(%23tl)'/%3E%3C/svg%3E");
  --torn-r: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='tr'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='13' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='-36' y='6' width='348' height='428' rx='7' fill='%23fff' filter='url(%23tr)'/%3E%3C/svg%3E");
  --torn: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='440' preserveAspectRatio='none'%3E%3Cfilter id='t'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.016 0.03' numOctaves='3' seed='7' result='n'/%3E%3CfeDisplacementMap in='SourceGraphic' in2='n' scale='11'/%3E%3C/filter%3E%3Crect x='8' y='6' width='304' height='428' rx='7' fill='%23fff' filter='url(%23t)'/%3E%3C/svg%3E");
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
/* the bound hard cover: a raised leather board with a gilt keyline and a
 * central RAISED SPINE band down the middle — the two leaves are sewn onto it
 * and meet at that band, so the spread reads as one book, not two loose sheets. */
.book-cover {
  position: relative;
  padding: 0.7rem 0.8rem;
  border-radius: 8px;
  background: linear-gradient(160deg, #5a3418 0%, #43260f 55%, #341c0a 100%);
  box-shadow:
    0 1.4rem 2.4rem rgba(0, 0, 0, 0.7),
    inset 0 0 0 2px rgba(190, 140, 60, 0.35),
    inset 0 0 0 4px rgba(40, 22, 8, 0.6);
}
/* the sewn spine band: a slim raised ridge running the full height of the
 * binding, centred where the two pages meet */
.book-cover::after {
  content: '';
  position: absolute;
  top: 0.5rem;
  bottom: 0.5rem;
  left: 50%;
  width: 0.5rem;
  transform: translateX(-50%);
  border-radius: 2px;
  background: linear-gradient(to right, rgba(20, 12, 6, 0.9), rgba(120, 84, 40, 0.5) 45%, rgba(120, 84, 40, 0.5) 55%, rgba(20, 12, 6, 0.9));
  box-shadow: 0 0 3px rgba(0, 0, 0, 0.6);
  pointer-events: none;
  z-index: 2;
}
.book-cover .book-spread { filter: none; }
.book-page {
  position: relative;
  width: min(38vmin, 42vw);
  height: min(56vmin, 68vh);
  padding: clamp(1rem, 3.4vmin, 2.4rem);
  overflow: hidden; /* a book never scrolls — text is reflowed to fit */
  /* aged parchment: warm base wash under a Perlin grain + blotch overlay */
  background: radial-gradient(ellipse at 50% 30%, #f3e6c6 0%, #e7d2a6 62%, #d8bf8c 100%);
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
/* two-page spread: the pages BUTT together at the binding (only a hairline
 * gutter). The spine-facing edge is straight (bound) while the outer edges
 * tear; an inner-edge shadow makes each page curl down into the gutter. */
.book-page.left {
  border-radius: 6px 0 0 6px;
  -webkit-mask: var(--torn-l) center / 100% 100% no-repeat;
  mask: var(--torn-l) center / 100% 100% no-repeat;
  box-shadow: inset 0 0 4rem rgba(120, 84, 40, 0.35), inset -16px 0 20px -12px rgba(48, 30, 12, 0.6);
}
.book-page.right {
  border-radius: 0 6px 6px 0;
  -webkit-mask: var(--torn-r) center / 100% 100% no-repeat;
  mask: var(--torn-r) center / 100% 100% no-repeat;
  box-shadow: inset 0 0 4rem rgba(120, 84, 40, 0.35), inset 16px 0 20px -12px rgba(48, 30, 12, 0.6);
}
.book-page.single {
  border-radius: 6px;
  width: min(52vmin, 78vw);
  box-shadow: inset 0 0 4rem rgba(120, 84, 40, 0.35), inset 0 0 0.5rem rgba(90, 60, 26, 0.4);
  -webkit-mask: var(--torn) center / 100% 100% no-repeat;
  mask: var(--torn) center / 100% 100% no-repeat;
}
/* the hidden measurer: a real page box off-screen, used only to size pages */
.book-measure {
  position: absolute;
  left: -99999px;
  top: 0;
  visibility: hidden;
  pointer-events: none;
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
