<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { pickerOpen, activeGame, MINIGAMES, launchGame, closePicker, closeGame } from '@/game/systems/minigames'

/**
 * Arcade host: shows the game-chooser, then mounts the chosen standalone game
 * overlay. Each game is lazy-loaded so its code/textures only cost when played.
 * Games are self-contained modals that emit `close`.
 */
const { t } = useI18n()

const StonesGame = defineAsyncComponent(() => import('@/components/game/minigames/StonesGame.vue'))
const Monster2048 = defineAsyncComponent(() => import('@/components/game/minigames/Monster2048.vue'))
const Match3Game = defineAsyncComponent(() => import('@/components/game/minigames/Match3Game.vue'))

const activeComponent = computed(() =>
  activeGame.value === 'stones' ? StonesGame
    : activeGame.value === 'monster2048' ? Monster2048
      : activeGame.value === 'match3' ? Match3Game
        : null
)
</script>

<template>
  <!-- game chooser -->
  <div v-if="pickerOpen" class="mg-picker-backdrop" @click.self="closePicker">
    <div class="mg-picker">
      <h2 class="mg-picker-title">{{ t('dream.minigames.title') }}</h2>
      <div class="mg-picker-grid">
        <button
          v-for="g in MINIGAMES"
          :key="g.id"
          class="mg-card"
          @click="launchGame(g.id)"
        >
          <span class="mg-card-glyph">{{ g.glyph }}</span>
          <span class="mg-card-title">{{ t(g.titleKey) }}</span>
          <span class="mg-card-howto">{{ t(g.howtoKey) }}</span>
        </button>
      </div>
      <button class="mg-picker-close" @click="closePicker">{{ t('dream.minigames.common.close') }}</button>
    </div>
  </div>

  <!-- the active game (self-contained modal) -->
  <component :is="activeComponent" v-if="activeComponent" @close="closeGame" />
</template>

<style scoped>
.mg-picker-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(6, 8, 16, 0.72);
  backdrop-filter: blur(2px);
}
.mg-picker {
  background: linear-gradient(160deg, #221a2e, #16121f);
  border: 2px solid #4a3d63;
  border-radius: 14px;
  padding: 1.4rem 1.4rem 1rem;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.6), inset 0 0 24px rgba(120, 90, 180, 0.12);
  max-width: min(92vw, 640px);
}
.mg-picker-title {
  color: #f2e6c8;
  text-align: center;
  font-size: 1.4rem;
  letter-spacing: 0.06em;
  margin: 0 0 1rem;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
}
.mg-picker-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.8rem;
}
@media (max-width: 520px) {
  .mg-picker-grid { grid-template-columns: 1fr; }
}
.mg-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 1rem 0.7rem;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid #4a3d63;
  border-radius: 10px;
  color: #e8ddc4;
  cursor: pointer;
  transition: transform 0.08s ease, background 0.12s ease, border-color 0.12s ease;
}
.mg-card:hover, .mg-card:active {
  background: rgba(150, 110, 210, 0.18);
  border-color: #8a6ad8;
  transform: translateY(-2px);
}
.mg-card-glyph { font-size: 2.4rem; line-height: 1; }
.mg-card-title { font-size: 1rem; font-weight: 600; }
.mg-card-howto { font-size: 0.72rem; opacity: 0.72; text-align: center; }
.mg-picker-close {
  display: block;
  margin: 1rem auto 0;
  padding: 0.5rem 1.4rem;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid #4a3d63;
  border-radius: 8px;
  color: #d8ccae;
  cursor: pointer;
}
.mg-picker-close:hover { background: rgba(255, 255, 255, 0.12); }
</style>
