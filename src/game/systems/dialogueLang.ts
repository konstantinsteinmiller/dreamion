/**
 * Dialogue translation registry — the parallel-script localisation layer.
 *
 * The English dialogue scripts (`DIA_*.ts`, town/gauntlet dialogues) are the
 * SOURCE: every spoken line, menu topic and sub-choice is authored ONCE, inline,
 * in English, and carries a stable ID:
 *   • a spoken line  → its LINE_ID (`voiceId`, also the voice-over file name)
 *   • a menu topic   → the info's `id`
 *   • a sub-choice   → its CHOICE_ID (`choice('CHOICE_ID // Label', …)`)
 *
 * A translation is just a FLAT `{ stableId: translatedText }` map registered for
 * a locale — no functions, conditions, choices or branching are duplicated, only
 * the text. Drop a `DIA_<NPC>.<locale>.ts` next to the English script:
 *
 *   registerDialogueTranslations('de', {
 *     DIA_GUILDMASTER_HELLO_01: 'Sei gegrüßt. Ich bin Aldwin…',
 *     DIA_GUILDMASTER_ABOUT:    'Was ist das für eine Gilde?',   // menu topic
 *   })
 *
 * At render time the caller passes the active UI language (the same locale the
 * voice-over loader derives from `userLanguage`, so text + audio switch together)
 * and it selects the table; a missing entry falls back to the English source.
 * Voice-over needs no change — it already resolves `public/speech/<locale>/…`, so
 * German lines just live in `speech/de/`. This module stays free of Vue / user
 * state so the translation tooling can import it in a bare Node context.
 *
 * Run `pnpm dia:translate <locale>` to emit a ready-to-fill stub of every ID
 * (with the English text) so IDs never have to be copied by hand.
 */

/** The language the inline script text is authored in. */
export const SOURCE_LOCALE = 'en'

// The active UI locale, mirrored here (Vue-free) so a DYNAMIC label built inside
// a `get text()` (e.g. a mage's "learn the Nth circle (X LP)", the barracks
// fine amount) can localise ITSELF — a static translation table can't, it would
// freeze the live number/ordinal. DialogueBox pushes the UI language in; the
// tooling never sets it, so it defaults to the source locale (English).
let activeLocale = SOURCE_LOCALE
export const setDialogueLocale = (locale: string): void => { activeLocale = (locale || SOURCE_LOCALE).slice(0, 2).toLowerCase() }
/** The active 2-letter UI locale for dynamic in-label text. */
export const dialogueLocale = (): string => activeLocale

// locale (2-letter) → (stableId → translated text)
const tables = new Map<string, Record<string, string>>()

const norm = (locale: string): string => (locale || SOURCE_LOCALE).slice(0, 2).toLowerCase()

/** Register (or merge into) a locale's flat ID→text translation table. Calling it
 *  again for the same locale MERGES — so each `DIA_<NPC>.<locale>.ts` file can
 *  register just its own NPC's lines. */
export const registerDialogueTranslations = (locale: string, table: Record<string, string>): void => {
  const key = norm(locale)
  const existing = tables.get(key)
  tables.set(key, existing ? { ...existing, ...table } : { ...table })
}

/** Translated text for a stable ID in `locale`, or `undefined` when the locale is
 *  the source or the ID has no translation yet — callers then fall back to the
 *  inline English source. */
export const translateDialogText = (id: string, locale: string): string | undefined => {
  if (!id) return undefined
  const key = norm(locale)
  if (key === SOURCE_LOCALE) return undefined
  return tables.get(key)?.[id]
}

/** Which stable IDs already have a translation for a locale (used by tooling). */
export const translatedIds = (locale: string): Set<string> =>
  new Set(Object.keys(tables.get(norm(locale)) ?? {}))

/** Test helper — drop all registered translation tables. */
export const __resetDialogueTranslations = (): void => tables.clear()
