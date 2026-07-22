import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * SHARED apprenticeship topic — hand-authored German for the STATIC lines,
 * generated for all five master prefixes (SMITH / TRADER / JEWELER / ARMORER /
 * ALCHEMIST — see `apprenticeAskInfos`).
 *
 * NOT translated (deliberately): `_ASK_OTHER`, `_ASK_TALLY` and `_COMMIT_YES` —
 * those lines interpolate live master NAMES at runtime, and a static registry
 * entry would replace the whole line, names and all. They stay English until
 * dialogue lines support i18n params.
 */

const T: Record<string, string> = {
  ASK_01: 'Nimm mich als deinen Lehrling an.',
  ASK_UNPROVEN: 'Lehrling, so so. Ich nehme keinen Mann auf sein Wort — ich nehme ihn auf seine Arbeit. Beweis dich mir erst, dann reden wir.',
  ASK_TALLY_2: 'Aber ich gebe mein Handwerk keinem, der einen guten Tag hatte. Bring DREI Meister dazu, für dich zu bürgen — dann komm wieder und frag anständig.',
  ASK_OFFER: 'Drei Meister sprechen für dich. Das ist nicht nichts — die halbe Stadt würde nicht mal für den eigenen Bruder bürgen.',
  ASK_OFFER_2: 'Wenn du MEIN Handwerk willst, sag es. Aber wisse: Wählst du mich, dann ist das das Ende vom Lied. Kein Davonlaufen an eine andere Werkbank, wenn die Arbeit hart wird.',
  COMMIT_01: 'Nimm mich an. Ich lerne dein Handwerk.',
  COMMIT_NO: 'Hm. Irgendwas hat sich geändert, seit du gefragt hast. Komm wieder, wenn du es geklärt hast.',
  LATER_01: 'Lass es mich überdenken.',
  LATER_02: 'Vernünftig. So etwas übereilt man nicht. Ich bin hier.',
  ONGOING_01: 'Wie läuft die Arbeit, Meister?',
  ONGOING_02: '(brummt) Wie immer — zu viel davon und zu wenig Hände. Ein Glück, dass ich dich genommen hab. Und jetzt hör auf zu schwatzen und mach dich nützlich.'
}

const map: Record<string, string> = {}
for (const master of ['SMITH', 'TRADER', 'JEWELER', 'ARMORER', 'ALCHEMIST']) {
  for (const [suffix, text] of Object.entries(T)) map[`DIA_${master}_APPR_${suffix}`] = text
}
registerDialogueTranslations('de', map)
