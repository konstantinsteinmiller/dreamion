// Re-record cyclops takes C (low tracked slide) and D (tracked orbit).
import { launch, openScene, recordShot } from './rig.mjs'
import path from 'path'

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'frames')
const GOD = `(() => { const iv = setInterval(() => { if (window.__dungeon?.god) { try { window.__dungeon.god(true) } catch {} clearInterval(iv) } }, 60) })()`

// aim the camera at the boss every frame (yaw + pitch toward his upper body)
const TRACK = `(() => {
  const e = window.__eng
  if (!e || !window.__dungeon) return
  let list = []
  try { list = window.__dungeon.monsters() || [] } catch {}
  const b = list.find((m) => (m.hp || 0) > 800) || list.find((m) => String(m.id).toLowerCase().includes('boss'))
  if (!b) return
  const dx = b.x - e.player.x, dz = b.z - e.player.z
  const d = Math.max(0.8, Math.hypot(dx, dz))
  e.player.yaw = Math.atan2(-dx, -dz)
  const eyeY = e.player.y + 1.62
  e.player.pitch = Math.max(-0.5, Math.min(0.95, Math.atan2(5.4 - eyeY, d)))
})()`

// orbit keyframes: circle r=9.5 around (2,-60), angle 210° → 330° (through south)
const orbKeys = []
for (let i = 0; i <= 4; i++) {
  const a = (210 + (120 * i) / 4) * Math.PI / 180
  orbKeys.push({ t: i / 4, x: 2 + 9.5 * Math.cos(a), y: 2.6 + 0.5 * Math.sin((i / 4) * Math.PI), z: -60 + 9.5 * Math.sin(a), yaw: 0, pitch: 0 })
}

const TAKES = [
  { name: 'cy-c-low', durS: 4.5, prerollS: 8, perFrame: TRACK, keys: [
    { t: 0, x: -2, y: 1.7, z: -64.5, yaw: 0, pitch: 0.3 },
    { t: 1, x: 7, y: 1.7, z: -63, yaw: 0, pitch: 0.3 }
  ] },
  { name: 'cy-d-orbit', durS: 5.0, prerollS: 10, perFrame: TRACK, keys: orbKeys }
]

const browser = await launch()
try {
  for (const shot of TAKES) {
    const page = await openScene(browser, `http://localhost:2050/#/dungeon?f=10&rt=${shot.name}`, { settleMs: 5500, extraInit: GOD })
    await recordShot(page, shot, OUT)
    await page.close()
  }
  console.log('CY2 DONE')
} finally {
  await browser.close()
}
