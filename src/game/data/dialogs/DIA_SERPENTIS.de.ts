import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_SERPENTIS — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/serpentis/<LINE_ID>.ogg`.
 * Der Feuermagier: kurze Sätze, offene Drohungen. Dynamische Zeilen
 * (`CIRCLE_LEARN_01`/`_NOLP_01`) bleiben unübersetzt; Kreiskosten 5/10/10/15/20/25.
 */

registerDialogueTranslations('de', {
  DIA_SERPENTIS_RUNELEARN_01: 'Das Rezept ist in deinem Kopf. Gut. Jetzt hör dir den Rest an. EINMAL.',
  DIA_SERPENTIS_RUNELEARN_02: 'Ein leerer Runenstein. Die Reagenzien, die es nennt. Bring beides zum Runenschrein — das Messing-Orrerium in diesem Turm. Es bindet das Feuer in den Stein. Du siehst zu. Du fasst nichts an, was du nicht verstehst.',
  DIA_SERPENTIS_RUNELEARN_03: 'Eine fertige Rune ist keine Schriftrolle. Sie verbrennt nicht. Sie wirkt für immer — aus DEINEM Mana, und nur innerhalb deines Kreises. Kein Kreis, kein Feuer.',
  DIA_SERPENTIS_RUNELEARN_04: 'Das ist der Weg. Geh ihn, oder geh mir aus dem Licht.',

  DIA_SERPENTIS_HELLO_01: 'Halt. Da. Noch ein Schritt, und du lernst, wie sich eine Kerze fühlt.',
  DIA_SERPENTIS_HELLO_02: 'Man sagte mir, hier haust ein Feuermagier.',
  DIA_SERPENTIS_HELLO_03: 'Serpentis. Das Feuer gehört mir. Du bist Rauch — Lärm ohne Hitze. Sprich schnell, oder verbrenn langsam.',

  DIA_SERPENTIS_TEACH_01: 'Welche Zauber kannst du mir beibringen?',
  DIA_SERPENTIS_TEACH_02: 'Die Feuerrunen. Den Pfeil. Den Feuerball. Den Sturm, wenn du so lange lebst.',
  DIA_SERPENTIS_TEACH_03: 'Lernpunkte. Zahl, oder geh. Das Feuer feilscht nicht.',

  DIA_SERPENTIS_CIRCLE_ASK_01: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_SERPENTIS_CIRCLE_ASK_C6_01: 'Über dem sechsten gibt es nichts. Du stehst oben auf dem Scheiterhaufen. Sieh zu, dass du nicht runterfällst.',
  DIA_SERPENTIS_CIRCLE_ASK_C0_02: 'Bereit? Du bist ZUNDER. Der erste Kreis kostet 5 Lernpunkte. Bring sie, oder hör auf zu fragen.',
  DIA_SERPENTIS_CIRCLE_ASK_C1_02: 'Der zweite. 10 Lernpunkte. Du bist bei der ersten Prüfung nicht verbrannt. Glück. Beweis mir das Gegenteil.',
  DIA_SERPENTIS_CIRCLE_ASK_C2_02: 'Der dritte. 10 Lernpunkte. Du hältst eine Flamme, ohne zu winseln. Gerade so.',
  DIA_SERPENTIS_CIRCLE_ASK_C3_02: 'Der vierte. 15 Lernpunkte. Das Feuer antwortet dir jetzt. Es achtet dich nicht. Ich auch nicht. Noch nicht.',
  DIA_SERPENTIS_CIRCLE_ASK_C4_02: 'Der fünfte. 20 Lernpunkte. Die meisten, die so weit kommen, sind Asche. Du nicht. Vermerkt.',
  DIA_SERPENTIS_CIRCLE_ASK_C5_02: 'Der sechste. Der letzte. 25 Lernpunkte. Wenige verdienen das Recht, in dieser Hitze zu stehen. Du schon. Sag nichts — du verdirbst es sonst.',

  DIA_SERPENTIS_CIRCLE_LEARN_OK_01: 'Erledigt. Es ist jetzt in dir. Nähr es, oder es nährt sich an dir.'
})
