import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/', name: 'main', component: () => import('@/views/DreamScene.vue') },
  // Feature Gauntlet — the Gothic-mechanics test scene. The component
  // self-gates (dev builds always; production only with the debug flag),
  // so shipping the route is safe: normal players get redirected to '/'.
  { path: '/gauntlet', name: 'gauntlet', component: () => import('@/views/GauntletScene.vue') },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes
})

export default router
