import { describe, expect, it, vi, beforeAll, afterAll } from 'vitest'
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp, nextTick } from 'vue'

import { AMBIENT_TRACK_FILES, startAmbientMusic, stopAmbientMusic, useMusic } from '@/use/useSound'
import { isMobileAudioMuted } from '@/use/useMobileAudioMute'
import useUser from '@/use/useUser'

// jsdom doesn't implement HTMLMediaElement playback — stub play/pause and
// mirror the `paused` flag they would flip, so the module's `el.paused`
// checks behave like a real browser.
const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play')
const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause')

beforeAll(() => {
  vi.useFakeTimers()
  playSpy.mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: false, configurable: true })
    return Promise.resolve()
  })
  pauseSpy.mockImplementation(function (this: HTMLMediaElement) {
    Object.defineProperty(this, 'paused', { value: true, configurable: true })
  })
})

afterAll(() => {
  vi.useRealTimers()
  playSpy.mockRestore()
  pauseSpy.mockRestore()
})

describe('ambient scene music', () => {
  it('every ambient track id maps to a real ogg under public/audio/music', () => {
    // The silent failure mode: a track entry whose ogg was never copied in
    // 404s at runtime and the scene simply has no music. Guard it here.
    for (const [id, file] of Object.entries(AMBIENT_TRACK_FILES)) {
      const p = resolve(__dirname, '../../public/audio/music', file)
      expect(existsSync(p), `${id} → ${file} missing from public/audio/music`).toBe(true)
      expect(statSync(p).size, `${id} → ${file} is empty`).toBeGreaterThan(10_000)
    }
  })

  it('refuses to start while the mobile hard-mute is on, resumes when it clears', async () => {
    isMobileAudioMuted.value = true
    startAmbientMusic('town')
    await Promise.resolve()
    expect(playSpy).not.toHaveBeenCalled()

    isMobileAudioMuted.value = false
    await nextTick() // the module's watcher re-fires tryPlayAmbient
    await Promise.resolve()
    expect(playSpy).toHaveBeenCalled()
  })

  it('fades in to a quiet target, swaps track on request, and fades out on stop', async () => {
    const el = playSpy.mock.instances[0] as HTMLAudioElement
    expect(el.loop).toBe(true)
    expect(el.src).toContain('ambient-town.ogg')

    // Fade-in is seconds-scale (the immersion requirement): shortly after
    // start the loop is still quiet, and it never climbs above the ambient
    // ceiling (well below full volume).
    await vi.advanceTimersByTimeAsync(500)
    const early = el.volume
    await vi.advanceTimersByTimeAsync(4000)
    expect(el.volume).toBeGreaterThan(0)
    expect(el.volume).toBeGreaterThanOrEqual(early)
    expect(el.volume).toBeLessThan(0.15)

    startAmbientMusic('dungeon')
    expect(el.src).toContain('ambient-dungeon.ogg')

    stopAmbientMusic()
    await vi.advanceTimersByTimeAsync(3000)
    expect(el.volume).toBe(0)
    expect(pauseSpy).toHaveBeenCalled()
  })

  it('battle track and ambient loop are mutually exclusive', async () => {
    // `initMusic` needs a component context to create the battle element.
    const app = createApp({ setup: () => { useMusic().initMusic(); return () => null } })
    app.mount(document.createElement('div'))
    const { startBattleMusic } = useMusic()

    // Ambient playing (a scene is up)…
    startAmbientMusic('town')
    await Promise.resolve()
    const ambient = playSpy.mock.instances[0] as HTMLAudioElement
    expect(ambient.paused).toBe(false)

    // …then a battle starts: the ambient loop must fade out and pause.
    startBattleMusic()
    const bg = pauseSpy.mock.instances.at(-1) as HTMLAudioElement
    expect(bg).not.toBe(ambient)
    await vi.advanceTimersByTimeAsync(3000)
    expect(ambient.paused).toBe(true)

    // The battle track becomes audible once its source is ready.
    bg.dispatchEvent(new Event('canplaythrough'))
    await Promise.resolve()
    expect(bg.paused).toBe(false)

    // An ambient scene taking over retires the battle track — this is the
    // "two music tracks at once in the guild" regression.
    startAmbientMusic('dungeon')
    await vi.advanceTimersByTimeAsync(6000)
    expect(bg.paused).toBe(true)
    expect(ambient.paused).toBe(false)
    expect(ambient.src).toContain('ambient-dungeon.ogg')
  })

  it('a mute landing mid fade-in silences immediately and is not overridden by the fade', async () => {
    // Regression: the desktop FMuteButton mutes by zeroing `userMusicVolume`.
    // The old volume watcher skipped while a fade owned the volume, and
    // `ambientFadeTo` captured its target at fade start — so a mute during the
    // 3-second fade-in was dropped and the loop kept fading in to the old
    // audible level, never re-checking the slider.
    const { setSettingValue } = useUser()
    setSettingValue('music', 0.6)
    const ambient = playSpy.mock.instances[0] as HTMLAudioElement

    startAmbientMusic('town') // track switch restarts the slow fade-in
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(1000) // mid-fade
    expect(ambient.volume).toBeGreaterThan(0)

    setSettingValue('music', 0) // the desktop mute path
    await nextTick()
    expect(ambient.volume).toBe(0)

    await vi.advanceTimersByTimeAsync(5000) // the superseded fade must not resurrect it
    expect(ambient.volume).toBe(0)

    setSettingValue('music', 0.6) // unmute restores the audible level right away
    await nextTick()
    expect(ambient.volume).toBeGreaterThan(0)
  })
})

describe('ambient watchers survive the mounting scene (fresh module graph)', () => {
  it('desktop mute still reaches the ambient singleton after the first scene unmounts', async () => {
    // Regression: `ensureAmbientEl` first runs inside a scene's `onMounted`.
    // Vue 3.4+ activates the component's effect scope around lifecycle hooks,
    // so the module's "app-lifetime" watchers silently bound to the FIRST
    // scene component and were disposed with it — after one scene switch the
    // mute button could never silence the ambient loop again. Reproduce with
    // a fresh module graph (the file-level singleton above was created
    // outside any component, which would mask the bug).
    vi.resetModules()
    const vue = await import('vue')
    const sound = await import('@/use/useSound')
    const freshUseUser = (await import('@/use/useUser')).default
    const { setSettingValue } = freshUseUser()
    setSettingValue('music', 0.6)
    playSpy.mockClear()

    // Scene 1 mounts and starts the ambient loop from onMounted — exactly
    // how WorldScene does it.
    const app = vue.createApp({
      setup: () => {
        vue.onMounted(() => sound.startAmbientMusic('town'))
        return () => null
      }
    })
    app.mount(document.createElement('div'))
    await Promise.resolve()
    const el = playSpy.mock.instances.at(-1) as HTMLAudioElement
    expect(el.paused).toBe(false)

    // Scene switch: scene 1 unmounts (its effect scope is disposed), scene 2
    // re-uses the singleton.
    app.unmount()
    sound.startAmbientMusic('dungeon')
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(4000) // fade-in settles at the audible target
    expect(el.volume).toBeGreaterThan(0)

    // The desktop FMuteButton path: userMusicVolume → 0 must still land.
    setSettingValue('music', 0)
    await vue.nextTick()
    expect(el.volume).toBe(0)

    // …and unmuting restores the audible level.
    setSettingValue('music', 0.6)
    await vue.nextTick()
    expect(el.volume).toBeGreaterThan(0)
  })
})
