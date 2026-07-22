<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { startAmbientMusic, stopAmbientMusic } from '@/use/useSound'
import { prependBaseUrl } from '@/utils/function'
import SettingsMenu from '@/components/game/SettingsMenu.vue'
import SaveSlotsList from '@/components/game/SaveSlotsList.vue'
import {
  listSaves, resolveContinueId, loadSave, migrateSaves, resetProgressState
} from '@/game/saves/saveSystem'
import type { SaveRecord, SlotId } from '@/game/saves/saveDb'

/**
 * The main menu ('/'), Gothic-2 style: a full-screen backdrop, the game logo
 * and a vertical entry list. "Start Game" only exists for a virgin profile
 * (no saves, no progress) — it plays the intro and drops into Dreamis; once
 * anything is saved, "Continue" leads (autosave → quick save → slot 1..10).
 */

const router = useRouter()
const { t } = useI18n()

const saves = ref<Map<string, SaveRecord>>(new Map())
const continueId = ref<SlotId | null>(null)
const showLoad = ref(false)
const showSettings = ref(false)
const loading = ref(false)

/** Virgin profile → Start Game leads; anything saved → Continue leads. */
const isFresh = computed(() => saves.value.size === 0)

const refresh = async (): Promise<void> => {
  saves.value = await listSaves()
  continueId.value = resolveContinueId(saves.value)
}

onMounted(async () => {
  // the Gothic 2 title theme — also retried on first pointer input, since
  // autoplay policy blocks audio until the user has interacted once
  startAmbientMusic('menu')
  window.addEventListener('pointerdown', onFirstInput, { once: true })
  await migrateSaves(t('dream.save.auto'))
  await refresh()
})
onUnmounted(() => {
  stopAmbientMusic()
  window.removeEventListener('pointerdown', onFirstInput)
})
const onFirstInput = (): void => startAmbientMusic('menu')

// ── intro (Start Game) ────────────────────────────────────────────────────
const introActive = ref(false)
const introLine = ref(0)
const INTRO_LINES = 4
let introTimer = 0

const startGame = (): void => {
  // the wipe happens in finishIntro — an accidental click can still be
  // escaped (reload the page) without losing the live playthrough
  introActive.value = true
  introLine.value = 0
  advanceIntroSoon()
}
const advanceIntroSoon = (): void => {
  window.clearTimeout(introTimer)
  // long enough to actually READ a two-sentence lore line — a click (anywhere
  // on the overlay) advances sooner, the skip button drops the rest
  introTimer = window.setTimeout(() => advanceIntro(), 8400)
}
const advanceIntro = (): void => {
  if (introLine.value >= INTRO_LINES - 1) { finishIntro(); return }
  introLine.value++
  advanceIntroSoon()
}
const finishIntro = (): void => {
  window.clearTimeout(introTimer)
  introActive.value = false
  resetProgressState() // fresh slate NOW (settings/keybinds stay; save slots untouched)
  // ?intro=1 force-plays the ship-arrival cutscene even if a stray visit flag survived
  void router.push({ path: '/dreamis', query: { intro: '1' } })
}

// ── continue / load ───────────────────────────────────────────────────────
const onContinue = async (): Promise<void> => {
  if (!continueId.value || loading.value) return
  loading.value = true
  const ok = await loadSave(continueId.value) // reboots the page on success
  if (!ok) { loading.value = false; await refresh() }
}

const bgUrl = prependBaseUrl('images/bg/menu-castle_1920x1080.webp')
const logoUrl = prependBaseUrl('images/logo/logo_512x512.png')
</script>

