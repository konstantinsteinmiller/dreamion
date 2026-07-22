<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { activeQuests, finishedQuests, noteTopics, type QuestTopic } from '@/game/systems/quests'
import { guildRank, activeBounties, bountyProgress, bountyName, type Bounty } from '@/game/systems/guild'
import { clockDay, clockHour, clockMinute, isNight } from '@/game/clock'

/**
 * Journal — Gothic's log book. Tabs (Active / Done / Notes) list quest
 * topics; selecting one shows its timestamped entries in reading order. The
 * tab strip mirrors the inventory's category tabs for a consistent feel.
 */

defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()

type Tab = 'active' | 'done' | 'notes'
const tab = ref<Tab>('active')
const selected = ref<string | null>(null)

const topics = computed<QuestTopic[]>(() => {
  if (tab.value === 'active') return activeQuests.value
  if (tab.value === 'done') return finishedQuests.value
  return noteTopics.value
})

const current = computed(() => topics.value.find((q) => q.id === selected.value) ?? topics.value[0] ?? null)

const setTab = (n: Tab): void => { tab.value = n; selected.value = null }
const bountyLabel = (b: Bounty): string =>
  t(b.type === 'kill' ? 'dream.guild.bountyKill' : 'dream.guild.bountyGather', { n: b.need, name: t(bountyName(b)) })

// CURRENT date + in-game time — so the player can see how far a save has come
// (the day count) and whether it is night, i.e. whether sleeping now would roll
// a time-based quest trigger. Reads the clock refs so it ticks live.
const clockText = computed(() =>
  t('dream.journal.clock', {
    day: clockDay.value,
    time: `${String(clockHour.value).padStart(2, '0')}:${String(clockMinute.value).padStart(2, '0')}`
  })
)
const nightNow = computed(() => isNight())
</script>

