import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_FONTRADIS — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/fontradis/<LINE_ID>.ogg`.
 * Der Heiler: müde, trocken, herzlich auf die G2-Art — Vatras-Register.
 * Dynamische Zeilen (`CIRCLE_LEARN_01`/`_NOLP_01`) bleiben unübersetzt;
 * Kreiskosten 5/10/10/15/20/25.
 */

registerDialogueTranslations('de', {
  DIA_FONTRADIS_RUNELEARN_01: 'Das Rezept sitzt also in deinem Kopf. Das war die leichte Hälfte. Bleib noch einen Moment sitzen, dann gebe ich dir die andere.',
  DIA_FONTRADIS_RUNELEARN_02: 'Du brauchst einen LEEREN Runenstein und die Reagenzien, die das Rezept nennt. Trag beides zum Runenschrein — dem Messing-Orrerium in diesem Turm. Es bindet den Zauber in den Stein, und es arbeitet sauber — mehr, als ich von den meisten meiner Patienten behaupten kann.',
  DIA_FONTRADIS_RUNELEARN_03: 'Eine fertige Rune gehört dir fürs Leben. Sie wirkt für immer, gespeist aus deinem Mana — so weit dein Kreis reicht, und keinen Finger weiter.',
  DIA_FONTRADIS_RUNELEARN_04: 'Das ist das Ganze. Geh, mach deine Rune. Und versuch, die Heilung seltener zu brauchen, als ich befürchte.',

  DIA_FONTRADIS_HELLO_01: '(seufzt) Nichts gebrochen, nichts blutet. Dann bist du das Seltenste, was diese Woche hier hereingekommen ist.',
  DIA_FONTRADIS_HELLO_02: 'Du klingst enttäuscht.',
  DIA_FONTRADIS_HELLO_03: 'Erleichtert. Ich bin Fontradis — ich flicke, was die Stadt zerbricht, und die Stadt ist fleißig. Sag dein Sprüchlein; der nächste gespaltene Schädel ist euch Leuten nie weit hinterher.',

  DIA_FONTRADIS_TEACH_01: 'Welche Zauber kannst du mir beibringen?',
  DIA_FONTRADIS_TEACH_02: 'Die Heilrunen — die leichte Berührung, die einen Schnitt schließt, und die wahre Heilung, die einen Mann von der Kante zurückholt. Lern sie, und du ersparst mir Arbeit.',
  DIA_FONTRADIS_TEACH_03: 'Es kostet Lernpunkte. Ja, auch Barmherzigkeit hat ihren Preis — ich habe vor Jahren aufgehört, mich dafür zu entschuldigen.',

  DIA_FONTRADIS_CIRCLE_ASK_01: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_FONTRADIS_CIRCLE_ASK_C6_01: 'Über dem sechsten gibt es nichts. Was dich dann noch plagt, heilt kein Kreis mehr. Glaub einem alten Heiler.',
  DIA_FONTRADIS_CIRCLE_ASK_C0_02: 'Bereit? Du hältst dich ja selbst kaum in einem Stück, und willst mit Magie anfangen. Der erste Kreis kostet 5 Lernpunkte. Verdien sie dir erst.',
  DIA_FONTRADIS_CIRCLE_ASK_C1_02: 'Der zweite Kreis — 10 Lernpunkte. Du hast den ersten überlebt, womit du der Hälfte meiner Patienten voraus bist. Schwaches Lob, ich weiß.',
  DIA_FONTRADIS_CIRCLE_ASK_C2_02: 'Der dritte. 10 Lernpunkte. Deine Hände sind ruhiger geworden. Ich achte auf Hände; das bringt der Beruf mit sich.',
  DIA_FONTRADIS_CIRCLE_ASK_C3_02: 'Der vierte Kreis — 15 Lernpunkte. Du bist bisher jedes Mal auf eigenen Füßen hier hereingekommen. Nach meiner Erfahrung ist das echtes Talent.',
  DIA_FONTRADIS_CIRCLE_ASK_C4_02: 'Der fünfte. 20 Lernpunkte. Ich flicke viele Helden zusammen. Nur wenige kommen so weit, und noch weniger verdienen es. Du vielleicht.',
  DIA_FONTRADIS_CIRCLE_ASK_C5_02: 'Der sechste — der letzte, 25 Lernpunkte. Danach habe ich dir nichts mehr beizubringen, und ehrlich gesagt … das wird eine stille Art von Stolz sein.',

  DIA_FONTRADIS_CIRCLE_LEARN_OK_01: 'So. Fertig. Nutz es ab und zu, um Wunden zu schließen, nicht nur, um welche zu schlagen — tu einem alten Mann den Gefallen.'
})
