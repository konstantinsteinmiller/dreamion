import { ref } from 'vue'

/**
 * Cheat / debug mode — toggled by TYPING the code word "cmarc" anywhere in a
 * game scene (not in a text field). While on, focusing any object shows its
 * internal render-name in blue, so unclear objects can be identified.
 */
export const debugMode = ref(false)

const CODE = 'cmarc'
let buffer = ''
let installed = false
let onToggle: ((on: boolean) => void) | null = null

const onKey = (e: KeyboardEvent): void => {
  if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return
  const tgt = e.target as HTMLElement | null
  if (tgt && (tgt.tagName === 'INPUT' || tgt.tagName === 'TEXTAREA' || tgt.isContentEditable)) return
  buffer = (buffer + e.key.toLowerCase()).slice(-CODE.length)
  if (buffer === CODE) {
    debugMode.value = !debugMode.value
    buffer = ''
    onToggle?.(debugMode.value)
  }
}

/** Install the global "cmarc" listener; returns a disposer. */
export const installCheatListener = (toggleCb?: (on: boolean) => void): (() => void) => {
  onToggle = toggleCb ?? null
  if (!installed) { window.addEventListener('keydown', onKey); installed = true }
  return () => { window.removeEventListener('keydown', onKey); installed = false; onToggle = null }
}
