import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_TOWN_GUARD — German translation (parallel script).
 *
 * English source + logic live in `DIA_TOWN_GUARD.ts`; here we only map each
 * stable ID → German text. German voice-over drops into
 * `public/speech/de/town-guard/<LINE_ID>.ogg` and plays when the language is
 * German. The tone follows the g2-speech-model (§2): a curt, mistrustful watch
 * — mein Junge, deinesgleichen, blunt imperatives, weary about the town.
 */

registerDialogueTranslations('de', {
  // ── menu topics (the choice labels) ──
  DIA_TOWN_GUARD_MONEY: 'Wie komme ich an Geld?',
  DIA_TOWN_GUARD_WORK: 'Wo finde ich Arbeit?',
  DIA_TOWN_GUARD_NEWS: 'Gibt\'s was Neues in der Stadt?',
  DIA_TOWN_GUARD_EXIT: 'Nichts. (ENDE)',

  // ── 1. money ──
  DIA_TOWN_GUARD_MONEY_01: 'Wie komme ich hier an Geld?',
  DIA_TOWN_GUARD_MONEY_02: '(schroff) Genau wie jeder andere, mein Junge — du ARBEITEST dafür. Keiner in dieser Stadt drückt einem Fremden Gold in die Hand, bloß weil er ein hübsches Gesicht hat.',
  DIA_TOWN_GUARD_MONEY_03: 'Erschlag was, das erschlagen gehört, und bring das Fell oder die Hörner zurück — das bringt was ein. Oder nimm jemandem ehrliche Arbeit ab. Das Gold kommt nicht zu DIR gelaufen.',

  // ── 2. work ──
  DIA_TOWN_GUARD_WORK_01: 'Wo finde ich Arbeit?',
  DIA_TOWN_GUARD_WORK_02: 'Bei der Abenteurergilde. Da geht deinesgleichen hin — die verteilen Kopfgelder an jeden, der verzweifelt genug ist, sie anzunehmen. Fang da an.',
  DIA_TOWN_GUARD_WORK_03: 'Ansonsten frag die Handwerker. Schmied Gorlan braucht immer einen Rücken, der nicht seiner ist, und er ist nicht der Einzige. Mach dich nützlich, dann merken sie sich das. Oder eben nicht.',

  // ── 3. news — the four bored answers ──
  DIA_TOWN_GUARD_NEWS_01: 'Gibt\'s was Neues in der Stadt?',
  DIA_TOWN_GUARD_NEWS_DUNGEON: 'Unter der Stadt ist ein Verlies. Reinkommst du durch das blaue Portal — das findest du schon selbst, da hab ich keine Zweifel. Aber neu ist das nun wirklich nicht, oder?',
  DIA_TOWN_GUARD_NEWS_TAXES: '(schnaubt) Neues? Dieselben Mauern, dieselbe Wache, dieselben Steuern. Wenn hier mal was NEUES passiert, hab ich\'s bestimmt verschlafen.',
  DIA_TOWN_GUARD_NEWS_CART: 'Nichts, was deinesgleichen anginge. Ein Karren hat auf dem Markt ein Rad verloren und den Fisch aufgehalten. Das war die Aufregung des Tages, mein Junge.',
  DIA_TOWN_GUARD_NEWS_GOSSIP: 'Seh ich aus, als würd ich mit Klatsch handeln? Frag die Fischweiber am Hafen — Reden ist deren Geschäft. Ich bewache das Tor.'
})
