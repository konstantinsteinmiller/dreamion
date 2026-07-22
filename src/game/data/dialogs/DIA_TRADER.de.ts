import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_TRADER (Bartok) — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/merchant-trader/<LINE_ID>.ogg`.
 * Händler der G2-Schule: kein Willkommen, der Tresen IST die Beziehung.
 */

registerDialogueTranslations('de', {
  DIA_TRADER_HELLO_01: '(sieht nicht auf) Vorsicht mit den Kisten. Was willst du?',
  DIA_TRADER_HELLO_02: 'Du bist Bartok, der Händler?',
  DIA_TRADER_HELLO_03: 'Der Einzige auf diesem Markt, der den Namen verdient. Proviant, Dietriche, Fackeln, Pfeile, Karten der Tiefe — wenn es sich bewegt und sich verkauft, hab ich es. Erst das Geld, dann das Reden.',

  DIA_TRADER_TRADE_01: 'Zeig mir deine Waren.',
  DIA_TRADER_TRADE_02: 'Alles offen ausgelegt. Spar dir das Feilscher-Gesicht, Junge — der Preis ist der Preis. Lass dir Zeit, aber hauch mir nicht auf die Karten.',

  DIA_TRADER_PROVE_01: 'Es heißt, du nimmst Lehrlinge.',
  DIA_TRADER_PROVE_02: '(schnaubt) So, heißt es das. Der halbe Markt würde sich Händler nennen, wenn man ihn ließe. Verkaufen ist der leichte Teil — einen Preis rausschreien kann jeder Narr.',
  DIA_TRADER_PROVE_03: 'Ein Händler macht aus Gold MEHR Gold. Das ist die ganze Kunst. Also, hier ist deine Prüfung: Bring mir 250 Goldstücke, die du mit deinen eigenen zwei Händen verdient hast.',
  DIA_TRADER_PROVE_04: 'Ich soll dir einfach 250 Gold in die Hand drücken?',
  DIA_TRADER_PROVE_05: 'Ich will es in deiner Hand SEHEN und wissen, dass du es gemacht hast — nicht erbettelt, nicht aus einer Leichentasche geklaubt. Schaff das, und du kriegst es sofort zurück, mit einem Aufschlag obendrauf. Um das Gold ging es nie.',
  DIA_TRADER_PROVE_ACCEPT: 'Na schön. Ich verdien es mir.',
  DIA_TRADER_PROVE_ACCEPT_REPLY: 'Dann geh und verdien es. Und komm nicht zu leicht zurück — ich zähle schnell.',
  DIA_TRADER_PROVE_DECLINE: 'Ich hab Besseres vor mit meinem Gold.',
  DIA_TRADER_PROVE_DECLINE_REPLY: '(zuckt die Schultern) Dann hast du dir deine Frage selbst beantwortet. Zieh weiter.',

  DIA_TRADER_PROVE_WAIT_01: 'Wegen der 250 Goldstücke …',
  DIA_TRADER_PROVE_WAIT_02: 'Zeig mir zweihundertfünfzig, auf einmal, oder verschwende meinen Atem nicht. Verkauf was. Jag was. DAS ist die Lektion.',

  DIA_TRADER_PROVE_DONE_01: 'Zähl nach. 250 Gold, verdient.',
  DIA_TRADER_PROVE_DONE_02: '(zählt, schnell) … zweivierzig, zweifünfzig. Volles Gewicht, keine beschnittene Münze. Und du hast nicht gezuckt, als du es hergegeben hast — das ist der Teil, den die meisten nie schaffen.',
  DIA_TRADER_PROVE_DONE_03: 'Hier — deins zurück, und fünfzig obendrauf für die Lektion. Du hast Händlernerven, Junge. Ich werde für dich sprechen, wenn es so weit ist.',
  DIA_TRADER_PROVE_DONE_04: 'Das war alles?',
  DIA_TRADER_PROVE_DONE_05: 'Das ist ALLES — und du wirst ein Leben brauchen, es zu lernen. Jetzt hör auf zu grinsen und lass mich arbeiten.'
})
