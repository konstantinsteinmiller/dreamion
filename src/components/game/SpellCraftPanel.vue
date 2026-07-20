<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { EFFECT_RUNES, effectRuneById, powerTier, composeSpell, saveCustomSpell, type CustomSpell, type EffectRune } from '@/game/systems/spellcraft'
import { effectiveStat } from '@/game/systems/equipment'
import { gameEvents } from '@/game/events'
import useSounds from '@/use/useSound'

/**
 * SPELL CREATION panel (Oblivion-style spellmaking, experimental) — opened at a
 * `spellCrystal` station (the crystal ball). The player sockets up to three
 * EFFECT RUNES (stacking allowed), shapes Range/Duration, names the spell and
 * saves it as a one-use SCROLL or a reusable RUNE via systems/spellcraft.ts.
 * Power scales with the player's mana pool (`powerTier`); the preview orb and
 * the per-effect breakdown re-compose live on every change.
 *
 * [Test spell] emits `spellcraft:test` and closes — the scene readies the
 * composed spell for 20 s of free casting at the practice dummies.
 */

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; feedback: [text: string] }>()

const { t } = useI18n()
const { playSound } = useSounds()

// ── composition state ────────────────────────────────────────────────────────
const slots = ref<Array<string | null>>([null, null, null])
const pickerSlot = ref<number | null>(null) // which socket's rune palette is open
const range = ref(0.5)
const duration = ref(0.5)
const name = ref('')

// a fresh visit starts from a clean slate (the last spell is already saved)
watch(() => props.open, (o) => {
  if (!o) return
  slots.value = [null, null, null]
  pickerSlot.value = null
  range.value = 0.5
  duration.value = 0.5
  name.value = ''
})

const runeList = EFFECT_RUNES
const runeById = (id: string | null): EffectRune | null => (id ? effectRuneById(id) ?? null : null)
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`
// null-safe template accessors (vue-tsc can't narrow a repeated function call)
const runeColor = (id: string | null): string => hex(runeById(id)?.color ?? 0x8b5bff)
const runeTipKey = (id: string | null): string => runeById(id)?.tooltipKey ?? ''
const runeBase = (id: string | null): number => runeById(id)?.base ?? 0

const togglePicker = (i: number): void => { pickerSlot.value = pickerSlot.value === i ? null : i }
const pick = (runeId: string): void => {
  if (pickerSlot.value === null) return
  slots.value[pickerSlot.value] = runeId
  pickerSlot.value = null
  playSound('clash-3', 0.02, 1.6)
}
const clearSlot = (i: number): void => { slots.value[i] = null; if (pickerSlot.value === i) pickerSlot.value = null }

// ── live preview ─────────────────────────────────────────────────────────────
const chosenRunes = computed(() => slots.value.filter((x): x is string => !!x))
// reads reactive playerStats through powerTier, so it re-evaluates with the pool
const tier = computed(() => powerTier())
const composed = computed<CustomSpell | null>(() =>
  chosenRunes.value.length
    ? composeSpell({
        name: name.value.trim() || t('dream.spellcraft.unnamed'),
        runes: chosenRunes.value,
        range: range.value,
        duration: duration.value
      })
    : null
)
const canSave = computed(() => !!name.value.trim() && chosenRunes.value.length > 0)

/** One preview line per composed effect ("Fire damage 31", "Heals 42", …) —
 *  keyed by the effect's rune, with the light rune reporting seconds. */
const fxLine = (fx: CustomSpell['effects'][number]): string =>
  t(`dream.spellcraft.fx.${fx.runeId}`, { n: fx.kind === 'light' ? fx.durationSec ?? 0 : fx.amount })

/** Tooltip: the rune's raw effect at the CURRENT power tier (before sliders). */
const tipMagnitude = (base: number): number => Math.round(base * tier.value.mult)

const TIER_ORDER = ['weak', 'normal', 'strong', 'exceptional', 'godlike']
const TIER_COLOR: Record<string, string> = {
  weak: '#9aa0a8', normal: '#e8e2d0', strong: '#7fb3ff', exceptional: '#b98aff', godlike: '#e8b23a'
}
const tierIdx = computed(() => Math.max(0, TIER_ORDER.indexOf(composed.value?.tier ?? tier.value.id)))
const orbSize = computed(() => 34 + tierIdx.value * 10)
const orbStyle = computed(() => {
  const c = hex(composed.value?.color ?? 0x8b5bff)
  return {
    width: `${orbSize.value}px`,
    height: `${orbSize.value}px`,
    background: `radial-gradient(circle, #ffffff 0%, ${c} 38%, transparent 72%)`
  }
})

