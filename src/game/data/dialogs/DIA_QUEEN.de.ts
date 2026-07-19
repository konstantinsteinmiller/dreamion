import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_QUEEN — German translation (parallel script). English source:
 * `DIA_QUEEN.ts`. German voice-over: `public/speech/de/queen/<LINE_ID>.ogg`.
 *
 * Register note: the Queen addresses the commoner with a cool, condescending
 * "du" (G2 Hofton); the hero answers with "Ihr" / "Eure Gnaden".
 */

registerDialogueTranslations('de', {
  // ── menu topics ──
  DIA_QUEEN_HELLO: 'Eure Gnaden.',
  DIA_QUEEN_ABOUT: 'Wie bekommt Dreamis einer Königin?',
  DIA_QUEEN_FAVOUR: 'Habt Ihr Arbeit für mich?',
  DIA_QUEEN_FAVOUR_1: 'Eure Blume, Eure Gnaden.',
  DIA_QUEEN_FAVOUR_2: 'Die Heiltränke.',
  DIA_QUEEN_FAVOUR_3: 'Das Bärenfell.',
  DIA_QUEEN_COURT: 'Weitere Botengänge, Eure Gnaden?',
  DIA_QUEEN_EXIT: 'Mit Eurer Erlaubnis, Eure Gnaden. (ENDE)',

  // ── greeting ──
  DIA_QUEEN_HELLO_01: 'Das ist also der Abenteurer, über den die Stadt so laut ist. Du trägst den Schlamm des Sumpfes auf mein Pflaster.',
  DIA_QUEEN_HELLO_02: 'Eure Gnaden. Für den Hof hab ich mich nicht gekleidet.',
  DIA_QUEEN_HELLO_03: 'Offensichtlich. Mein Gemahl wiegt Männer, meine Tochter schlägt sie blau — ich merke mir nur, welche NÜTZLICH sind.',

  // ── about the queen ──
  DIA_QUEEN_ABOUT_01: 'Wie bekommt Dreamis einer Königin?',
  DIA_QUEEN_ABOUT_02: 'Gut genug. Ein Hafen, der tratscht, eine Gilde, die prahlt — und keine anderen Königinnen.',
  DIA_QUEEN_ABOUT_03: 'Osmund beobachtet, was aus der Tiefe klettert. Ich beobachte, was bei Hofe klettert. Meine beißen öfter.',

  // ── the offer ──
  DIA_QUEEN_FAVOUR_01: 'Habt Ihr Arbeit für mich?',
  DIA_QUEEN_FAVOUR_02: 'Direkt. Aber ja — die Krone benötigt gewisse Dinge, und Kronen lässt man beim FEILSCHEN nicht sehen.',
  DIA_QUEEN_FAVOUR_03: 'Zuerst: ein Stängel Königssauerampfer. Vera, die Alchemistin, hält einen unter Glas — fünfhundert Gold, als ich zuletzt fragte. Die Tiefe lässt mehr wachsen, wenn dein Beutel widerspricht.',
  DIA_QUEEN_FAVOUR_04: 'Bring ihn, und die Krone begleicht die Rechnung. Mit Zinsen.',
  DIA_QUEEN_FAVOUR_YES: 'Ich hol ihn.',
  DIA_QUEEN_FAVOUR_NO: 'Jetzt nicht.',
  DIA_QUEEN_FAVOUR_ACCEPT: 'Ich hol ihn.',
  DIA_QUEEN_FAVOUR_ACCEPT_REPLY: 'Natürlich tust du das. Darum habe ich dich gefragt und nicht die Wache.',
  DIA_QUEEN_FAVOUR_DECLINE: 'Jetzt nicht.',
  DIA_QUEEN_FAVOUR_DECLINE_REPLY: '(kühl) Dann geh. Ich frage selten zweimal.',

  // ── stage 1 turn-in ──
  DIA_QUEEN_FAVOUR_1_01: 'Ein Stängel Königssauerampfer.',
  DIA_QUEEN_FAVOUR_1_02: 'Unzerdrückt. Annehmbar — und Vera wird schmollen, das allein war das Gold wert.',
  DIA_QUEEN_FAVOUR_1_03: 'Weiter: Das Armenhaus am Hafen hustet den ganzen Winter. Drei Essenzen der Heilung — Bartok führt sie, Vera ebenso.',

  // ── stage 2 turn-in ──
  DIA_QUEEN_FAVOUR_2_01: 'Drei Essenzen der Heilung. Für das Armenhaus.',
  DIA_QUEEN_FAVOUR_2_02: 'Siegel unversehrt — ja, ich habe nachgesehen. Der Hafen wird weniger husten. Gut.',
  DIA_QUEEN_FAVOUR_2_03: 'Zuletzt: Der Winter steigt diese Treppe herauf, und mein Mantel muss ihm begegnen. Bring mir ein Bärenfell — die Waffenkammer lehrt das Häuten, falls dir das Messerwerk fehlt.',
  DIA_QUEEN_FAVOUR_2_04: 'Ihr schickt mich, mit einem Bären um seinen Mantel zu streiten.',
  DIA_QUEEN_FAVOUR_2_05: 'Ich schicke dich, den Streit zu GEWINNEN. Beachte den Unterschied.',

  // ── stage 3 turn-in ──
  DIA_QUEEN_FAVOUR_3_01: 'Ein Bärenfell. Der Bär hatte Einwände.',
  DIA_QUEEN_FAVOUR_3_02: 'Dick genug. Es wird genügen — und von mir ist das ein hohes Lob.',
  DIA_QUEEN_FAVOUR_3_03: 'Eine Blume, Barmherzigkeit und ein Bär. Nimm das Amulett von meinem Hals — die Krone zahlt ihre Schulden vor aller Augen.',
  DIA_QUEEN_FAVOUR_3_04: 'Dann sind wir quitt.',
  DIA_QUEEN_FAVOUR_3_05: 'Quitt — und vermerkt. Die Nützlichen merke ich mir.',

  // ── epilogue ──
  DIA_QUEEN_COURT_01: 'Noch weitere Botengänge?',
  DIA_QUEEN_COURT_02: 'Heute keine. Genieß die Ruhe; ich lasse sie selten dauern.'
})
