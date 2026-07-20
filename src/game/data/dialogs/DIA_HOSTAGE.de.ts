import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_HOSTAGE — German translation (parallel script). English source + logic
 * live in `DIA_HOSTAGE.ts`. Voice-over drops into
 * `public/speech/de/hostage-girl/<LINE_ID>.ogg`. A frightened, grateful child —
 * the friendly-soul exception to the g2 contempt model.
 */

registerDialogueTranslations('de', {
  // menu topics
  DIA_HOSTAGE_RESCUE: '…',
  DIA_HOSTAGE_BANDITS: 'Erzähl mir von den Banditen.',
  DIA_HOSTAGE_HOME: 'Wo ist dein Zuhause?',
  DIA_HOSTAGE_EXIT: 'Dann geh. Pass auf dich auf. (ENDE)',

  // rescue
  DIA_HOSTAGE_RESCUE_01: 'Danke, dass du mir hilfst, Fremder! Ich hatte solche Angst — ich dachte, ich würde meine Familie nie wiedersehen.',
  DIA_HOSTAGE_RESCUE_02: '(ruhig) Du bist jetzt in Sicherheit. Wer waren die?',
  DIA_HOSTAGE_RESCUE_03: 'Banditen. Sie haben mich vor zwei Tagen von der Waldstraße verschleppt — mein Vater solle zahlen, um mich zurückzukriegen. Ich hab sie durch die Gitter darüber lachen hören.',
  DIA_HOSTAGE_RESCUE_04: 'Dein Vater behält sein Gold. Kannst du laufen?',
  DIA_HOSTAGE_RESCUE_05: 'Ja. Da oben am Weg ist ein blaues Licht — von da aus find ich nach Hause. Hier, nimm das. Es ist alles, was ich bei mir hab, und du hast es mehr als verdient.',
  DIA_HOSTAGE_RESCUE_06: 'Dein Gesicht vergess ich nicht. Niemals.',

  // bandits
  DIA_HOSTAGE_BANDITS_01: 'Die Männer, die dich verschleppt haben — wie viele?',
  DIA_HOSTAGE_BANDITS_02: 'Eine Handvoll. Der Große mit der Narbe hat die Befehle gegeben — er trug den Schlüssel am Gürtel und ließ die anderen nicht an mich ran. Um den hast du dich ja jetzt gekümmert.',
  DIA_HOSTAGE_BANDITS_03: 'Sie sagten, der Wald sei voll von ihresgleichen. Bitte — sei vorsichtig da draußen.',

  // home
  DIA_HOSTAGE_HOME_01: 'Wohin gehst du?',
  DIA_HOSTAGE_HOME_02: 'Ein Hof, hinter der Stadt. Meine Mutter steht am Tor — das tut sie immer. Vom blauen Licht aus kenn ich den Weg; vor der Straße hab ich keine Angst mehr.'
})
