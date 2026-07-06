/** P11 acceptance smoke: forge station opens; smithing chain
 *  (raw→heated→blade→sword) crafts in order via the station panels; alchemy
 *  brews a potion; sleeping in the bed advances the clock + heals. */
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
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
page.on('pageerror', (e) => errors.push(String(e)))

await page.goto(URL, { waitUntil: 'networkidle2', timeout: 30000 })
await new Promise((r) => setTimeout(r, 6500))

const results = {}
const g = (fn, ...a) => page.evaluate(fn, ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const count = (id) => g((iid) => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory || []
  return inv.find((e) => e.id === iid)?.count || 0
}, id)
// open a craft station panel by walking to it and pressing E
const openStation = async (dx) => {
  await g((offX) => {
    const e = window.__dreamEngine
    const x11 = -39 + 11 * 6
    e.player.x = x11 + offX
    e.player.z = -4.4
    e.player.yaw = 0
    e.player.pitch = 0.1
  }, dx)
  await sleep(300)
  await page.keyboard.press('KeyE')
  await sleep(400)
}
const clickRecipe = (text) => g((t) => {
  const btn = [...document.querySelectorAll('.cr-recipe')].find((b) => b.textContent?.includes(t))
  if (btn) btn.click()
  return !!btn
}, text)
const closePanel = () => g(() => { const b = [...document.querySelectorAll('.cr-btn, .tr-btn, button')].find((x) => x.textContent?.trim() === 'Close'); b?.click() })

await g(() => { window.__gauntlet.teleport(11); window.__gauntlet.giveItem('rawSteel', 1) })

// ── forge opens + heats steel ──
await openStation(-4) // forge at x11-4
results.forgeOpens = await g(() => !!document.querySelector('.cr-panel'))
await page.screenshot({ path: join(OUT, 'p11-1-forge.png') })
const heated = await clickRecipe('Heated Steel')
await sleep(300)
results.heatedSteel = (await count('heatedSteel')) === 1 && (await count('rawSteel')) === 0
await closePanel()
await sleep(200)

// ── anvil hammers a rough blade ──
await openStation(-2)
await clickRecipe('Rough Blade')
await sleep(300)
results.roughBlade = (await count('roughBlade')) === 1
await closePanel()
await sleep(200)

// ── grindstone finishes the short sword ──
await openStation(0)
await clickRecipe('Short Sword')
await sleep(300)
results.swordCrafted = (await count('swordShort')) >= 1 && (await count('roughBlade')) === 0
await closePanel()
await sleep(200)

// ── alchemy brews a healing potion (herbs+flask are at station 11) ──
await g(() => { window.__gauntlet.giveItem('herb', 2); window.__gauntlet.giveItem('flask', 1) })
const potBefore = await count('potionHp')
await openStation(2)
await clickRecipe('Essence of Healing')
await sleep(300)
results.alchemyBrews = (await count('potionHp')) === potBefore + 1 && (await count('herb')) === 0
await page.screenshot({ path: join(OUT, 'p11-2-alchemy.png') })
await closePanel()
await sleep(200)

// ── sleep in the bed → clock advances + full heal ──
await g(() => { window.__gauntlet.jumpToHour(2); window.__gauntlet.setStat('hp', 5) })
await g(() => {
  const e = window.__dreamEngine
  const x11 = -39 + 11 * 6
  e.player.x = x11 - 4
  e.player.z = -7.6
  e.player.yaw = 0
  e.player.pitch = 0.2
})
await sleep(300)
await page.keyboard.press('KeyE') // opens sleep overlay
await sleep(400)
results.sleepOverlay = await g(() => !!document.querySelector('.sl-panel'))
await g(() => { const b = [...document.querySelectorAll('.sl-btn')].find((x) => x.textContent?.includes('8:00')); b?.click() })
await sleep(500)
results.sleptHealsAndAdvances = await g(() => {
  const s = window.__gauntlet.stats.value
  const day = document.body.innerText.includes('08:')
  return s.hp === s.hpMax && day
})
await page.screenshot({ path: join(OUT, 'p11-3-slept.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
