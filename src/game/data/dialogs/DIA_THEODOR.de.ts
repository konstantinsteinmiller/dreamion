import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_THEODOR — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/theodor/<LINE_ID>.ogg`.
 * Der Waffenmeister: knapp, grob, jedes Problem ist ein Fußarbeitsproblem.
 */

registerDialogueTranslations('de', {
  DIA_THEODOR_HELLO_01: '(mustert dich von oben bis unten) Was willst du? Du hältst ein Schwert wie einen Besen.',
  DIA_THEODOR_HELLO_02: 'Und du bist?',
  DIA_THEODOR_HELLO_03: 'Theodor. Ich mache Kämpfer aus Männern. Aus DIR — das werden wir sehen.',

  DIA_THEODOR_TEACH_01: 'Bring mir das Kämpfen bei.',
  DIA_THEODOR_TEACH_02: 'Warum sollte ich meine Zeit an dich verschwenden? Weil du dafür BEZAHLST, darum. Stärke zuerst — was du nicht heben kannst, kannst du auch nicht schwingen.',
  DIA_THEODOR_TEACH_03: 'Dann eine Hand oder zwei. Such dir was aus. Ich steh hier nicht zum Vergnügen.',

  DIA_THEODOR_STYLE_01: 'Einhänder oder Zweihänder — was ist besser?',
  DIA_THEODOR_STYLE_02: "(schnaubt) Besser. Eine Hand lässt dir einen Schild. Zwei Hände lassen dir 'ne Leiche vor den Füßen.",
  DIA_THEODOR_STYLE_03: 'Ich hab Männer begraben, die auf beides geschworen haben. Nimm das, was zu deinen Armen passt — nicht zu deinem großen Maul.',

  DIA_THEODOR_SCARS_01: 'Wo hast du kämpfen gelernt?',
  DIA_THEODOR_SCARS_02: "Da unten. Wo sonst? Du lernst es auf dieselbe Art — wenn du 'ne Woche durchhältst.",
  DIA_THEODOR_SCARS_03: "Bin mit elf Mann ins Dunkel runter. Zurückgekommen bin ich mit 'nem Hinken. Das Hinken war der billige Teil."
})
