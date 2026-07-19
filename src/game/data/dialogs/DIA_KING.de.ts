import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_KING — German translation (parallel script). English source:
 * `DIA_KING.ts`. German voice-over: `public/speech/de/king/<LINE_ID>.ogg`
 * (the mayor's writ lines live under `public/speech/de/town-mayor/`).
 *
 * Register note: the King addresses an unproven commoner with a condescending
 * "du" (G2 Hofton — high status speaks down); the hero answers with "Ihr".
 */

registerDialogueTranslations('de', {
  // ── menu topics ──
  DIA_KING_HELLO: 'Eure Majestät.',
  DIA_KING_ABOUT: 'Warum sitzt die Krone in Dreamis?',
  DIA_KING_PROVING: 'Gebt mir eine Aufgabe.',
  DIA_KING_PROVING_1: 'Ich habe Euer Horn.',
  DIA_KING_CULL_WAIT: 'Wegen der Harpyien …',
  DIA_KING_PROVING_2: 'Die Harpyien sind tot.',
  DIA_KING_PROVING_3: 'Das Schreiben ist überbracht.',
  DIA_KING_SWORD: 'Befehle für das Schwert des Hofes?',
  DIA_KING_EXIT: 'Mit Eurer Erlaubnis. (ENDE)',
  DIA_MAYOR_ROYAL_WRIT: 'Ich trage ein Schreiben unter dem Siegel des Königs.',

  // ── greeting ──
  DIA_KING_HELLO_01: 'Halt. Du stehst vor Osmund, König über Dreamis — und du stinkst nach dem Verlies.',
  DIA_KING_HELLO_02: 'Das sehe ich. Von einer Krone hier oben hat mir niemand erzählt.',
  DIA_KING_HELLO_03: 'Dich hat auch niemand gebeten heraufzusteigen. Sag, was du willst — kurz.',

  // ── about the crown ──
  DIA_KING_ABOUT_01: 'Warum sitzt die Krone in Dreamis?',
  DIA_KING_ABOUT_02: 'Wegen dem, was DARUNTER sitzt. Neun Tiefen, und jede davon hungrig.',
  DIA_KING_ABOUT_03: 'Die Gilde zählt Münzen, der Bürgermeister Stimmen. Einer muss zählen, was heraufklettert.',

  // ── the offer ──
  DIA_KING_PROVING_01: 'Gebt mir eine Aufgabe.',
  DIA_KING_PROVING_02: '(verächtlich) Du? Die Krone gibt ihre Arbeit nicht jedem Herumtreiber, der die Treppe findet.',
  DIA_KING_PROVING_03: 'Trotzdem — belehre mich eines Besseren. Steig hinab in die Neunte Tiefe, den Faulsumpf, und schneide mir ein Horn von den Bestien dort.',
  DIA_KING_PROVING_04: 'Tu das, und ich verschwende vielleicht mehr Worte an dich. Vorher nicht.',
  DIA_KING_PROVING_YES: 'Ich mach\'s.',
  DIA_KING_PROVING_NO: 'Jetzt nicht.',
  DIA_KING_PROVING_ACCEPT: 'Ich mach\'s.',
  DIA_KING_PROVING_ACCEPT_REPLY: 'Dann geh. Dem Sumpf ist gleich, wessen Farben du trägst — mir auch. Noch.',
  DIA_KING_PROVING_DECLINE: 'Jetzt nicht.',
  DIA_KING_PROVING_DECLINE_REPLY: 'Wie du willst … Steig diese Treppe nicht wieder ohne Grund herauf.',

  // ── stage 1 turn-in ──
  DIA_KING_PROVING_1_01: 'Der Faulsumpf. Hier — ein Horn, geschnitten in der Tiefe.',
  DIA_KING_PROVING_1_02: 'Noch feucht vom Moor. Du kannst also laufen und schneiden. Mehr, als ich erwartet habe.',
  DIA_KING_PROVING_1_03: 'Weiter: Im Sumpf hausen Harpyien, und ihr Kreischen raubt meinen Wachen den Schlaf. Bring sechs von ihnen zum Schweigen.',
  DIA_KING_PROVING_1_04: 'Sechs Harpyien. Sonst noch was?',
  DIA_KING_PROVING_1_05: 'Wenn sie tot sind. Vorher nicht.',

  // ── stage 2 waiting ──
  DIA_KING_CULL_WAIT_01: 'Wegen der Harpyien …',
  DIA_KING_CULL_WAIT_02: 'Ich höre sie nachts noch. Sechs, sagte ich. Geh und zähl.',

  // ── stage 2 turn-in ──
  DIA_KING_PROVING_2_01: 'Sechs Harpyien. Der Sumpf ist still.',
  DIA_KING_PROVING_2_02: 'So melden es meine Wachen. Dann bist du nicht völlig unnütz.',
  DIA_KING_PROVING_2_03: 'Die dritte Aufgabe verlangt Verschwiegenheit, nicht Stahl. Dieses Schreiben trägt mein Siegel — es geht an Bürgermeister Aldric, in seine Hände ALLEIN.',
  DIA_KING_PROVING_2_04: 'Überbring es bei NACHT, wenn die Stadt ihre Türen verriegelt hat. Nimm diese Dietriche — eine verschlossene Tür ist keine Ausrede für einen königlichen Boten.',
  DIA_KING_PROVING_2_05: 'Ein König, der Dietriche verteilt.',
  DIA_KING_PROVING_2_06: 'Ein König, der erfährt, welche seiner Mauern halten. Brichst du das Siegel, kannst du dir den Aufstieg sparen.',

  // ── stage 3 → the audience ──
  DIA_KING_PROVING_3_01: 'Das Schreiben liegt in Aldrics Händen. Bei Nacht, Siegel unversehrt.',
  DIA_KING_PROVING_3_02: 'Ich weiß. Seine Beschwerde kam vor dir an — du hast ihn geweckt. Gut.',
  DIA_KING_PROVING_3_03: 'Knie nieder. Tiefe, Stahl, Verschwiegenheit — dreimal gewogen, und die Waage hielt.',
  DIA_KING_PROVING_3_04: 'Erhebe dich, Schwert des Hofes. Nimm meinen Siegelring; Türen werden sich ihm öffnen. Für den Rest hast du Dietriche.',
  DIA_KING_PROVING_3_05: 'Ich versuch, es wert zu sein.',
  DIA_KING_PROVING_3_06: 'Du hast mich ein Horn gekostet, sechs Harpyien und die Laune eines Bürgermeisters. Sieh zu, dass du es bist.',

  // ── epilogue ──
  DIA_KING_SWORD_01: 'Befehle?',
  DIA_KING_SWORD_02: 'Bleib am Leben und in Rufweite. Bewährte Klingen sind teuer zu ersetzen.',

  // ── the night writ (hosted on the mayor) ──
  DIA_MAYOR_WRIT_DAY_01: 'Ich trage ein Schreiben unter dem Siegel des Königs … aber nicht bei Tageslicht. Vergesst, dass ich sprach.',
  DIA_MAYOR_WRIT_DAY_02: '(entrüstet) Vergessen? Ihr nennt ein Königssiegel vor dem ERSTEN Amt der Stadt und — ach, meinetwegen. Ich habe nichts gehört.',
  DIA_MAYOR_WRIT_NIGHT_01: 'Bürgermeister Aldric. Ein Schreiben unter dem Siegel des Königs — in Eure Hände allein, bei Nacht. Wie befohlen.',
  DIA_MAYOR_WRIT_NIGHT_02: 'Bei allen Heiligen — meine Tür war VERRIEGELT. … Ja, das ist sein Siegel. Gebt her.',
  DIA_MAYOR_WRIT_NIGHT_03: 'Hm. Ein Botenjunge am Mittag hätte genügt. Stattdessen findet der Bürgermeister von Dreamis einen Schatten in seiner Schlafkammer — sagt Seiner Majestät, sein Punkt ist gemacht.',
  DIA_MAYOR_WRIT_NIGHT_04: 'Schlaft wohl, Bürgermeister.'
})
