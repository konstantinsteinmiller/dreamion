import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_KEYBINDS_KEY } from '@/keys'

/**
 * Rebindable key bindings for the scene-level actions. Each action maps to a
 * KeyboardEvent.code (or .key for the function keys); the settings menu lets
 * the player remap them, persisted in `dream_keybinds`. Movement/look and the
 * combat mouse buttons stay fixed.
 */

export type BindAction =
  | 'inventory' | 'journal' | 'character' | 'settings'
  | 'interact' | 'sneak' | 'torch' | 'jump' | 'map'
  | 'sprint' | 'camera' | 'lookBack' | 'placePoi'
  | 'hotbar1' | 'hotbar2' | 'hotbar3' | 'hotbar4'
  | 'quickSave' | 'quickLoad'

/** Default codes (KeyboardEvent.code, or .key for F-keys). */
export const DEFAULT_BINDS: Record<BindAction, string> = {
  inventory: 'Tab',
  journal: 'KeyJ',
  character: 'KeyB',
  settings: 'Escape',
  interact: 'KeyE',
  sneak: 'KeyC',
  torch: 'KeyT',
  map: 'KeyM',
  jump: 'Space',
  sprint: 'ShiftLeft',
  camera: 'KeyG',
  lookBack: 'KeyF',
  placePoi: 'KeyL',
  hotbar1: 'F1',
  hotbar2: 'F2',
  hotbar3: 'F3',
  hotbar4: 'F4',
  quickSave: 'F5',
  quickLoad: 'F9'
}

/** Order + labels for the settings list. */
export const BIND_ORDER: BindAction[] = [
  'interact', 'jump', 'sprint', 'camera', 'lookBack', 'inventory', 'character', 'journal',
  'map', 'settings', 'sneak', 'torch', 'placePoi', 'hotbar1', 'hotbar2', 'hotbar3', 'hotbar4',
  'quickSave', 'quickLoad'
]

const load = (): Record<BindAction, string> => {
  const raw = getState<Partial<Record<BindAction, string>>>(DREAM_KEYBINDS_KEY, {})
  return { ...DEFAULT_BINDS, ...(raw && typeof raw === 'object' ? raw : {}) }
}

export const keybinds = ref<Record<BindAction, string>>(load())

const persist = (): void => setState(DREAM_KEYBINDS_KEY, keybinds.value)

/** The event token (code, or key for F-keys) that a binding listens for. */
export const bindToken = (action: BindAction): string => keybinds.value[action]

/** Does this keyboard event trigger `action`? Matches on code OR key so
 *  F-keys (whose `code` is `F5` etc. but `key` is also `F5`) work. */
export const matchesBind = (action: BindAction, e: KeyboardEvent): boolean => {
  const token = keybinds.value[action]
  return e.code === token || e.key === token
}

/** Find which action (if any) a keyboard event is bound to. */
export const actionForEvent = (e: KeyboardEvent): BindAction | null => {
  for (const a of BIND_ORDER) if (matchesBind(a, e)) return a
  return null
}

export const rebind = (action: BindAction, token: string): void => {
  // clear any other action holding this token (no duplicate binds)
  const next = { ...keybinds.value }
  for (const a of Object.keys(next) as BindAction[]) {
    if (next[a] === token) next[a] = ''
  }
  next[action] = token
  keybinds.value = next
  persist()
}

export const resetBinds = (): void => {
  keybinds.value = { ...DEFAULT_BINDS }
  persist()
}

/** Human-readable label for a token (e.g. "KeyE" → "E", "Space" → "Space"). */
export const tokenLabel = (token: string): string => {
  if (!token) return '—'
  if (token.startsWith('Key')) return token.slice(3)
  if (token.startsWith('Digit')) return token.slice(5)
  if (token.startsWith('Arrow')) return token.slice(5)
  return token
}

export const reloadKeybinds = (): void => { keybinds.value = load() }
