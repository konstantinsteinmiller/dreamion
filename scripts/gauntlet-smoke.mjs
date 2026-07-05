/** P0 acceptance smoke for the Feature Gauntlet (#/gauntlet):
 *  focus labels, interact (E), clock set/tick, stat persistence across
 *  reload, teleport bar targets, plus screenshots for visual review. */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/#/gauntlet'
const MOBILE = process.argv[4] === 'mobile'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--mute-audio']
})
const page = await browser.newPage()
await page.setViewport(MOBILE
  ? { width: 320, height: 658, isMobile: true, hasTouch: true }
  : { width: 1280, height: 720 })
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 6500))

const results = {}
results.handleExists = await page.evaluate(() => !!window.__gauntlet && !!window.__dreamEngine)

if (MOBILE) {
  await page.screenshot({ path: join(OUT, 'gauntlet-mobile.png') })
} else {
  await page.screenshot({ path: join(OUT, 'gauntlet-1-spawn.png') })

  // walk into focus range of the lantern and check the label
  await page.evaluate(() => {
    const e = window.__dreamEngine
    const g = window.__gauntlet
    g.teleport(0)
    e.player.x -= 1.6 // lantern column
    e.player.z = -3.0 // 1.5 m south of it
    e.player.yaw = 0
    e.player.pitch = -0.25
  })
  await new Promise((r) => setTimeout(r, 400))
  results.lanternFocused = (await page.evaluate(() => document.body.innerText)).includes('Old Lantern')
  await page.screenshot({ path: join(OUT, 'gauntlet-2-focus.png') })

  // interact (E) → lantern picked up, focus clears
  await page.keyboard.press('KeyE')
  await new Promise((r) => setTimeout(r, 500))
  const afterPickup = await page.evaluate(() => document.body.innerText)
  results.pickupToast = afterPickup.includes('Picked up: Old Lantern')
  await page.screenshot({ path: join(OUT, 'gauntlet-3-pickup.png') })

  // clock: set + formatted display
  await page.evaluate(() => window.__gauntlet.setClock(12, 30))
  await new Promise((r) => setTimeout(r, 200))
  results.clockSet = (await page.evaluate(() => document.body.innerText)).includes('12:3')

  // stat write, then reload → persisted
  await page.evaluate(() => window.__gauntlet.setStat('strength', 77))
  await new Promise((r) => setTimeout(r, 600)) // let the debounced persist flush
  await page.reload({ waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 6500))
  const reloaded = await page.evaluate(() => document.body.innerText)
  results.statPersisted = reloaded.includes('STR 77')
  // the clock keeps ticking (~2.4 game-min/s), so after reload + waits the
  // persisted 12:30 has legitimately advanced — accept 12:30-12:59
  results.clockPersisted = /12:[3-5]\d/.test(reloaded)

  // teleport target positions
  results.teleportWorks = await page.evaluate(() => {
    window.__gauntlet.teleport(13)
    return Math.abs(window.__dreamEngine.player.x - 39) < 0.01
  })
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: join(OUT, 'gauntlet-4-station13.png') })
}

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
