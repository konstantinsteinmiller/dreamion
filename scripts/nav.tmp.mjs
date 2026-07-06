import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--mute-audio'] })
const p = await b.newPage(); await p.setViewport({ width: 800, height: 600 })
const errs=[]; p.on('pageerror',e=>errs.push(String(e)))
const g=(fn,...a)=>p.evaluate(fn,...a); const sleep=ms=>new Promise(r=>setTimeout(r,ms))
await p.goto('http://localhost:2050/#/world', { waitUntil: 'networkidle2' }); await sleep(7000)
const pen = () => g(() => { const cols=window.__dreamEngine.getWorld().colliders
  return window.__town.agents().filter(a=>{ for(const c of cols){ if(a.x>c.x0+0.05&&a.x<c.x1-0.05&&a.z>c.z0+0.05&&a.z<c.z1-0.05)return true } return false }).map(a=>a.id) })
// NOON, clock frozen so the whole meal window is observable
await g(()=>{window.__town.freeze(); window.__town.setHour(12)}); await sleep(40000)
const noon = await g(()=>{const inside=a=>a.x>7&&a.x<17&&a.z>9&&a.z<17
  const ags=window.__town.agents().filter(a=>!a.id.startsWith('guard'))
  return { total:ags.length, insideTavern:ags.filter(inside).length, walking:ags.filter(a=>a.anim==='walk').length }})
const penNoon = await pen()
// NIGHT frozen — sleepers inside
await g(()=>window.__town.setHour(3)); await sleep(40000)
const night = await g(()=>window.__town.agents().filter(a=>a.anim==='sleep').length)
const penNight = await pen()
console.log(JSON.stringify({ noon, penetrateNoon:penNoon, sleepingAtNight:night, penetrateNight:penNight }, null, 2))
console.log('errs:', errs.slice(0,2))
await b.close()
