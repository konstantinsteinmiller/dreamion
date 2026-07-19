import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_PRINCESS — German translation (parallel script). English source:
 * `DIA_PRINCESS.ts`. German voice-over:
 * `public/speech/de/princess/<LINE_ID>.ogg`.
 *
 * Register note: the Princess addresses the commoner with a haughty,
 * mocking "du"; the hero answers with "Ihr" / "Hoheit".
 */

registerDialogueTranslations('de', {
  // ── menu topics ──
  DIA_PRINCESS_HELLO: 'Hoheit.',
  DIA_PRINCESS_ABOUT: 'Was tut eine Thronerbin den ganzen Tag?',
  DIA_PRINCESS_GAUNTLET: 'Dann prüft mich.',
  DIA_PRINCESS_GAUNTLET_1: 'Messt mich erneut, Hoheit.',
  DIA_PRINCESS_WARG_WAIT: 'Wegen der Warge …',
  DIA_PRINCESS_GAUNTLET_2: 'Acht Warge, Hoheit.',
  DIA_PRINCESS_GAUNTLET_3: 'Die Eiswölfe sind erledigt.',
  DIA_PRINCESS_SPAR: 'Bereit für den Übungskampf, Hoheit?',
  DIA_PRINCESS_EXIT: 'Deckung oben halten, Hoheit. (ENDE)',

  // ── greeting ──
  DIA_PRINCESS_HELLO_01: 'Sie lassen also inzwischen alles die Treppe herauf. Immerhin gehst du, als hätte man dich schon mal getroffen.',
  DIA_PRINCESS_HELLO_02: 'Hoheit. Man sagte mir, ich soll mich verbeugen.',
  DIA_PRINCESS_HELLO_03: 'Die Wache verbeugt sich. Darum ist sie Mobiliar. Mich interessiert nur, ob du KÄMPFEN kannst — sonst nichts.',

  // ── about the heir ──
  DIA_PRINCESS_ABOUT_01: 'Was tut eine Thronerbin den ganzen Tag hier oben?',
  DIA_PRINCESS_ABOUT_02: 'Warten. Also drille ich — Beinarbeit auf der Brüstung im Morgengrauen. Der Abgrund hält einen ehrlich.',
  DIA_PRINCESS_ABOUT_03: 'Eines Tages klettert etwas Großes aus diesem Verlies. Dann sollte die Krone besser noch wissen, wie man ein Schwert hält.',

  // ── the offer ──
  DIA_PRINCESS_GAUNTLET_01: 'Dann prüft mich.',
  DIA_PRINCESS_GAUNTLET_02: '(belustigt) Du? Nun — es wäre eine Abwechslung vom Mobiliar. Mein Spießrutenlauf: drei Sprossen, kein Verbeugen.',
  DIA_PRINCESS_GAUNTLET_03: 'Sprosse eins: Komm wieder, wenn du fünfundzwanzig wert bist. Stärke oder Geschick, ich bin nicht wählerisch — Theodor und Leoniras lehren in der Gilde.',
  DIA_PRINCESS_GAUNTLET_04: 'Die meisten geben bei Sprosse eins auf. Du siehst aus wie die meisten.',
  DIA_PRINCESS_GAUNTLET_YES: 'Ich nehm ihn an.',
  DIA_PRINCESS_GAUNTLET_NO: 'Ein andermal.',
  DIA_PRINCESS_GAUNTLET_ACCEPT: 'Ich nehm Euren Spießrutenlauf an.',
  DIA_PRINCESS_GAUNTLET_ACCEPT_REPLY: 'Wir werden sehen. Geh schwitzen — und komm nicht weicher zurück, als du gegangen bist.',
  DIA_PRINCESS_GAUNTLET_DECLINE: 'Ein andermal.',
  DIA_PRINCESS_GAUNTLET_DECLINE_REPLY: 'Hm. Das sagt die Wache auch. Kurz bevor sie sich verbeugt.',

  // ── stage 1 turn-in ──
  DIA_PRINCESS_GAUNTLET_1_01: 'Messt mich erneut.',
  DIA_PRINCESS_GAUNTLET_1_02: 'Stillgestanden. Griff … Stand … fünfundzwanzig und etwas. Der Herumtreiber kann also doch schwitzen.',
  DIA_PRINCESS_GAUNTLET_1_03: 'Sprosse zwei: Warge, im Bergdunkel dort unten. Acht, von deiner eigenen Hand — das Buch der Gilde bürgt dafür.',
  DIA_PRINCESS_GAUNTLET_1_04: 'Acht Warge. Gibt\'s was für Stil?',
  DIA_PRINCESS_GAUNTLET_1_05: 'Stil ist, hinterher beide Arme zu haben. Geh.',

  // ── stage 2 waiting ──
  DIA_PRINCESS_WARG_WAIT_01: 'Wegen der Warge …',
  DIA_PRINCESS_WARG_WAIT_02: 'Acht. Die Zahl war kein Vorschlag. Zurück ins Loch mit dir.',

  // ── stage 2 turn-in ──
  DIA_PRINCESS_GAUNTLET_2_01: 'Acht Warge. Zählt nach.',
  DIA_PRINCESS_GAUNTLET_2_02: 'Ich habe im Buch der Gilde gelesen, bevor du den Mund aufgemacht hast. Acht, sauber — nicht übel, für einen Bürgerlichen.',
  DIA_PRINCESS_GAUNTLET_2_03: 'Letzte Sprosse: die Frostöde. Eiswölfe — schneller als Warge, und sie jagen DICH zurück. Vier genügen.',
  DIA_PRINCESS_GAUNTLET_2_04: 'Wieder Wölfe. Ihr habt ein Thema.',
  DIA_PRINCESS_GAUNTLET_2_05: 'Wölfe respektieren nichts und prüfen alles. Zieh dich warm an.',

  // ── stage 3 turn-in ──
  DIA_PRINCESS_GAUNTLET_3_01: 'Vier Eiswölfe. Erledigt.',
  DIA_PRINCESS_GAUNTLET_3_02: '(widerwillig) Drei Sprossen, kein Verbeugen. Also gut — du bist kein Mobiliar. Das hören wenige von mir.',
  DIA_PRINCESS_GAUNTLET_3_03: 'Nimm das — mein Siegertrunk, gebraut für den, der den Spießrutenlauf besteht. Ich hatte erwartet, ihn selbst zu trinken.',
  DIA_PRINCESS_GAUNTLET_3_04: 'Dann trink ich ihn langsam.',
  DIA_PRINCESS_GAUNTLET_3_05: 'Trink ihn SCHNELL und werde stärker. Wenn du das nächste Mal die Treppe heraufkommst, kämpfen wir.',

  // ── epilogue ──
  DIA_PRINCESS_SPAR_01: 'Bereit für den Übungskampf?',
  DIA_PRINCESS_SPAR_02: 'Immer. Aber Mutter nennt es „schlechte Staatskunst“, den Champion der Krone aufzuspießen. Bald. Halt die Deckung oben.'
})
