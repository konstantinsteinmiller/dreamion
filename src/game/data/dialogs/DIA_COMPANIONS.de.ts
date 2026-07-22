import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_COMPANIONS — hand-authored German for the five mezzanine adventurers
 * (party system) + their SVM chatter. Voice-over per companion under
 * `public/speech/de/<comp-id>/<LINE_ID>.ogg`; SVM under `de/svm/`.
 */

// menu labels shared by all five (keyed per dialogue id)
const labels: Record<string, string> = {}
for (const U of ['SYLVIE', 'BORGAR', 'FENN', 'LIX', 'MIRAEL']) {
  labels[`DIA_COMP_${U}_HELLO`] = 'Seid gegrüßt.'
  labels[`DIA_COMP_${U}_TASK`] = 'Brauchst du etwas?'
  labels[`DIA_COMP_${U}_TASK_DONE`] = 'Ich habe, worum du gebeten hast.'
  labels[`DIA_COMP_${U}_JOIN`] = 'Schließ dich meinem Trupp für einen Raubzug an.'
  labels[`DIA_COMP_${U}_LEAVE`] = 'Kehr zur Gilde zurück — ich gehe allein weiter.'
  labels[`DIA_COMP_${U}_EXIT`] = 'Später. (END)'
  labels[`DIA_COMP_${U}_TASK_01`] = 'Brauchst du etwas?'
  labels[`DIA_COMP_${U}_JOIN_01`] = 'Schließ dich meinem Trupp für einen Raubzug an.'
  labels[`DIA_COMP_${U}_LEAVE_01`] = 'Kehr zur Gilde zurück — ich gehe allein weiter.'
}