// ── actions ──────────────────────────────────────────────────────────────────
const save = (as: 'scroll' | 'rune'): void => {
  if (!canSave.value || !composed.value) return
  const spell = composed.value
  if (!saveCustomSpell(spell, as)) return // feature flag off — nothing granted
  playSound('level-up', 0.05)
  emit('feedback', t(as === 'scroll' ? 'dream.spellcraft.savedScroll' : 'dream.spellcraft.savedRune', { name: spell.name }))
  emit('close')
}
const test = (): void => {
  if (!composed.value) return
  gameEvents.emit('spellcraft:test', { spell: composed.value })
  emit('close')
}
</script>

<template lang="pug">
  Transition(name="sc-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/50")
      div.sc-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-md")
        //- arcane title strip (mirrors CraftPanel's rune-shrine header)
        div.sc-title
          span.sc-glyph ✳
          span {{ t('dream.spellcraft.title') }}

        //- 3 RUNE SOCKETS — click a socket to open the palette, ✕ clears it
        div.flex.items-center.justify-center.gap-3.py-1
          div.sc-socket-wrap(v-for="(slot, i) in slots" :key="i")
            button.sc-socket(:class="pickerSlot === i ? 'sc-socket--picking' : ''" @click="togglePicker(i)")
              span.sc-gem(v-if="slot" :style="{ background: runeColor(slot) }")
              span.sc-plus(v-else) +
            button.sc-clear(v-if="slot" @click.stop="clearSlot(i)") ✕
            //- tooltip for the FILLED socket (title + effect at the current tier)
            div.sc-tip(v-if="slot")
              div.sc-tip-title {{ t(`dream.spellcraft.runeName.${slot}`) }}
              div {{ t(runeTipKey(slot)) }}
              div.sc-tip-mag {{ t('dream.spellcraft.tipMagnitude', { n: tipMagnitude(runeBase(slot)) }) }}

        //- inline rune palette (6 colored chips) for the open socket
        div.sc-palette.flex.flex-wrap.justify-center.gap-2.py-1(v-if="pickerSlot !== null")
          div.sc-chip-wrap(v-for="r in runeList" :key="r.id")
            button.sc-chip(:style="{ background: hex(r.color) }" @click="pick(r.id)")
            div.sc-tip
              div.sc-tip-title {{ t(`dream.spellcraft.runeName.${r.id}`) }}
              div {{ t(r.tooltipKey) }}
              div.sc-tip-mag {{ t('dream.spellcraft.tipMagnitude', { n: tipMagnitude(r.base) }) }}

        //- RANGE / DURATION sliders
        div.sc-row
          label.sc-text {{ t('dream.spellcraft.range') }}
          input.sc-slider(type="range" min="0" max="1" step="0.05" v-model.number="range")
          span.sc-text.sc-val {{ Math.round(range * 100) }}%
        div.sc-row
          label.sc-text {{ t('dream.spellcraft.duration') }}
          input.sc-slider(type="range" min="0" max="1" step="0.05" v-model.number="duration")
          span.sc-text.sc-val {{ Math.round(duration * 100) }}%

        //- NAME
        div.sc-row
          label.sc-text {{ t('dream.spellcraft.name') }}
          input.sc-input(type="text" maxlength="24" v-model="name" :placeholder="t('dream.spellcraft.namePh')")

        //- LIVE PREVIEW: tier badge + mana cost + effect breakdown + pulsing orb
        div.sc-preview(v-if="composed")
          div.flex.items-center.gap-2
            span.sc-tier(:style="{ color: TIER_COLOR[composed.tier] ?? '#e8e2d0' }") {{ t(`dream.spellcraft.tier.${composed.tier}`) }}
            span.sc-text.opacity-80 {{ t('dream.spellcraft.manaCost', { n: composed.manaCost }) }}
          div.sc-fx
            div.sc-text(v-for="(fx, i) in composed.effects" :key="i") {{ fxLine(fx) }}
          div.sc-orb-slot.flex.items-center.justify-center
            div.sc-orb(:style="orbStyle")
        div.sc-text.opacity-60.text-center.py-2(v-else) {{ t('dream.spellcraft.empty') }}

        //- tier explainer — power grows with the mana pool
        div.sc-text.sc-explain {{ t('dream.spellcraft.tierLine', { n: effectiveStat('manaMax'), tier: t(`dream.spellcraft.tier.${tier.id}`) }) }}

        //- actions
        div.flex.flex-wrap.justify-center.gap-2.mt-1
          button.sc-btn(:disabled="!composed" @click="test") {{ t('dream.spellcraft.test') }}
          button.sc-btn(:disabled="!canSave" @click="save('scroll')") {{ t('dream.spellcraft.saveScroll') }}
          button.sc-btn(:disabled="!canSave" @click="save('rune')") {{ t('dream.spellcraft.saveRune') }}
          button.sc-btn(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.sc-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.98), rgba(9, 8, 14, 0.99))
  border: 2px solid rgba(139, 91, 255, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

// the mage tower's violet strip (mirrors CraftPanel's .cr-title--rune)
.sc-title
  display: flex
  align-items: center
  gap: 0.4rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.95rem
  color: #e6dcff
  background: linear-gradient(180deg, rgba(74, 48, 128, 0.96), rgba(44, 28, 82, 0.96))
  border: 1px solid rgba(139, 91, 255, 0.55)
  border-radius: 0.3rem
  padding: 0.3rem 0.55rem
  text-shadow: 0 1px 0 rgba(20, 10, 40, 0.8)

.sc-glyph
  font-size: 1rem
  line-height: 1
  color: #b99aff
  text-shadow: 0 0 6px rgba(139, 91, 255, 0.8)

.sc-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000

.sc-explain
  font-size: 0.66rem
  opacity: 0.75
  text-align: center

// ── sockets ──────────────────────────────────────────────────────────────────
.sc-socket-wrap, .sc-chip-wrap
  position: relative
  // hovering a socket/chip reveals its tooltip
  &:hover .sc-tip
    opacity: 1
    pointer-events: auto

.sc-socket
  width: 3rem
  height: 3rem
  display: flex
  align-items: center
  justify-content: center
  border-radius: 0.35rem
  border: 1px solid rgba(139, 91, 255, 0.4)
  background: rgba(30, 22, 48, 0.8)
  cursor: pointer
  &:hover
    border-color: rgba(139, 91, 255, 0.8)
    background: rgba(45, 32, 72, 0.9)

.sc-socket--picking
  border-color: #b99aff
  box-shadow: 0 0 8px rgba(139, 91, 255, 0.6)

.sc-gem
  width: 1.7rem
  height: 1.7rem
  border-radius: 50%
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.35), inset 0 0 5px rgba(255, 255, 255, 0.5)

