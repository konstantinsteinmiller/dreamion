/** Dev tool: screenshot the same gauntlet view at low vs high asset detail
 *  (verifies the live texture swap + DOM icon suffix switching). */
import puppeteer from 'puppeteer-core'
import { join } from 'node:path'

const OUT = process.argv[2] || '.'
const URL = process.argv[3] || 'http://localhost:2050/#/gauntlet'

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--mute-audio']
})
const page = await browser.newPage()
await page.setViewport({ width: 1280, height: 720 })
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 6500))

// close-up on station 1: wall + sign + crate + item billboards in frame
await page.evaluate(() => {
  window.__gauntlet.setDetail('low')
  const e = window.__dreamEngine
  e.player.x = -35.4
  e.player.z = -3.1
  e.player.yaw = 0.35
  e.player.pitch = -0.05
})
await new Promise((r) => setTimeout(r, 800))
await page.screenshot({ path: join(OUT, 'detail-low.png') })

await page.evaluate(() => window.__gauntlet.setDetail('high'))
await new Promise((r) => setTimeout(r, 1200)) // let all texture swaps load
await page.screenshot({ path: join(OUT, 'detail-high.png') })

// inventory icons at high detail
await page.evaluate(() => {
  window.__gauntlet.giveItem('swordWar')
  window.__gauntlet.giveItem('potionHp', 2)
  window.__gauntlet.toggleInventory()
})
await new Promise((r) => setTimeout(r, 600))
await page.screenshot({ path: join(OUT, 'detail-high-icons.png') })

const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem('dreamion_state') ?? '{}').dream_detail_level)
console.log('persisted detail level:', persisted)
console.log('errors:', errors.length ? errors : 'none')
await browser.close()
