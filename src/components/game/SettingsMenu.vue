<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { detailLevel, setDetailLevel, DETAIL_LEVELS } from '@/use/useDetailLevel'
import type { DetailLevel } from '@/dream/textures'
import { setI18nLocale } from '@/i18n'
import useUser, { MIN_READ_SPEED, MAX_READ_SPEED } from '@/use/useUser'
import {
  keybinds, BIND_ORDER, rebind, resetBinds, tokenLabel, type BindAction
} from '@/game/systems/keybinds'
import SaveSlotsList from '@/components/game/SaveSlotsList.vue'

/**
 * Settings menu — the ESC modal. The main list (Continue / Settings / Exit)
 * opens a Settings submenu that drills into Graphics / Audio / Keyboard /
 * Gameplay / Language / Other. The game is paused by the parent while this is
 * open. Key rebinding captures the next keypress.
 */

const props = defineProps<{
  open: boolean
  /** Main-menu mode: opens straight in the Settings submenu (no Continue/
   *  Save/Load/Exit — the main menu owns those) and Back closes the modal. */
  standalone?: boolean
}>()
const emit = defineEmits<{ close: []; exit: []; saved: [] }>()
const { t } = useI18n()
const { userSoundVolume, userMusicVolume, userVoiceVolume, userSvmVolume, userReadSpeed, userLanguage, setSettingValue } = useUser()

type Panel = 'main' | 'save' | 'load' | 'settings' | 'graphics' | 'audio' | 'keyboard' | 'gameplay' | 'language' | 'other'
const panel = ref<Panel>('main')
const backFromSettings = (): void => {
  if (props.standalone) emit('close')
  else panel.value = 'main'
}

const detailKeys: Record<DetailLevel, string> = { low: 'low', medium: 'med', high: 'high' }

// ── dialogue reading speed (chars/second) ──
const readSpeed = computed({
  get: () => userReadSpeed.value,
  set: (v: number) => setSettingValue('readSpeed', v)
})

// ── language (en / de for now) — switch the persisted setting AND the live
//    i18n locale (mirrors OptionsModal) ──
const LANGS = ['en', 'de'] as const
const setLanguage = async (lang: string): Promise<void> => {
  setSettingValue('language', lang)
  // mirror OptionsModal: switch the live i18n locale (loads the bundle if needed)
  const appI18n = (window as unknown as { __i18n?: unknown }).__i18n
  if (appI18n) await setI18nLocale(appI18n as never, lang)
}

const soundPct = computed({
  get: () => Math.round(userSoundVolume.value * 100),
  set: (v: number) => setSettingValue('sound', Math.max(0, Math.min(1, v / 100)))
})
const musicPct = computed({
  get: () => Math.round(userMusicVolume.value * 100),
  set: (v: number) => setSettingValue('music', Math.max(0, Math.min(1, v / 100)))
})
const voicePct = computed({
  get: () => Math.round(userVoiceVolume.value * 100),
  set: (v: number) => setSettingValue('voice', Math.max(0, Math.min(1, v / 100)))
})
const svmPct = computed({
  get: () => Math.round(userSvmVolume.value * 100),
  set: (v: number) => setSettingValue('svm', Math.max(0, Math.min(1, v / 100)))
})

// ── key rebinding ──
const rebinding = ref<BindAction | null>(null)
const onRebindKey = (e: KeyboardEvent): void => {
  if (!rebinding.value) return
  e.preventDefault()
  e.stopPropagation()
  if (e.key !== 'Escape') {
    // F-keys report the same code+key; prefer code for letters, key for F-keys
    const token = /^F\d+$/.test(e.key) ? e.key : e.code
    rebind(rebinding.value, token)
  }
  rebinding.value = null
}
onMounted(() => window.addEventListener('keydown', onRebindKey, { capture: true }))
onUnmounted(() => window.removeEventListener('keydown', onRebindKey, { capture: true }))
// always reopen at the top-level list (standalone mode goes straight to settings)
watch(() => props.open, (o) => { if (o) { panel.value = props.standalone ? 'settings' : 'main'; rebinding.value = null } })