.sc-plus
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.2rem
  color: rgba(230, 220, 255, 0.5)

.sc-clear
  position: absolute
  top: -0.45rem
  right: -0.45rem
  width: 1.1rem
  height: 1.1rem
  display: flex
  align-items: center
  justify-content: center
  font-size: 0.6rem
  font-weight: 700
  color: #e8e2d0
  background: rgba(60, 30, 30, 0.95)
  border: 1px solid rgba(255, 106, 90, 0.6)
  border-radius: 50%
  cursor: pointer
  &:hover
    background: rgba(120, 44, 40, 0.95)

// ── rune palette chips ───────────────────────────────────────────────────────
.sc-chip
  width: 1.9rem
  height: 1.9rem
  border-radius: 50%
  border: 1px solid rgba(255, 255, 255, 0.35)
  box-shadow: inset 0 0 5px rgba(255, 255, 255, 0.45)
  cursor: pointer
  &:hover
    box-shadow: 0 0 8px rgba(255, 255, 255, 0.5), inset 0 0 5px rgba(255, 255, 255, 0.5)

// shared tooltip card (socket + chip)
.sc-tip
  position: absolute
  left: 50%
  bottom: calc(100% + 0.4rem)
  transform: translateX(-50%)
  width: 12rem
  padding: 0.35rem 0.5rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.66rem
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000
  background: rgba(14, 10, 24, 0.97)
  border: 1px solid rgba(139, 91, 255, 0.5)
  border-radius: 0.3rem
  opacity: 0
  pointer-events: none
  transition: opacity 0.15s ease
  z-index: 10

