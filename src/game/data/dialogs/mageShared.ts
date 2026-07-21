import { circleCost } from '@/game/systems/progression'
import { dialogueLocale } from '@/game/systems/dialogueLang'

/**
 * The mage academy's "learn the Nth circle" topic label — shared by every
 * circle teacher (Aetheris/Fontradis/Serpentis/Vylan/Zyron). The ordinal AND the
 * LP cost are LIVE (they climb as the player advances), so the label localises
 * itself here rather than through the static translation table (which would
 * freeze it at "first (5 LP)"). Falls back to English (the source locale) for
 * the translation tooling, which never sets a UI locale.
 */
const ORDINAL_EN = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']
const ORDINAL_DE = ['ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten']

export const circleLearnLabel = (next: number): string => {
  const cost = circleCost(next)
  return dialogueLocale() === 'de'
    ? `Ich will den ${ORDINAL_DE[next - 1]} Kreis der Magie erlernen (${cost} LP)`
    : `I want to learn the ${ORDINAL_EN[next - 1]} circle of magic (${cost} LP)`
}
