import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_BARRACKS_OFFICER — hand-authored German (replaces the machine fallback).
 * Voice-over drops into `public/speech/de/barracks-officer/<LINE_ID>.ogg`.
 * Der Offizier der Wache: ein Mann des Verfahrens — Dienstplan, Buch, Gesetz,
 * in so wenigen Worten, wie die Sache verdient. Die Beträge (50/200/10 Gold)
 * sind die Konstanten aus townArms.ts — ändern die sich, hier nachziehen.
 */

registerDialogueTranslations('de', {
  DIA_BARRACKS_OFFICER_HELLO_01: 'Was willst du hier? Das ist die Kaserne, kein Armenhaus.',
  DIA_BARRACKS_OFFICER_HELLO_02: 'Und du bist?',
  DIA_BARRACKS_OFFICER_HELLO_03: 'Offizier der Wache. Ich führe das Buch. Dein Name steht drin, sobald du Ärger machst — merk dir das.',

  DIA_BARRACKS_OFFICER_WANTED_01: 'DU. Dein Name steht im Buch, und die Tinte ist noch feucht. Zahl, oder verschwinde aus meiner Kaserne.',

  DIA_BARRACKS_OFFICER_PAYFINE_01: 'Ich bin hier, um die Strafe zu zahlen.',
  DIA_BARRACKS_OFFICER_PAYFINE_02: 'Auf den Tisch. Ich zähle zweimal — bei deiner Sorte zähle ich alles zweimal.',
  DIA_BARRACKS_OFFICER_PAYFINE_03: 'Du stehst also für deine Taten gerade. Gut. Die Wache erfährt, dass die Sache erledigt ist.',
  DIA_BARRACKS_OFFICER_PAYFINE_04: 'Dein Name kommt aus dem Buch. Sieh zu, dass er draußen bleibt …',

  DIA_BARRACKS_OFFICER_NOGOLD_01: 'Ich bin hier, um die Strafe zu zahlen.',
  DIA_BARRACKS_OFFICER_NOGOLD_02: '(verächtlich) Womit denn? Ich zähle Münzen von Berufs wegen, und du hast nicht genug dabei.',
  DIA_BARRACKS_OFFICER_NOGOLD_03: 'Komm wieder, wenn du das Gold hast. Die Summe schrumpft nicht — meine Geduld auch nicht.',

  DIA_BARRACKS_OFFICER_WHYFINE_01: 'Wieso schulde ich überhaupt etwas?',
  DIA_BARRACKS_OFFICER_WHYFINE_02: 'Weil es im Buch steht. 50 Gold für blanken Stahl unter ehrlichen Leuten. Das ist der Satz, und er ist billig.',
  DIA_BARRACKS_OFFICER_WHYFINE_03: '200 obendrauf für jeden Mann, den du kalt gemacht hast. Nenn es Gnade — eine andere kriegst du von mir nicht.',
  DIA_BARRACKS_OFFICER_WHYFINE_04: 'Zahl, und die Sache ist erledigt. Geh mit Schulden raus, und bis zum Abendessen kennt jeder Milizionär der Stadt dein Gesicht.',

  DIA_BARRACKS_OFFICER_BARRACKS_01: 'Was geht hier vor sich?',
  DIA_BARRACKS_OFFICER_BARRACKS_02: 'Dienstpläne. Rekruten. Zellen hinterm Haus für die, die sich eine verdienen. Nichts davon geht dich was an.',
  DIA_BARRACKS_OFFICER_BARRACKS_03: 'Die Rekruten exerzieren im Hof. Stell dich so hin, dass sie dich sehen — die schlagen zu, bevor sie denken.',

  DIA_BARRACKS_OFFICER_LAW_01: 'Was gilt in dieser Stadt als Verbrechen?',
  DIA_BARRACKS_OFFICER_LAW_02: 'Stahl auf offener Straße. Finger in fremdem Eigentum. Blut auf den Steinen. In dieser Reihenfolge im Papierkram.',
  DIA_BARRACKS_OFFICER_LAW_03: 'Lass deine Klinge stecken, und wir sprechen uns nie wieder. Zieh sie, und du wirst dir wünschen, es wäre so geblieben …',

  DIA_BARRACKS_OFFICER_BORROW_01: 'Ich kann nicht zahlen. Keine Münze dabei.',
  DIA_BARRACKS_OFFICER_BORROW_02: '(tonlos) Nicht zahlen können, nicht schuldig bleiben dürfen. Das ist ein Problem — jetzt MEINS, und ich hasse Probleme.',
  DIA_BARRACKS_OFFICER_BORROW_03: 'Also, einmal — EIN einziges Mal — schreibe ich das Buch aus meiner eigenen Kriegskasse frei. Du gehst als freier Mann. Und du schuldest MIR, bis auf die letzte Münze. Nun?',
  DIA_BARRACKS_OFFICER_BORROW_YES_01: 'Abgemacht. Du kriegst es zurück.',
  DIA_BARRACKS_OFFICER_BORROW_YES_02: 'Dafür sorg mal schön. Ich jage Schuldnern nicht hinterher — ich merke sie mir bloß. Und jetzt raus aus meinen Augen und verdien es.',
  DIA_BARRACKS_OFFICER_BORROW_NO_01: 'Behalt deine Kasse. Ich treib es selbst auf.',
  DIA_BARRACKS_OFFICER_BORROW_NO_02: '(zuckt die Schultern) Dann ist die Tür hinter dir. Die Summe wartet nicht freundlich.',

  DIA_BARRACKS_OFFICER_REPAY_01: 'Dein Gold. Alles.',
  DIA_BARRACKS_OFFICER_REPAY_02: '(zählt zweimal) … auf die Münze genau. Gut. Die Kriegskasse vergisst dich — und ich beinah auch.',
  DIA_BARRACKS_OFFICER_REPAY_SHORT_01: 'Wegen dem, was ich dir schulde …',
  DIA_BARRACKS_OFFICER_REPAY_SHORT_02: '(fällt ins Wort) Zu wenig. Bis auf die LETZTE Münze, hab ich gesagt. Komm mit allem wieder — oder gar nicht.',

  DIA_BARRACKS_OFFICER_LUMBER_01: 'Wieder pleite. Und zahlen kann ich nicht.',
  DIA_BARRACKS_OFFICER_LUMBER_02: '(seufzt) Schon wieder. Ich hab meine Kasse einmal für dich angezapft — ein zweites Darlehen gibt es nicht. Also wirst du ARBEITEN.',
  DIA_BARRACKS_OFFICER_LUMBER_03: 'Nimm die Axt hier. Hinter den Mauern steht mehr Holz, als die Stadt verbrennen kann. Fäll es, schlag es zu Stämmen, und bring die Stämme her.',
  DIA_BARRACKS_OFFICER_LUMBER_04: 'Zehn Gold der Stamm, gezählt an diesem Tisch. Langsam, ehrlich, und mehr, als ein Mann in deinen Stiefeln verdient hat. Und jetzt raus mit dir — schwing die Axt.',

  DIA_BARRACKS_OFFICER_SELLWOOD_01: 'Holz zu verkaufen. Selbst geschlagen.',
  DIA_BARRACKS_OFFICER_SELLWOOD_02: '(zählt die Stämme) Holz ist Holz. Zehn der Stamm, wie im Buch. Da ist dein Gold — gib es klüger aus, als du es verdienst.'
})
