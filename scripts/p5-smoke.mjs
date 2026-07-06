/** P5 acceptance smoke: XP shrine → level-ups (+10 LP each), trainer buys
 *  with tier pricing + threshold leap, magic-circle learning, character
 *  sheet reflects equipment bonuses, permanent tablet raises base. */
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
const clickBtn = (text) => g((t) => {
  const b = [...document.querySelectorAll('button')].find((x) => x.textContent?.trim() === t || x.textContent?.trim().startsWith(t))
  if (b) b.click()
  return !!b
}, text)

// ── XP shrine: grant XP via handle, level up ──
await g(() => {
  const gg = window.__gauntlet
  gg.teleport(5)
  const before = { lvl: gg.stats.value.level, lp: gg.stats.value.lp }
  // 500 XP → exactly one level → +10 LP
  const levels = gg.grantXp(500)
  return { before, levels }
})
results.levelUpGrants10Lp = await g(() => window.__gauntlet.stats.value.level === 1 && window.__gauntlet.stats.value.lp === 10)

// give plenty of LP for the training checks
await g(() => window.__gauntlet.setStat('lp', 100))

// ── open trainer via world interaction ──
await g(() => {
  const e = window.__dreamEngine
  const x5 = -39 + 5 * 6
  e.player.x = x5 + 0.6
  e.player.z = -3.4
  e.player.yaw = 0
  e.player.pitch = 0.1
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(400)
results.trainerOpens = (await g(() => document.body.innerText)).includes('Weapon Master')
await page.screenshot({ path: join(OUT, 'p5-1-trainer.png') })

// ── threshold leap: set STR to 29, buy +5, expect 34 for 5 LP ──
await g(() => { window.__gauntlet.setStat('strength', 29); window.__gauntlet.setStat('lp', 50) })
await sleep(200)
const lpBefore = await g(() => window.__gauntlet.stats.value.lp)
// click the "+5 (5)" button in the STR row (first attribute offer)
await g(() => {
  const btns = [...document.querySelectorAll('button')].filter((b) => b.textContent?.trim().startsWith('+5'))
  btns[0]?.click()
})
await sleep(300)
results.thresholdLeap = await g((lp0) => {
  const s = window.__gauntlet.stats.value
  return s.strength === 34 && s.lp === lp0 - 5
}, lpBefore)

// ── magic circle: switch to Sylvia, learn circle 1 ──
await clickBtn('Close')
await sleep(200)
await g(() => {
  const e = window.__dreamEngine
  const x5 = -39 + 5 * 6
  e.player.x = x5 + 2.6
  e.player.z = -3.4
  e.player.yaw = 0
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(400)
results.arcanistOpens = (await g(() => document.body.innerText)).includes('Arcanist')
await g(() => window.__gauntlet.setStat('lp', 50))
await clickBtn('Learn')
await sleep(300)
results.circleLearned = await g(() => window.__gauntlet.stats.value.magicCircle >= 1)
await clickBtn('Close')
await sleep(200)

// ── character sheet (B key), reflects a ring bonus ──
await g(() => {
  window.__gauntlet.giveItem('ringStr')
})
// equip via inventory
await page.keyboard.press('Tab')
await sleep(400)
await g(() => document.querySelector('button[title="Magic"]')?.click())
await sleep(200)
await g(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Equip')?.click())
await sleep(200)
await page.keyboard.press('Tab')
await sleep(300)
await page.keyboard.press('KeyB')
await sleep(400)
const sheetText = await g(() => document.body.innerText)
results.sheetShowsBonus = sheetText.includes('(+5)') // STR base + ring 5
results.sheetShows = sheetText.includes('Character') || sheetText.includes('Charakter')
await page.screenshot({ path: join(OUT, 'p5-2-sheet.png') })
await page.keyboard.press('KeyB')
await sleep(200)

// ── permanent tablet raises base (persist) ──
const dexBefore = await g(() => window.__gauntlet.stats.value.dexterity)
await g(() => { window.__gauntlet.giveItem('tabletDex') })
await page.keyboard.press('Tab')
await sleep(400)
await g(() => document.querySelector('button[title="Documents"]')?.click())
await sleep(200)
await g(() => {
  const cells = [...document.querySelectorAll('.inv-cell img')]
  cells.find((i) => i.alt?.includes('Tablet') || i.alt?.includes('Steintafel'))?.closest('button')?.click()
})
await sleep(150)
await g(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Use')?.click())
await sleep(300)
results.tabletRaisesBase = await g((d0) => window.__gauntlet.stats.value.dexterity === d0 + 2, dexBefore)
await page.keyboard.press('Tab')

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
