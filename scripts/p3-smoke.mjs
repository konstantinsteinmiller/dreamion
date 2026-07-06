/** P3 acceptance smoke: weapon draw, swing vs dummies (formula-exact
 *  damage at skill 0 vs 100), armor differences, sparring partner parry/KO/
 *  killing blow, player damage + block, HP bars. */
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
const g = (fn, ...args) => page.evaluate(fn, ...args)

// setup: STR 50, equip short sword (dmg 20), oneHand skill 0 → NotR normal
// hit vs armor 0 dummy = (50+20-0)/10 = 7
await g(() => {
  const gg = window.__gauntlet
  gg.setStat('strength', 50)
  gg.giveItem('swordShort')
  gg.teleport(3)
})
// equip the sword through the inventory UI (melee tab auto-selects it)
await page.keyboard.press('Tab')
await new Promise((r) => setTimeout(r, 400))
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Equip')
  btn?.click()
})
await new Promise((r) => setTimeout(r, 200))
await page.keyboard.press('Tab')
await new Promise((r) => setTimeout(r, 300))

// draw weapon, stand at armor-0 dummy, swing once
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -21 - 2.2
  e.player.z = -3.2
  e.player.yaw = 0
  window.__gauntlet.combat().toggleWeapon()
})
await new Promise((r) => setTimeout(r, 200))
results.weaponOverlayShown = await g(() => !!document.querySelector('.weapon-overlay'))
const hpBefore = await g(() => window.__gauntlet.getTarget('dummy-0').hp)
await g(() => window.__gauntlet.combat().attack())
await new Promise((r) => setTimeout(r, 600))
const hpAfter = await g(() => window.__gauntlet.getTarget('dummy-0').hp)
results.normalHitIsTenth = hpBefore - hpAfter === 7 // (50+20)/10
await page.screenshot({ path: join(OUT, 'p3-1-swing.png') })

// skill 100 → guaranteed crit: full 50+20−0 = 70 (kills the 73-hp-left dummy? hp 80: 80−7=73 → 73−70=3)
await g(() => window.__gauntlet.stats.value.skills.oneHand = 100)
await g(() => window.__gauntlet.combat().attack())
await new Promise((r) => setTimeout(r, 600))
const hpAfterCrit = await g(() => window.__gauntlet.getTarget('dummy-0').hp)
results.critIsFull = hpAfter - hpAfterCrit === 70

// armor-40 dummy with skill 0: (50+20−40)/10 = 3
await g(() => {
  window.__gauntlet.stats.value.skills.oneHand = 0
  const e = window.__dreamEngine
  e.player.x = -21 + 2.2
  e.player.z = -3.2
  e.player.yaw = 0
})
const h40a = await g(() => window.__gauntlet.getTarget('dummy-40').hp)
await g(() => window.__gauntlet.combat().attack())
await new Promise((r) => setTimeout(r, 600))
const h40b = await g(() => window.__gauntlet.getTarget('dummy-40').hp)
results.armorReducesDamage = h40a - h40b === 3

// classic ruleset: full damage always → 50+20−40 = 30
await g(() => window.__gauntlet.setCombatMode('classic'))
await g(() => window.__gauntlet.combat().attack())
await new Promise((r) => setTimeout(r, 600))
const h40c = await g(() => window.__gauntlet.getTarget('dummy-40').hp)
results.classicFullDamage = h40b - h40c === 30
await g(() => window.__gauntlet.setCombatMode('notr'))

// sparring partner: batter to KO then killing blow (skill 100 for speed)
await g(() => {
  window.__gauntlet.stats.value.skills.oneHand = 100
  const e = window.__dreamEngine
  e.player.x = -21
  e.player.z = -6.9
  e.player.yaw = 0 // partner stands NORTH of the player (z −8.2)
})
let koSeen = false
for (let i = 0; i < 12; i++) {
  await g(() => window.__gauntlet.combat().attack())
  await new Promise((r) => setTimeout(r, 620))
  const st = await g(() => window.__gauntlet.getTarget('sparring').state)
  if (st === 'ko') { koSeen = true; break }
}
results.humanKOsFirst = koSeen
await page.screenshot({ path: join(OUT, 'p3-2-ko.png') })
// killing blow
await g(() => window.__gauntlet.combat().attack())
await new Promise((r) => setTimeout(r, 700))
results.killingBlow = await g(() => window.__gauntlet.getTarget('sparring').state === 'dead')

// player damage + block: reset partner, stand in range, wait for attack
await g(() => window.__gauntlet.resetStation3())
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -21
  e.player.z = -7.2
})
const playerHp0 = await g(() => window.__gauntlet.stats.value.hp)
await new Promise((r) => setTimeout(r, 3200))
const playerHp1 = await g(() => window.__gauntlet.stats.value.hp)
results.partnerHitsPlayer = playerHp1 < playerHp0
// block the next one
await g(() => window.__gauntlet.combat().setBlocking(true))
await new Promise((r) => setTimeout(r, 3000))
const playerHp2 = await g(() => window.__gauntlet.stats.value.hp)
results.blockNegates = playerHp2 === playerHp1
await g(() => window.__gauntlet.combat().setBlocking(false))

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