registerDialogueTranslations('de', {
  ...labels,

  // ── Sylvie, die Feuermagierin ──
  DIA_COMP_SYLVIE_HELLO_01: '(sieht nicht von einem versengten Notizbuch auf) Vorsicht mit dem Ärmel. Er glimmt noch, und es ist mein letzter guter.',
  DIA_COMP_SYLVIE_HELLO_02: 'Du bist eine von den Gilden-Abenteurern?',
  DIA_COMP_SYLVIE_HELLO_03: 'Sylvie. Feuerarbeit — die Sorte, die die Turmmagier ordinär nennen, weil sie tatsächlich etwas umbringt. Willst du was, oder stehst du nur in meinem Licht?',
  DIA_COMP_SYLVIE_TASK_02: 'Du könntest tatsächlich von Nutzen sein. Meine Vorräte sind Asche — wörtlich. Feuer frisst Manakraut, wie die Esse Kohle frisst.',
  DIA_COMP_SYLVIE_TASK_03: 'Bring mir FÜNF Manakräuter, und ich halte dich für einen Kollegen statt für ein Möbelstück. Abgemacht?',
  DIA_COMP_SYLVIE_DONE_01: 'Fünf Manakräuter. Verbrenn sie nicht alle auf einmal.',
  DIA_COMP_SYLVIE_DONE_02: '(riecht an einem, nickt) Sauber gepflückt. Gut. Du hältst deine Seite eines Handels — das ist in dieser Gilde seltener als Talent. Frag mich mal wegen eines Raubzugs.',
  DIA_COMP_SYLVIE_JOIN_OK: 'Ins Dunkel, zur Abwechslung mit jemandem, der was taugt? Na schön. Ich gehe hinter dir — alles VOR dir wird brennen.',
  DIA_COMP_SYLVIE_JOIN_RANK: 'Du bist nicht mal Rang E. Die Gilde gibt dich für keinen Trupp-Raubzug frei, und ich verbrenne kein Mana für Ranglose. Erst klettern.',
  DIA_COMP_SYLVIE_JOIN_FULL: 'Drei in deinem Rücken sind schon ein Auflauf — noch eine Robe, und wir wären ein Umzug. Komm wieder, wenn ein Platz frei ist.',
  DIA_COMP_SYLVIE_LEAVE_02: 'Zurück auf die Galerie also. Stirb nicht ohne mich — das würde sich schlecht in meinen Aufzeichnungen machen.',
  DIA_COMP_SYLVIE_BURNED_01: '(sieht nicht auf) Du. In meinem Notizbuch steht ein einziges Wort neben deinem Namen, und es ist mit Asche geschrieben. Geh.',

  // ── Borgar, der Turm aus Eisen ──
  DIA_COMP_BORGAR_HELLO_01: '(grinst über einen Schild von der Größe einer Tür) Vorsicht in der Schwungbahn von dem Ding. Letzte Woche hab ich einen Rekruten verbeult. Er ist wohlauf. Größtenteils.',
  DIA_COMP_BORGAR_HELLO_02: 'Du bist ein Kämpfer der Gilde?',
  DIA_COMP_BORGAR_HELLO_03: 'Borgar. Ich stelle mich vor Dinge — Monster, Pfeile, schlechte Entscheidungen. Der Beste der Gilde darin. Das Zurückschlagen … der Teil ist noch in Ausbildung.',
  DIA_COMP_BORGAR_TASK_02: 'Willst du dich nützlich machen? Meine Platte säuft Nieten, wie die Taverne mich säuft. Der Schmied lacht, wenn ich nach Kredit frage.',
  DIA_COMP_BORGAR_TASK_03: 'ZEHN Eisenerz von deiner eigenen Spitzhacke, und die Rüstmacher hören auf zu lachen. Schaff das, und wir zwei sind quitt.',
  DIA_COMP_BORGAR_DONE_01: 'Zehn Eisenerz. Deine Platte kann aufhören zu lachen.',
  DIA_COMP_BORGAR_DONE_02: '(wuchtet den Sack hoch, strahlt) Ordentlich Gewicht! Ha! Du gräbst wie einer, der es ernst meint. Also — wenn du eine Wand zwischen dir und den Zähnen brauchst, kennst du meinen Namen.',
  DIA_COMP_BORGAR_JOIN_OK: 'HA! Ja. Du rennst rein, ich steh davor, alle überleben. Größtenteils. Los jetzt.',
  DIA_COMP_BORGAR_JOIN_RANK: 'Gildengesetz, Freund — keine Trupp-Raubzüge unter Rang E. Ich würde trotzdem gehen, aber die Gildenmeisterin sammelt Strafgelder wie Trophäen. Erst aufsteigen.',
  DIA_COMP_BORGAR_JOIN_FULL: 'Schon drei Gefährten? Wo sollte ich da überhaupt STEHEN? Mach einen Platz frei, und ich bin deine Wand.',
  DIA_COMP_BORGAR_LEAVE_02: 'Zurück auf meinen Posten oben. Ruf, wenn sich was Großes vor etwas stellen lassen muss.',
  DIA_COMP_BORGAR_BURNED_01: '(das Grinsen ist weg) Ich habe VOR dir gestanden. Nie wieder. Geh, solange ich mich noch erinnere, warum ich dich mochte.',

  // ── Fenn, der Zähler ──
  DIA_COMP_FENN_HELLO_01: 'Zwölf. So viele Schritte von der Treppe bis hier. Schwer auf dem linken Fuß — alte Stiefel oder eine alte Wunde.',
  DIA_COMP_FENN_HELLO_02: 'Du zählst die Schritte von Fremden?',
  DIA_COMP_FENN_HELLO_03: 'Ich zähle alles. Fenn. Verschossene Pfeile, geborgene Pfeile, bestätigte Abschüsse. Die Zahlen halten einen Schützen ehrlich — und am Leben.',
  DIA_COMP_FENN_TASK_02: 'Du willst irgendwann meinen Bogen an deiner Seite? Dann lös mein Nachschubproblem. Der Pfeilmacher betrügt die Gilde jeden einzelnen Monat.',
  DIA_COMP_FENN_TASK_03: 'FÜNFZEHN Pfeile, gute. Ich werde sie zählen, das ist dir klar. Jeden. Einzelnen.',
  DIA_COMP_FENN_DONE_01: 'Fünfzehn Pfeile. Zweimal gezählt.',
  DIA_COMP_FENN_DONE_02: '(zählt sie trotzdem) … vierzehn, fünfzehn. Alles gerade Schäfte. Du lieferst exakt — das ist das höchste Lob, das ich vergebe. Frag mich nach den tiefen Ebenen.',
  DIA_COMP_FENN_JOIN_OK: 'Bestätigt. Ich halte die hintere Linie — alles, was dich auf fünfzehn Metern auch nur anblinzelt, bekommt Federn.',
  DIA_COMP_FENN_JOIN_RANK: 'Das Brett sagt Rang E vor Trupp-Raubzügen. Ich hab nachgesehen. Zweimal. Komm mit dem Rang wieder, dann komme ich mit dem Bogen.',
  DIA_COMP_FENN_JOIN_FULL: 'Ein Trupp von vieren, dich mitgezählt — voll nach Gildenarithmetik. Zahlen sind Zahlen. Mach einen Platz frei.',
  DIA_COMP_FENN_LEAVE_02: 'Verstanden. Rückkehr zur Galerie. Die Endabrechnung steht auf deinem Brett, bezahlt oder nicht.',
  DIA_COMP_FENN_BURNED_01: 'Eins. So viele Chancen bekommt ein Mensch bei mir. Deine ist verbraucht. Thema geschlossen.',

  // ── Lix, die leisen Finger ──
  DIA_COMP_LIX_HELLO_01: '(taucht lautlos neben dir auf) Hübsche Börse. Schwerer auf der linken Hüfte — du hältst mehr von Gold als von Proviant. Ruhig, ich hab sie nur GEWOGEN.',
  DIA_COMP_LIX_HELLO_02: 'Und du bist?',
  DIA_COMP_LIX_HELLO_03: 'Lix. Schlösser, Taschen, und aus Räumen kommen, bevor das Geschrei anfängt. Die Gilde hält mich für die Türen, die sonst keiner aufkriegt.',
  DIA_COMP_LIX_TASK_02: 'Weißt du was — bring mir drei Dietriche, und ich nenne es ein Vorstellungsgespräch. Meine … verlaufen sich dauernd. Berufsironie.',
  DIA_COMP_LIX_TASK_03: 'DREI Dietriche, Gildenqualität. Der Händler führt sie — oder schnitz dir selbst welche, wenn deine Hände was taugen.',
  DIA_COMP_LIX_DONE_01: 'Drei Dietriche. Versuch, diese zu behalten.',
  DIA_COMP_LIX_DONE_02: '(sie verschwinden irgendwo in ihrem Mantel) Schon weg — siehst du? In Sicherheit. Du tust Gefallen und stellst keine Fragen. Meine liebste Sorte Kollege.',
  DIA_COMP_LIX_JOIN_OK: 'Abgemacht. Ich gehe, wohin du gehst, einen halben Schatten dahinter. Truhen öffnen sich von selbst, wenn ich gute Laune habe.',
  DIA_COMP_LIX_JOIN_RANK: 'Kein Rang E, kein Trupp-Raubzug — und anders als bei mir ist diese Regel das Einzige in der Stadt, das ich nicht knacken kann. Geh das Brett hochklettern.',
  DIA_COMP_LIX_JOIN_FULL: 'Schon drei Schatten hinter dir. Ein vierter stolpert bloß über die anderen drei. Erst Platz schaffen.',
  DIA_COMP_LIX_LEAVE_02: 'Zurück auf den Balkon also. Falls sich deine Taschen später leichter anfühlen — das war ein WITZ. Wahrscheinlich.',
  DIA_COMP_LIX_BURNED_01: '(ausnahmsweise kein Lächeln) Ich bestehle Opfer. Nicht die eigene Crew. Du hast mich zum Opfer gemacht. Wir sind fertig — und zähl deine Finger auf dem Weg raus.',

  // ── Mirael, Licht und Schleier ──
  DIA_COMP_MIRAEL_HELLO_01: '(ruhig, die Hände gefaltet) Du blutest nicht. Gib dem Gewerbe eine Woche — dann such mich schnell.',
  DIA_COMP_MIRAEL_HELLO_02: 'Du bist Heilerin?',
  DIA_COMP_MIRAEL_HELLO_03: 'Mirael. Ich schließe, was das Dunkel öffnet, und rufe einen alten Freund durch den Schleier, wenn der Kampf sich dreht. Einen Freund zur Zeit — der Schleier hat Regeln, und ich auch.',
  DIA_COMP_MIRAEL_TASK_02: 'Wenn du mein Vertrauen verdienen willst, dann auf die Art, die zählt: mit den Kräutern, die diese Gilde am Atmen halten.',
  DIA_COMP_MIRAEL_TASK_03: 'FÜNF Heilkräuter, ganz und ohne Druckstellen. Jedes einzelne davon macht irgendwem den schlimmsten Tag überlebbar.',
  DIA_COMP_MIRAEL_DONE_01: 'Fünf Heilkräuter — ganz gepflückt.',
  DIA_COMP_MIRAEL_DONE_02: '(wendet jedes Blatt behutsam) Ohne Druckstellen, alle fünf. Du hast sie mit Sorgfalt gesammelt, und das sagt mir mehr über dich als jede Kopfgeldliste. Wir sprechen über die tiefen Ebenen, wann immer du willst.',
  DIA_COMP_MIRAEL_JOIN_OK: 'Dann gehe ich mit dir. Bleibt am Atmen, ihr alle — den Rest erledigen das Licht und ich.',
  DIA_COMP_MIRAEL_JOIN_RANK: 'Die Gilde gibt Ranglose für Trupp-Raubzüge nicht frei, und ich trage die Wunden keines Regelbrechers. Erreiche Rang E; ich bin hier.',
  DIA_COMP_MIRAEL_JOIN_FULL: 'Dein Trupp ist schon vollzählig — drei sind, was das Licht und ich zusammenhalten können. Komm wieder, wenn Platz ist.',
  DIA_COMP_MIRAEL_LEAVE_02: 'Nun gut. Ich bin auf der Galerie. Schon die alte Wunde in deiner Seite — ja, ich habe sie bemerkt.',
  DIA_COMP_MIRAEL_BURNED_01: '(leise) Ich hätte dich auf meinem Rücken aus dem Dunkel getragen. Denk daran, wann immer deine Wunden von jetzt an offen bleiben. Sprich mich nie wieder an.',

  // ── the mezzanine chatter + party barks (SVM) ──
  SVM_PARTY_CHAT_1: 'Gestern wieder Ebene sechs. Die Warge werden dreister.',
  SVM_PARTY_CHAT_2: 'Würde die Gilde die Kopfgelder anheben, könnte ich mir einen anständigen Wetzstein leisten.',
  SVM_PARTY_CHAT_3: 'Ich sage nicht, es sind hundert Ebenen. Ich sage, gezählt hat sie keiner.',
  SVM_PARTY_CHAT_4: 'Ein guter Raubzug. Einer. Dann trinke ich eine Woche.',
  SVM_PARTY_CHAT_5: 'Du hältst die Linie, ich nehme die Flanke. Es hat noch kein einziges Mal geklappt, aber der Plan ist solide.',
  SVM_PARTY_HEAL: 'Halt still — das Licht hat dich.',
  SVM_PARTY_SUMMON: 'Komm herüber, alter Freund. Wir brauchen dich.',
  SVM_PARTY_BETRAYED: 'Du erhebst die Hand gegen deine EIGENEN? Wir sind fertig. Für immer.'
})
