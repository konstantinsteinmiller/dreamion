import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_GUILDMASTER — German translation (parallel script).
 *
 * The ENGLISH source lives in `DIA_GUILDMASTER.ts` (inline text + logic). Here we
 * only map each stable ID → German text — no `run`/`condition`/`choice` logic is
 * duplicated. Keys are the same IDs used in the English script:
 *   • menu topics → the info `id`     (DIA_GUILDMASTER_ABOUT, …)
 *   • spoken lines → the LINE_ID       (DIA_GUILDMASTER_HELLO_01, …)
 *   • sub-choices → the CHOICE_ID      (DIA_GUILDMASTER_TASK_YES, …)
 *
 * German voice-over drops into `public/speech/de/guildmaster/<LINE_ID>.ogg` and
 * plays automatically when the language is German. Generate a fresh stub of all
 * IDs with `pnpm dia:translate de`.
 */

registerDialogueTranslations('de', {
  // ── menu topics (the choice labels) ──
  DIA_GUILDMASTER_HELLO: 'Seid erneut gegrüßt, Gildenmeister.',
  DIA_GUILDMASTER_ABOUT: 'Was ist das für eine Gilde?',
  DIA_GUILDMASTER_TASK: 'Habt Ihr Arbeit für mich?',
  DIA_GUILDMASTER_TURNIN: 'Wegen dieser Frostbestien-Aufgabe …',
  DIA_GUILDMASTER_RANKUP: 'Wie steige ich am besten im Rang auf?',
  DIA_GUILDMASTER_RUMOR: 'Gibt es Gerüchte, die es wert sind?',
  DIA_GUILDMASTER_EXIT: 'Ich muss weiter. (ENDE)',

  // ── greeting ──
  DIA_GUILDMASTER_HELLO_01: 'Sei gegrüßt. Ich bin Aldwin, Meister dieser Gilde.',
  DIA_GUILDMASTER_HELLO_02: 'Eine Freude. Ich suche ehrliche Arbeit.',
  DIA_GUILDMASTER_HELLO_03: 'Ehrliche Arbeit ist alles, womit wir hier handeln. Frag, und ich gebe dir Antwort.',

  // ── about the guild ──
  DIA_GUILDMASTER_ABOUT_01: 'Was genau ist diese Gilde?',
  DIA_GUILDMASTER_ABOUT_02: 'Die Abenteurergilde. Wir schicken die Tapferen in die Tiefen unter Dreamis und bezahlen für das, was sie zurückbringen.',
  DIA_GUILDMASTER_ABOUT_03: 'Räume eine Ebene des Verlieses, und dein Name steigt mit ihr.',

  // ── quest offer ──
  DIA_GUILDMASTER_TASK_01: 'Habt Ihr Arbeit für mich?',
  DIA_GUILDMASTER_TASK_02: 'Wie es der Zufall will — die 8. Ebene, die Frostöde, wimmelt von Eisbestien. Ein Eisgolem hütet ihr Herz.',
  DIA_GUILDMASTER_TASK_03: 'Lichte ihre Reihen, und die Gilde wird dich gut entlohnen.',
  DIA_GUILDMASTER_TASK_YES: 'Ich nehme die Aufgabe an.',
  DIA_GUILDMASTER_TASK_NO: 'Jetzt gerade nicht.',
  DIA_GUILDMASTER_TASK_ACCEPT: 'Betrachtet es als erledigt.',
  DIA_GUILDMASTER_TASK_ACCEPT_REPLY: 'Gut. Sprich mit der Wärterin am Portal — sie schickt dich hinab.',
  DIA_GUILDMASTER_TASK_DECLINE: 'Jetzt gerade nicht.',
  DIA_GUILDMASTER_TASK_DECLINE_REPLY: 'Das Angebot steht. Das Eis ist geduldig.',

  // ── quest turn-in ──
  DIA_GUILDMASTER_TURNIN_01: 'Die Frostbestien wurden ausgedünnt. Ihr Eis ist nun etwas stiller.',
  DIA_GUILDMASTER_TURNIN_02: 'Ha! Neuigkeiten reisen schnell — man sagt, der Golem selbst sei verstummt. Hier ist dein Lohn, und die Gilde vergisst eine Schuld nicht.',

  // ── rank-up advice ──
  DIA_GUILDMASTER_RANKUP_01: 'Wie steige ich am besten im Rang auf?',
  DIA_GUILDMASTER_RANKUP_02: 'Das ist ein wenig knifflig. Es gibt mehrere Wege.',
  DIA_GUILDMASTER_RANKUP_03: 'Der einfachste Weg an Erfahrung und Gildenpunkten zu kommen, ist, Pilze und rohes Fleisch von schwachen Monstern zu sammeln.',
  DIA_GUILDMASTER_RANKUP_04: 'Sobald du stärker geworden bist und etwas mehr Stärke oder Geschick erworben hast, kannst du größere Monster für höhere Belohnungen jagen.',

  // ── rumours ──
  DIA_GUILDMASTER_RUMOR_01: 'Gibt es Gerüchte, die es wert sind, gehört zu werden?',
  DIA_GUILDMASTER_RUMOR_02: 'Man sagt, das gefrorene Meer verberge ein Tor, das sich nur jenen zeigt, die den langen Weg außen herum gehen.'
})
