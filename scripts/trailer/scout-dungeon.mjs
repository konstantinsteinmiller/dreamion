// Scout stills for all 11 dungeon floors. God-mode is polled from page init so
// deep-floor mobs can't kill the camera-player.
import { launch, openScene, still } from './rig.mjs'
import path from 'path'
import fs from 'fs'

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'scout')
fs.mkdirSync(OUT, { recursive: true })

const GOD_INIT = `(() => {
  const iv = setInterval(() => {
    if (window.__dungeon?.god) { try { window.__dungeon.god(true) } catch {} clearInterval(iv) }
  }, 60)
})()`

const faceTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z))

const FLOORS = {
  1: [
    { n: 'a', x: 0, y: 3.5, z: 4, yaw: 0, pitch: -0.02 },
    { n: 'b', x: 0, y: 4, z: -30, yaw: 0, pitch: -0.02 },
    { n: 'c', x: 0, y: 4, z: -60, yaw: 0, pitch: -0.02 }
  ],
  2: [
    { n: 'a', x: 0, y: 6, z: 2, yaw: 0, pitch: -0.06 },
    { n: 'b', x: 0, y: 9, z: -30, yaw: 0, pitch: -0.1 },
    { n: 'c', x: 0, y: 7, z: -55, yaw: 0, pitch: -0.05 }
  ],
  3: [
    { n: 'a', x: 0, y: 4, z: 2, yaw: 0, pitch: -0.03 },
    { n: 'b', x: 0, y: 5, z: -30, yaw: 0, pitch: -0.05 },
    { n: 'c', x: 0, y: 5, z: -50, yaw: 0, pitch: -0.04 }
  ],
  4: [
    { n: 'a', x: -18, y: 2.8, z: -3, yaw: 0, pitch: 0 },
    { n: 'b', x: -6, y: 3, z: -15, yaw: 0, pitch: 0 },
    { n: 'c', x: 6, y: 5, z: -27, yaw: faceTo(6, -27, 18, -36), pitch: -0.2 }
  ],
  5: [
    { n: 'a', x: -24, y: 2.8, z: -3, yaw: 0, pitch: 0 },
    { n: 'b', x: 0, y: 4, z: -24, yaw: -0.7, pitch: -0.05 },
    { n: 'c', x: 18, y: 4, z: -39, yaw: faceTo(18, -39, 24, -48), pitch: -0.05 }
  ],
  6: [
    { n: 'a', x: -30, y: 2.8, z: -3, yaw: 0, pitch: 0 },
    { n: 'b', x: 0, y: 4, z: -30, yaw: -0.7, pitch: -0.05 },
    { n: 'c', x: 24, y: 4, z: -54, yaw: faceTo(24, -54, 30, -60), pitch: -0.05 }
  ],
  7: [
    { n: 'a', x: 0, y: 3.5, z: -2, yaw: 0, pitch: -0.03 },
    { n: 'b', x: -14, y: 6, z: -16, yaw: faceTo(-14, -16, -20, -22), pitch: -0.2 },
    { n: 'c', x: 0, y: 8, z: -58, yaw: 0, pitch: -0.12 }
  ],
  8: [
    { n: 'a', x: 0, y: 4.5, z: 2, yaw: 0, pitch: -0.04 },
    { n: 'b', x: 0, y: 6, z: -30, yaw: 0, pitch: -0.08 },
    { n: 'c', x: -22, y: 4, z: -46, yaw: faceTo(-22, -46, -22, -53), pitch: -0.04 }
  ],
  9: [
    { n: 'a', x: 0, y: 4.5, z: 2, yaw: 0, pitch: -0.04 },
    { n: 'b', x: 0, y: 5, z: -35, yaw: 0, pitch: -0.06 },
    { n: 'c', x: -24, y: 4, z: -54, yaw: faceTo(-24, -54, -24, -61), pitch: -0.04 }
  ],
  10: [
    { n: 'a', x: 0, y: 4.5, z: 2, yaw: 0, pitch: -0.04 },
    { n: 'b', x: 0, y: 5, z: -40, yaw: 0, pitch: -0.05 },
    { n: 'c', x: 0, y: 7, z: -54, yaw: 0, pitch: -0.08 }
  ],
  11: [
    { n: 'a', x: 0, y: 3, z: -9, yaw: 0, pitch: -0.02 },
    { n: 'b', x: 0, y: 6, z: -26, yaw: 0, pitch: -0.04 },
    { n: 'c', x: 0, y: 4, z: -66, yaw: 0, pitch: -0.03 }
  ]
}

const browser = await launch()
try {
  for (const [floor, poses] of Object.entries(FLOORS)) {
    const page = await openScene(browser, `http://localhost:2050/#/dungeon?f=${floor}`, { settleMs: 6000, extraInit: GOD_INIT })
    for (const p of poses) {
      await still(page, p, path.join(OUT, `f${floor}${p.n}.png`))
    }
    console.log('floor', floor, 'ok')
    await page.close()
  }
  console.log('DUNGEON SCOUT OK')
} finally {
  await browser.close()
}