.sc-tip-title
  color: #b99aff
  margin-bottom: 0.15rem

.sc-tip-mag
  color: #e8b23a
  margin-top: 0.15rem

// ── sliders / name ───────────────────────────────────────────────────────────
.sc-row
  display: flex
  align-items: center
  gap: 0.6rem
  label
    width: 5.2rem
    flex: none

.sc-val
  width: 2.6rem
  text-align: right
  flex: none

.sc-slider
  flex: 1
  appearance: none
  height: 0.3rem
  border-radius: 0.15rem
  background: rgba(139, 91, 255, 0.25)
  outline: none
  cursor: pointer
  &::-webkit-slider-thumb
    appearance: none
    width: 0.85rem
    height: 0.85rem
    border-radius: 50%
    background: #b99aff
    border: 1px solid rgba(230, 220, 255, 0.8)
    box-shadow: 0 0 5px rgba(139, 91, 255, 0.7)
  &::-moz-range-thumb
    width: 0.85rem
    height: 0.85rem
    border-radius: 50%
    background: #b99aff
    border: 1px solid rgba(230, 220, 255, 0.8)

.sc-input
  flex: 1
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  background: rgba(30, 22, 48, 0.8)
  border: 1px solid rgba(139, 91, 255, 0.4)
  border-radius: 0.3rem
  padding: 0.25rem 0.45rem
  outline: none
  &:focus
    border-color: rgba(139, 91, 255, 0.8)
  &::placeholder
    color: rgba(232, 226, 208, 0.35)

// ── preview ──────────────────────────────────────────────────────────────────
.sc-preview
  display: flex
  flex-direction: column
  gap: 0.3rem
  padding: 0.4rem 0.5rem
  border: 1px solid rgba(139, 91, 255, 0.25)
  border-radius: 0.3rem
  background: rgba(24, 18, 40, 0.5)

.sc-tier
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  text-shadow: 1px 1px 0 #000

.sc-orb-slot
  min-height: 4.2rem

.sc-orb
  border-radius: 50%
  animation: sc-pulse 1.6s ease-in-out infinite

@keyframes sc-pulse
  0%, 100%
    transform: scale(0.85)
    opacity: 0.75
  50%
    transform: scale(1.1)
    opacity: 1

// ── buttons ──────────────────────────────────────────────────────────────────
.sc-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  background: rgba(44, 32, 72, 0.85)
  border: 1px solid rgba(139, 91, 255, 0.45)
  border-radius: 0.3rem
  padding: 0.3rem 0.7rem
  cursor: pointer
  &:hover:not(:disabled)
    background: rgba(64, 48, 104, 0.9)
  &:disabled
    opacity: 0.45
    cursor: not-allowed

.sc-fade-enter-active, .sc-fade-leave-active
  transition: opacity 0.2s ease
.sc-fade-enter-from, .sc-fade-leave-to
  opacity: 0
</style>
