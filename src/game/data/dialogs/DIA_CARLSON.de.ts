import { registerDialogueTranslations } from '../../systems/dialogueLang'

/**
 * DIA_CARLSON — German translation (parallel script). English source + logic
 * live in `DIA_CARLSON.ts`. Voice-over drops into
 * `public/speech/de/carlson/<LINE_ID>.ogg`. The harbour hand who receives new
 * arrivals — dry ambient-citizen register, matter-of-fact boasting about the
 * town's hundred-floor dungeon.
 */

registerDialogueTranslations('de', {
  // menu topics
  DIA_CARLSON_HELLO: '…',
  DIA_CARLSON_GUILD: 'Wo finde ich die Abenteurergilde?',
  DIA_CARLSON_DUNGEON: 'Erzähl mir von dem Verlies.',
  DIA_CARLSON_TOWN: 'Was sollte ich über die Stadt wissen?',
  DIA_CARLSON_EXIT: 'Das war alles. (ENDE)',

  // the landing greet
  DIA_CARLSON_HELLO_01: '(mustert dich von oben bis unten) Frisch vom Handelsschiff, was? Noch einer für das Loch im Boden. Seh ich am Blick — halb Hunger, halb Goldfieber.',
  DIA_CARLSON_HELLO_02: 'Das Loch im Boden?',
  DIA_CARLSON_HELLO_03: 'Das VERLIES, Mann. Hundert Ebenen und mehr, senkrecht runter ins Dunkel. Das Größte, was diese Insel hat — die Leute kommen um die halbe Welt, nur um darin zu krepieren.',
  DIA_CARLSON_HELLO_04: 'Die ganze Stadt lebt von der Grube, so oder so. Ich auch — irgendwer muss ja schleppen, was ihr Schatzjäger am Kai liegen lasst.',
  DIA_CARLSON_HELLO_05: 'Dann versuch ich mal, nicht darin zu krepieren.',
  DIA_CARLSON_HELLO_06: '(trocken) Sagen sie alle. Die, die zuhören, halten länger durch. Carlson — ich arbeite am Hafen. Willst du was über Wasser, frag mich. Willst du die Grube, frag die Gilde.',

  // directions to the guild
  DIA_CARLSON_GUILD_01: 'Wo finde ich diese Gilde?',
  DIA_CARLSON_GUILD_02: 'Durchs Hafentor und die Hauptstraße rauf — immer weiter. Vorbei am Markt, vorbei am Brunnenplatz, steig weiter, bis du fast an der Nordmauer bist.',
  DIA_CARLSON_GUILD_03: 'Große Halle auf der Ostseite, Banner überm Tor. Nicht zu verfehlen — und stehst du am Nordtor, HAST du sie verfehlt, und die halbe Straße hat zugesehen.',
  DIA_CARLSON_GUILD_04: 'Verstanden.',
  DIA_CARLSON_GUILD_05: 'Red mit der Gildenmeisterin am Tresen. Und lass auf dem Weg die Finger von den Marktständen — die Miliz hier versteht keinen Spaß.',

  // the dungeon
  DIA_CARLSON_DUNGEON_01: 'Dieses Verlies — was sollte ich wissen?',
  DIA_CARLSON_DUNGEON_02: 'Meins ist es nicht, den Göttern sei Dank. Hundert Ebenen und mehr, jede gemeiner als die davor. Den Boden hat keiner gesehen — die erste Ebene dafür schon viele, von der falschen Seite ihres eigenen Bluts aus.',
  DIA_CARLSON_DUNGEON_03: 'Der Weg runter liegt in der Stadt, hinterm Platz. Aber die Gilde führt Buch, wer tief runter darf — kein Rang, keine Tiefe. Die Ordnung hält die Zahl der Särge erträglich.',
  DIA_CARLSON_DUNGEON_04: 'Und der Schatz?',
  DIA_CARLSON_DUNGEON_05: '(zuckt die Schultern) Echt genug. Jede Woche kommt Reichtum den Schacht rauf — in manchen Wochen mehr davon als Leichen. Das ist die ganze Stadt, Fremder: Gold rauf, Narren runter.',

  // the town
  DIA_CARLSON_TOWN_01: 'Irgendwas über die Stadt selbst, das man wissen sollte?',
  DIA_CARLSON_TOWN_02: 'Das Marktviertel liegt hinterm Hafentor — Händler, die Kaserne, die Taverne. Handwerker in der Stadtmitte: Schmied, Waffenkammer, Alchemistin. Die feinen Leute halten sich an die Oberstadt und das Plateau bei der Burg. Die riechen den Fisch an dir, bevor sie dich sehen.',
  DIA_CARLSON_TOWN_03: 'Um zehn Glocken schließen die Türen, und die Wache läuft die ganze Nacht. Was immer du nach Einbruch der Dunkelheit tust — tu es leise, sonst frisst die Strafe dein Kopfgeld.'
})
