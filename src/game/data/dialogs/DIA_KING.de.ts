import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_KING — German translation (parallel script). English source:
 * `DIA_KING.ts`. German voice-over: `public/speech/de/king/<LINE_ID>.ogg`
 * (the mayor's writ lines live under `public/speech/de/town-mayor/`).
 */

registerDialogueTranslations('de', {
  // ── menu topics ──
  DIA_KING_HELLO: 'Eure Majestät.',
  DIA_KING_ABOUT: 'Warum sitzt die Krone in Dreamis?',
  DIA_KING_PROVING: 'Gebt mir eine Aufgabe, die eines Königs würdig ist.',
  DIA_KING_PROVING_1: 'Ich habe den Faulsumpf durchschritten.',
  DIA_KING_CULL_WAIT: 'Wegen der Harpyien …',
  DIA_KING_PROVING_2: 'Der Sumpf ist verstummt.',
  DIA_KING_PROVING_3: 'Das Schreiben ist überbracht.',
  DIA_KING_SWORD: 'Befehle für das Schwert des Hofes?',
  DIA_KING_EXIT: 'Mit Eurer Erlaubnis. (ENDE)',
  DIA_MAYOR_ROYAL_WRIT: 'Ich trage ein Schreiben unter dem Siegel des Königs.',

  // ── greeting ──
  DIA_KING_HELLO_01: 'Halt. Ihr steht vor Osmund, König über Dreamis — und Ihr riecht nach dem Verlies.',
  DIA_KING_HELLO_02: 'Eure Majestät. Mit einer Krone am Ende dieser Treppe habe ich nicht gerechnet.',
  DIA_KING_HELLO_03: 'Niemand tut das. Genau dafür sind Treppen da. Sprecht klar und kurz; das Schmeicheln erledigt hier oben der Wind.',

  // ── about the crown ──
  DIA_KING_ABOUT_01: 'Warum sitzt die Krone ausgerechnet in Dreamis?',
  DIA_KING_ABOUT_02: 'Wegen dem, was UNTER Dreamis sitzt. Neun Tiefen, jede hungriger als die darüber. Ein Königreich baut nicht über einer Wunde und sieht dann weg.',
  DIA_KING_ABOUT_03: 'Also wache ich. Die Gilde zählt ihre Münzen, der Bürgermeister seine Stimmen — jemand muss zählen, was heraufklettert.',

  // ── the offer ──
  DIA_KING_PROVING_01: 'Gebt mir eine Aufgabe, die eines Königs würdig ist.',
  DIA_KING_PROVING_02: 'Kühn. Ich habe kühne Männer begraben. Was ich brauche, ist ein BEWÄHRTER — die Krone führt kein Schwert, das sie nicht gewogen hat.',
  DIA_KING_PROVING_03: 'Hört die Bedingungen der Bewährung. Erstens: die Neunte Tiefe, der Faulsumpf. Durchschreitet ihn und schneidet mir ein Horn von den Bestien der Tiefe — als Beweis, dass Eure Stiefel standen, wo Ihr es behauptet.',
  DIA_KING_PROVING_04: 'Besteht das, und es kommt Schwereres. Es kommt immer Schwereres.',
  DIA_KING_PROVING_YES: 'Ich nehme die Bewährung an.',
  DIA_KING_PROVING_NO: 'Ein andermal, vielleicht.',
  DIA_KING_PROVING_ACCEPT: 'Ich nehme die Bewährung an. Wiegt mich.',
  DIA_KING_PROVING_ACCEPT_REPLY: 'Dann steigt hinab. Dem Sumpf ist gleich, wessen Farben Ihr tragt — genau darum traue ich seinem Urteil.',
  DIA_KING_PROVING_DECLINE: 'Ein andermal, vielleicht.',
  DIA_KING_PROVING_DECLINE_REPLY: 'Tage sind die eine Münze, die ich nicht verleihe. Kommt wieder, wenn Eure es wert sind, ausgegeben zu werden.',

  // ── stage 1 turn-in ──
  DIA_KING_PROVING_1_01: 'Ich habe den Faulsumpf durchschritten. Hier — ein Horn, geschnitten in der Tiefe.',
  DIA_KING_PROVING_1_02: 'Noch feucht vom Moor. Gut. Papier lügt, Höflinge lügen — ein Horn lügt nicht.',
  DIA_KING_PROVING_1_03: 'Die zweite Wägung also. Im Sumpf hausen Harpyien; ihr Kreischen steigt nachts die Klippen herauf, und meine Wachen verlieren den Schlaf. Bringt sechs von ihnen zum Schweigen.',
  DIA_KING_PROVING_1_04: 'Sechs Harpyien. Der Sumpf wird stiller sein als Euer Hof.',
  DIA_KING_PROVING_1_05: 'Mein Hof ist niemals still. Zielt niedriger, dann mag es Euch gelingen.',

  // ── stage 2 waiting ──
  DIA_KING_CULL_WAIT_01: 'Wegen der Harpyien …',
  DIA_KING_CULL_WAIT_02: 'Ich höre sie noch, also seid Ihr nicht fertig. Sechs, Abenteurer. Ich zähle Schreie, wie andere Männer Schafe zählen.',

  // ── stage 2 turn-in ──
  DIA_KING_PROVING_2_01: 'Der Sumpf ist verstummt. Sechs Harpyien schreien nie wieder.',
  DIA_KING_PROVING_2_02: 'So melden es meine Wachen. Sie schliefen. Ich nicht — ich habe Euch gewogen, und Ihr wiegt schwerer als zuvor.',
  DIA_KING_PROVING_2_03: 'Die dritte Wägung gilt nicht Eurem Arm. Nehmt dieses Schreiben. Das Siegel ist meines; die Worte sind für Bürgermeister Aldric ALLEIN — und für kein Auge, das Tagstunden hält.',
  DIA_KING_PROVING_2_04: 'Ihr legt es ihm bei NACHT in die Hände, wenn die Stadt ihre Türen verriegelt hat. Wenn eine verschlossene Tür einen königlichen Boten aufhält, hat sich die Krone verschätzt — nehmt diese Dietriche, und lasst mich die Lektion nicht bereuen.',
  DIA_KING_PROVING_2_05: 'Ein König, der Dietriche verteilt. Dreamis ist seltsamer, als es aussieht.',
  DIA_KING_PROVING_2_06: 'Ein König, der WISSEN will, welche seiner Mauern halten. Geht. Und brecht Ihr das Siegel, spart Euch den Aufstieg über diese Treppe.',

  // ── stage 3 → the audience ──
  DIA_KING_PROVING_3_01: 'Das Schreiben liegt in Aldrics Händen. Bei Nacht überbracht, das Siegel unversehrt.',
  DIA_KING_PROVING_3_02: 'Ich weiß. Die Beschwerde des Bürgermeisters kam vor Euch an — Ihr habt ihn geweckt. Ausgezeichnet. Im Nachthemd liest ein Mann ehrlicher.',
  DIA_KING_PROVING_3_03: 'Kniet nieder. Tiefe, Stahl und Verschwiegenheit: drei Wägungen, und die Waage schlug kein einziges Mal gegen Euch aus.',
  DIA_KING_PROVING_3_04: 'Erhebt Euch, Schwert des Hofes. Nehmt meinen Siegelring — Stärke und List in einem Band. Türen werden sich ihm öffnen. Für die anderen habt Ihr ja Dietriche.',
  DIA_KING_PROVING_3_05: 'Eure Majestät. Ich will versuchen, das Metall wert zu sein.',
  DIA_KING_PROVING_3_06: 'Ihr habt mich bereits ein Horn gekostet, sechs Harpyien und die gute Laune eines Bürgermeisters. Seid DAS wert.',

  // ── epilogue ──
  DIA_KING_SWORD_01: 'Befehle für das Schwert des Hofes?',
  DIA_KING_SWORD_02: 'Steht, wo ich Euch sehen kann, und bleibt am Leben. Bewährte Klingen sind teuer zu ersetzen — ich habe nachgerechnet.',

  // ── the night writ (hosted on the mayor) ──
  DIA_MAYOR_WRIT_DAY_01: 'Ich trage ein Schreiben unter dem Siegel des Königs … doch nicht für Tagstunden. Vergesst, dass ich sprach.',
  DIA_MAYOR_WRIT_DAY_02: 'Vergessen, dass Ihr spracht? Ihr verkündet ein Königssiegel in meiner Stube und — ach, meinetwegen. Ich habe nichts gehört. Osmund und sein Theater …',
  DIA_MAYOR_WRIT_NIGHT_01: 'Bürgermeister Aldric. Ein Schreiben unter dem Siegel des Königs — in Eure Hände allein, bei Nacht, wie befohlen.',
  DIA_MAYOR_WRIT_NIGHT_02: 'Bei allen Heiligen — es ist nach Mitternacht, meine Tür war VERRIEGELT, und … ja, ja, das ist sein Siegel. Gebt her.',
  DIA_MAYOR_WRIT_NIGHT_03: 'Hm. Mhm. Er hätte das mittags mit einem Botenjungen und einem Keks schicken können. Stattdessen bekomme ich einen Schatten in meiner Schlafkammer. Sagt Seiner Majestät: Sein Punkt ist gemacht — und sein Bote ist FURCHTEINFLÖSSEND.',
  DIA_MAYOR_WRIT_NIGHT_04: 'Er wird über beides entzückt sein. Schlaft wohl, Bürgermeister.'
})
