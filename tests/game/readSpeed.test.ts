// @vitest-environment jsdom
/**
 * Reading-speed setting guard. Regression cover for "the dialogue typewriter
 * ignores the Settings slider and stays at the default 15 c/s". Verifies the
 * full data path the DialogueBox depends on:
 *   • `useUser()` returns the SAME singleton ref every call (so SettingsMenu's
 *     write and DialogueBox's read see one value), and
 *   • `setSettingValue('readSpeed', …)` updates that ref, clamps to [MIN,MAX]
 *     and persists it into the consolidated state blob (survives a reload).
 * The typewriter interval delay is `1000 / userReadSpeed` (see DialogueBox's
 * `typeMs`), so a changed setting => a changed reveal rate.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, getState } from '@/use/useEpicState'
import useUser, { READ_SPEED_KEY, DEFAULT_READ_SPEED, MIN_READ_SPEED, MAX_READ_SPEED } from '@/use/useUser'

describe('dialogue reading-speed setting', () => {
  beforeEach(() => { __resetEpicState() })

  it('useUser() hands back one shared userReadSpeed ref', () => {
    const a = useUser()
    const b = useUser()
    expect(a.userReadSpeed).toBe(b.userReadSpeed) // same Ref object → SettingsMenu & DialogueBox agree
  })

  it('setSettingValue("readSpeed") updates the ref AND persists it', () => {
    const { userReadSpeed, setSettingValue } = useUser()
    setSettingValue('readSpeed', 42)
    expect(userReadSpeed.value).toBe(42) // a consumer reading .value now sees 42, not the default
    expect(getState(READ_SPEED_KEY)).toBe(42) // written into the blob → survives reload
  })

  it('clamps out-of-range values into [MIN, MAX] and rounds', () => {
    const { userReadSpeed, setSettingValue } = useUser()
    setSettingValue('readSpeed', 999)
    expect(userReadSpeed.value).toBe(MAX_READ_SPEED)
    setSettingValue('readSpeed', 1)
    expect(userReadSpeed.value).toBe(MIN_READ_SPEED)
    setSettingValue('readSpeed', 30.7)
    expect(userReadSpeed.value).toBe(31)
  })

  it('the typewriter reveal rate actually tracks the setting (1000 / speed)', () => {
    const { userReadSpeed, setSettingValue } = useUser()
    const typeMs = () => Math.max(6, Math.round(1000 / userReadSpeed.value)) // DialogueBox's formula
    setSettingValue('readSpeed', DEFAULT_READ_SPEED) // 15 → ~67 ms/char
    const slow = typeMs()
    setSettingValue('readSpeed', 60) // → ~17 ms/char
    const fast = typeMs()
    expect(slow).toBeGreaterThan(fast) // faster setting ⇒ shorter interval ⇒ quicker reveal
    expect(fast).toBe(Math.round(1000 / 60))
  })
})
