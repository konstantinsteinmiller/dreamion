// Interior-bounded corridor finder for maze floors 4/5/6.
import { launch, openScene, still } from './rig.mjs'
import path from 'path'

const OUT = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), 'scout')

const GOD_INIT = `(() => {
  const iv = setInterval(() => {
    if (window.__dungeon?.god) { try { window.__dungeon.god(true) } catch {} clearInterval(iv) }
  }, 60)
})()`

const BOUNDS = {
  4: { x0: -20, x1: 20, z0: -1, z1: -41 },
  5: { x0: -26, x1: 26, z0: -1, z1: -53 },
  6: { x0: -32, x1: 32, z0: -1, z1: -65 }
}

const finder = (b) => `(() => {
  const w = window.__eng?.world
  if (!w || !w.colliders) return null
  const cols = w.colliders
  const R = 0.8
  const blocked = (x, z) => {
    for (const c of cols) {
      if (c.y0 !== undefined && c.y1 !== undefined && c.y0 > 4) continue
      if (x >= c.x0 - R && x <= c.x1 + R && z >= c.z0 - R && z <= c.z1 + R) return true
    }
    return false
  }
  const lanes = []
  for (let x = ${b.x0}; x <= ${b.x1}; x += 1) {
    let best = null, start = null
    for (let z = ${b.z0}; z >= ${b.z1}; z -= 1) {
      if (!blocked(x, z)) { if (start === null) start = z }
      else {
        if (start !== null) { const len = start - z - 1; if (!best || len > best.len) best = { z0: start, z1: z + 1, len } }
        start = null
      }
    }
    if (start !== null) { const len = start - ${b.z1}; if (!best || len > best.len) best = { z0: start, z1: ${b.z1}, len } }
    if (best && best.len >= 10) lanes.push({ axis: 'z', at: x, ...best })
  }
  for (let z = ${b.z0}; z >= ${b.z1}; z -= 1) {
    let best = null, start = null
    for (let x = ${b.x0}; x <= ${b.x1}; x += 1) {
      if (!blocked(x, z)) { if (start === null) start = x }
      else {
        if (start !== null) { const len = x - 1 - start; if (!best || len > best.len) best = { x0: start, x1: x - 1, len } }
        start = null
      }
    }
    if (start !== null) { const len = ${b.x1} - start; if (!best || len > best.len) best = { x0: start, x1: ${b.x1}, len } }
    if (best && best.len >= 10) lanes.push({ axis: 'x', at: z, ...best })
  }
  lanes.sort((a, b2) => b2.len - a.len)
  return lanes.slice(0, 6)
})()`

const browser = await launch()
try {
  for (const floor of [4, 5, 6]) {
    const page = await openScene(browser, `http://localhost:2050/#/dungeon?f=${floor}`, { settleMs: 5000, extraInit: GOD_INIT })
    const lanes = await page.evaluate(finder(BOUNDS[floor]))
    console.log(`floor ${floor}:`, JSON.stringify(lanes))
    const zl = lanes.find((l) => l.axis === 'z')
    const xl = lanes.find((l) => l.axis === 'x')
    if (zl) await still(page, { x: zl.at, y: 3, z: zl.z0 + 0.5, yaw: 0, pitch: -0.02 }, path.join(OUT, `m2z${floor}.png`))
    if (xl) {
      const eastward = -Math.PI / 2
      await still(page, { x: xl.x0 + 0.5, y: 3, z: xl.at, yaw: eastward, pitch: -0.02 }, path.join(OUT, `m2x${floor}.png`))
    }
    await page.close()
  }
  console.log('MAZE2 OK')
} finally {
  await browser.close()
}
