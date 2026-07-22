import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_SMITH — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/smith/<LINE_ID>.ogg`.
 * Gorlan: halbtaub vom Hammer, ohne Geduld für weiche Hände — aber wer gutes
 * Erz auf die Bank legt, kriegt ein Nicken. (Die dynamischen Bezahl-Wahlen
 * `DIA_SMITH_PAYME_<itemId>` bleiben englisch — ihre Ids sind zur Laufzeit.)
 */

registerDialogueTranslations('de', {
  DIA_SMITH_HELLO_01: '(über den Lärm des Hammers) Sprich lauter und bleib den Funken vom Leib. Was willst du?',
  DIA_SMITH_HELLO_02: 'Du bist der Schmied?',
  DIA_SMITH_HELLO_03: 'Gorlan. Ich nehme Eisen und gebe Schneiden zurück. Kauf eine, oder lass mich an mein Feuer — so oder so, mach schnell.',

  DIA_SMITH_TRADE_01: 'Zeig mir deine Waren.',
  DIA_SMITH_TRADE_02: 'Klingen, und hin und wieder ein Werkzeug. Ehrlicher Stahl, ehrlicher Preis — ich feilsche nicht, und ich betrüge nicht. Sieh dich um.',

  // the thirteen weapon patterns (menu label + the teach answer)
  DIA_SMITH_TEACH: 'Lehre mich das Waffenschmieden. (Lernen)',
  DIA_SMITH_TEACH_01: 'Lehre mich das Waffenschmieden.',
  DIA_SMITH_TEACH_02: 'Hm. Meine MUSTER. Dreizehn Stück — fünf Schwerter, fünf für die Axt-und-Hammer-Leute, drei Lanzen. Jedes kostet dich Lernen, und das feinste jeder Reihe behalte ich meinem eigenen Lehrling vor.',
  DIA_SMITH_TEACH_03: 'Die Arbeit sind vier ehrliche Schritte, wie immer: drei Erz zu einem Barren, an der ESSE. Barren zur Klinge, auf dem AMBOSS. Das glühende Stück in den TROG — Stahl, der nicht abgeschreckt ist, ist ein krummer Nagel, der auf seinen Tag wartet.',
  DIA_SMITH_TEACH_04: 'Dann setzt der Stein die Schneide — und DANN ist es eine Waffe. Lass einen Schritt aus, und ich hör davon von dem, der dich begräbt. Also — welches Muster?',

  // the two gathering talents (miner's / woodsman's eye)
  DIA_SMITH_TEACH_CRAFT: 'Lehre mich, Erz und Holz zu bearbeiten. (Lernen)',
  DIA_SMITH_CRAFT_01: 'Lehre mich, Erz und Holz zu bearbeiten.',
  DIA_SMITH_CRAFT_02: 'Hm. Du schwingst die Spitzhacke wie einer, der einen Teppich ausklopft — viel Schweiß, halbes Erz. (schroff) Da steckt HANDWERK drin. Lies die Ader, schlag dorthin, wo der Fels brechen WILL. Beim Stamm nicht anders.',
  DIA_SMITH_CRAFT_03: 'Zwei Dinge kann ich dir hinter die Augen setzen — das eines Bergmanns und das eines Holzfällers. Lern eins davon, und du trägst die doppelte Fuhre vom selben Schweiß heim. Kostet dich Lernen, wohlgemerkt. Nichts, was zu wissen sich lohnt, gibt es umsonst.',
  DIA_LEARN_MINING_01: 'Jetzt hast du das Auge dafür. Hämmer nicht auf die STIRN des Felsens — such den Riss, den der Berg schon selbst gesetzt hat, und schlag DA hinein. Das Erz fällt dir in die Hand statt Staub ins Auge.',
  DIA_LEARN_MINING_02: 'Doppelt so viel Metall aus jeder Ader jetzt. Also arbeite eine Ader sauber leer, bevor du weiterziehst — eine geduldige Hacke leert die Wand, eine gierige lässt die Hälfte für den nächsten Narren stehen.',
  DIA_LEARN_TREECUTTING_01: 'Holz ist dasselbe Handwerk wie Erz, nur weicher. Schlag die KERBE tief auf die Seite, zu der er sich neigt, dann lass das eigene Gewicht des Baumes ihn fällen. Drisch auf die Rinde ein wie ein Städter, und du verschwendest den halben Stamm in Splittern.',
  DIA_LEARN_TREECUTTING_02: 'Richtig gemacht, doppelt so viel Holz aus jedem Stamm. Falsch gemacht — ein zerschlagenes Schienbein und eine stumpfe Axt, und du hast mich noch dafür bezahlt.',

  DIA_SMITH_PROVE_01: 'Ich suche Arbeit.',
  DIA_SMITH_PROVE_02: '(schnaubt) Arbeit. Jeder mit leeren Taschen SUCHT Arbeit. Die wenigsten sind das Feuer wert.',
  DIA_SMITH_PROVE_03: 'Pass auf. Ein Schmied ist nur so gut wie sein Eisen, und meins wird öfter knapp, als mir lieb ist.',
  DIA_SMITH_PROVE_04: 'Steig runter in die Tiefe und bring mir SECHS gute Brocken Eisenerz. Dann weiß ich, dass deine Hände ehrliches Metall finden. Danach reden wir.',
  DIA_SMITH_PROVE_ACCEPT: 'Ich bring dir das Erz.',
  DIA_SMITH_PROVE_ACCEPT_REPLY: "Dann hör auf zu reden und fang an zu graben. Sechs. Und ich kenne Eisen von Rost — also versuch's gar nicht erst.",
  DIA_SMITH_PROVE_DECLINE: 'Später.',
  DIA_SMITH_PROVE_DECLINE_REPLY: 'Hm. Die Esse bleibt, wo sie ist. Das Eisen, das ich brauche, auch. Wie du willst.',

  DIA_SMITH_PROVE_WAIT_01: 'Wegen des Eisens …',
  DIA_SMITH_PROVE_WAIT_02: 'Sechs gute Erze, hab ich gesagt. Komm wieder, wenn dein Rucksack schwer ist — nicht dein Mundwerk.',

  DIA_SMITH_PROVE_DONE_01: 'Sechs Eisenerz, frisch aus der Tiefe. Hier.',
  DIA_SMITH_PROVE_DONE_02: '(wiegt einen Brocken, prüft das Korn mit dem Daumen) … Gutes Eisen. Keine Fäule drin. Du hast nicht einfach den erstbesten Stein umgetreten.',
  DIA_SMITH_PROVE_DONE_03: 'Na schön. Du hast das Wort eines Schmieds — Gorlan bürgt für dich. Das zählt was in dieser Stadt, was immer du damit anstellst.',

  DIA_SMITH_PAYME_01: 'Ich habe eine Waffe geschmiedet. Ich will meinen Lohn.',
  DIA_SMITH_PAYME_EMPTY: '(wirft einen Blick auf deine leeren Hände) Geschmiedet — WOMIT? Komm wieder, wenn du Stahl vorzuweisen hast und kein Geschwätz. Dann zahle ich.',
  DIA_SMITH_PAYME_02: 'Dann zeig her. Ist die Arbeit ehrlich, ist es das Gold auch. Welche?',
  DIA_SMITH_PAYME_PAID: '(dreht sie einmal im Licht) Saubere Arbeit — glatte Schneide, kein Schlagen. Hier ist dein Lohn. Bleib dran.',

  DIA_SMITH_TRADE_TALK_01: 'Wie entsteht ein Schwert?',
  DIA_SMITH_TRADE_TALK_02: 'Von Grund auf. Erz in die Esse, zu Stahl verhütten. Erhitzen, auf dem Amboss zur Klinge hämmern, dann die Schneide am Stein schleifen.',
  DIA_SMITH_TRADE_TALK_03: 'Vier ehrliche Schritte, keine Abkürzungen. Lass einen aus, und du trägst ein Stück Schrott, das dich umbringt. Mach es richtig, und es hält dich am Leben.'
})
