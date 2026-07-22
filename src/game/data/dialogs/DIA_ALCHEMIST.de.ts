import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_ALCHEMIST — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/alchemist/<LINE_ID>.ogg`.
 * Vera: präzise, leicht ungeduldig, misst alles und traut niemandem ihre
 * Phiolen an. (Die dynamischen Wahl-Ids der Bezahl-Topics bleiben englisch.)
 */

registerDialogueTranslations('de', {
  DIA_ALCHEMIST_HELLO_01: 'Finger weg von der Bank — davon arbeitet noch einiges. Was willst du?',
  DIA_ALCHEMIST_HELLO_02: 'Du bist die Alchemistin?',
  DIA_ALCHEMIST_HELLO_03: 'Vera. Ich destilliere, wovon die Kräuterweiber nur träumen. Phiolen, Tränke, Elixiere, die einen Mann für immer verändern — WENN du zahlen kannst. Kannst du?',

  DIA_ALCHEMIST_BASICS_01: 'Zeig mir die Grundlagen der Alchemie.',
  DIA_ALCHEMIST_BASICS_02: '(deutet auf die Bank) Die Grundlagen sind umsonst — dafür Geld zu nehmen wäre unter meiner Würde. Zwei saubere Kräuter, eine Phiole, gleichmäßige Hitze. Heilessenz.',
  DIA_ALCHEMIST_BASICS_03: 'Mananessel stattdessen, gleiche Phiole, gleiche Geduld. Manaessenz. Das schafft jeder Knecht beim dritten Versuch.',
  DIA_ALCHEMIST_BASICS_04: 'So. Jetzt weißt du, was jedes Kräuterweib an dieser Küste weiß. Das HANDWERK beginnt da, wo die freien Lektionen enden.',

  DIA_ALCHEMIST_TEACH_01: 'Was kannst du mir beibringen?',
  DIA_ALCHEMIST_TEACH_02: 'DIR was beibringen? Jeder Knecht kann ein Kraut zu einem Heiltrank zerstoßen. Alles danach ist Handwerk — meins.',
  DIA_ALCHEMIST_TEACH_03: 'Extrakte, die eine Essenz verdoppeln, die großen Feldflaschen, Schlachtentränke — und wenn du so lange durchhältst, die dauerhaften Elixiere. Stärke, Geschick, Leben, Mana.',
  DIA_ALCHEMIST_TEACH_04: 'Jedes Rezept kostet Lernpunkte, und brauen tust du selbst, an der Alchemiebank. Ich wiederhole mich nicht. Also — was soll es sein?',

  DIA_ALCHEMIST_TRADE_01: 'Zeig mir deine Waren.',
  DIA_ALCHEMIST_TRADE_02: 'Phiolen, ein paar fertige Tränke, und was ich an Pflanzen noch nicht eingekocht habe. Der Phiolenpreis STEHT — sonst bläst sie dir in dieser Stadt keiner sauber.',

  DIA_ALCHEMIST_ELIXIRS_01: 'Was ist ein dauerhaftes Elixier?',
  DIA_ALCHEMIST_ELIXIRS_02: 'Ein Trank, den du EINMAL trinkst. Er lässt nicht nach — er macht dich neu. Stärkere Arme, schnellere Hände, mehr Leben, tieferes Mana.',
  DIA_ALCHEMIST_ELIXIRS_03: 'Der Haken ist der Königssauerampfer. Zum Essen taugt er nichts, und er wächst nur tief im Dunkel — eine Pflanze, ein Elixier. Darum sind sie teuer, und darum verschwende ich sie nicht an jeden.',

  DIA_ALCHEMIST_FLASKS_01: 'Warum verkaufst du überhaupt Phiolen? Du könntest alles selbst brauen.',
  DIA_ALCHEMIST_FLASKS_02: '(trocken) Weil ein Sud nur so gut ist wie das Glas, das ihn hält — und eine gesprungene Phiole verdirbt einen ganzen Arbeitstag. Da verkauf ich dir lieber eine gute, als deine Fehlschläge riechen zu müssen.',
  DIA_ALCHEMIST_FLASKS_03: 'Du bringst die Pflanzen, du zahlst fürs Glas, und wir behalten beide unsere Finger. Das ist die ganze Abmachung.',

  DIA_ALCHEMIST_PROVE_01: 'Ich will mir einen Platz an deiner Bank verdienen.',
  DIA_ALCHEMIST_PROVE_02: '(sieht auf) Ach, willst du. Die Hälfte der Narren, die das sagen, kann ein Heilkraut nicht von einem Unkraut unterscheiden, das sie umbringen würde.',
  DIA_ALCHEMIST_PROVE_03: 'Also zeig mir dein Auge, nicht deine Zunge. Bring mir FÜNF Heilkräuter und FÜNF Feuerkräuter — sauber gepflückt, kein gequetschtes Blatt, nichts Welkes.',
  DIA_ALCHEMIST_PROVE_04: 'Eine Handvoll Grünzeug rupfen kann jeder Tölpel. Ich will sehen, dass du wusstest, WELCHES Grün du rupfst. Schaff das, und wir reden richtig.',
  DIA_ALCHEMIST_PROVE_ACCEPT: 'Ich kenne meine Kräuter. Du bekommst sie.',
  DIA_ALCHEMIST_PROVE_ACCEPT_REPLY: 'Das werden wir sehen. Bring sie an diese Bank — ein gequetschtes Blatt erkenne ich, sobald ich es anfasse.',
  DIA_ALCHEMIST_PROVE_DECLINE: 'Später.',
  DIA_ALCHEMIST_PROVE_DECLINE_REPLY: 'Die Kräuter laufen nicht weg, und ich auch nicht. Komm wieder, wenn dein Korb voll ist.',

  DIA_ALCHEMIST_PROVE_WAIT_01: 'Wegen deiner Kräuter …',
  DIA_ALCHEMIST_PROVE_WAIT_02: 'Fünf Heil, fünf Feuer. Sauber. Wenn dein Korb alle zehn hält, und nicht vorher — stiehl mir nicht den Nachmittag mit einer halben Handvoll.',

  DIA_ALCHEMIST_PROVE_DONE_01: 'Hier — fünf Heilkräuter, fünf Feuerkräuter. Sauber gepflückt.',
  DIA_ALCHEMIST_PROVE_DONE_02: '(dreht jedes Blatt langsam um) … Am Stängel geschnitten, nicht gerissen. Keine Fäule, keine Maden. Und das Feuerkraut hast du vor der Blüte genommen — gut, danach ist es wertlos.',
  DIA_ALCHEMIST_PROVE_DONE_03: 'Hm. Du HAST ein Auge. Das ist seltener als eine ruhige Hand, und beibringen kann man es nicht — nur beweisen. Es ist bewiesen.',
  DIA_ALCHEMIST_PROVE_DONE_04: 'Ich werde für dich sprechen. Was immer du bei diesen Meistern vorhast — mein Wort steckt jetzt mit drin. Lass es mich nicht bereuen.'
})
