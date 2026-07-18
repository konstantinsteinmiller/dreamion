import { describe, it, expect } from 'vitest'
import { tickLookHint, lookHintDone } from '@/game/systems/lookHint'
import { getState } from '@/use/useEpicState'

describe('click-to-look hint retirement', () => {
  it('shows during the first 2 minutes, retires after, and persists the done state', () => {
    // a fresh save has served no time → the hint is still active
    expect(lookHintDone.value).toBe(false)

    tickLookHint(60) // 1:00 of play
    expect(lookHintDone.value).toBe(false)
    tickLookHint(55) // 1:55
    expect(lookHintDone.value).toBe(false)

    tickLookHint(10) // 2:05 — crosses the 2-minute budget
    expect(lookHintDone.value).toBe(true)
    // and it's checkpointed to the persisted blob so it never returns next session
    expect(getState('dream_look_hint_secs', 0)).toBe(120)

    // once retired, further play is a no-op (stays hidden)
    tickLookHint(999)
    expect(lookHintDone.value).toBe(true)
  })
})
