import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_CLOCK_KEY } from '@/keys'
import { gameEvents } from './events'

/**
 * The in-game clock — Gothic's day/night driver (routines, perception
 * ranges, merchant restocks all key off it in later phases).
 *
 * One game day = `GAME_DAY_REAL_MINUTES` real minutes at speed ×1 (Gothic 2
 * used ~6; we run 24, i.e. one real minute per game hour, and keep it
 * tunable). The clock only advances while the engine sim ticks (`tickClock`
 * is called from the scene's onTick hook), so pause/ads/modals freeze game
 * time for free.
 *
 * NOTHING may assume a particular length for a game hour: routines are driven
 * by `clock:hour` edges and `applyRoutine()`, never by real-time timers, so
 * this constant is safe to retune.
 */

export const GAME_DAY_REAL_MINUTES = 24
const GAME_MINUTES_PER_REAL_SECOND = (24 * 60) / (GAME_DAY_REAL_MINUTES * 60)

interface ClockState { day: number; hour: number; minute: number }

const DEFAULT_CLOCK: ClockState = { day: 0, hour: 8, minute: 0 }

const load = (): ClockState => {
  const raw = getState<Partial<ClockState>>(G2_CLOCK_KEY, DEFAULT_CLOCK) ?? DEFAULT_CLOCK
  return {
    day: typeof raw.day === 'number' ? raw.day : DEFAULT_CLOCK.day,
    hour: typeof raw.hour === 'number' ? raw.hour : DEFAULT_CLOCK.hour,
    minute: typeof raw.minute === 'number' ? raw.minute : DEFAULT_CLOCK.minute
  }
}

const initial = load()
export const clockDay = ref(initial.day)
export const clockHour = ref(initial.hour)
export const clockMinute = ref(initial.minute)
/** Debug multiplier (×1 normal; the gauntlet debug panel can crank it). */
export const clockSpeed = ref(1)

let minuteFraction = 0

const persist = (): void => {
  setState(G2_CLOCK_KEY, { day: clockDay.value, hour: clockHour.value, minute: clockMinute.value })
}

const advanceMinute = (): void => {
  clockMinute.value += 1
  if (clockMinute.value >= 60) {
    clockMinute.value = 0
    clockHour.value += 1
    if (clockHour.value >= 24) {
      clockHour.value = 0
      clockDay.value += 1
      gameEvents.emit('clock:day', { day: clockDay.value })
    }
    gameEvents.emit('clock:hour', { day: clockDay.value, hour: clockHour.value })
  }
  gameEvents.emit('clock:minute', { day: clockDay.value, hour: clockHour.value, minute: clockMinute.value })
  persist()
}

/** Re-read the clock from the state blob (quick-load / cloud hydrate). */
export const reloadClock = (): void => {
  const s = load()
  clockDay.value = s.day
  clockHour.value = s.hour
  clockMinute.value = s.minute
  minuteFraction = 0
}

/** Advance game time by `dt` real seconds — call from the sim loop only
 *  (never from rendering), so pauses freeze the world clock. */
export const tickClock = (dt: number): void => {
  minuteFraction += dt * GAME_MINUTES_PER_REAL_SECOND * clockSpeed.value
  while (minuteFraction >= 1) {
    minuteFraction -= 1
    advanceMinute()
  }
}

/** Jump the clock (debug panel / later: sleeping). Emits the standard
 *  events so routine schedulers re-evaluate. */
export const setClock = (hour: number, minute = 0, day = clockDay.value): void => {
  clockDay.value = day
  clockHour.value = Math.max(0, Math.min(23, Math.floor(hour)))
  clockMinute.value = Math.max(0, Math.min(59, Math.floor(minute)))
  minuteFraction = 0
  gameEvents.emit('clock:hour', { day: clockDay.value, hour: clockHour.value })
  gameEvents.emit('clock:minute', { day: clockDay.value, hour: clockHour.value, minute: clockMinute.value })
  persist()
}

export const formatClock = (): string => {
  const hh = String(clockHour.value).padStart(2, '0')
  const mm = String(clockMinute.value).padStart(2, '0')
  return `${hh}:${mm}`
}

/** True between 22:00 and 06:00 — Gothic's night window (monster sleep,
 *  reduced perception; used from P8 on). */
export const isNight = (): boolean => clockHour.value >= 22 || clockHour.value < 6
