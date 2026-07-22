import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * SHARED trophy how-tos — hand-authored German for the 8 `DIA_LEARN_<SKILL>`
 * lines (same line from either teacher, Dorn or Tropher; the flat VO id lives
 * at `public/speech/de/DIA_LEARN_<SKILL>.ogg`). Blunt craftsman register:
 * "mach es so, oder die Trophäe ist nichts mehr wert."
 */

registerDialogueTranslations('de', {
  DIA_LEARN_TEETHCUTTING: '(tippt an einen Fangzahn) Zähne reißt man nie. Setz die Spitze hinterm Zahnfleisch an, löse die Wurzel, und der ganze Zahn hebt sich sauber raus. Brichst du einen ab, zahlt dir kein Händler mehr was dafür.',
  DIA_LEARN_CLAWCUTTING: 'Der Wert einer Klaue liegt in der Krümmung. Schneide am Knöchelgelenk und trenn die Sehne — dann gleitet sie heil heraus. Splitterst du die Spitze ab, hast du den Preis halbiert.',
  DIA_LEARN_FURCUTTING: 'Für einen guten Pelz häutest du MIT dem Strich — lange Züge, die Klinge flach, keine einzige Kerbe. Ein Fell voller Löcher bringt Bettlergeld.',
  DIA_LEARN_WINGCUTTING: 'Ein Flügel ist Haut und Strebe. Nimm ihn am Schultergelenk und halt ihn gespannt. Lässt du ihn nass zusammenklappen, reißt er — trockne ihn flach, oder er ist Abfall.',
  DIA_LEARN_HIDESKINNING: 'Haut und Schuppe, dieselbe Hand. Öffne den Bauch, zieh von der Naht ab, halt die Klinge zwischen Haut und Fleisch. Bei was Geschupptem arbeitest du UNTER den Platten, damit sie sitzen bleiben. Eine zerrissene Haut kann kein Gerber brauchen.',
  DIA_LEARN_HORNCUTTING: "Ein Horn nimmst du am Ansatz, wo es auf den Schädel trifft — säg langsam und gerade. Hast du's eilig, splittert das ganze Ding. Geduld kauft ein sauberes Horn; Hast kauft Scherben.",
  DIA_LEARN_HEARTHCUTTING: 'Der Herzstein sitzt tief in einem Golem oder einem großen Vieh — ein harter, heißer Kern. Schneide DRUMHERUM, nie hinein, und heb ihn ganz heraus. Dasselbe gilt für jeden Stein im Fleisch: brich ihn sauber los, oder du zerschmetterst ihn.',
  DIA_LEARN_POISONMILKING: 'Das Gift ist das gefährliche Geschäft. Such den Beutel hinterm Fangzahn oder im Gedärm, drück — stich NICHT hinein — und lass es in die Phiole laufen. Stichst du ihn an, vergiftest du dich selbst, statt eine Flasche zu füllen.'
})