<template lang="pug">
  div.mm-root(:style="{ backgroundImage: `url(${bgUrl})` }")
    div.mm-shade
    //- intro overlay (Start Game)
    Transition(name="mm-fade")
      div.mm-intro(v-if="introActive" @click="advanceIntro()")
        Transition(name="mm-fade" mode="out-in")
          p.mm-intro-line(:key="introLine") {{ t(`dream.save.intro${introLine + 1}`) }}
        button.mm-skip(@click.stop="finishIntro()") {{ t('dream.save.introSkip') }}

    div.mm-panel(v-if="!introActive")
      img.mm-logo(:src="logoUrl" alt="Dreamion")
      div.mm-buttons
        //- always available: a brand-new game (intro included); existing save
        //- slots are never touched — only the live playthrough starts over
        button.mm-btn(:class="{ 'mm-btn-primary': isFresh }" @click="startGame()") {{ t('dream.save.startGame') }}
        button.mm-btn(
          :class="{ 'mm-btn-primary': !isFresh }"
          :disabled="!continueId || loading"
          @click="onContinue()"
        ) {{ t('dream.save.continueGame') }}
        button.mm-btn(@click="showLoad = !showLoad") {{ t('dream.save.loadGame') }}
        button.mm-btn(@click="showSettings = true") {{ t('dream.settings.title') }}
      div.mm-load(v-if="showLoad")
        SaveSlotsList(mode="load")

    SettingsMenu(:open="showSettings" standalone @close="showSettings = false")
</template>

<style scoped lang="sass">
.mm-root
  position: fixed
  inset: 0
  background-size: cover
  background-position: center
  image-rendering: pixelated
  overflow-y: auto

.mm-shade
  position: fixed
  inset: 0
  background: linear-gradient(105deg, rgba(5, 6, 12, 0.88) 0%, rgba(5, 6, 12, 0.55) 38%, rgba(5, 6, 12, 0.18) 100%)
  pointer-events: none

.mm-panel
  position: relative
  display: flex
  flex-direction: column
  align-items: flex-start
  gap: 1.2rem
  padding: 7vh 0 6vh 8vw
  min-height: 100%
  max-width: 30rem

.mm-logo
  width: 13rem
  filter: drop-shadow(0 6px 24px rgba(0, 0, 0, 0.9))

.mm-buttons
  display: flex
  flex-direction: column
  gap: 0.55rem
  width: 17rem

.mm-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.02rem
  text-align: left
  color: #e8e2d0
  background: rgba(24, 20, 14, 0.82)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.4rem
  padding: 0.7rem 1rem
  cursor: pointer
  text-shadow: 1px 1px 0 #000
  transition: background 0.12s ease, border-color 0.12s ease, transform 0.12s ease
  &:hover:not(:disabled)
    background: rgba(80, 64, 36, 0.92)
    border-color: #e8b23a
    transform: translateX(4px)
  &:disabled
    opacity: 0.45
    cursor: default

.mm-btn-primary
  color: #e8b23a
  border-color: rgba(232, 178, 58, 0.75)

.mm-load
  width: min(34rem, 86vw)
  background: rgba(10, 9, 14, 0.9)
  border: 1px solid rgba(232, 178, 58, 0.35)
  border-radius: 0.5rem
  padding: 0.7rem
  max-height: 46vh
  overflow-y: auto

.mm-intro
  position: fixed
  inset: 0
  z-index: 40
  display: flex
  align-items: center
  justify-content: center
  background: #04040a
  cursor: pointer

.mm-intro-line
  max-width: 44rem
  padding: 0 2rem
  font-family: Georgia, 'Times New Roman', serif
  font-style: italic
  font-size: 1.35rem
  line-height: 1.7
  color: #cfc8b4
  text-align: center

.mm-skip
  position: absolute
  right: 1.6rem
  bottom: 1.4rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #8f8a7c
  background: none
  border: 1px solid rgba(143, 138, 124, 0.5)
  border-radius: 0.3rem
  padding: 0.3rem 0.7rem
  cursor: pointer
  &:hover
    color: #e8e2d0
    border-color: #e8e2d0

.mm-fade-enter-active, .mm-fade-leave-active
  transition: opacity 0.6s ease
.mm-fade-enter-from, .mm-fade-leave-to
  opacity: 0
</style>
