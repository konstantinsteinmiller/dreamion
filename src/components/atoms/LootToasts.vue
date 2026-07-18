<script setup lang="ts">
import { lootToasts } from '@/use/useLootToasts'

/**
 * The loot/XP toast stack — top-LEFT so gains never cover the crosshair or
 * the centre toast lane. ~30% from the top edge on desktop and mobile
 * portrait; on mobile landscape (short viewports) it tucks up under the
 * scene label ("DREAMIS" / floor name) instead, where 30% would crowd the
 * mid-screen HUD.
 */
</script>

<template lang="pug">
.loot-toasts
  TransitionGroup(name="loot-t")
    div.loot-bubble(v-for="tst in lootToasts" :key="tst.id") {{ tst.text }}
</template>

<style scoped>
.loot-toasts {
  position: fixed;
  left: calc(0.9rem + env(safe-area-inset-left, 0px));
  top: 30%;
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  pointer-events: none;
}
/* mobile landscape: below the scene label in the top-left corner */
@media (orientation: landscape) and (max-height: 500px) {
  .loot-toasts {
    top: calc(2.4rem + env(safe-area-inset-top, 0px));
  }
}
.loot-bubble {
  font-family: 'Courier New', ui-monospace, monospace;
  font-weight: 700;
  font-size: 0.75rem;
  color: #1a1a22;
  background: #f4f1e4;
  border: 2px solid #1a1a22;
  border-radius: 0.4rem;
  padding: 0.2rem 0.6rem;
}
.loot-t-enter-active,
.loot-t-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.loot-t-enter-from { opacity: 0; transform: translateX(-0.5rem); }
.loot-t-leave-to { opacity: 0; }
</style>
