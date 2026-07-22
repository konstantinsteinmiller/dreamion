<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  RANKS, guildRank, guildRankIdx, guildPoints, nextRankThreshold,
  availableBounties, activeBounties, bountyProgress, bountyName, canAcceptMore,
  acceptBounty, turnInBounty, abandonBounty, refreshBoard,
  canRankUp, rankupChallenge, startRankup, isMaxRank, type Bounty
} from '@/game/systems/guild'
import useSounds from '@/use/useSound'
import { partyHasMage } from '@/game/systems/party'

/**
 * The Adventurers' Guild notice board — the hub UI for the rank ladder and the
 * bounty quests (kill / gather). Accept up to 3, track progress live, turn them
 * in for gold + guild points, and (once eligible) begin a rank-up trial.
 */
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: []; challenge: [type: string, tier: number] }>()

const { t } = useI18n()
const { playSound } = useSounds()

const rewardLine = (b: Bounty): string => `${b.gold}⛃ · ${b.points}✦ · ${b.xp} XP`
const bountyLabel = (b: Bounty): string =>
  t(b.type === 'kill' ? 'dream.guild.bountyKill' : 'dream.guild.bountyGather', { n: b.need, name: t(bountyName(b)) })

// refresh the board whenever the panel is shown
watch(() => props.open, (o) => { if (o) refreshBoard() }, { immediate: true })

const doAccept = (id: string): void => { if (acceptBounty(id)) playSound('level-up', 0.04) }
const doTurnIn = (id: string): void => {
  const r = turnInBounty(id)
  if (r) playSound('level-up', 0.06)
}
const doAbandon = (id: string): void => abandonBounty(id)
// The E→D trial (target rankIdx 2) is a PARTY trial: guild law says no one
// walks the stockade without a mage at his side — recruit Sylvie or Mirael
// upstairs first. The block is here (before startRankup) so no trial state
// is consumed by a doomed attempt.
const needsMage = (): boolean => guildRankIdx.value + 1 === 2 && !partyHasMage()
const doTrial = (): void => {
  if (needsMage()) return // the template shows the requirement instead
  const ch = startRankup()
  if (ch) { emit('challenge', ch.type, ch.tier); emit('close') }
}
</script>

