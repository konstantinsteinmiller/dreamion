import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_AETHERIS — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/aetheris/<LINE_ID>.ogg`.
 * Der Beschwörer: spricht mit Dingen, die nicht da sind — oder doch.
 * Dynamische Zeilen (`CIRCLE_LEARN_01`/`_NOLP_01`) bleiben unübersetzt;
 * Kreiskosten 5/10/10/15/20/25.
 */

registerDialogueTranslations('de', {
  DIA_AETHERIS_RUNELEARN_01: 'Das Rezept ruht jetzt in deinem Kopf. Etwas auf der anderen Seite hat es dir bereits über die Schulter gelesen. Kümmere dich nicht darum.',
  DIA_AETHERIS_RUNELEARN_02: 'Der Ruf braucht eine Tür. Bring einen LEEREN Runenstein und die Reagenzien, die das Rezept nennt, zum Runenschrein — dem Messing-Orrerium in diesem Turm. Es dreht sich, wie die Sphären sich drehen, und bindet den Zauber in den Stein.',
  DIA_AETHERIS_RUNELEARN_03: 'Eine fertige Rune ist eine Tür, die nie mehr schließt. Sie wirkt für immer, gespeist aus deinem Mana — und der Schleier öffnet sich nur so weit, wie dein Kreis erlaubt. Keinen Finger weiter. Sei dankbar dafür.',
  DIA_AETHERIS_RUNELEARN_04: 'Geh denn. Du wirst erwartet. Ich habe nicht gesagt, von wem.',

  DIA_AETHERIS_HELLO_01: '(sieht dich nicht an) Leise. Es zählt gerade. Es verzählt sich immer, wenn die Lebenden hereinplatzen.',
  DIA_AETHERIS_HELLO_02: 'Da ist doch gar nichts.',
  DIA_AETHERIS_HELLO_03: 'Wie beruhigend für dich. Ich bin Aetheris. Ich rufe Dinge über den Schleier, und sie kommen. Sag, was du willst — wir hören beide zu.',

  DIA_AETHERIS_TEACH_01: 'Welche Zauber kannst du mir beibringen?',
  DIA_AETHERIS_TEACH_02: 'Die Beschwörungsrunen. Einen Wolf, für den Anfang — von seinen Wölfen trennt sich das Jenseits leicht. Und einen Golem aus Eis, von dem trennt es sich weniger leicht.',
  DIA_AETHERIS_TEACH_03: 'Der Preis sind Lernpunkte. Jeder Ruf hat seinen Preis. Deiner ist bloß der kleinste in diesem Raum.',

  DIA_AETHERIS_CIRCLE_ASK_01: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_AETHERIS_CIRCLE_ASK_C6_01: 'Über dem sechsten gibt es nichts. Dahinter liegt nur der Schleier selbst, und den Schleier lernt man nicht. Man wird von ihm GELERNT.',
  DIA_AETHERIS_CIRCLE_ASK_C0_02: 'Bereit? Der Schleier kennt deinen Namen noch nicht. Der erste Kreis verlangt 5 Lernpunkte. Ein kleiner Zoll, für eine so große Tür.',
  DIA_AETHERIS_CIRCLE_ASK_C1_02: 'Der zweite Kreis. 10 Lernpunkte. Die andere Seite hat begonnen, dich zu bemerken — so, wie man eine Motte bemerkt. Fühl dich nicht geschmeichelt.',
  DIA_AETHERIS_CIRCLE_ASK_C2_02: 'Der dritte. 10 Lernpunkte. Du wirfst drüben einen längeren Schatten als früher. Er steht dir besser als der hiesige.',
  DIA_AETHERIS_CIRCLE_ASK_C3_02: 'Der vierte Kreis — 15 Lernpunkte. Die Dinge jenseits des Schleiers sprechen jetzt über dich, leise. Manches davon ist sogar freundlich.',
  DIA_AETHERIS_CIRCLE_ASK_C4_02: 'Der fünfte. 20 Lernpunkte. Wenn du einen Raum betrittst, weichen die Ungesehenen zur Seite. Das ist mehr Achtung, als die meisten Lebenden je verdienen.',
  DIA_AETHERIS_CIRCLE_ASK_C5_02: 'Der sechste, der letzte — 25 Lernpunkte. Steh auf dieser Höhe, und der Schleier ist dünn wie ein Atemzug. Du bist weit gekommen. Das finden wir beide.',

  DIA_AETHERIS_CIRCLE_LEARN_OK_01: 'Es ist vollbracht. Irgendwo auf der anderen Seite wurde eben ein Riegel für dich zurückgeschoben. Denk besser nicht darüber nach, was ihn vorgeschoben hat.'
})
