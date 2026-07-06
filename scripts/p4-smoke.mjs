/** P4 acceptance smoke: bow accuracy scales with skill, ammo consumption,
 *  spell mana gating + circle gating, rune permanence vs scroll consumption,
 *  elemental armor â†’ exactly 0, mana well refill. */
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

// setup: gear + position facing the near dummy (10 DEX â†’ dmg = 10+15âˆ’0 = 25)
await g(() => {
  const gg = window.__gauntlet
  gg.setStat('dexterity', 10)
  gg.setStat('mana', 10)
  gg.giveItem('bowShort')
  gg.giveItem('arrow', 60)
  gg.giveItem('runeFire')
  gg.giveItem('scrollFireball', 2)
  gg.teleport(4)
})
// equip bow via UI
await page.keyboard.press('Tab')
await sleep(400)
await g(() => document.querySelector('button[title="Ranged"]')?.click())
await sleep(200)
await g(() => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Equip')?.click())
await sleep(200)
await page.keyboard.press('Tab')
await sleep(300)

const aimAtNear = () => g(() => {
  const e = window.__dreamEngine
  const t = window.__gauntlet.getTarget('range-near')
  e.player.x = t.x
  e.player.z = t.z + 6 // 6 m south of the dummy
  e.player.yaw = 0
  // aim at the torso (0.9 m) from eye height (~1.62): slight downward pitch
  e.player.pitch = Math.atan2(0.9 - 1.62, 6)
})

// â”€â”€ skill 100: 4 shots (dummy has 120 HP, 5Ã—25 would overkill) all hit,
// each dealing EXACTLY DEX 10 + weapon 15 âˆ’ armor 0 = 25 â”€â”€
await aimAtNear()
await g(() => { window.__gauntlet.stats.value.skills.bow = 100 })
await g(() => window.__gauntlet.combat().setMode('ranged'))
const hp0 = await g(() => window.__gauntlet.getTarget('range-near').hp)
for (let i = 0; i < 4; i++) {
  await g(() => window.__gauntlet.combat().fireRanged())
  await sleep(1000)
}
const hp1 = await g(() => window.__gauntlet.getTarget('range-near').hp)
results.skill100AllHit = hp0 - hp1 === 100
results.arrowDamageExact = (hp0 - hp1) % 25 === 0

// ammo consumed: 60 âˆ’ 4 = 56
results.ammoConsumed = await g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory
  return inv.find((e) => e.id === 'arrow')?.count === 56
})

// â”€â”€ accuracy spread: 8 shots at the FAR dummy (12 m). At skill 0 the ~5Â°
// cone must produce misses (impact counter, immune to the HP death cap);
// at skill 100 the same aim first proves the baseline connects. â”€â”€
const aimAtFar = () => g(() => {
  const e = window.__dreamEngine
  const t = window.__gauntlet.getTarget('range-far')
  e.player.x = t.x
  e.player.z = t.z + 12
  e.player.yaw = 0
  // compensate arrow drop over 12 m at 26 m/s with gravity 9
  const drop = (12 / 26) ** 2 * 9 / 2
  e.player.pitch = Math.atan2(0.9 + drop - 1.5, 12)
})
await aimAtFar()
const hitsBase = await g(() => window.__gauntlet.projectileHits.value)
for (let i = 0; i < 3; i++) {
  await g(() => window.__gauntlet.combat().fireRanged())
  await sleep(1100)
}
const hitsAfterBaseline = await g(() => window.__gauntlet.projectileHits.value)
results.skill100FarBaseline = hitsAfterBaseline - hitsBase === 3
await g(() => { window.__gauntlet.stats.value.skills.bow = 0; window.__gauntlet.resetStation4() })
await aimAtFar()
for (let i = 0; i < 8; i++) {
  await g(() => window.__gauntlet.combat().fireRanged())
  await sleep(1100)
}
const hitsAfterSpread = await g(() => window.__gauntlet.projectileHits.value)
const spreadHits = hitsAfterSpread - hitsAfterBaseline
results.skill0HasSpread = spreadHits < 8
results.skill0SomeHit = spreadHits > 0

