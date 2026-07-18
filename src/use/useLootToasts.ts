import { ref } from 'vue'

/**
 * LOOT/PROGRESS toast channel — gains the player should notice without losing
 * the crosshair: item pickups, crafted goods, XP/level-ups. Rendered ONCE at
 * app level (`LootToasts.vue`) in the top-left corner, separate from each
 * scene's centre toast stack (which keeps warnings, quest beats, and world
 * feedback like "gate opened").
 *
 * Module-level state on purpose: it works identically from every scene, and a
 * gain toasted right before a scene switch survives the transition.
 */
export const lootToasts = ref<Array<{ id: number; text: string }>>([])

let nextId = 1
export const lootToast = (text: string): void => {
  const id = nextId++
  lootToasts.value = [...lootToasts.value, { id, text }].slice(-5)
  window.setTimeout(() => {
    lootToasts.value = lootToasts.value.filter((x) => x.id !== id)
  }, 2600)
}
