import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'
import { beginWorldTransition } from '@/use/useWorldTransition'

const routes: RouteRecordRaw[] = [
  // the Gothic-style main menu (Start Game / Continue / Load / Settings)
  { path: '/', name: 'menu', component: () => import('@/views/MainMenuScene.vue') },
  { path: '/dream', name: 'main', component: () => import('@/views/DreamScene.vue') },
  // Feature Gauntlet — the Gothic-mechanics test scene. The component
  // self-gates (dev builds always; production only with the debug flag),
  // so shipping the route is safe: normal players get redirected to '/'.
  { path: '/gauntlet', name: 'gauntlet', component: () => import('@/views/GauntletScene.vue') },
  // Dreamis — the harbour-town main world. (Renamed from /world; the old
  // path stays as a redirect so bookmarks and QA scripts keep working.)
  { path: '/dreamis', name: 'world', component: () => import('@/views/WorldScene.vue') },
  { path: '/world', redirect: (to) => ({ path: '/dreamis', query: to.query }) },
  // The dungeon (floor 1) — reached via the town portal / return scroll.
  { path: '/dungeon', name: 'dungeon', component: () => import('@/views/DungeonScene.vue') },
  // The Beastiary — every monster live on a huge field + the fight arena.
  // Same scene component as the dungeon, driven by the route name.
  { path: '/beastiary', name: 'beastiary', component: () => import('@/views/DungeonScene.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes
})

// Between-world loading screen: when switching from one live world scene to
// another (town ⇄ dungeon, floor → floor, → gauntlet), show the cover screen and
// wait for it to paint before the next scene's heavy build blocks the thread.
// Each scene clears it via `endWorldTransition()` once its world is built. The
// initial boot (no `from` scene) is covered by FLogoProgress instead.
const WORLD_ROUTES = new Set(['world', 'dungeon', 'gauntlet', 'beastiary'])
// Cover art per DESTINATION world: Dreamis (the town) and the Gauntlet both use
// the dreamis cover; the dungeon uses its own.
const WORLD_COVERS: Record<string, string> = {
  world: 'images/loading/dreamis-cover_1330x855.webp',
  gauntlet: 'images/loading/dreamis-cover_1330x855.webp',
  dungeon: 'images/loading/dungeon-cover_1375x768.webp',
  beastiary: 'images/loading/dungeon-cover_1375x768.webp'
}
router.beforeEach(async (to, from) => {
  if (from.name && WORLD_ROUTES.has(String(to.name)) && WORLD_ROUTES.has(String(from.name))) {
    await beginWorldTransition(WORLD_COVERS[String(to.name)])
  }
})

export default router
