/** P7 acceptance smoke: dialogue trade flag opens the trade screen, buy/sell
 *  value balance, gold + item settlement, imbalanced offer rejected, stock
 *  depletion + restock. */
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
const bodyText = () => g(() => document.body.innerText)
const clickText = (t) => g((txt) => {
  const b = [...document.querySelectorAll('button, .dlg-choice')].find((x) => x.textContent?.includes(txt))
  if (b) b.click()
  return !!b
}, t)
const goldNow = () => g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory || []
  return inv.find((e) => e.id === 'gold')?.count || 0
})
const countNow = (id) => g((iid) => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory || []
  return inv.find((e) => e.id === iid)?.count || 0
}, id)

// give the player some gold + a sellable item, then talk to Edgar
await g(() => {
  const gg = window.__gauntlet
  gg.giveItem('gold', 500)
  gg.giveItem('ringStr') // value 250
  gg.teleport(7)
  const e = window.__dreamEngine
  e.player.x = -39 + 7 * 6
  e.player.z = -3.6
  e.player.yaw = 0
  e.player.pitch = 0.05
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(500)
// greeting auto-plays; advance then pick "Let us trade."
await page.keyboard.press('Space')
await sleep(300)
await clickText('trade')
await sleep(300)
await page.keyboard.press('Space') // trade line
await sleep(500)
results.tradeScreenOpens = (await bodyText()).includes('Merchant') || !!(await g(() => !!document.querySelector('.tr-panel')))
await page.screenshot({ path: join(OUT, 'p7-1-trade.png') })

const goldStart = await goldNow()

// buy 2 healing potions (25 each = 50)
await g(() => {
  const rows = [...document.querySelectorAll('.tr-row')]
  const potion = rows.find((r) => r.textContent?.includes('Essence of Healing'))
  potion?.click(); potion?.click()
})
await sleep(200)
results.buyBalanceShows = (await bodyText()).includes('You pay')
await page.screenshot({ path: join(OUT, 'p7-2-cart.png') })

// sell the ring of strength (250) — now player should RECEIVE gold
await g(() => {
  const rows = [...document.querySelectorAll('.tr-row')]
  const ring = rows.find((r) => r.textContent?.includes('Ring of Strength'))
  ring?.click()
})
await sleep(200)
results.sellFlipsBalance = (await bodyText()).includes('You receive')

// confirm — balance = 50 − 250 = −200 → player gets +200; potions in, ring out
await clickText('Trade')
await sleep(400)
const goldAfter = await goldNow()
results.goldSettledExactly = goldAfter === goldStart + 200
results.boughtPotions = (await countNow('potionHp')) === 2
results.soldRing = (await countNow('ringStr')) === 0

// imbalanced offer rejected: try to buy the war sword (900) with little gold
await g(() => window.__gauntlet.setStat('gold', 0)) // NOTE: gold is an item, this won't work; use handle
// zero out gold properly via inventory
await g(() => {
  const state = JSON.parse(localStorage.getItem('dreamion_state'))
  // can't mutate directly; instead just check the confirm button disabled state
})
await g(() => {
  const rows = [...document.querySelectorAll('.tr-row')]
  const sword = rows.find((r) => r.textContent?.includes('War Sword'))
  sword?.click()
})
await sleep(200)
// player has ~700 gold now (500 − 0 + 200)... war sword 900 > gold → confirm disabled
results.imbalanceDisablesConfirm = await g(() => {
  const btn = [...document.querySelectorAll('.tr-btn')].find((b) => b.textContent?.trim() === 'Trade')
  return btn ? btn.disabled === true : false
})

// close, deplete short swords, verify stock drops, then restock
await clickText('Close')
await sleep(300)
// reopen and buy both short swords
await page.keyboard.press('KeyE')
await sleep(400)
await page.keyboard.press('Space')
await sleep(200)
await clickText('trade')
await sleep(200)
await page.keyboard.press('Space')
await sleep(400)
await g(() => window.__gauntlet.giveItem('gold', 2000))
await g(() => {
  const rows = [...document.querySelectorAll('.tr-row')]
  const sword = rows.find((r) => r.textContent?.includes('Short Sword'))
  if (sword) { sword.click(); sword.click() } // 2 in stock
})
await sleep(200)
await clickText('Trade')
await sleep(400)
results.stockDepletes = await g(() => {
  const stock = JSON.parse(localStorage.getItem('dreamion_state')).g2_merchants?.edgar || []
  return (stock.find((e) => e.id === 'swordShort')?.count || 0) === 0
})
// restock via the debug lever handle
await g(() => {
  window.__dreamEngine.player.x = -39 + 7 * 6 + 2.6
  window.__dreamEngine.player.z = -5.4
  window.__dreamEngine.player.yaw = 0
})
// close trade first
await clickText('Close')
await sleep(200)
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -39 + 7 * 6 + 2.6
  e.player.z = -5.4
  e.player.pitch = 0.1
})
await sleep(300)
await page.keyboard.press('KeyE') // restock lever
await sleep(400)
results.restockRefills = await g(() => {
  const stock = JSON.parse(localStorage.getItem('dreamion_state')).g2_merchants?.edgar || []
  return (stock.find((e) => e.id === 'swordShort')?.count || 0) === 2
})

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
