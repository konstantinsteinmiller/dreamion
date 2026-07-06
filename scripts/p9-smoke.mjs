/** P9 acceptance smoke: NPC fighters attack the player (HP drops), rookie vs
 *  master aggression gap over a scripted NPC-vs-NPC duel, wolves circle
 *  (strafe) while taking turns attacking (shared token). */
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

await g(() => {
  window.__gauntlet.teleport(9)
  const e = window.__dreamEngine
  e.player.x = -39 + 9 * 6
  e.player.z = -4
})

// ── NPC attacks the player: spawn a master, stand in reach, HP must drop ──
// high HP so the player survives the window (a full-health hero would die
// and respawn at full HP, masking the damage)
await g(() => { window.__gauntlet.setAttribute?.('hpMax', 400); window.__gauntlet.setStat('hpMax', 400); window.__gauntlet.setStat('hp', 400) })
await g(() => window.__gauntlet.spawnArena('master'))
await g(() => {
  const e = window.__dreamEngine
  const f = window.__gauntlet.fighters().find((x) => x.tactic === 'master')
  // stand right next to the fighter's spawn (x9, -8)
  e.player.x = -39 + 9 * 6
  e.player.z = -7
})
const hp0 = await g(() => window.__gauntlet.stats.value.hp)
await sleep(6000) // let it close + attack a few times
const hp1 = await g(() => window.__gauntlet.stats.value.hp)
results.npcDamagesPlayer = hp1 < hp0
await page.screenshot({ path: join(OUT, 'p9-1-fight.png') })

// ── rookie vs master NPC-vs-NPC duel: master out-attacks rookie ──
await g(() => window.__gauntlet.spawnArena('duel'))
// move the player far so it isn't a target
await g(() => { const e = window.__dreamEngine; e.player.x = -39 + 9 * 6; e.player.z = 6 })
await sleep(20000) // ~20s scripted fight
const duel = await g(() => {
  const fs = window.__gauntlet.fighters()
  const rookie = fs.find((f) => f.tactic === 'rookie')
  const master = fs.find((f) => f.tactic === 'master')
  const atk = (f) => f ? f.counts.attack + f.counts.whirl : 0
  const par = (f) => f ? f.counts.parry : 0
  return {
    rookieAtk: atk(rookie), masterAtk: atk(master),
    rookiePar: par(rookie), masterPar: par(master)
  }
})
results.masterMoreAggressive = duel.masterAtk > duel.rookieAtk
results.rookieParriesMore = duel.rookiePar >= duel.masterPar
console.error('duel:', JSON.stringify(duel))
await page.screenshot({ path: join(OUT, 'p9-2-duel.png') })

// ── wolves circle: spawn 3 wolves on the player, verify strafing + turns ──
await g(() => { const e = window.__dreamEngine; e.player.x = -39 + 9 * 6; e.player.z = -5 })
await g(() => window.__gauntlet.setStat('hp', 200))
await g(() => window.__gauntlet.spawnArena('wolves'))
await sleep(8000)
const wolves = await g(() => {
  const fs = window.__gauntlet.fighters().filter((f) => f.tactic === 'wolf')
  const totalStrafe = fs.reduce((s, f) => s + f.counts.strafe, 0)
  const totalAttack = fs.reduce((s, f) => s + f.counts.attack, 0)
  return { count: fs.length, totalStrafe, totalAttack }
})
results.wolvesCircle = wolves.totalStrafe > 0
results.wolvesAttack = wolves.totalAttack > 0
console.error('wolves:', JSON.stringify(wolves))
await page.screenshot({ path: join(OUT, 'p9-3-wolves.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
