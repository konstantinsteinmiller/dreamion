// Assemble the Dreamion trailer: encode shots → acts → transitions → music → mux.
import { execFileSync } from 'child_process'
import fs from 'fs'
import path from 'path'

const ROOT = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))
const FRAMES = path.join(ROOT, 'frames')
const CLIPS = path.join(ROOT, 'clips')
const MUSIC = 'C:/Users/konst/Documents/__p/dreamion/public/audio/music'
fs.mkdirSync(CLIPS, { recursive: true })

const ff = (args) => execFileSync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] })
const probeDur = (f) => parseFloat(execFileSync('ffprobe', ['-v', 'quiet', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim())

const OLDENGL = 'oldengl.ttf'
const GEORGIAI = 'georgiai.ttf'
process.chdir(ROOT) // fontfile paths are cwd-relative
// drawtext chokes on absolute Windows paths in argv mode (the drive colon) —
// fonts must sit next to this script. Auto-copy from the system on first run.
for (const [local, sys] of [
  ['oldengl.ttf', 'C:/Windows/Fonts/OLDENGL.TTF'],
  ['georgiai.ttf', 'C:/Windows/Fonts/georgiai.ttf'],
  ['georgia.ttf', 'C:/Windows/Fonts/georgia.ttf']
]) {
  if (!fs.existsSync(path.join(ROOT, local))) fs.copyFileSync(sys, path.join(ROOT, local))
}

// ── 1. encode each shot (PNG seq → mp4), with optional burned-in text ─────
const TEXT = {
  't1-harbor-dawn': `drawtext=fontfile='${OLDENGL}':text='Dreamion':fontsize=170:fontcolor=0xf2ecd9:borderw=3:bordercolor=0x1a1512@0.85:x=(w-text_w)/2:y=300:alpha='if(lt(t,0.7),0,if(lt(t,1.7),(t-0.7),if(lt(t,4.2),1,max(0,(5.2-t)))))'`,
  't3-market-glide': `drawtext=fontfile='${GEORGIAI}':text='A city that lives.':fontsize=54:fontcolor=0xf2ecd9:borderw=2:bordercolor=0x1a1512@0.7:x=(w-text_w)/2:y=860:alpha='if(lt(t,0.5),0,if(lt(t,1.3),(t-0.5)/0.8,if(lt(t,3.4),1,max(0,(4.0-t)/0.6))))'`,
  'f01-cave': `drawtext=fontfile='${GEORGIAI}':text='Descend eleven floors.':fontsize=54:fontcolor=0xf2ecd9:borderw=2:bordercolor=0x1a1512@0.7:x=(w-text_w)/2:y=860:alpha='if(lt(t,0.4),0,if(lt(t,1.1),(t-0.4)/0.7,if(lt(t,2.7),1,max(0,(3.3-t)/0.6))))'`,
  'cy-a-vault': `drawtext=fontfile='${GEORGIAI}':text='Face what waits below.':fontsize=54:fontcolor=0xf2ecd9:borderw=2:bordercolor=0x1a1512@0.7:x=(w-text_w)/2:y=860:alpha='if(lt(t,3.2),0,if(lt(t,4.0),(t-3.2)/0.8,if(lt(t,5.7),1,max(0,(6.3-t)/0.6))))'`
}

const encodeShot = (name, { fps = 30, trimS = null } = {}) => {
  const dir = path.join(FRAMES, name)
  if (!fs.existsSync(dir)) throw new Error(`missing frames: ${name}`)
  const out = path.join(CLIPS, `${name}.mp4`)
  const vf = [TEXT[name], 'format=yuv420p'].filter(Boolean).join(',')
  if (name === 't7-guild-flythrough') {
    // camera clips through the closed guild door (flat frames 75..85) — rejoin
    // exterior/interior around it with a short masked crossfade
    const d1 = 75 / 30, xf = 0.2
    ff([
      '-framerate', '30', '-i', path.join(dir, 'f%04d.png'),
      '-framerate', '30', '-start_number', '86', '-i', path.join(dir, 'f%04d.png'),
      '-filter_complex', `[0:v]trim=end_frame=75,setpts=PTS-STARTPTS[a];[a][1:v]xfade=transition=fade:duration=${xf}:offset=${(d1 - xf).toFixed(3)},${vf}[v]`,
      '-map', '[v]', '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', out
    ])
    return out
  }
  const args = ['-framerate', '30', '-i', path.join(dir, 'f%04d.png')]
  if (trimS) args.push('-t', String(trimS))
  args.push('-vf', vf, '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', out)
  ff(args)
  return out
}

// ── 2. helpers: xfade chain + concat ──────────────────────────────────────
const xfadeChain = (clips, transitions, out) => {
  // transitions[i] = { type, d } between clip i and i+1
  const durs = clips.map(probeDur)
  const inputs = clips.flatMap((c) => ['-i', c])
  let graph = ''
  let prev = '0:v'
  let cum = durs[0]
  for (let i = 0; i < transitions.length; i++) {
    const { type, d } = transitions[i]
    const off = (cum - d).toFixed(3)
    const label = i === transitions.length - 1 ? 'v' : `x${i}`
    graph += `[${prev}][${i + 1}:v]xfade=transition=${type}:duration=${d}:offset=${off}[${label}];`
    prev = label
    cum = cum - d + durs[i + 1]
  }
  ff([...inputs, '-filter_complex', graph.slice(0, -1), '-map', '[v]', '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', out])
  return cum
}

const concatClips = (clips, out) => {
  const list = path.join(CLIPS, `list-${path.basename(out)}.txt`)
  fs.writeFileSync(list, clips.map((c) => `file '${c.replace(/'/g, "'\\''")}'`).join('\n'))
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:v', 'libx264', '-crf', '14', '-preset', 'medium', '-pix_fmt', 'yuv420p', out])
}

// ── main ──────────────────────────────────────────────────────────────────
const stage = process.argv[2] || 'all'

if (stage === 'all' || stage === 'endcard') {
  // logo on black + taglines (logo already contains the game name — no extra title)
  const LOGO = path.resolve(ROOT, '../../public/images/logo/logo_512x512.png')
  ff([
    '-f', 'lavfi', '-i', 'color=black:s=1920x1080:d=7.5:r=30',
    '-loop', '1', '-t', '7.5', '-i', LOGO,
    '-filter_complex',
    `[1:v]scale=500:-1[logo];[0:v][logo]overlay=(W-w)/2:250:format=auto[bg];[bg]` +
    `drawtext=fontfile=${GEORGIAI}:text='A living city. A dungeon that waits.':fontsize=46:fontcolor=0xc4beac:x=(w-text_w)/2:y=830:alpha='if(lt(t,0.9),0,min(1,(t-0.9)/1.2))',` +
    `drawtext=fontfile=georgia.ttf:text='Play free in your browser':fontsize=38:fontcolor=0x938e80:x=(w-text_w)/2:y=935:alpha='if(lt(t,1.8),0,min(1,(t-1.8)/1.2))',` +
    `fade=t=in:st=0:d=0.6,fade=t=out:st=6.4:d=1.1[v]`,
    '-map', '[v]', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p',
    path.join(ROOT, 'endcard.mp4')
  ])
  console.log('endcard done')
}

if (stage === 'all' || stage === 'boom') {
  // synthesized act-transition impact: sub-sine pitch drop + brown-noise whoosh
  ff([
    '-filter_complex',
    `aevalsrc='0.85*sin(2*PI*(52+90*exp(-t*7))*t)*exp(-t*3.2)':d=1.6:s=48000[sub];` +
    `anoisesrc=color=brown:d=1.6:sample_rate=48000,volume=2.2,lowpass=f=900,afade=t=in:st=0:d=0.05,afade=t=out:st=0.1:d=1.3[noise];` +
    `[sub][noise]amix=inputs=2:normalize=0,volume=1.4,alimiter=limit=0.9[a]`,
    '-map', '[a]', path.join(ROOT, 'boom.wav')
  ])
  console.log('boom done')
}

if (stage === 'all' || stage === 'acts' || stage === 'town') {
  // town act
  const townNames = ['t1-harbor-dawn', 't2-aerial-market', 't3-market-glide', 't4-fountain-herald', 't5-castle-arc', 't6-west-terrace', 't7-guild-flythrough', 't8-portal-dive']
  const townClips = townNames.map((n) => fs.existsSync(path.join(FRAMES, n)) ? encodeShot(n) : null).filter(Boolean)
  xfadeChain(townClips, townClips.slice(1).map((_, i) => (
    i === 0 && townClips.length === 8 ? { type: 'fade', d: 0.8 } : { type: 'fade', d: i === townClips.length - 2 ? 0.5 : 0.6 }
  )), path.join(CLIPS, 'act-town.mp4'))
  console.log('town act done')
}

if (stage === 'all' || stage === 'acts' || stage === 'dungeonact') {
  // dungeon act (hard cuts)
  const floorNames = ['f01-cave', 'f02-mountain', 'f03-forest', 'f04-crypt', 'f05-depths', 'f06-fungal', 'f07-volcano', 'f08-glacier', 'f09-swamp', 'f10-highlands', 'f11-bloom']
  const FLOOR_TRIM = { 'f04-crypt': 2.9, 'f05-depths': 3.0 } // stop before the corridor end-wall fills the frame
  const floorClips = floorNames.map((n) => encodeShot(n, { trimS: FLOOR_TRIM[n] }))
  concatClips(floorClips, path.join(CLIPS, 'act-dungeon.mp4'))
  console.log('dungeon act done')
}

if (stage === 'all' || stage === 'acts' || stage === 'cyact') {
  // cyclops act (A slo-mo comes from 45fps→30 playback)
  const cyA = encodeShot('cy-a-vault', { trimS: 6.5 })
  const cyB = encodeShot('cy-b-advance', { trimS: 5.5 })
  const cyD = encodeShot('cy-d-orbit')
  concatClips([cyA, cyB, cyD], path.join(CLIPS, 'act-cyclops.mp4'))
  console.log('cyclops act done')
}

if (stage === 'all' || stage === 'final') {
  const acts = ['act-town.mp4', 'act-dungeon.mp4', 'act-cyclops.mp4', '../endcard.mp4'].map((f) => path.join(CLIPS, f))
  const dT = probeDur(acts[0]), dD = probeDur(acts[1]), dC = probeDur(acts[2]), dE = probeDur(acts[3])
  const o1 = 0.35, o2 = 0.45, o3 = 1.0
  xfadeChain(acts, [
    { type: 'fadewhite', d: o1 }, { type: 'fadeblack', d: o2 }, { type: 'fadeblack', d: o3 }
  ], path.join(CLIPS, 'trailer-video.mp4'))
  const dungeonStart = dT - o1
  const cyStart = dungeonStart + dD - o2
  const endStart = cyStart + dC - o3
  const total = endStart + dE
  console.log(JSON.stringify({ dT, dD, dC, dE, dungeonStart, cyStart, endStart, total }))
  fs.writeFileSync(path.join(CLIPS, 'timeline.json'), JSON.stringify({ dungeonStart, cyStart, endStart, total }))
}

if (stage === 'all' || stage === 'audio') {
  const { dungeonStart, cyStart, endStart, total } = JSON.parse(fs.readFileSync(path.join(CLIPS, 'timeline.json')))
  const XF = 2.0
  // segment lengths (each reaches 1s past/before its boundary for the 2s crossfade)
  const L1 = dungeonStart + XF / 2
  const L2 = cyStart - dungeonStart + XF
  const L3 = endStart - cyStart + XF
  const L4 = total - endStart + XF / 2
  const graph = [
    `[0:a]atrim=start=11.5:duration=${L1.toFixed(3)},asetpts=PTS-STARTPTS,volume=1.55,afade=t=in:st=0:d=1.2[s1]`,
    `[1:a]atrim=start=22.5:duration=${L2.toFixed(3)},asetpts=PTS-STARTPTS,volume=1.0[s2]`,
    `[2:a]atrim=start=7.0:duration=${L3.toFixed(3)},asetpts=PTS-STARTPTS,volume=0.95[s3]`,
    `[3:a]atrim=start=27.5:duration=${L4.toFixed(3)},asetpts=PTS-STARTPTS,volume=1.5[s4]`,
    `[s1][s2]acrossfade=d=${XF}[m1]`,
    `[m1][s3]acrossfade=d=${XF}[m2]`,
    `[m2][s4]acrossfade=d=${XF}[m3]`,
    // synthesized impact booms at act boundaries
    `[4:a]adelay=${Math.round((dungeonStart - 0.25) * 1000)}|${Math.round((dungeonStart - 0.25) * 1000)},volume=0.7[b1]`,
    `[4:a]adelay=${Math.round((cyStart - 0.15) * 1000)}|${Math.round((cyStart - 0.15) * 1000)},volume=0.9[b2]`,
    `[m3][b1][b2]amix=inputs=3:duration=first:normalize=0[mix]`,
    `[mix]afade=t=out:st=${(total - 2.8).toFixed(3)}:d=2.8,loudnorm=I=-15.5:TP=-1.2:LRA=13[a]`
  ].join(';')
  ff([
    '-i', `${MUSIC}/g2-gamestart.ogg`,
    '-i', `${MUSIC}/g2-nw-daythr.ogg`,
    '-i', `${MUSIC}/g2-kh-dayfgt.ogg`,
    '-i', `${MUSIC}/g2-gamestart.ogg`,
    '-i', path.join(ROOT, 'boom.wav'),
    '-filter_complex', graph, '-map', '[a]', '-ar', '48000', path.join(CLIPS, 'trailer-audio.wav')
  ])
  console.log('audio bed done')
}

if (stage === 'all' || stage === 'mux') {
  ff([
    '-i', path.join(CLIPS, 'trailer-video.mp4'),
    '-i', path.join(CLIPS, 'trailer-audio.wav'),
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '224k', '-shortest',
    path.join(ROOT, 'dreamion-trailer.mp4')
  ])
  console.log('FINAL:', path.join(ROOT, 'dreamion-trailer.mp4'))
}
