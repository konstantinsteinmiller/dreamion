import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  // land straight in the town
  { path: '/', redirect: '/world' },
  { path: '/dream', name: 'main', component: () => import('@/views/DreamScene.vue') },
  // Feature Gauntlet — the Gothic-mechanics test scene. The component
  // self-gates (dev builds always; production only with the debug flag),
  // so shipping the route is safe: normal players get redirected to '/'.
  { path: '/gauntlet', name: 'gauntlet', component: () => import('@/views/GauntletScene.vue') },
  // Dreamis — the harbour-town main world.
  { path: '/world', name: 'world', component: () => import('@/views/WorldScene.vue') },
  // The dungeon (floor 1) — reached via the town portal / return scroll.
  { path: '/dungeon', name: 'dungeon', component: () => import('@/views/DungeonScene.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes
})

export default router
