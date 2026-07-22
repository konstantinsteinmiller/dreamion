import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_ZYRON — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/zyron/<LINE_ID>.ogg`.
 * Der Blitzmagier: fahrig, nachtaktiv, ständig unterbrochen von sich selbst.
 * Dynamische Zeilen (`CIRCLE_LEARN_01`/`_NOLP_01`) bleiben unübersetzt;
 * Kreiskosten 5/10/10/15/20/25.
 */

registerDialogueTranslations('de', {
  DIA_ZYRON_RUNELEARN_01: 'Du hast es — das Rezept, in deinem Kopf, wo es herumklappert mit — egal. Hör zu, dieser Teil ist wichtig.',
  DIA_ZYRON_RUNELEARN_02: 'Ein LEERER Runenstein. Die Reagenzien, die das Rezept nennt. Bring beides zum Runenschrein — das Messing-Orrerium, dieser Turm, nicht zu verfehlen, es summt. Es bindet den Zauber in den Stein.',
  DIA_ZYRON_RUNELEARN_03: 'Und dann — das ist der gute Teil — die Rune versiegt nie. Sie wirkt für immer, aus deinem Mana, schnell wie ein Gedanke. Wenn dein Kreis den Zauber erlaubt. Wenn nicht, ist es ein hübscher Stein.',
  DIA_ZYRON_RUNELEARN_04: 'Stein, Reagenzien, Schrein. Geh. Die Nacht ist kurz — na gut, ist sie nicht, aber GEH.',

  DIA_ZYRON_HELLO_01: 'Still — nein, zu spät, du hast es schon verdorben. Weißt du, wie lange ich auf diese Sturmfront gewartet habe? Natürlich weißt du das nicht.',
  DIA_ZYRON_HELLO_02: 'Ich bin doch gerade erst reingekommen.',
  DIA_ZYRON_HELLO_03: 'Und der Himmel hat es gemerkt. Zyron. Blitze. Ich schlafe bei Tag und arbeite, wenn ehrliche Narren schnarchen — was immer du willst, will es SCHNELL.',

  DIA_ZYRON_TEACH_01: 'Welche Zauber kannst du mir beibringen?',
  DIA_ZYRON_TEACH_02: 'Die Blitzrunen — den Schlag, der sticht, und den Donnerkeil, der — du wirst schon sehen, was der Donnerkeil tut. Jeder sieht es. Kurz.',
  DIA_ZYRON_TEACH_03: 'Lernpunkte, im Voraus. Der Blitz wartet nicht, und ich auch nicht.',

  DIA_ZYRON_CIRCLE_ASK_01: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_ZYRON_CIRCLE_ASK_C6_01: 'Über dem sechsten gibt es nichts — glaub mir, ich habe im Gewitter auf dem Dach gestanden und NACHGESEHEN. Du bist fertig mit Klettern.',
  DIA_ZYRON_CIRCLE_ASK_C0_02: 'Bereit? Du könntest keinen Funken mit einem Eimer fangen. Der erste Kreis: 5 Lernpunkte. Besorg sie — heute Nacht, morgen, mir gleich, aber besorg sie.',
  DIA_ZYRON_CIRCLE_ASK_C1_02: 'Der zweite: 10 Lernpunkte. Du hast den ersten überlebt, was — gut, das hat mich überrascht. Leicht.',
  DIA_ZYRON_CIRCLE_ASK_C2_02: 'Der dritte: 10 Lernpunkte. Du bist schneller als früher. Immer noch langsamer als der Himmel. Jeder ist langsamer als der Himmel.',
  DIA_ZYRON_CIRCLE_ASK_C3_02: 'Der vierte: 15 Lernpunkte. Für dich würde es sich fast lohnen aufzuwachen. Fast.',
  DIA_ZYRON_CIRCLE_ASK_C4_02: 'Der fünfte: 20 Lernpunkte. Ich habe letzte Nacht einem Sturm zugesehen, wie er über den Grat lief, und dachte — nun, ich dachte an dich. Nimm das, wie du willst.',
  DIA_ZYRON_CIRCLE_ASK_C5_02: 'Der sechste. Der letzte — 25 Lernpunkte. Danach gibt es nur noch den Sturm selbst, und der Sturm nimmt keine Schüler. Er nimmt ja kaum MICH.',

  DIA_ZYRON_CIRCLE_LEARN_OK_01: 'Da — spürst du es? Dieses Prickeln hinter den Augen. Das ist der Kreis, der sich setzt. Nicht dran kratzen.'
})