// reuse existing translated names where they already exist; only the rest
// get dedicated settings keys
const BIND_LABEL_KEY: Record<BindAction, string> = {
  interact: 'dream.actions.interact',
  jump: 'dream.settings.jump',
  sprint: 'dream.settings.sprint',
  camera: 'dream.settings.camera',
  lookBack: 'dream.settings.lookBack',
  placePoi: 'dream.settings.placePoi',
  inventory: 'dream.inv.title',
  character: 'dream.progress.sheet',
  journal: 'dream.journal.title',
  settings: 'dream.settings.title',
  sneak: 'dream.talents.sneak',
  torch: 'dream.settings.torch',
  map: 'dream.settings.map',
  hotbar1: 'dream.settings.hotbar',
  hotbar2: 'dream.settings.hotbar',
  hotbar3: 'dream.settings.hotbar',
  hotbar4: 'dream.settings.hotbar',
  hotbar5: 'dream.settings.hotbar',
  hotbar6: 'dream.settings.hotbar',
  hotbar7: 'dream.settings.hotbar',
  hotbar8: 'dream.settings.hotbar',
  quickSave: 'dream.settings.quickSave',
  quickLoad: 'dream.settings.quickLoad'
}
const bindLabel = (a: BindAction): string => {
  const base = t(BIND_LABEL_KEY[a])
  return a.startsWith('hotbar') ? `${base} ${a.slice(-1)}` : base
}
</script>

<template lang="pug">
  Transition(name="set-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[120] bg-black/70")
      div.set-panel.flex.flex-col.gap-2.px-5.py-4(class="w-full max-w-md max-h-[92vh]")
        div.set-title {{ t(panel === 'save' ? 'dream.save.saveGame' : panel === 'load' ? 'dream.save.loadGame' : 'dream.settings.title') }}

        //- MAIN
        template(v-if="panel === 'main'")
          button.set-btn(@click="emit('close')") {{ t('dream.settings.continue') }}
          button.set-btn(@click="panel = 'save'") {{ t('dream.save.saveGame') }}
          button.set-btn(@click="panel = 'load'") {{ t('dream.save.loadGame') }}
          button.set-btn(@click="panel = 'settings'") {{ t('dream.settings.title') }}
          button.set-btn.set-btn-danger(@click="emit('exit')") {{ t('dream.save.mainMenu') }}

        //- SAVE GAME (10 slots)
        template(v-else-if="panel === 'save'")
          div.flex-1.overflow-y-auto.pr-1(class="max-h-[62vh]")
            SaveSlotsList(mode="save" @saved="emit('saved'); panel = 'main'")
          button.set-btn.mt-2(@click="panel = 'main'") {{ t('dream.settings.back') }}

        //- LOAD GAME
        template(v-else-if="panel === 'load'")
          div.flex-1.overflow-y-auto.pr-1(class="max-h-[62vh]")
            SaveSlotsList(mode="load")
          button.set-btn.mt-2(@click="panel = 'main'") {{ t('dream.settings.back') }}

        //- SETTINGS submenu
        template(v-else-if="panel === 'settings'")
          button.set-btn(@click="panel = 'graphics'") {{ t('dream.settings.graphics') }}
          button.set-btn(@click="panel = 'audio'") {{ t('dream.settings.audio') }}
          button.set-btn(@click="panel = 'keyboard'") {{ t('dream.settings.keyboard') }}
          button.set-btn(@click="panel = 'gameplay'") {{ t('dream.settings.gameplay') }}
          button.set-btn(@click="panel = 'language'") {{ t('dream.settings.language') }}
          button.set-btn(@click="panel = 'other'") {{ t('dream.settings.other') }}
          button.set-btn.mt-2(@click="backFromSettings()") {{ t('dream.settings.back') }}

        //- GRAPHICS
        template(v-else-if="panel === 'graphics'")
          div.set-row
            span.set-label {{ t('dream.settings.detail') }}
            div.flex.gap-1
              button.set-chip(
                v-for="lvl in DETAIL_LEVELS"
                :key="lvl"
                :class="{ 'set-chip-on': detailLevel === lvl }"
                @click="setDetailLevel(lvl)"
              ) {{ t(`dream.settings.detail_${detailKeys[lvl]}`) }}
          button.set-btn.mt-2(@click="panel = 'settings'") {{ t('dream.settings.back') }}

        //- AUDIO
        template(v-else-if="panel === 'audio'")
          div.set-row
            span.set-label {{ t('dream.settings.sound') }}
            input.set-slider(type="range" min="0" max="100" v-model.number="soundPct")
            span.set-val {{ soundPct }}
          div.set-row
            span.set-label {{ t('dream.settings.music') }}
            input.set-slider(type="range" min="0" max="100" v-model.number="musicPct")
            span.set-val {{ musicPct }}
          div.set-row
            span.set-label {{ t('dream.settings.voice') }}
            input.set-slider(type="range" min="0" max="100" v-model.number="voicePct")
            span.set-val {{ voicePct }}
          div.set-row
            span.set-label {{ t('dream.settings.svm') }}
            input.set-slider(type="range" min="0" max="100" v-model.number="svmPct")
            span.set-val {{ svmPct }}
          button.set-btn.mt-2(@click="panel = 'settings'") {{ t('dream.settings.back') }}

        //- KEYBOARD
        template(v-else-if="panel === 'keyboard'")
          div.flex-1.overflow-y-auto.pr-1(class="max-h-[54vh]")
            div.set-row(v-for="a in BIND_ORDER" :key="a")
              span.set-label {{ bindLabel(a) }}
              button.set-key(
                :class="{ 'set-key-rec': rebinding === a }"
                @click="rebinding = a"
              ) {{ rebinding === a ? t('dream.settings.pressKey') : tokenLabel(keybinds[a]) }}
          div.flex.gap-2.mt-2
            button.set-btn.flex-1(@click="resetBinds()") {{ t('dream.settings.reset') }}
            button.set-btn.flex-1(@click="panel = 'settings'; rebinding = null") {{ t('dream.settings.back') }}

        //- GAMEPLAY
        template(v-else-if="panel === 'gameplay'")
          div.set-row
            span.set-label {{ t('dream.settings.readSpeed') }}
            input.set-slider(type="range" :min="MIN_READ_SPEED" :max="MAX_READ_SPEED" v-model.number="readSpeed")
            span.set-val {{ readSpeed }}
          div.set-note {{ t('dream.settings.readSpeedNote') }}
          button.set-btn.mt-2(@click="panel = 'settings'") {{ t('dream.settings.back') }}

        //- LANGUAGE
        template(v-else-if="panel === 'language'")
          div.set-row
            span.set-label {{ t('dream.settings.language') }}
            div.flex.gap-1
              button.set-chip(
                v-for="lng in LANGS"
                :key="lng"
                :class="{ 'set-chip-on': userLanguage === lng }"
                @click="setLanguage(lng)"
              ) {{ t(`dream.settings.lang_${lng}`) }}
          button.set-btn.mt-2(@click="panel = 'settings'") {{ t('dream.settings.back') }}

        //- OTHER
        template(v-else)
          div.set-note {{ t('dream.settings.otherNote') }}
          button.set-btn.mt-2(@click="panel = 'settings'") {{ t('dream.settings.back') }}