<template lang="pug">
  Transition(name="jr-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/55")
      div.jr-panel.flex.flex-col.gap-2.px-4.py-3(class="w-full max-w-lg max-h-[90vh]")
        div.flex.items-baseline.justify-between.gap-2
          div.jr-title {{ t('dream.journal.title') }}
          //- current day + in-game time (with a sun/moon glyph): how far the save
          //- has progressed, and whether it is night (time to sleep for triggers)
          div.jr-clock(:class="{ 'jr-clock-night': nightNow }")
            span.jr-clock-glyph {{ nightNow ? '☾' : '☀' }}
            span {{ clockText }}
        //- live Guild bounties + rank (tracked from the guild system)
        div.jr-guild(v-if="activeBounties.length")
          div.jr-guild-head ⚜ {{ t('dream.guild.title') }} · {{ t('dream.guild.rank') }} {{ guildRank }}
          div.jr-guild-b(v-for="b in activeBounties" :key="b.id")
            span.jr-guild-name {{ bountyLabel(b) }}
            span.jr-guild-p(:class="{ 'jr-badge': bountyProgress(b).done }") {{ bountyProgress(b).have }}/{{ bountyProgress(b).need }}
        //- tabs
        div.flex.gap-1
          button.jr-tab(:class="{ 'jr-tab-on': tab === 'active' }" @click="setTab('active')") {{ t('dream.journal.active') }} ({{ activeQuests.length }})
          button.jr-tab(:class="{ 'jr-tab-on': tab === 'done' }" @click="setTab('done')") {{ t('dream.journal.done') }} ({{ finishedQuests.length }})
          button.jr-tab(:class="{ 'jr-tab-on': tab === 'notes' }" @click="setTab('notes')") {{ t('dream.journal.notes') }} ({{ noteTopics.length }})
        div.grid.gap-2.flex-1.overflow-hidden(class="grid-cols-[38%_1fr]")
          //- topic list
          div.flex.flex-col.gap-1.overflow-y-auto.pr-1
            div.jr-empty(v-if="topics.length === 0") {{ t('dream.journal.empty') }}
            button.jr-topic(
              v-for="q in topics"
              :key="q.id"
              :class="{ 'jr-topic-on': current && current.id === q.id }"
              @click="selected = q.id"
            )
              span {{ t(`dream.${q.nameKey}`) }}
              span.jr-badge(v-if="q.state === 'success'") ✓
              span.jr-badge.jr-fail(v-else-if="q.state === 'failed'") ✗
          //- entries
          div.overflow-y-auto.pr-1
            template(v-if="current")
              div.jr-topic-title {{ t(`dream.${current.nameKey}`) }}
              div.jr-entry(v-for="(e, i) in current.entries" :key="i")
                div.jr-stamp Day {{ e.day }} · {{ String(e.hour).padStart(2, '0') }}:{{ String(e.minute).padStart(2, '0') }}
                div.jr-text {{ t(`dream.${e.textKey}`, e.params || {}) }}
        button.jr-btn(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.jr-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.98), rgba(9, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.6rem
  box-shadow: 0 12px 44px rgba(0, 0, 0, 0.75)

.jr-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000

.jr-clock
  display: flex
  align-items: center
  gap: 0.3rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.74rem
  color: #e8d59a
  white-space: nowrap
  text-shadow: 1px 1px 0 #000
.jr-clock-glyph
  color: #f2c14a
  font-size: 0.9rem
  line-height: 1
// at night the clock reads cool — a visual cue that sleeping now is on the table
.jr-clock-night
  color: #a9c0e6
  .jr-clock-glyph
    color: #cfe0ff

.jr-guild
  font-family: 'Courier New', ui-monospace, monospace
  background: rgba(40, 34, 18, 0.5)
  border: 1px solid rgba(202, 162, 58, 0.35)
  border-radius: 0.35rem
  padding: 0.3rem 0.5rem
.jr-guild-head
  font-size: 0.72rem
  font-weight: 700
  color: #e8b23a
  margin-bottom: 0.15rem
.jr-guild-b
  display: flex
  justify-content: space-between
  gap: 0.5rem
  font-size: 0.72rem
  color: #e8e2d0
.jr-guild-p
  color: #caa23a
  font-weight: 700
.jr-tab
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.7rem
  color: #b8b2a0
  background: rgba(40, 34, 26, 0.7)
  border: 1px solid rgba(232, 178, 58, 0.2)
  border-radius: 0.3rem 0.3rem 0 0
  padding: 0.25rem 0.5rem
  cursor: pointer

.jr-tab-on
  color: #0a0a10
  background: #e8b23a

.jr-topic
  display: flex
  align-items: center
  justify-content: space-between
  gap: 0.4rem
  text-align: left
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.74rem
  color: #e8e2d0
  padding: 0.3rem 0.4rem
  border-radius: 0.25rem
  border: 1px solid transparent
  cursor: pointer
  text-shadow: 1px 1px 0 #000
  &:hover
    background: rgba(232, 178, 58, 0.1)

.jr-topic-on
  border-color: rgba(232, 178, 58, 0.5)
  background: rgba(232, 178, 58, 0.14)

.jr-badge
  color: #7fd67f
.jr-fail
  color: #ff6a5a

.jr-topic-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #e8b23a
  margin-bottom: 0.4rem
  text-shadow: 1px 1px 0 #000

.jr-entry
  margin-bottom: 0.5rem

.jr-stamp
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.62rem
  color: #8a8470
  margin-bottom: 0.1rem

.jr-text
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.76rem
  color: #e8e2d0
  line-height: 1.35
  text-shadow: 1px 1px 0 #000
  white-space: pre-line // honour the \n breaks in multi-step notes

.jr-empty
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.72rem
  color: #8a8470
  padding: 0.5rem

.jr-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.3rem 0.7rem
  cursor: pointer
  align-self: flex-start
  &:hover
    background: rgba(90, 72, 40, 0.9)

.jr-fade-enter-active, .jr-fade-leave-active
  transition: opacity 0.2s ease
.jr-fade-enter-from, .jr-fade-leave-to
  opacity: 0
</style>
