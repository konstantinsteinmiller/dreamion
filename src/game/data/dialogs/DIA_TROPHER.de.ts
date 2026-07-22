import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_TROPHER — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/tropher/<LINE_ID>.ogg` (the shared
 * DIA_LEARN_* how-tos live in `trophyTeachShared.de.ts`).
 * Der Trophäenmeister: alter Wilderer, halbseiden, rechnet in Schnitten.
 */

registerDialogueTranslations('de', {
  DIA_TROPHER_HELLO_01: "(wirft einen Blick auf deine Hände) Weich. Du hast noch nie 'ne Trophäe genommen, was? Na — irgendwo fängt jeder an.",
  DIA_TROPHER_HELLO_02: 'Du bist Tropher?',
  DIA_TROPHER_HELLO_03: 'Tropher. Ich schneide den Wert aus toten Viechern — Zähne, Horn, Haut, alles. Und ein paar … leisere Gewerbe, wenn deine Nerven es hergeben.',

  DIA_TROPHER_TEACH_01: 'Bring mir dein Handwerk bei.',
  DIA_TROPHER_TEACH_02: 'Jedes Stück von einem Kadaver ist Gold für den, der den Schnitt kennt. Zähne, Klauen, Fell, Haut, Horn, der Herzstein, selbst das Gift — jedes seine eigene Fertigkeit, jedes sein eigener Kniff.',
  DIA_TROPHER_TEACH_03: 'Und wenn du den Magen dafür hast: Schlösser, und die Taschen anderer Leute. Such aus, wofür du zahlst. Den Trick verrat ich dir, sobald das Gold in meiner Hand liegt.',

  DIA_TROPHER_MONEY_01: 'Was bringt das Trophäengeschäft ein?',
  DIA_TROPHER_MONEY_02: 'Stetiges Gold, das bringt es. Die Tiefe ist voll von Viechern, mit denen sich keiner anlegen will und von denen jeder ein Stück kaufen möchte. Töte es, schneid sauber, verkauf es in der Stadt. Ein Fallensteller verhungert nie.',
  DIA_TROPHER_MONEY_03: 'Der Kniff ist der SCHNITT — verdirbst du die Trophäe, hast du den Kadaver all die Treppen hoch umsonst geschleppt. Genau das verkaufe ich dir: das Wissen.',

  // his own two quiet trades (shared VO ids, auto-run after purchase)
  DIA_LEARN_LOCKPICKING: "Ein Schloss ist nur 'ne Reihe Zuhaltungen, die auf 'ne Geschichte warten. Fühl, wie jeder Stift greift, dreh MIT dem Widerstand — nie dagegen. Zwing es, und dein Dietrich bricht ab. Und der Dietrich ist der billige Teil. Langsame Hände öffnen mehr Türen als starke.",
  DIA_LEARN_PICKPOCKET_01: 'Eine Börse ziehen ist Nervensache, nicht Schnelligkeit. Halt seinen Blick auf deinem Gesicht und deine Hand leicht — und nimm nur so viel, dass es beim ersten Nachsehen nicht auffällt.',
  DIA_LEARN_PICKPOCKET_02: 'Lies dein Opfer zuerst — ein wacher Kerl spürt deine Finger, bevor du sein Gold spürst. Lässt du dich erwischen, zieht die ganze Straße blank. Also nimm die Dummen, die Betrunkenen und die Langsamen.'
})
