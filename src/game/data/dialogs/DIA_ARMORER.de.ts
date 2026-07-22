import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_ARMORER — hand-authored German for the ARMOURER-JOB lines (the nine
 * armour patterns). Everything older rides the machine fallback in
 * auto-de.generated; entries here override it per id. Voice-over drops into
 * `public/speech/de/armorer/<LINE_ID>.ogg`.
 */

registerDialogueTranslations('de', {
  // menu topic
  DIA_ARMORER_PATTERNS: 'Erzähl mir von deinen Mustern.',

  // the rewritten teach close (the old talent line was replaced by patterns)
  DIA_ARMORER_TEACH_04: 'Und wenn deine Hände aufhören zu zittern — meine MUSTER. Neun Stück, von Leder bis Platte, jedes kostet dich Lernen. Die letzten drei zeig ich niemandem außer meinem eigenen Lehrling. Also. Was soll\'s sein?',

  // the nine patterns
  DIA_ARMORER_PATTERNS_01: 'Diese Muster von dir — was hab ich da vor mir?',
  DIA_ARMORER_PATTERNS_02: 'Drei Reihen, drei Stücke je. Leder zuerst — leicht, mittel, gehärtet. So weit kommt jeder Narr mit einem Gestell und etwas Geduld.',
  DIA_ARMORER_PATTERNS_03: 'Dann die Abenteurerstücke: gehärtete Haut, auf einen Stahlrahmen genietet. Du wirst Stahl schmelzen oder ihn Gorlan abkaufen — und Fell und Klaue von Dingen schneiden, die was dagegen haben.',
  DIA_ARMORER_PATTERNS_04: '(klopft an den Türpfosten) Die letzten drei sind Meisterstücke, und die bleiben in diesem Haus — nur für den Lehrling. Eine Robe, die Zauberfeuer abschüttelt. Ein Jägerleder, das kein Pfeil mag. Und eine Ritterplatte.',
  DIA_ARMORER_PATTERNS_05: 'Die Platte will SCHUPPEN, Junge. Und Schuppen wachsen auf nichts Freundlichem.',
  DIA_ARMORER_PATTERNS_06: 'Und wo mach ich die Arbeit?',
  DIA_ARMORER_PATTERNS_07: 'Die Esse — meine vor der Tür oder Gorlans, mir gleich. Feuer setzt die Nieten. Das Gestell gerbt, die Esse baut. Merk dir die Reihenfolge, und du blamierst uns beide nicht.'
})