<template lang="pug">
  Transition(name="gd-fade")
    div.fixed.inset-0.flex.items-center.justify-center.p-4(v-if="open" class="z-[104] bg-black/60" @click.self="emit('close')")
      div.gd-panel.flex.flex-col(class="w-full max-w-lg max-h-[86vh]")
        //- header: guild crest + title
        div.gd-head
          span.gd-title ⚜ {{ t('dream.guild.title') }}
          button.gd-x(@click="emit('close')") ✕
        div.gd-scroll.flex.flex-col.gap-3.px-4.py-3
          //- ── rank card + ladder ──
          div.gd-rankcard
            div.flex.items-center.gap-3
              div.gd-rankbadge {{ guildRank }}
              div.flex-1
                div.gd-rank-label {{ t('dream.guild.rank') }}
                div.gd-rank-pts {{ guildPoints }} ✦ {{ nextRankThreshold != null ? `/ ${nextRankThreshold}` : '' }}
                div.gd-bar(v-if="nextRankThreshold != null")
                  div.gd-bar-fill(:style="{ width: Math.min(100, Math.round(guildPoints / Math.max(1, nextRankThreshold) * 100)) + '%' }")
            div.gd-ladder
              span.gd-rung(v-for="(r, i) in RANKS" :key="r" :class="{ 'gd-rung-on': i <= guildRankIdx, 'gd-rung-cur': i === guildRankIdx }") {{ r }}
          //- ── rank-up trial ──
          div.gd-trial(v-if="canRankUp && rankupChallenge")
            div.gd-trial-txt
              b {{ t('dream.guild.rankUp') }}
              br
              | {{ t(rankupChallenge.nameKey) }}
              //- the E→D stockade demands a mage companion in the party
              div.gd-needmage(v-if="needsMage()") {{ t('dream.party.needMage') }}
            button.gd-btn.gd-btn-gold(:disabled="needsMage()" @click="doTrial") {{ t('dream.guild.beginTrial') }}
          div.gd-maxrank(v-else-if="isMaxRank") {{ t('dream.guild.rankMax') }}

          //- ── active bounties ──
          div(v-if="activeBounties.length")
            div.gd-section {{ t('dream.guild.active') }}
            div.gd-bounty(v-for="b in activeBounties" :key="b.id")
              div.flex-1
                div.gd-bname {{ bountyLabel(b) }}
                div.gd-bprog
                  span(:class="{ 'gd-done': bountyProgress(b).done }") {{ bountyProgress(b).have }}/{{ bountyProgress(b).need }}
                  span.gd-reward  · {{ rewardLine(b) }}
              button.gd-btn.gd-btn-gold(:disabled="!bountyProgress(b).done" @click="doTurnIn(b.id)") {{ t('dream.guild.turnIn') }}
              button.gd-btn.gd-btn-ghost(@click="doAbandon(b.id)") ✕

          //- ── available bounties ──
          div.gd-section {{ t('dream.guild.available') }}
          div.gd-text.opacity-60.text-center.py-2(v-if="availableBounties.length === 0") {{ t('dream.guild.noBounties') }}
          div.gd-bounty(v-for="b in availableBounties" :key="b.id")
            div.flex-1
              div.gd-bname {{ bountyLabel(b) }}
              div.gd-bprog.gd-reward {{ rewardLine(b) }}
            button.gd-btn(:disabled="!canAcceptMore" @click="doAccept(b.id)") {{ canAcceptMore ? t('dream.guild.accept') : t('dream.guild.slotsFull') }}
        button.gd-close(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.gd-panel
  background: linear-gradient(180deg, rgba(22, 18, 28, 0.99), rgba(10, 9, 15, 0.995))
  border: 2px solid rgba(202, 162, 58, 0.55)
  border-radius: 0.7rem
  box-shadow: 0 14px 48px rgba(0, 0, 0, 0.75)
  overflow: hidden
.gd-head
  display: flex
  align-items: center
  justify-content: space-between
  padding: 0.5rem 0.9rem
  background: rgba(40, 32, 18, 0.6)
  border-bottom: 1px solid rgba(202, 162, 58, 0.4)
.gd-title
  font-family: var(--font-ui)
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-shadow: 1px 1px 0 #000
.gd-x
  color: #b8a98a
  font-size: 1rem
  cursor: pointer
  &:hover
    color: #fff
.gd-scroll
  overflow-y: auto
*
  font-family: var(--font-ui)
.gd-rankcard
  background: rgba(36, 40, 58, 0.5)
  border: 1px solid rgba(90, 110, 160, 0.4)
  border-radius: 0.5rem
  padding: 0.6rem 0.7rem
.gd-rankbadge
  width: 3.1rem
  height: 3.1rem
  display: flex
  align-items: center
  justify-content: center
  border-radius: 0.5rem
  background: radial-gradient(circle at 40% 35%, #f6d879, #b8862a)
  color: #241a08
  font-weight: 800
  font-size: 1.5rem
  border: 2px solid #f3e6b0
  text-shadow: 0 1px 0 rgba(255,255,255,0.4)
.gd-rank-label
  font-size: 0.68rem
  color: #9fb0d0
  text-transform: uppercase
  letter-spacing: 0.05em
.gd-rank-pts
  font-size: 0.85rem
  color: #e8e2d0
  font-weight: 700
.gd-bar
  margin-top: 0.25rem
  height: 0.4rem
  background: rgba(0,0,0,0.5)
  border-radius: 0.2rem
  overflow: hidden
.gd-bar-fill
  height: 100%
  background: linear-gradient(90deg, #caa23a, #f6d879)
.gd-ladder
  display: flex
  gap: 0.25rem
  margin-top: 0.55rem
.gd-rung
  flex: 1
  text-align: center
  font-size: 0.72rem
  font-weight: 700
  padding: 0.2rem 0
  border-radius: 0.25rem
  background: rgba(0,0,0,0.35)
  color: #5a5648
  border: 1px solid transparent
.gd-rung-on
  color: #e8d8a8
  background: rgba(90, 72, 30, 0.55)
.gd-rung-cur
  color: #241a08
  background: linear-gradient(180deg, #f6d879, #caa23a)
  border-color: #f3e6b0
.gd-trial
  display: flex
  align-items: center
  gap: 0.6rem
  background: rgba(70, 40, 24, 0.6)
  border: 1px solid rgba(232, 140, 60, 0.6)
  border-radius: 0.5rem
  padding: 0.55rem 0.7rem
.gd-trial-txt
  flex: 1
  font-size: 0.8rem
  color: #f0d8b0
// the E→D "bring a mage" requirement note
.gd-needmage
  margin-top: 0.25rem
  font-size: 0.72rem
  color: #ff6a5a
.gd-maxrank
  text-align: center
  color: #f6d879
  font-weight: 700
  font-size: 0.85rem
  padding: 0.3rem
.gd-section
  font-size: 0.72rem
  color: #caa23a
  text-transform: uppercase
  letter-spacing: 0.06em
  border-bottom: 1px solid rgba(202,162,58,0.25)
  padding-bottom: 0.15rem
  margin-top: 0.2rem
.gd-bounty
  display: flex
  align-items: center
  gap: 0.5rem
  background: rgba(255,255,255,0.03)
  border: 1px solid rgba(255,255,255,0.1)
  border-radius: 0.4rem
  padding: 0.4rem 0.55rem
.gd-bname
  font-size: 0.82rem
  color: #e8e2d0
  font-weight: 700
.gd-bprog
  font-size: 0.7rem
  color: #b8a98a
.gd-done
  color: #7fd07f
.gd-reward
  color: #caa23a
.gd-text
  font-size: 0.78rem
  color: #e8e2d0
.gd-btn
  font-size: 0.72rem
  font-weight: 700
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(202, 162, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.32rem 0.6rem
  cursor: pointer
  white-space: nowrap
  &:hover:not(:disabled)
    background: rgba(90, 72, 40, 0.9)
  &:disabled
    opacity: 0.4
    cursor: not-allowed
.gd-btn-gold
  background: rgba(120, 92, 30, 0.9)
  border-color: #f6d879
.gd-btn-ghost
  background: transparent
  border-color: rgba(255,255,255,0.2)
  padding: 0.32rem 0.5rem
.gd-close
  margin: 0.3rem 0.9rem 0.7rem
  font-weight: 700
  font-size: 0.78rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.3rem
  padding: 0.35rem 0.7rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
.gd-fade-enter-active, .gd-fade-leave-active
  transition: opacity 0.2s ease
.gd-fade-enter-from, .gd-fade-leave-to
  opacity: 0
</style>
