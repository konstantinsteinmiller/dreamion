import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_VYLAN — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/vylan/<LINE_ID>.ogg`.
 * Der Eismagier: gletscherruhig; Drohungen in vollendeter Höflichkeit.
 * NICHT übersetzt: `DIA_VYLAN_CIRCLE_LEARN_01`/`_NOLP_01` (Ordinal + Preis
 * werden zur Laufzeit eingesetzt — eine statische Übersetzung zeigte falsche
 * Zahlen). Die Kreis-Zeilen tragen die LP-Kosten aus progression.ts
 * (5/10/10/15/20/25) — ändern die sich, hier nachziehen.
 */

registerDialogueTranslations('de', {
  DIA_VYLAN_RUNELEARN_01: 'So. Die Form des Zaubers sitzt jetzt in deinem Kopf … trag sie vorsichtig. Köpfe zerspringen.',
  DIA_VYLAN_RUNELEARN_02: 'Sie will einen Körper. Bring einen LEEREN Runenstein und die Reagenzien, die das Rezept nennt, und geh zum Runenschrein — das Messing-Orrerium in diesem Turm. Es bindet den Zauber in den Stein. Langsam. Alles, was etwas taugt, ist langsam.',
  DIA_VYLAN_RUNELEARN_03: 'Eine fertige Rune verbrennt nicht wie eine Schriftrolle. Sie wirkt für immer, gespeist aus deinem Mana … sofern dein Kreis den Zauber überhaupt erlaubt.',
  DIA_VYLAN_RUNELEARN_04: 'Das ist der ganze Weg. Geh ihn, so schnell oder langsam du willst. Das Eis hat länger gewartet als du.',

  DIA_VYLAN_HELLO_01: '(ruhig) Komm ruhig näher. Die Kälte in diesem Raum gehört mir … sie beißt nicht, wenn ich sie nicht darum bitte.',
  DIA_VYLAN_HELLO_02: 'Und bittest du sie oft darum?',
  DIA_VYLAN_HELLO_03: 'Nur wenn ein Besucher meine Zeit verschwendet. Ich bin Vylan. Ich hüte das Eis. Trag dein Anliegen vor … ganz in Ruhe, versteht sich.',

  DIA_VYLAN_TEACH_01: 'Welche Zauber kannst du mir beibringen?',
  DIA_VYLAN_TEACH_02: 'Das Handwerk der Eisrunen — den Pfeil, der sticht, und die Lanze, die nicht anhält. Der Winter, gehorsam gemacht.',
  DIA_VYLAN_TEACH_03: 'Es kostet Lernpunkte, versteht sich. Nichts gefriert umsonst … nicht einmal für dich.',

  DIA_VYLAN_CIRCLE_ASK_01: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_VYLAN_CIRCLE_ASK_C6_01: 'Über dem sechsten gibt es nichts. Nur die Stille … du wirst sie schätzen lernen, mit der Zeit.',
  DIA_VYLAN_CIRCLE_ASK_C0_02: 'Bereit? Du bist ja nicht einmal KALT. Der erste Kreis verlangt 5 Lernpunkte — und erheblich mehr Geduld, als du mir bisher gezeigt hast.',
  DIA_VYLAN_CIRCLE_ASK_C1_02: 'Der zweite Kreis. 10 Lernpunkte … und die Bereitschaft, stillzustehen, während der Frost über dich befindet. Ich bezweifle, dass du stillstehen kannst.',
  DIA_VYLAN_CIRCLE_ASK_C2_02: 'Der dritte. 10 Lernpunkte. Du zappelst wenigstens nicht mehr. Das ist nicht nichts.',
  DIA_VYLAN_CIRCLE_ASK_C3_02: 'Der vierte Kreis — 15 Lernpunkte. Du wartest besser als früher. Das Eis hat es bemerkt … ich auch.',
  DIA_VYLAN_CIRCLE_ASK_C4_02: 'Der fünfte. 20 Lernpunkte. Wenige steigen so hoch, ohne zu zerspringen. Du bist nicht zersprungen. Ich bin … milde beeindruckt.',
  DIA_VYLAN_CIRCLE_ASK_C5_02: 'Der sechste und letzte. 25 Lernpunkte. Dahinter liegt nichts als die Stille, und du hast dir das Recht verdient anzuklopfen. Höflich.',

  DIA_VYLAN_CIRCLE_LEARN_OK_01: 'So. Spürst du, wie still es jetzt in dir ist … diese Stille IST der Kreis. Vergeude sie nicht.'
})
