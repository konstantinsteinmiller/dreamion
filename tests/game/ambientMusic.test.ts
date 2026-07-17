import { describe, expect, it, vi, beforeAll, afterAll } from 'vitest'
import { existsSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp, nextTick } from 'vue'

import { AMBIENT_TRACK_FILES, startAmbientMusic, stopAmbientMusic, useMusic } from '@/use/useSound'
import { isMobileAudioMuted } from '@/use/useMobileAudioMute'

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
})