// â”€â”€ magic: circle gate, then fire bolt vs warded (exactly 0) and near â”€â”€
await g(() => window.__gauntlet.combat().selectSpell('fireBolt'))
await sleep(200)
results.circleGateBlocks = (await g(() => document.body.innerText)).includes('magic circle')
await g(() => window.__gauntlet.setStat('magicCircle', 3))
await g(() => window.__gauntlet.combat().selectSpell('fireBolt'))
await sleep(200)
results.spellSelected = await g(() => window.__gauntlet.combat().mode === 'magic')

// aim at the fire-warded dummy (fire 25 vs fireBolt 25 â†’ EXACTLY 0)
await g(() => {
  const e = window.__dreamEngine
  const t = window.__gauntlet.getTarget('range-warded')
  e.player.x = t.x
  e.player.z = t.z + 5
  e.player.yaw = 0
  e.player.pitch = Math.atan2(0.9 - 1.62, 5)
})
const wardedHp0 = await g(() => window.__gauntlet.getTarget('range-warded').hp)
await g(() => window.__gauntlet.combat().beginCharge())
await sleep(500)
await g(() => window.__gauntlet.combat().releaseCast())
await sleep(900)
results.wardedTakesZero = await g((h0) => window.__gauntlet.getTarget('range-warded').hp === h0, wardedHp0)
results.manaSpent = await g(() => window.__gauntlet.stats.value.mana === 5) // 10 âˆ’ 5
results.runeNotConsumed = await g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory
  return inv.find((e) => e.id === 'runeFire')?.count === 1
})

// fireball scroll: select (circle 3 ok), cast at near dummy â†’ scroll count 2 â†’ 1
await aimAtNear()
await g(() => window.__gauntlet.combat().selectSpell('fireball'))
await g(() => window.__gauntlet.combat().beginCharge())
await sleep(500)
await g(() => window.__gauntlet.combat().releaseCast())
await sleep(900)
results.scrollConsumed = await g(() => {
  const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory
  return inv.find((e) => e.id === 'scrollFireball')?.count === 1
})
// fireball 75 vs armor 0 â†’ âˆ’75 on near dummy (may have residual arrow damage; check delta happened)
results.fireballHit = await g(() => window.__gauntlet.getTarget('range-near').hp <= 120 - 75)

// no-mana gate: mana now 10âˆ’5âˆ’15 < 0? mana was 10 â†’ 5 â†’ fireball cost 15 blocked!
// (so fireballHit may be false â€” handle: refill first, recast)
if (!results.fireballHit) {
  await g(() => window.__gauntlet.setStat('mana', 50))
  await g(() => window.__gauntlet.combat().selectSpell('fireball'))
  await g(() => window.__gauntlet.combat().beginCharge())
  await sleep(500)
  await g(() => window.__gauntlet.combat().releaseCast())
  await sleep(900)
  results.fireballHit = await g(() => window.__gauntlet.getTarget('range-near').hp <= 120 - 75)
  results.scrollConsumed = await g(() => {
    const inv = JSON.parse(localStorage.getItem('dreamion_state')).g2_inventory
    return inv.find((e) => e.id === 'scrollFireball')?.count === 1
  })
}

// no-mana feedback
await g(() => window.__gauntlet.setStat('mana', 1))
await g(() => window.__gauntlet.combat().selectSpell('fireBolt'))
await g(() => window.__gauntlet.combat().beginCharge())
await sleep(300)
results.noManaBlocked = (await g(() => document.body.innerText)).includes('mana')

// mana well refill
await g(() => {
  const e = window.__dreamEngine
  e.player.x = window.__gauntlet.stations ? e.player.x : e.player.x
})
await g(() => {
  const e = window.__dreamEngine
  e.player.x = -15 + 3.4
  e.player.z = -2.6
  e.player.yaw = 0
})
await sleep(300)
await page.keyboard.press('KeyE')
await sleep(400)
results.manaWellRefills = await g(() => window.__gauntlet.stats.value.mana === 10)
await page.screenshot({ path: join(OUT, 'p4-1-range.png') })

console.log(JSON.stringify(results, null, 2))
console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
