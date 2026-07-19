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
  DIA_HAYNOLD_TEACH: 'Kannst du mir was beibringen? (Learn)',
  DIA_HAYNOLD_TRADE: 'Zeig mir, was du geschrieben hast. (Trade)',
  DIA_HAYNOLD_SCROLLS: 'Was unterscheidet eine Schriftrolle von einer Rune?',
  DIA_HAYNOLD_REAGENTS: 'Womit schreibt man eine Feuer-Schriftrolle?',
  DIA_HAYNOLD_EXIT: 'Ich lass dich lesen. (ENDE)',

  // ── scroll-writing learn hand-off ──
  DIA_HAYNOLD_SCROLLWRITING_LEARN_01: 'Du willst also SCHREIBEN. Dann hör zu, ich sag das nur einmal: Jede Schriftrolle beginnt mit einem Rezept — such dir eins oder kauf eins. Ein paar verkauf ich selbst.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_02: 'Lies das Rezept und präg dir die Zutaten ein — nimmst du die falschen, ist die Arbeit hin. Du brauchst \'ne leere Rolle und die Reagenzien: Zerstoß sie im Mörser und rühr sie in etwas Alkohol vom Schreibtisch. Das ist deine magische Tinte.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_03: 'Hast du die Tinte, zeichnest du die Rune aus dem Rezeptbrief aufs Blatt. Das ist die ganze Kunst — der Rest ist eine ruhige Hand.',
  DIA_HAYNOLD_SCROLLWRITING_LEARN_04: 'Mehr muss ein Anfänger nicht wissen. Sammel die Zutaten für dein erstes Rezept — nenn es eine Übung. Hier, nimm.',

  // ── greeting ──
  DIA_HAYNOLD_HELLO_01: '(ohne aufzusehen) Tritt nicht auf die Blätter — die liegen in Ordnung. In MEINER Ordnung. Ein Magier bist du nicht; die Robe würde fehlen. Also?',
  DIA_HAYNOLD_HELLO_02: 'Man sagt, hier oben sitzt ein Schreiber.',
  DIA_HAYNOLD_HELLO_03: 'Da sagt man richtig. Haynold — ich kopiere die Bücher des Turms und schreibe Schriftrollen, und das ist mehr, als du je zustande bringst. Mach\'s kurz, die Tinte trocknet.',

  // ── teaching topic ──
  DIA_HAYNOLD_TEACH_01: 'Kannst du mir was beibringen?',
  DIA_HAYNOLD_TEACH_02: 'Dir? Hm. Schriftrollen schreiben, vielleicht — einen Zauber so ans Pergament binden, dass ihn selbst eine gewöhnliche Hand einmal lösen kann. Das Anfertigen, nicht das Zaubern.',
  DIA_HAYNOLD_TEACH_03: 'Eine geduldige Kunst — und Geduld ist selten bei deinesgleichen. Ein leeres Blatt, die rechten Reagenzien, ein ruhiger Tisch. Lern es, und der Schreibtisch gehört dir.',
  DIA_HAYNOLD_TEACH_04: 'Wissen gibt\'s nicht umsonst, mein Junge — es kostet dich Lernpunkte, wie alles echte Wissen. Also. Soll ich mir die Mühe machen?',

  // ── trade ──
  DIA_HAYNOLD_TRADE_01: 'Zeig mir, was du geschrieben hast.',
  DIA_HAYNOLD_TRADE_02: 'Sieh dich um. Aber du BEZAHLST, bevor du was anfasst.',

  // ── flavour: scroll vs rune ──
  DIA_HAYNOLD_SCROLLS_01: 'Was unterscheidet eine Schriftrolle von einer Rune?',
  DIA_HAYNOLD_SCROLLS_02: 'Eine Rune ist ein Gefäß — sie gibt den Zauber jedes Mal zurück, wenn du das Mana voll bezahlst. Eine Schriftrolle ist ein Brief. Einmal gelesen, verbraucht, Asche.',
  DIA_HAYNOLD_SCROLLS_03: 'Aber eine Rolle verlangt nur einen Bruchteil des Manas. Selbst ein Schwertkämpfer ganz ohne Kreis kann daraus einen Feuerball lösen — EINMAL. Selbst du, vermutlich.',

  // ── flavour: reagents ──
  DIA_HAYNOLD_REAGENTS_01: 'Womit schreibt man eine Feuer-Schriftrolle?',
  DIA_HAYNOLD_REAGENTS_02: 'Feuerkraut und Feuerwurzel, in die Tinte gequetscht. Bindest du das falsche Kraut, hast du \'ne teure Einkaufsliste und keinen Feuerball.',
  DIA_HAYNOLD_REAGENTS_03: 'Bring Blatt und Kräuter zum Tisch, dann schreiben sich die Worte fast von selbst. Fast. Die ruhige Hand musst du liefern — und das macht mir Sorgen.'
})
