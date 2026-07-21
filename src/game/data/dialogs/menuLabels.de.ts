import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * German for every dialog MENU LABEL (topic + sub-choice) that is authored with
 * an inline `text` (not a legacy `descriptionKey`, which localises via
 * `dream.*` in the locale files). Without these the menu shows the English
 * source in a German game — the gap the player saw.
 *
 * Keyed by the label's translation id: a topic localises off its `DialogueDef.id`,
 * a `choice('CHOICE_ID // …')` off its `CHOICE_ID` (see `DialogueBox` →
 * `translateDialogText`). Consolidated here (rather than per-NPC `DIA_*.de.ts`)
 * because it is a single labels-only pass across many NPCs — `registerDialogueTranslations`
 * merges, so a future full per-NPC `.de.ts` can still add that NPC's spoken lines.
 *
 * Menu-tag convention (German): (Learn)→(Lernen), (Trade)→(Handel),
 * (Signup)→(Anmelden), (END) kept verbatim. Tone follows the g2-speech-model.
 *
 * NOT here: the `DIA_ARMORER_LEARN_*` trophy-skill topics (dynamic `get text()`
 * labels, no static English to translate).
 */
registerDialogueTranslations('de', {
  // ── mage academy: Aetheris / Fontradis / Rykar / Serpentis / Vylan / Zyron ──
  DIA_AETHERIS_HELLO: 'Guten Tag.',
  DIA_AETHERIS_TEACH: 'Welche Zauber kannst du mir beibringen? (Lernen)',
  DIA_AETHERIS_CIRCLE_ASK: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_AETHERIS_EXIT: 'Ich lasse euch beide allein. (END)',
  DIA_FONTRADIS_HELLO: 'Guten Tag.',
  DIA_FONTRADIS_TEACH: 'Welche Zauber kannst du mir beibringen? (Lernen)',
  DIA_FONTRADIS_CIRCLE_ASK: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_FONTRADIS_EXIT: 'Bleib von den Beinen, Heiler. (END)',
  DIA_RYKAR_HELLO: 'Guten Tag.',
  DIA_RYKAR_TEACH: 'Kannst du mir beibringen, Zauber zu formen? (Lernen)',
  DIA_RYKAR_WORK: 'Woran arbeitest du?',
  DIA_RYKAR_EXIT: 'Ich lass dich bei deinen Berechnungen. (END)',
  DIA_SERPENTIS_HELLO: 'Guten Tag.',
  DIA_SERPENTIS_TEACH: 'Welche Zauber kannst du mir beibringen? (Lernen)',
  DIA_SERPENTIS_CIRCLE_ASK: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_SERPENTIS_EXIT: 'Ich habe genug gehört. (END)',
  DIA_VYLAN_HELLO: 'Guten Tag.',
  DIA_VYLAN_TEACH: 'Welche Zauber kannst du mir beibringen? (Lernen)',
  DIA_VYLAN_CIRCLE_ASK: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_VYLAN_EXIT: 'Ich lass dich bei deinem Frost. (END)',
  DIA_ZYRON_HELLO: 'Guten Tag.',
  DIA_ZYRON_TEACH: 'Welche Zauber kannst du mir beibringen? (Lernen)',
  DIA_ZYRON_CIRCLE_ASK: 'Bin ich bereit für den nächsten Zauberkreis?',
  DIA_ZYRON_EXIT: 'Ich lass dich zu deinem Himmel zurück. (END)',

  // ── teachers: Konstantin (magus) / Leoniras (bow) / Theodor (blade) ──
  DIA_KONSTANTIN_HELLO: 'Konstantin.',
  DIA_KONSTANTIN_TEACH: 'Lehre mich die Kunst. (Lernen)',
  DIA_KONSTANTIN_CIRCLES: 'Was ist ein Zauberkreis?',
  DIA_KONSTANTIN_MANA: 'Woher kommt das Mana?',
  DIA_KONSTANTIN_EXIT: 'Ich habe genug gehört. (END)',
  DIA_LEONIRAS_HELLO: 'Leoniras.',
  DIA_LEONIRAS_TEACH: 'Bring mir das Schießen bei. (Lernen)',
  DIA_LEONIRAS_AIM: 'Was macht einen guten Schuss aus?',
  DIA_LEONIRAS_DARK: 'Taugt ein Bogen unten im Verlies?',
  DIA_LEONIRAS_EXIT: 'Ich lass dich in Ruhe. (END)',
  DIA_THEODOR_HELLO: 'Theodor.',
  DIA_THEODOR_TEACH: 'Bring mir das Kämpfen bei. (Lernen)',
  DIA_THEODOR_STYLE: 'Einhänder oder Zweihänder — was ist besser?',
  DIA_THEODOR_SCARS: 'Wo hast du das Kämpfen gelernt?',
  DIA_THEODOR_EXIT: 'Ich bin weg. (END)',

  // ── Alchemist Vera (merchant + trainer) ──
  DIA_ALCHEMIST_HELLO: 'Guten Tag.',
  DIA_ALCHEMIST_TEACH: 'Was kannst du mir beibringen? (Lernen)',
  DIA_ALCHEMIST_TRADE: 'Zeig mir deine Waren. (Handel)',
  DIA_ALCHEMIST_ELIXIRS: 'Was ist ein dauerhaftes Elixier?',
  DIA_ALCHEMIST_FLASKS: 'Warum verkaufst du die Phiolen?',
  DIA_ALCHEMIST_PROVE: 'Ich will mir meinen Platz an deiner Werkbank verdienen.',
  DIA_ALCHEMIST_PROVE_YES: 'Ich kenne meine Kräuter. Du bekommst sie.',
  DIA_ALCHEMIST_PROVE_NO: 'Später.',
  DIA_ALCHEMIST_PROVE_WAIT: 'Wegen deiner Kräuter …',
  DIA_ALCHEMIST_PROVE_DONE: 'Hier — fünf Heilkräuter, fünf Feuerkräuter.',
  DIA_ALCHEMIST_APPR_ASK: 'Nimm mich als deinen Lehrling.',
  DIA_ALCHEMIST_APPR_ONGOING: 'Wie geht die Arbeit voran, Meisterin?',
  DIA_ALCHEMIST_EXIT: 'Ich lass dich arbeiten. (END)',

  // ── Armourer Dorn ──
  DIA_ARMORER_HELLO: 'Guten Tag.',
  DIA_ARMORER_TEACH: 'Kannst du mir etwas beibringen? (Lernen)',
  DIA_ARMORER_LEATHER: 'Wie wird aus einer Haut eine Rüstung?',
  DIA_ARMORER_HIDES: 'Welche Bestien lohnt es sich zu häuten?',
  DIA_ARMORER_SMITH: 'Und was ist mit Gorlan?',
  DIA_ARMORER_PROVE: 'Gib mir eine Aufgabe. Ich will dein Handwerk lernen.',
  DIA_ARMORER_PROVE_YES: 'Acht Häute. Du bekommst sie.',
  DIA_ARMORER_PROVE_NO: 'Noch nicht.',
  DIA_ARMORER_PROVE_WAIT: 'Wegen der Häute …',
  DIA_ARMORER_PROVE_DONE: 'Hier — acht Häute, von meinen eigenen Beutetieren.',
  DIA_ARMORER_PAY: 'Ich habe eine Rüstung gefertigt. Ich will meinen Lohn.',
  DIA_ARMORER_APPR_ASK: 'Nimm mich als deinen Lehrling.',
  DIA_ARMORER_APPR_ONGOING: 'Wie geht die Arbeit voran, Meister?',
  DIA_ARMORER_EXIT: 'Ich lass dich arbeiten. (END)',

  // ── Smith Gorlan ──
  DIA_SMITH_HELLO: 'Guten Tag.',
  DIA_SMITH_TRADE: 'Zeig mir deine Waren. (Handel)',
  DIA_SMITH_PROVE: 'Ich suche Arbeit.',
  DIA_SMITH_PROVE_YES: 'Ich bringe dir das Erz.',
  DIA_SMITH_PROVE_NO: 'Später.',
  DIA_SMITH_PROVE_WAIT: 'Wegen des Eisens …',
  DIA_SMITH_PROVE_DONE: 'Hier ist dein Eisen.',
  DIA_SMITH_PAYME: 'Ich habe eine Waffe geschmiedet. Ich will meinen Lohn.',
  DIA_SMITH_TRADE_TALK: 'Wie wird ein Schwert gemacht?',
  DIA_SMITH_APPR_ASK: 'Nimm mich als deinen Lehrling.',
  DIA_SMITH_APPR_ASK_COMMIT: 'Nimm mich auf. Ich lerne dein Handwerk.',
  DIA_SMITH_APPR_ASK_LATER: 'Lass mich darüber nachdenken.',
  DIA_SMITH_APPR_ONGOING: 'Wie geht die Arbeit voran, Meister?',
  DIA_SMITH_EXIT: 'Ich lass dich arbeiten. (END)',

  // ── Merchant Bartok (general goods) ──
  DIA_TRADER_HELLO: 'Guten Tag.',
  DIA_TRADER_TRADE: 'Zeig mir deine Waren. (Handel)',
  DIA_TRADER_PROVE: 'Man sagt, du nimmst Lehrlinge auf.',
  DIA_TRADER_PROVE_YES: 'In Ordnung. Ich verdiene es mir.',
  DIA_TRADER_PROVE_NO: 'Ich habe Besseres mit meinem Geld vor.',
  DIA_TRADER_PROVE_WAIT: 'Wegen der 250 Gold …',
  DIA_TRADER_PROVE_DONE: 'Zähl nach. 250 Gold, verdient.',
  DIA_TRADER_APPR_ASK: 'Nimm mich als deinen Lehrling.',
  DIA_TRADER_APPR_ONGOING: 'Wie geht die Arbeit voran, Meister?',
  DIA_TRADER_EXIT: 'Ich lass dich in Ruhe. (END)',

  // ── Isolde, the goldsmith (fine-trader + jeweler apprenticeship) ──
  DIA_ISOLDE_HELLO: 'Guten Tag.',
  DIA_ISOLDE_TRADE: 'Zeig mir deine Waren. (Handel)',
  DIA_ISOLDE_TEACH: 'Lehre mich das Goldschmiedehandwerk. (Lernen)',
  DIA_ISOLDE_PROVE: 'Was müsste ich tun, um mich vor dir zu beweisen?',
  DIA_ISOLDE_PROVE_YES: 'Drei Maß Golderz. Du bekommst sie.',
  DIA_ISOLDE_PROVE_NO: 'Ein andermal.',
  DIA_ISOLDE_PROVE_WAIT: 'Wegen deines Golderzes …',
  DIA_ISOLDE_PROVE_DONE: 'Drei Maß Golderz, wie verlangt.',
  DIA_JEWELER_APPR_ASK: 'Nimm mich als deinen Lehrling.',
  DIA_JEWELER_APPR_ONGOING: 'Wie geht die Arbeit voran, Meisterin?',
  DIA_ISOLDE_EXIT: 'Ich lass dich arbeiten. (END)',

  // ── Barracks officer (dynamic-number labels get clean German; the live sum
  //    still shows in the English source + is spoken in the conversation) ──
  DIA_BARRACKS_OFFICER_HELLO: 'Offizier.',
  DIA_BARRACKS_OFFICER_WANTED: 'Offizier.',
  DIA_BARRACKS_OFFICER_PAYFINE: 'Ich bin hier, um die Strafe zu zahlen.',
  DIA_BARRACKS_OFFICER_PAYFINE_SHORT: 'Ich bin hier, um die Strafe zu zahlen.',
  DIA_BARRACKS_OFFICER_WHYFINE: 'Warum schulde ich überhaupt etwas?',
  DIA_BARRACKS_OFFICER_BARRACKS: 'Was geht hier vor?',
  DIA_BARRACKS_OFFICER_LAW: 'Was gilt in dieser Stadt als Verbrechen?',
  DIA_BARRACKS_OFFICER_BORROW: 'Ich kann nicht zahlen. Gibt es einen anderen Weg?',
  DIA_BARRACKS_OFFICER_BORROW_YES: 'Ich nehme an. Du bekommst es zurück.',
  DIA_BARRACKS_OFFICER_BORROW_NO: 'Nein. Ich treibe das Gold selbst auf.',
  DIA_BARRACKS_OFFICER_REPAY: 'Ich komme, um meine Schuld zu begleichen.',
  DIA_BARRACKS_OFFICER_REPAY_SHORT: 'Wegen des Goldes, das ich dir schulde …',
  DIA_BARRACKS_OFFICER_LUMBER: 'Ich bin wieder pleite und kann nicht zahlen. Was nun?',
  DIA_BARRACKS_OFFICER_SELLWOOD: 'Hier ist das Holz, das ich geschlagen habe.',
  DIA_BARRACKS_OFFICER_EXIT: 'Das war\'s. (END)',

  // ── Adventurers' Guild receptionist Aria (townDialogues) ──
  'guild-recep-register': 'Trag mich in die Liste ein. (Anmelden)',
  'guild-recep-rescue': 'Was ist passiert?',
  'guild-recep-stronger': 'Wie werde ich stärker?',
  'guild-recep-start': 'Wo fange ich an?',

  // ── Tropher, the trophy-cutter / thief trainer (his LEARN_* topics are
  //    dynamic get-text labels — localised elsewhere, not here) ──
  DIA_TROPHER_HELLO: 'Tropher.',
  DIA_TROPHER_TEACH: 'Lehre mich dein Handwerk. (Lernen)',
  DIA_TROPHER_MONEY: 'Was bringen Trophäen ein?',
  DIA_TROPHER_EXIT: 'Später. (END)',

  // ── Pickpocketing (shared sub-choices; the "Pickpocket (difficulty)" topic
  //    itself is a dynamic get-text label that localises itself, so it's not
  //    here). Both choice ids are shared across every mark. ──
  DIA_PP_GO: 'Fahr ihm in den Beutel.',
  DIA_PP_ABORT: 'Lass es.'
})
