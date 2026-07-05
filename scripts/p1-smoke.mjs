/** P1 acceptance smoke: world pickup, categorized tabs, equip gating +
 *  bonuses, potion/elixir consumption, persistence across reload. */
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

const clickButtonByText = (text) => page.evaluate((t) => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === t)
  if (btn) btn.click()
  return !!btn
}, text)

const results = {}

if (MOBILE) {
  await page.evaluate(() => window.__gauntlet.giveItem('potionHp', 3))
  await page.evaluate(() => window.__gauntlet.toggleInventory())
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: join(OUT, 'p1-mobile-inventory.png') })
} else {
  // ── real world pickup: gold pile at station 1 ──
  await page.evaluate(() => {
    const e = window.__dreamEngine
    window.__gauntlet.teleport(1)
    // stand BETWEEN the station sign and the gold pile, facing the gold —
    // standing in front of the sign correctly focuses the sign instead
    e.player.z = -7.95
    e.player.yaw = 0
    e.player.pitch = 0.25
  })
  await new Promise((r) => setTimeout(r, 400))
  await page.screenshot({ path: join(OUT, 'p1-1-station1.png') })
  await page.keyboard.press('KeyE')
  await new Promise((r) => setTimeout(r, 500))
  results.goldPickedUp = (await page.evaluate(() => document.body.innerText)).includes('Gold Coins')

  // ── stock up via the QA handle, then drive the inventory UI ──
  await page.evaluate(() => {
    const g = window.__gauntlet
    g.giveItem('swordWar')
    g.giveItem('potionHp', 2)
    g.giveItem('elixirStr')
    g.setStat('hp', 5)
  })
  await page.keyboard.press('Tab')
  await new Promise((r) => setTimeout(r, 500))
  await page.screenshot({ path: join(OUT, 'p1-2-inventory-melee.png') })

  // equip gating: STR 10 < 40 → red requirement + feedback
  await clickButtonByText('Equip')
  await new Promise((r) => setTimeout(r, 300))
  results.equipBlocked = (await page.evaluate(() => document.body.innerText)).includes('Strength 40')
  await page.evaluate(() => window.__gauntlet.setStat('strength', 40))
  await new Promise((r) => setTimeout(r, 200))
  await clickButtonByText('Equip')
  await new Promise((r) => setTimeout(r, 300))
  results.equipAfterTraining = (await page.evaluate(() => document.body.innerText)).includes('(Equipped)')

  // potions tab → use healing potion (hp 5 → 40)
  await page.click('button[title="Potions"]')
  await new Promise((r) => setTimeout(r, 300))
  await page.screenshot({ path: join(OUT, 'p1-3-inventory-potions.png') })
  await clickButtonByText('Use')
  await new Promise((r) => setTimeout(r, 300))
  results.potionHealed = await page.evaluate(() => window.__gauntlet.stats.value.hp === 40)

  // permanent elixir: select it, use, base STR 40 → 43
  await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.inv-cell img')]
    const el = cells.find((i) => i.alt === 'Elixir of Strength')
    el?.closest('button')?.click()
  })
  await new Promise((r) => setTimeout(r, 200))
  await clickButtonByText('Use')
  await new Promise((r) => setTimeout(r, 300))
  results.elixirPermanent = await page.evaluate(() => window.__gauntlet.stats.value.strength === 43)

  // drop: give a torch, misc tab, drop it back into the world
  await page.evaluate(() => window.__gauntlet.giveItem('torch'))
  await page.click('button[title="Misc"]')
  await new Promise((r) => setTimeout(r, 200))
  await page.evaluate(() => {
    const cells = [...document.querySelectorAll('.inv-cell img')]
    cells.find((i) => i.alt === 'Torch')?.closest('button')?.click()
  })
  await clickButtonByText('Drop')
  await new Promise((r) => setTimeout(r, 300))
  results.dropSpawnsWorldItem = (await page.evaluate(() => document.body.innerText)).includes('− Torch')

  // ── persistence across reload ──
  await new Promise((r) => setTimeout(r, 700)) // let debounced persists flush
  await page.reload({ waitUntil: 'networkidle2' })
  await new Promise((r) => setTimeout(r, 6500))
  results.statPersisted = await page.evaluate(() => window.__gauntlet.stats.value.strength === 43)
  await page.keyboard.press('Tab')
  await new Promise((r) => setTimeout(r, 500))
  const text = await page.evaluate(() => document.body.innerText)
  results.equipPersisted = text.includes('(Equipped)')
  results.goldPersisted = text.includes('100')
  await page.screenshot({ path: join(OUT, 'p1-4-after-reload.png') })
}

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
