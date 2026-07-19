<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { BOOKS } from '@/game/data/books'

/**
 * LEVEL-EDITOR book picker: shown when the mapper aims at a placed lectern and
 * presses R. Picks which book (or none = decorative) the bookstand reads. A dev
 * tool behind the editor code word, so its own chrome stays untranslated like the
 * LevelEditorPanel — but the BOOK TITLES it lists come from i18n (real content).
 */
const props = defineProps<{ open: boolean; current: string | undefined }>()
const emit = defineEmits<{ select: [bookId: string | null]; close: [] }>()

const { t } = useI18n()
const books = computed(() => BOOKS.map((b) => ({ id: b.id, kind: b.kind, title: t(`dream.books.${b.titleKey}`) })))
</script>

<template lang="pug">
transition(name="bsp-fade")
  .bsp-overlay(v-if="open" @click="emit('close')")
    .bsp-panel(@click.stop @pointerdown.stop)
      .bsp-head
        span.bsp-title ⚑ Bind bookstand
        button.bsp-x(@click="emit('close')") ✕
      .bsp-hint Pick the book this lectern shows on #[b E].
      .bsp-list
        button.bsp-item(:class="{ sel: !current }" @click="emit('select', null)")
          span.bsp-name Decorative (no book)
          span.bsp-kind none
        button.bsp-item(v-for="b in books" :key="b.id" :class="{ sel: b.id === current }" @click="emit('select', b.id)")
          span.bsp-name {{ b.title }}
          span.bsp-kind(:class="b.kind") {{ b.kind }}
</template>

<style scoped lang="sass">
.bsp-overlay
  position: fixed
  inset: 0
  z-index: 60
  display: flex
  align-items: center
  justify-content: center
  background: rgba(0, 0, 0, 0.55)
.bsp-panel
  width: min(90vw, 380px)
  max-height: 70vh
  display: flex
  flex-direction: column
  background: #1c241d
  border: 1px solid #3d6b4b
  border-radius: 6px
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6)
  color: #cfe9d6
  font-family: inherit
.bsp-head
  display: flex
  align-items: center
  justify-content: space-between
  padding: 0.5rem 0.7rem
  border-bottom: 1px solid #2c4c39
.bsp-title
  font-weight: 700
  font-size: 0.9rem
.bsp-x
  background: none
  border: none
  color: #9fbfa8
  cursor: pointer
  font-size: 0.9rem
  &:hover
    color: #e2ffec
.bsp-hint
  padding: 0.4rem 0.7rem
  font-size: 0.7rem
  color: #9fbfa8
.bsp-list
  overflow-y: auto
  display: flex
  flex-direction: column
  gap: 2px
  padding: 0 0.4rem 0.5rem
.bsp-item
  display: flex
  align-items: center
  justify-content: space-between
  gap: 0.6rem
  text-align: left
  background: #223a2c
  border: 1px solid #2c4c39
  border-radius: 3px
  color: #cfe9d6
  font-family: inherit
  font-size: 0.78rem
  padding: 0.4rem 0.55rem
  cursor: pointer
  &:hover
    background: #2c4c39
  &.sel
    border-color: #6fce90
    background: #2f5a3a
.bsp-name
  font-weight: 600
.bsp-kind
  font-size: 0.62rem
  text-transform: uppercase
  letter-spacing: 0.04em
  opacity: 0.7
  &.scroll
    color: #d8c58a
.bsp-fade-enter-active, .bsp-fade-leave-active
  transition: opacity 0.15s ease
.bsp-fade-enter-from, .bsp-fade-leave-to
  opacity: 0
</style>
