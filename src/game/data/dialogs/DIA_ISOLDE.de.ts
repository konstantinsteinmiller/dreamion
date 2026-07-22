import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_ISOLDE — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/fine-trader/<LINE_ID>.ogg`.
 * Die Goldschmiedin: kühle Hochnäsigkeit der Terrasse — sie taxiert Menschen
 * wie Steine, und die meisten bestehen nicht.
 */

registerDialogueTranslations('de', {
  DIA_ISOLDE_HELLO_01: '(blickt auf, wenig beeindruckt) Handschuhe aus, bevor du irgendwas anfasst. Nun? Nach einem Käufer siehst du nicht aus.',
  DIA_ISOLDE_HELLO_02: 'Du bist die Goldschmiedin?',
  DIA_ISOLDE_HELLO_03: 'Isolde. Ich arbeite Gold und fasse Steine, und ich tue es besser als jeder diesseits der Burg. Feine Arbeit, feine Preise. Wenn das deine Börse schreckt — der Markt liegt bergab.',

  DIA_ISOLDE_TRADE_01: 'Zeig mir deine Waren.',
  DIA_ISOLDE_TRADE_02: 'Golderz nach Gewicht, und ein paar Kleinigkeiten. Die fertigen Stücke sind vergeben — ich verkaufe Material an die, die es verarbeiten können, und kaufe zurück, was das Zurückkaufen lohnt. Bring mir einen Edelstein, und wir lächeln beide.',

  DIA_ISOLDE_TEACH_01: 'Lehre mich das Goldschmiedehandwerk.',
  DIA_ISOLDE_TEACH_MINE_01: 'Du gehörst jetzt zu mir, also — ja. Es gibt zwei Stücke, die ich noch keiner lebenden Seele gezeigt habe: den Solitär und das Herz der Tiefe. Bankarbeit jenseits von allem, was du bisher versucht hast.',
  DIA_ISOLDE_TEACH_MINE_02: 'Sie kosten viel zu lernen, und mehr zu machen. Pass auf — ich sage es kein zweites Mal.',
  DIA_ISOLDE_TEACH_NO_01: 'DICH lehren? Ich lehre meinen Lehrling, und ich habe keinen. Meine beste Arbeit lege ich in ein einziges Paar Hände — nie in das eines Fremden.',
  DIA_ISOLDE_TEACH_NO_02: 'Beweise, dass dein Auge das Ausbilden lohnt. Dann frag mich noch einmal — anständig.',

  DIA_ISOLDE_PROVE_01: 'Was müsste ich tun, um mich dir zu beweisen?',
  DIA_ISOLDE_PROVE_02: 'Ein Auge haben. Das ist das ganze Handwerk — ein Goldschmied, der echtes Metall nicht von Narrengold unterscheiden kann, bettelt binnen einer Saison.',
  DIA_ISOLDE_PROVE_03: 'Also: Bring mir drei gute Maß Golderz. Roh, ungewaschen, direkt aus dem Fels. Ich will sehen, ob DU das Gold vom Dreck unterscheiden kannst — nicht, ob ein Prüfer es für dich getan hat.',
  DIA_ISOLDE_PROVE_ACCEPT: 'Drei Maß Golderz. Du bekommst sie.',
  DIA_ISOLDE_PROVE_ACCEPT_REPLY: 'Gutes Erz, wohlgemerkt. Bring mir Katzengold, und wir sind fertig, bevor wir angefangen haben.',
  DIA_ISOLDE_PROVE_DECLINE: 'Ein andermal.',
  DIA_ISOLDE_PROVE_DECLINE_REPLY: 'Wie du willst. Der Fels läuft nicht weg, und ich auch nicht.',

  DIA_ISOLDE_PROVE_WAIT_01: 'Wegen deines Golderzes …',
  DIA_ISOLDE_PROVE_WAIT_02: 'Drei Maß. Du findest es in der Tiefe — oder bei jedem, der eine Spitzhacke schwingt. Komm wieder, wenn deine Hände voll sind, nicht vorher.',

  DIA_ISOLDE_PROVE_DONE_01: 'Drei Maß Golderz, wie verlangt.',
  DIA_ISOLDE_PROVE_DONE_02: '(dreht ein Stück ins Licht) … Hm. Kein Körnchen Katzengold darin. Schwer, sauber, gut gewählt. Du hast nicht einfach den glänzendsten Brocken gegriffen — du hast sie GEWOGEN.',
  DIA_ISOLDE_PROVE_DONE_03: 'Das ist ein Auge, und einem Auge kann man den Rest beibringen. Behalt das Erz — das Wissen darum hast du dir verdient. Ich spreche für dich, wenn der Tag kommt.',
  DIA_ISOLDE_PROVE_DONE_04: 'Hohes Lob, aus deinem Mund.',
  DIA_ISOLDE_PROVE_DONE_05: 'Lass es dir nicht zu Kopf steigen. Von einem guten Auge zu guten Händen ist es ein langer Weg.'
})