</template>

<style scoped lang="sass">
.set-panel
  background: linear-gradient(180deg, rgba(18, 15, 24, 0.98), rgba(8, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.7rem
  box-shadow: 0 14px 50px rgba(0, 0, 0, 0.8)

.set-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1.1rem
  text-align: center
  text-shadow: 1px 1px 0 #000
  margin-bottom: 0.3rem

.set-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.9rem
  color: #e8e2d0
  background: rgba(50, 40, 24, 0.8)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.35rem
  padding: 0.55rem 0.8rem
  cursor: pointer
  &:hover
    background: rgba(80, 64, 36, 0.9)
    border-color: #e8b23a

.set-btn-danger
  border-color: rgba(255, 100, 90, 0.5)
  color: #ff9a90
  &:hover
    background: rgba(80, 30, 26, 0.9)
    border-color: #ff6a5a

.set-row
  display: flex
  align-items: center
  gap: 0.6rem
  padding: 0.3rem 0.2rem
  border-bottom: 1px solid rgba(255, 255, 255, 0.06)

.set-label
  flex: 1
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.set-chip
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8e2d0
  background: rgba(40, 34, 26, 0.8)
  border: 1px solid rgba(232, 178, 58, 0.35)
  border-radius: 0.3rem
  padding: 0.25rem 0.6rem
  cursor: pointer

.set-chip-on
  color: #0a0a10
  background: #e8b23a

.set-slider
  flex: 2
  accent-color: #e8b23a

.set-val
  width: 2.2rem
  text-align: right
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8b23a

.set-key
  min-width: 4rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.74rem
  color: #e8e2d0
  background: rgba(40, 34, 26, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.3rem
  padding: 0.25rem 0.5rem
  cursor: pointer
  &:hover
    border-color: #e8b23a

.set-key-rec
  color: #0a0a10
  background: #7fd6ff
  border-color: #7fd6ff

.set-note
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.78rem
  color: #b8b2a0
  padding: 0.5rem 0.2rem
  line-height: 1.4

.set-fade-enter-active, .set-fade-leave-active
  transition: opacity 0.2s ease
.set-fade-enter-from, .set-fade-leave-to
  opacity: 0
</style>
