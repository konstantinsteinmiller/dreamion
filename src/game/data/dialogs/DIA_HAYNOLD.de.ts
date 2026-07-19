import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_HAYNOLD — German translation (parallel script).
 *
 * The ENGLISH source lives in `DIA_HAYNOLD.ts` (inline text + logic). Here we
 * only map each stable ID → German text — no `run`/`condition` logic is
 * duplicated. Keys are the same IDs used in the English script:
 *   • menu topics → the info `id`     (DIA_HAYNOLD_TEACH, …)
 *   • spoken lines → the LINE_ID       (DIA_HAYNOLD_HELLO_01, …)
 *
 * German voice-over drops into `public/speech/de/haynold/<LINE_ID>.ogg` and
 * plays automatically when the language is German. Generate a fresh stub of all
 * IDs with `pnpm dia:translate de`.
 */

registerDialogueTranslations('de', {
  // ── menu topics (the choice labels) ──
  DIA_HAYNOLD_HELLO: 'Guten Tag.',
  DIA_HAYNOLD_TEACH: 'Könnt Ihr mir etwas beibringen?',
  DIA_HAYNOLD_TRADE: 'Zeigt mir, was Ihr geschrieben habt.',
  DIA_HAYNOLD_SCROLLS: 'Worin unterscheidet sich eine Schriftrolle von einer Rune?',
  DIA_HAYNOLD_REAGENTS: 'Womit schreibt man eine Feuer-Schriftrolle?',
  DIA_HAYNOLD_EXIT: 'Ich lasse Euch mit Euren Büchern allein. (ENDE)',

  // ── scroll-writing learn hand-off ──
  DIA_HAYNOLD_SCROLLWRITING_LEARN_01: 'Ich sehe, Ihr habt Interesse daran, die Kunst des Schriftrollenschreibens zu erlernen — eine feine Kunst. Jede neue Zauberschriftrolle beginnt mit einem Rezept, das Ihr finden oder von Händlern kaufen könnt; ich selbst verkaufe einige davon.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_02: 'Lest die Rezeptrolle sorgfältig und prägt Euch die Zutaten ein, denn sie sind entscheidend für das Gelingen des Schreibvorgangs. Bevor Ihr beginnt, braucht Ihr eine leere Schriftrolle und die Zutaten des Rezepts. Zerstoßt die Zutaten mit dem Mörser und vermengt sie mit etwas Alkohol vom Schreibtisch, um eine magische Tinte zu bereiten.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_03: 'Habt Ihr die magische Tinte, so könnt Ihr beginnen, die Zauberschriftrolle zu schreiben, indem Ihr die magische Rune aus dem Rezeptbrief nachzeichnet.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_04: 'Das ist im Grunde alles, was Ihr wissen müsst, um Eure erste Zauberschriftrolle zu schreiben. Ich gebe Euch eine kleine Aufgabe, die Zutaten für Euer erstes Schriftrollenrezept zu sammeln. Hier — nehmt dieses Rezept mit.',

  // ── greeting ──
  DIA_HAYNOLD_HELLO_01: 'Mm — einen Moment, tretet nicht auf die losen Blätter. So. Ihr seid keiner der Magier; an die Robe würde ich mich erinnern. Was führt Euch meine Treppe herauf?',
  DIA_HAYNOLD_HELLO_02: 'Man sagte mir, ein Schreiber halte dieses Stockwerk.',
  DIA_HAYNOLD_HELLO_03: 'Ein Schreiber, ja — Haynold, wenn ein Name hilft. Ich kopiere die Bücher des Turms und schreibe, wenn Tinte und Wille sich vertragen, auch Schriftrollen. Was wohl der Grund ist, weshalb Ihr so weit heraufgestiegen seid.',

  // ── teaching topic ──
  DIA_HAYNOLD_TEACH_01: 'Könnt Ihr mir etwas beibringen?',
  DIA_HAYNOLD_TEACH_02: 'Ich kann Euch das SCHREIBEN lehren — die Kunst der Schriftrolle, einen Zauber so an Pergament zu binden, dass eine gewöhnliche Hand ihn einmal entfesseln kann. Nicht das Zaubern; das Anfertigen.',
  DIA_HAYNOLD_TEACH_03: 'Es ist eine geduldige Kunst. Ein leeres Blatt, die rechten Reagenzien für das Element des Zaubers, ein ruhiger Tisch und kein Luftzug, der die Tinte verschmiert. Lernt es von mir, und der Schreibtisch gehört Euch.',
  DIA_HAYNOLD_TEACH_04: 'Das Wissen kostet Euch Lernpunkte, wie alles wahre Wissen. Also — soll ich Euch das Schreiben lehren?',

  // ── trade ──
  DIA_HAYNOLD_TRADE_01: 'Zeigt mir, was Ihr geschrieben habt.',
  DIA_HAYNOLD_TRADE_02: 'Ein paar fertige Schriftrollen, leeres Pergament nach Lagen und die Feuerkräuter, die das Schreiben verlangt. Kauft die Blätter und die Kräuter, und Ihr müsst für den Rest nie wieder zu mir kommen — was ja gerade der Sinn des Lehrens ist.',

  // ── flavour: scroll vs rune ──
  DIA_HAYNOLD_SCROLLS_01: 'Worin unterscheidet sich eine Schriftrolle von einer Rune?',
  DIA_HAYNOLD_SCROLLS_02: 'Eine Rune ist ein Gefäß — sie hält den Zauber und gibt ihn jedes Mal zurück, sofern Ihr das Mana voll bezahlt. Eine Schriftrolle ist ein Brief. Ihr lest ihn einmal, die Worte verbrauchen sich, und das Blatt wird zu Asche.',
  DIA_HAYNOLD_SCROLLS_03: 'Doch ein Brief verlangt weit weniger vom Leser. Eine Schriftrolle zieht nur einen Bruchteil des Manas, das eine Rune fordert — das ist das Geschenk dafür, dass sie sich verbraucht. Ein in die Enge getriebener Schwertkämpfer ganz ohne Zirkel kann einmal einen Feuerball daraus lösen. Dieses eine Mal hat schon Leben gerettet.',

  // ── flavour: reagents ──
  DIA_HAYNOLD_REAGENTS_01: 'Womit schreibt man eine Feuer-Schriftrolle?',
  DIA_HAYNOLD_REAGENTS_02: 'Feuerkraut und Feuerwurzel, in die Tinte gequetscht — die Pflanze erinnert sich an das Element, und das Pergament lernt es. Bindet das falsche Kraut, und Ihr erhaltet eine sehr teure Einkaufsliste, keinen Feuerball.',
  DIA_HAYNOLD_REAGENTS_03: 'Bringt das Blatt und die Kräuter zum Tisch, und die Worte schreiben sich beinahe von selbst. Beinahe. Die ruhige Hand müsst noch immer Ihr beisteuern.'
})
