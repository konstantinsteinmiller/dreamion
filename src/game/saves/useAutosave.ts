import { performAutosave } from './saveSystem'

/**
 * Background autosave — every 2.5 minutes of open play. The snapshot is a
 * synchronous in-memory clone (a few ms even for a large state) and the
 * IndexedDB write is fully async, so a tick never hitches the frame.
 * `writeSave('auto', …)` rotates the previous autosave into `auto_bak`
 * first, so a crash or reload mid-write can never cost more than one
 * autosave generation.
 */

export const AUTOSAVE_INTERVAL_MS = 150_000 // 2.5 min

export interface AutosaveOptions {
  /** Skip the TIMER tick while true (menus open, player dead/KO, cutscene…). */
  isBlocked: () => boolean
  /** Gate for the leaving-the-page save — lighter than isBlocked (the pause
   *  layer flips "blocked" the moment the tab hides, which must not veto the
   *  goodbye save). Return false only when saving would be WRONG (dead). */
  canSaveNow?: () => boolean
  /** Localized autosave slot title, e.g. "Autosave". */
  title: () => string
  /** Fired after a successful background write (subtle toast). */
  onSaved?: () => void
}

/** Start the timer (+ a best-effort save when the tab hides — covers tab
 *  switches and most window closes); returns the stop function. */
export const startAutosave = (opts: AutosaveOptions): (() => void) => {
  let busy = false
  const tick = async (): Promise<void> => {
    // hidden tab: the sim is frozen anyway, and a background snapshot of a
    // frozen world only churns the backup rotation — skip
    if (busy || document.hidden || opts.isBlocked()) return
    busy = true
    try {
      if (await performAutosave(opts.title())) opts.onSaved?.()
    } finally {
      busy = false
    }
  }
  const onHidden = (): void => {
    // deliberately NOT gated on isBlocked: the pause layer has already
    // reacted to the tab hiding by now. Best-effort — an actual window close
    // may cut the async IDB write short; the previous autosave generation
    // survives in auto_bak either way.
    if (document.visibilityState === 'hidden' && !busy && (opts.canSaveNow?.() ?? true)) {
      void performAutosave(opts.title())
    }
  }
  const timer = window.setInterval(() => { void tick() }, AUTOSAVE_INTERVAL_MS)
  document.addEventListener('visibilitychange', onHidden)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onHidden)
  }
}
