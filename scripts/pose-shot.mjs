/** Dev tool: pose the player via the window.__dreamEngine QA handle and take
 *  screenshots at slightly different yaws — used to verify texture-aliasing
 *  ("pattern crawl") fixes on distant walls. */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--mute-audio']
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 720 })
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 6500))

const pose = (x, z, yaw, pitch) => page.evaluate((px, pz, py, pp) => {
  const e = window.__dreamEngine
  e.player.x = px
  e.player.z = pz
  e.player.yaw = py
  e.player.pitch = pp
}, x, z, yaw, pitch)

// far view of the house across the plaza (distance-sharpness check),
// then nudged yaw (crawl regression check)
await pose(2.5, 7, -Math.PI / 2, 0.02)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-house-far-a.png') })
await pose(2.5, 7, -Math.PI / 2 - 0.1, 0.02)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-house-far-b.png') })

// tent front (reference-8 comparison)
await pose(-14, -5.2, 0, 0.02)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-tent.png') })

// bush from an angle (cross-quad check — second sheet should be visible)
await pose(-19.2, -1.2, 0.9, 0.1)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-bush.png') })

// straight up at the zenith (sky-pinch check)
await pose(0, 10, 0.4, 1.45)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-sky-up.png') })

// general courtyard view (regression)
await pose(0, 14, 0, 0)
await new Promise((r) => setTimeout(r, 300))
await page.screenshot({ path: join(OUT, 'pose-overview.png') })

await browser.close()
console.log('pose shots written')
