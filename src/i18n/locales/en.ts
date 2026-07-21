// English source bundle. Single source of truth for translation keys — every
// new player-facing string gets a key here first; the per-language files in
// this folder mirror the shape. Vite ships each non-English locale as its own
// lazy chunk (see `src/i18n/index.ts`).
export default {
  'dream': {
    'actions': {
      'interact': 'Interact',
      'pickUp': 'Pick up',
      'open': 'Open',
      'read': 'Read',
      'talk': 'Talk',
      'pickLock': 'Pick lock'
    },
    'mobsi': {
      'chest': 'Chest',
      'door': 'Door',
      'crate': 'Crate',
      'barrel': 'Barrel',
      'wardrobe': 'Wardrobe',
      'search': 'Search',
      'picking': 'Picking the lock…',
      'take': 'Take',
      'takeAll': 'Take all',
      'store': 'Store',
      'storeAll': 'Store all',
      'yourBag': 'Your Bag',
      'transferHint': 'Click: 1 · Shift+click: 10 · ⏏/⤓: whole stack',
      'empty': 'Empty',
      'needKey': 'Locked. You need the right key.',
      'keyUsed': 'Unlocked with the key.',
      'unlockedToast': 'Unlocked!',
      'lockpickBroke': 'Your lockpick broke!',
      'noLockpicks': 'No lockpicks left.',
      'lockpicksLeft': 'Lockpicks',
      'locked': 'Locked'
    },
    'combat': {
      'parried': 'Parried!',
      'defeated': 'You black out… the dream pulls you back.',
      'noAmmo': 'Out of ammunition.',
      'noMana': 'Not enough mana.',
      'circleTooLow': 'You have not learned this magic circle yet.',
      'spellUnknown': 'You do not know this spell.',
      'manaWell': 'Mana Well'
    },
    'minigames': {
      'title': 'Arcade',
      'play': 'Play',
      'common': {
        'close': 'Close',
        'newGame': 'New Game',
        'restart': 'Restart',
        'youWin': 'You win!',
        'gameOver': 'Game Over',
        'score': 'Score',
        'moves': 'Moves'
      },
      'stones': {
        'title': 'Runestones',
        'howto': 'Tap a stone to flip it and its neighbours — clear them all.'
      },
      'monster2048': {
        'title': 'Monster Merge',
        'howto': 'Slide to merge matching monsters into fiercer ones.'
      },
      'match3': {
        'title': 'Gem Match',
        'howto': 'Swap gems to line up three or more of a kind.'
      }
    },
    'spells': {
      'fireBolt': 'Fire Bolt',
      'iceBolt': 'Ice Bolt',
      'fireball': 'Fireball',
      'iceLance': 'Ice Lance',
      'zap': 'Zap',
      'thunderbolt': 'Thunderbolt',
      'healLight': 'Lesser Healing',
      'heal': 'Healing',
      'summonWolf': 'Summon Wolf',
      'summonIceGolem': 'Summon Ice Golem',
      'fireStorm': 'Fire Shower',
      'pyrokinesis': 'Pyrokinesis',
      'fireRain': 'Rain of Fire',
      'iceCube': 'Ice Cube',
      'iceWave': 'Ice Wave',
      'thunderstorm': 'Thunderstorm',
      'summonGuardian': 'Summon Guardian',
      'summonGolem': 'Summon Golem'
    },
    'progress': {
      'lp': 'Learning Points',
      'xp': 'Experience',
      'level': 'Level',
      'learn': 'Learn',
      'sheet': 'Character',
      'levelUp': 'Level up! +10 LP',
      'xpGain': '+{n} XP',
      'circleRequired': 'Circle {n} required',
      'noLp': 'Not enough learning points.',
      'capReached': 'Your teacher cannot teach you more.'
    },
    'talents': {
      'spellcraft': 'Spell Shaping',
      'circle': 'Magic Circle',
      'sneak': 'Sneak',
      'acrobatics': 'Acrobatics',
      'pickpocket': 'Pickpocket',
      'lockpicking': 'Lockpicking',
      'skinning': 'Skinning',
      'hornCutting': 'Horn Cutting',
      'tanning': 'Tanning',
      'hardening': 'Leather Hardening',
      'scrollwriting': 'Scroll-Writing',
      'armorCraft': 'Armourer'
    },
    'dia': {
      'you': 'You',
      'advance': 'Click to continue',
      'exit': 'That\'s all. (END)',
      'town': {
        'merchant1': 'You buying something, or just blocking my stall?',
        'smith1': 'Make it quick — the iron won\'t wait. What do you need?',
        'bjoern1': 'Steel, haft or string — if it swings, draws or throws, I\'ve got it. Have a look.',
        'citizen1': 'I don\'t know you. And I\'ve got work enough without strangers.',
        'citizen2': 'Suit yourself.',
        'guard1': 'Keep moving. We\'ve got enough riff-raff in town already.',
        'guard2': 'Easy. I\'m going.',
        'noble1': '(looks you up and down) You\'re not of the high families. Mind you don\'t touch anything.',
        'noble2': 'Wouldn\'t dream of it.',
        'mayor1': 'I govern Dreamis, and my time is not YOURS. State your business — briefly.',
        'mayor2': 'I\'ll keep it short.',
        'tradeLine': 'Have a look. Prices are what they are.'
      },
      'dungeon': {
        'intro1': 'Another one for the caves, eh? That portal leads down. Cut down what lurks there and find the portal to the next depth.',
        'intro2': 'Take this — a Scroll of Return. Saves you the long march back down. Lose it, and that\'s YOUR problem.',
        'intro3': 'If your scrolls run out, the entrance portal dumps you back in Dreamis — never on a floor you left behind. So don\'t waste them.',
        'jumpIntro': 'Well? Which depth? I haven\'t got all day.',
        'gotScroll': 'I\'ll hold on to it.'
      },
      'guild': {
        'hello1': '(doesn\'t look up) Adventurers\' Guild. Guildmistress Aria — I keep the ledger. YOU I\'ve never heard of.',
        'hello2': 'Take a bounty from the board, come back alive, and you climb — F up to SS. You start at the bottom, like everyone.',
        'boardLine': 'That\'s what\'s posted. Mind the deadlines — the guild doesn\'t pay for excuses.',
        'rankInfo': 'Rank {rank}, {pts} guild points. Next trial at {next}. That\'s what the ledger says — no more, no less.',
        'rankMax': 'Rank SS. The ledger goes no higher. Don\'t expect a parade.',
        'rankReady': 'Your points are in order — the rank-up trial stands open. Whether you survive it is your affair.',
        'trialBrief': 'The trial: a labyrinth to solve, or a camp to break. Plenty walk in. Fewer walk out.',
        'trialGo': 'The portal\'s open. Go on, then — and if you come back, come back a rank higher.'
      },
      'gwen': {
        'helloChoice': 'What are you staring at?',
        'hello1': '(looks you over) Another drifter. The dream washes up all sorts these days.',
        'hello2': 'Just passing through.',
        'questChoice': 'You look like you\'ve got a problem.',
        'quest1': 'I lost a silver ring by the old pond. My knees are too old to crawl in the mud after it.',
        'quest2': 'Fetch it, and there\'s a few coins in it for you. You\'re not doing anything useful anyway.',
        'acceptChoice': 'I\'ll find your ring.',
        'accept': 'Consider it done.',
        'acceptReply': 'Well then. Off with you — the pond\'s not getting any closer.',
        'declineChoice': 'Find it yourself.',
        'decline': 'Not my problem.',
        'declineReply': '(snorts) Useless. Like all the rest of them.',
        'turninChoice': 'I found your ring.',
        'turnin': 'Here. Your ring.',
        'turninReply': 'So you CAN make yourself useful. Here — that\'s what it\'s worth to me. Not a coin more.',
        'thanksChoice': 'Still got your ring?',
        'thanks': 'The ring\'s back where it belongs. Don\'t expect me to sing about it.'
      },
      'rook': {
        'talkChoice': 'What is this place?',
        'talk1': '(shrugs) Echoes, stranger. Nothing here is quite real — best not to poke at it.',
        'talk2': 'Noted.'
      },
      'edgar': {
        'helloChoice': 'Show me your wares.',
        'hello1': 'You got coin? Then we can talk. Coin\'s coin, even in a dream.',
        'tradeChoice': 'Let\'s see your goods. (Trade)',
        'trade1': 'Look, don\'t grab. Everything has its price.'
      },
      'warden': {
        'helloChoice': 'Warden.',
        'hello1': '(eyes you) I know your sort. Keep your blade sheathed in town, or you\'ll answer to ME.',
        'payChoice': 'About my fine.',
        'noCrime': 'Nothing on the books for you. See it stays that way.',
        'paid': '{n} gold — counted and settled. The guards will let it rest. Next time it costs you more.',
        'noGold': 'You\'re {n} gold short. No gold, no peace — out of my sight.'
      },
      'mara': {
        'helloChoice': 'You Mara?',
        'hello1': '(sizes you up) You don\'t look busy. Good — I\'ve got a job nobody else will take.',
        'questChoice': 'What kind of job?',
        'quest1': 'My ring\'s gone — lost somewhere near here. Find it, and I\'ll part with some gold. And don\'t get ideas about keeping it.',
        'accept': 'I\'ll keep my eyes open.',
        'turninChoice': 'I found your ring.',
        'turnin': 'Here it is.',
        'turninReply': '(counts the coins twice) There. Paid — and don\'t come asking for more.'
      },
      'bran': {
        'helloChoice': 'Bran.',
        'hello1': 'Wolves at the outskirts again. And the guards? Sitting behind their walls, as always.',
        'questChoice': 'I could handle a few wolves.',
        'quest1': 'YOU? (snorts) Fine. Kill the pack and I\'ll pay — if you come back at all.',
        'accept': 'The wolves are as good as dead.',
        'turninChoice': 'The wolves are dead.',
        'turnin': 'The pack\'s dead. Pay up.',
        'turninReply': 'Hm. Good for something after all. Here — your gold, as agreed.'
      }
    },
    'crime': {
      'resident': 'Resident',
      'guard': 'Town Guard',
      'warden': 'Warden',
      'theftSeen': 'You were seen stealing!',
      'guardsHostile': 'The guards turn on you!',
      'intrusionAlarm': 'Intruder! The guards are called!'
    },
    'journal': {
      'title': 'Journal', 'active': 'Active', 'done': 'Done', 'notes': 'Notes',
      'empty': 'Nothing here yet.', 'chapter': 'Chapter', 'chapterAdvance': 'Chapter Obelisk',
      'chapterNow': 'Chapter {n} begins.', 'questDone': 'Quest complete!'
    },
    'quest': {
      'lostRing': {
        'name': 'The Lost Ring',
        'e1': 'Mara asked me to find her lost ring somewhere nearby.',
        'e2': 'I returned the ring to Mara.',
        'done': 'Mara rewarded me for the ring.'
      },
      'wolfHunt': {
        'name': 'The Wolf Threat',
        'e1': 'Bran wants me to slay the wolves menacing the outskirts.',
        'progress': 'Wolves slain: {n}/{total}.',
        'cleared': 'The wolf pack is dead.',
        'done': 'Bran paid me for clearing the wolves.'
      },
      'apprenticeSmith': {
        'name': "Smith Gorlan's Iron",
        'e1': 'Smith Gorlan judges hands by their iron, not their words. He wants {n} good iron ore from the depths — bring them and he will vouch for me.',
        'done': 'Gorlan weighed the ore and found it honest. He gives his word for me — one master closer to an apprenticeship.'
      },
      'apprenticeTrader': {
        'name': "Bartok's Coin",
        'e1': "Bartok says a trader's whole art is turning coin into more coin. He wants to see 250 gold I earned myself, all at once — he'll hand it back with interest.",
        'done': "Bartok counted the coin, found it honestly earned, and gave it back with fifty on top. He vouches for me — one master closer to an apprenticeship."
      },
      'apprenticeJeweler': {
        'name': "Isolde's Eye",
        'e1': "Isolde judges a goldsmith by the eye. She wants three good measures of raw gold ore — proof I can tell true metal from fool's dross myself.",
        'done': "Isolde turned the ore to the light, found not a fleck of pyrite, and gave her word for me — one master closer to an apprenticeship."
      },
      'kingsProving': {
        'name': "The King's Proving",
        'e1': 'King Osmund will weigh my worth. First: walk the Rotting Mire, the ninth depth, and cut a horn from the beasts of the deep as proof.',
        'e2': 'The King accepted the horn. Second weighing: silence six harpies of the Mire — his sentries lose sleep to their screaming.',
        'e3': 'Six harpies scream no more. The King entrusted me with a sealed writ for Mayor Aldric — into his hands ALONE, strictly by night, when the town has locked its doors. He gave me lockpicks with it.',
        'e4': 'The writ is in Mayor Aldric\'s hands, delivered by night with the seal unbroken. The King awaits me for a final audience.',
        'done': 'King Osmund named me Sword of the Court and pressed his own signet into my palm — strength and cunning in one band.'
      },
      'queensFavour': {
        'name': "The Queen's Favour",
        'e1': 'Queen Ysolde requires certain fine things a crown cannot be seen haggling for. First: a stem of King\'s Sorrel — Vera keeps one under glass, the deep grows more.',
        'e2': 'The Queen settled the sorrel account with interest. Next: three Essences of Healing for the poorhouse by the harbour — Bartok and Vera both stock them.',
        'e3': 'The alms draughts are delivered. Last and dearest: one bear\'s fell for her winter mantle. Bears wear them; the Armoury teaches the skinning that takes them.',
        'done': 'A flower, mercy, and a bear. Queen Ysolde gave me the amulet from her own throat — so the whole plateau can see where I stand with her.'
      },
      'heirsGauntlet': {
        'name': "The Heir's Gauntlet",
        'e1': 'Princess Ravenna offers her gauntlet: three rungs, no bowing. Rung one — come back worth twenty-five, strength or dexterity. Theodor and Leoniras teach at the guild.',
        'e2': 'The Princess measured my stance and moved me up. Rung two: eight wargs from the Mountain dark, by my own hand — the guild\'s ledger will vouch.',
        'e3': 'Eight wargs down, and she had already checked the ledger. Final rung: four ice wolves of the Frozen Waste — faster, colder, and they hunt back.',
        'done': 'I beat all three rungs of the Heir\'s Gauntlet. Ravenna handed me her own victor\'s draught — and promised me a real spar.'
      },
      'apprenticeAlchemist': {
        'name': 'Alchemist Vera\'s Proving',
        'e1': 'Alchemist Vera takes a hand on its work, not its word. She wants five healing herbs and five fire herbs — picked clean, cut at the stem, no wilt — to prove I can tell one green from another.',
        'done': 'Vera turned every leaf over and found no fault. My eye for herbs is proven, and she will vouch for me.'
      },
      'firstScrolls': {
        'name': 'My First Magic Scrolls',
        'e1': 'Haynold taught me to write magic scrolls and set me a first task: gather the reagents for my first recipe and inscribe the scroll at a writing desk. He handed me a recipe scroll — I must READ it first to learn which ingredients it needs.',
        'e2': 'I read the recipe. The Fireball scroll takes one blank scroll, two Fire Herbs and one Fire Root. Grind the herbs in a mortar, mix in a little alcohol from the desk for magic ink, then draw the rune to inscribe it.',
        'done': 'I wrote my first magic scroll. Haynold\'s craft is mine now.'
      },
      'apprenticeArmorer': {
        'name': "Armourer Dorn's Trial",
        'e1': 'Armourer Dorn takes a man on his work, not his word. He wants eight skins — cut from beasts I hunted and skinned myself, and taken clean.',
        'done': 'I brought Dorn eight clean skins off my own kills. He judged my hands worth teaching and will vouch for me.'
      }
    },
    'note': {
      'scrollwriting': {
        'name': 'Magic Scroll Writing',
        'text': 'Haynold taught me the art of writing magic scrolls. The steps:\n\n1. Every scroll starts from a RECIPE — read a recipe scroll to learn it (buy or find them; Haynold sells a few).\n2. Gather a blank scroll and the recipe\'s reagents.\n3. Grind the reagents in a mortar and mix in a little alcohol from the writing desk to make magic ink.\n4. At the writing desk, draw the spell\'s rune from the recipe to inscribe the scroll.\n\nTip: a written scroll is one-use, but costs only a fraction of the spell\'s mana — keep a few for hard fights.'
      },
      'runecraft': {
        'name': 'Rune Making',
        'text': 'The mages of the tower taught me the rune path. The steps:\n\n1. A rune begins with a RECIPE — only a mage proficient in that school of magic can teach it (fire, ice, lightning, summoning, healing — each master keeps his own).\n2. Gather a BLANK RUNE STONE and the recipe\'s reagents.\n3. At the RUNE SHRINE — the brass orrery in the mage tower — bind the spell into the stone.\n4. A finished rune is forever: it casts off my mana as often as I can pay it, but only within the magic circles I have mastered.\n\nTip: the circle teachers also sell their judgement — ask what the next circle costs in Learning Points.'
      }
    },
    'trade': {
      'merchantGoods': 'Merchant',
      'yourGoods': 'Your goods',
      'buying': 'Buying',
      'selling': 'Selling',
      'youPay': 'You pay',
      'youGet': 'You receive',
      'evenTrade': 'Even trade',
      'confirm': 'Trade',
      'merchantGold': 'Merchant gold',
      'merchantBroke': 'The merchant is out of gold.',
      'sellsFor': 'Sells for'
    },
    'ai': {
      'sneaking': 'Sneaking',
      'sneakOn': 'You start to sneak.',
      'sneakOff': 'You stand up.'
    },
    'hotbar': {
      'empty': 'Nothing to use'
    },
    'map': {
      'none': 'You have no map of this area.',
      'close': 'Press M or click to close',
      'town': 'Dreamis & Surrounds',
      'floor1': 'Dungeon — The Caves',
      'floor2': 'Dungeon — The Mountain',
      'floor3': 'Dungeon — The Forest',
      'floor4': 'Dungeon — The Crypt',
      'floor5': 'Dungeon — The Abyss',
      'floor6': 'Dungeon — The Fungal Deep',
      'floor7': 'Dungeon — The Volcano',
      'floor8': 'Dungeon — The Frozen Waste',
      'floor9': 'Dungeon — The Rotting Mire',
      'lm': {
        'barracks': 'Barracks', 'prison': 'Prison', 'trader': 'Trader', 'tavern': 'Tavern',
        'smithy': 'Smithy', 'armoury': 'Armoury', 'alchemist': 'Alchemist', 'huntersLodge': "Hunter's Lodge",
        'courthouse': 'Courthouse', 'mayorManor': 'Mayor Manor', 'fineGoods': 'Fine Goods', 'estate': 'Estate',
        'mageTower': 'Mage Tower', 'guild': 'Adventurers Guild', 'farmhouse': 'Farmhouse',
        'entrance': 'Entrance', 'exit': 'Descent', 'boss': 'Lair'
      }
    },
    'books': {
      'close': 'Press Esc or click to close',
      'bookWorld': {
        'title': 'The Dreaming Land',
        'p1': 'They say Dreamis was not built so much as remembered. The first settlers woke on this shore with the shape of the town already in their minds — the fountain square, the guild hall, the tower of the mages — as though the land had dreamt itself and needed only hands to make it real.\n\nWhether that is history or a tale for children no one can now say. But stand in the quiet of the hall at dusk, and you may feel it: that Dreamis is dreaming still, and that we are the dream.'
      },
      'bookFounding': {
        'title': 'The Founding of Dreamis',
        'p1': 'In the years after the Great Sundering, when the old roads lay broken and the coast was black with wreck-timber, a band of survivors put in at this sheltered bay and would go no further.\n\nThey raised a palisade against the wolves, dug a well in what is now the fountain square, and named the place Dreamis — for they said the land had come to them in a dream, and would not let them wake until they built upon it.',
        'p2': 'The wall came stone by stone, each family answering for a span of it. The smithy was first of the trades, then the tavern, then the market — and last the Guild, whose adventurers keep the deep places from spilling their horrors up into the light.\n\nRemember this when you walk the streets: every cobble was laid by a hand that meant to stay.'
      },
      'bookDescents': {
        'title': 'On the Nine Descents',
        'p1': 'Beneath the town the earth is hollow, and hollow in nine layers, each darker and older than the last. The scholars name them the Nine Descents.\n\nThe upper caves are only beasts and damp. Below them the mountain hall, the whispering forest, and the crypt where the dead do not lie still. Deeper yet the Abyss, and things that were sealed there for good reason.',
        'p2': 'No survey of the lower floors is complete, for few who chart them return. What maps exist are dear, and dearer still is the sense to turn back.\n\nCarry light. Carry a blade you trust. And when the air turns cold and sweet at once, know that you have gone deep enough.'
      },
      'noticeBounty': {
        'title': 'Notice — By Order of the Militia',
        'p1': 'BE IT KNOWN to all who pass:\n\nDrawing a blade within the walls of Dreamis is a crime against the peace. Offenders will be fined at the barracks, and repeat offenders gaoled.\n\nThe Guild pays honest coin for honest work below. Take your steel to the depths, not to your neighbours.\n\n— Captain of the Watch'
      }
    },
    'save': {
      'saved': 'Quick-saved',
      'loaded': 'Quick-loaded',
      'none': 'No quick save'
    },
    'dungeon': {
      'portalTown': 'Portal to Dreamis',
      'portalNext': 'Portal — Floor 2',
      'leave': 'Return to Dreamis',
      'descend': 'Descend to Floor 2',
      'floor2Soon': 'The way down is sealed — Floor 2 comes later.',
      'returned': 'You step back into the dungeon.',
      'defeated': 'You have been defeated…',
      'portal': 'Dungeon Portal',
      'enter': 'Enter the dungeon',
      'jumpAsk': 'Send me down to a floor…',
      'jumpFloor': '▾ Floor {floor}',
      'guideName': 'Warden Ksenia',
      'intro1': 'This portal leads into the caves below. Cut down what lurks there and find the portal to the next depth.',
      'intro2': 'To slip back in without the long walk, use a Scroll of Return. Here — take this one.',
      'intro3': 'If your scrolls run out, the entrance portal carries you home to Dreamis — never to a floor you left behind.',
      'gotScroll': 'Received: Scroll of Return',
      'floorLabel': 'Floor',
      'themeCave': 'Caves',
      'themeMountain': 'Mountains',
      'themeForest': 'Forest',
      'themeCrypt': 'Catacombs',
      'themeDepths': 'The Abyss',
      'themeFungal': 'Mycelium Deeps',
      'themeVolcano': 'The Caldera',
      'themeGlacier': 'The Frozen Waste',
      'themeSwamp': 'The Rotting Mire',
      'themeHighlands': 'The Cyclops Highlands',
      'themeBloomhollow': 'The Hollow Bloom',
      'deepest': 'This is the deepest floor for now.',
      'burning': 'Burning! Get off the lava!',
      'freezing': 'Freezing! Get off the ice!',
      'trapped': 'Snared in the bog!',
      'gatesFall': 'Iron gates crash down — there is no way out!',
      'bossEncounter': 'Boss encountered!',
      'bossDoorOpen': 'Stone grinds on stone — a hidden door beyond the arena rumbles open!',
      'struggle': 'Struggle free! — mash W A S D',
      'freed': 'You wrench free of the mud.',
      'monCrawler': 'Cave Crawler',
      'monLurker': 'Cave Lurker',
      'monGuardian': 'Cave Guardian',
      'monWarg': 'Mountain Warg',
      'monOgre': 'Crag Ogre',
      'monSkeleton': 'Risen Skeleton',
      'monSkeletonMage': 'Skeleton Mage',
      'monSkeletonWolf': 'Bone Wolf',
      'monSaurian': 'Marsh Saurian',
      'monSlimeKing': 'Slime King',
      'monHydra': 'Bog Hydra',
      'monDragon': 'Dragon',
      'monStalker': 'Forest Stalker',
      'monBandit': 'Forest Bandit',
      'monMarauder': 'Bandit Marauder',
      'monWight': 'Crypt Wight',
      'monRevenant': 'Bone Revenant',
      'monHellhound': 'Hellhound',
      'monDreadKnight': 'Dread Knight',
      'monAbyssalTitan': 'Abyssal Titan',
      'monSporeling': 'Sporeling',
      'monMyconid': 'Myconid Brute',
      'monSporeColossus': 'Spore Colossus',
      'monMagmaHound': 'Magma Hound',
      'monEmberWraith': 'Ember Wraith',
      'monMoltenColossus': 'Molten Colossus',
      'monIceWolf': 'Ice Wolf',
      'monIceBear': 'Ice Bear',
      'monIceGolem': 'Ice Golem',
      'monSwamprat': 'Swamp Rat',
      'monHarpy': 'Mire Harpy',
      'monSwampGolem': 'Bog Golem',
      'monCyclops': 'Cyclops',
      'monGoblin': 'Goblin',
      'monGnome': 'Cave Gnome',
      'monMolerat': 'Molerat',
      'monOrc': 'Orc Warrior',
      'monThornyBear': 'Thorny Bear',
      'monShadowBear': 'Shadow Bear',
      'monDragonfly': 'Giant Dragonfly',
      'monDireWolf': 'Dire Wolf',
      'monGoblinWarrior': 'Goblin Warrior',
      'monGoblinElite': 'Goblin Chieftain',
      'monOrcScout': 'Orc Scout',
      'monOrcShaman': 'Orc Shaman',
      'monSporeCrawler': 'Spore Crawler',
      'monSporeBat': 'Spore Bat',
      'monGasbagFungus': 'Gasbag Fungus',
      'monMyconiteKnight': 'Myconite Knight',
      'monFungalMatriarch': 'Fungal Matriarch',
      'poiShrine': 'Old Shrine',
      'poiRuin': 'Ruined Arch',
      'poiSpring': 'Clear Spring',
      'poiCamp': 'Hunters\' Camp',
      'poiOak': 'The Great Oak',
      'poiBanditCamp': 'Bandit Camp',
      'cage': 'Cage', 'hostageName': 'Frightened Girl',
      'cageUnlock': 'Unlock the cage', 'cageLockedNoKey': 'Locked — the bandits have the key', 'cageOpened': 'The cage door swings open.', 'cageNeedKey': 'You need the cage key.',
      'hostageQuest': 'The Caged Girl', 'hostageStart': 'Bandits have caged a young girl in their forest camp. Cut them down, take the key, and set her free.', 'hostageDone': 'I freed the girl from the bandits\' cage. She is making her own way home.',
      'plunder': 'Plunder'
    },
    'guild': {
      'title': 'Adventurers\' Guild',
      'rank': 'Rank',
      'board': 'Notice Board',
      'read': 'Read the board',
      'available': 'Available Bounties',
      'active': 'Active Bounties',
      'accept': 'Accept',
      'slotsFull': 'Full (3/3)',
      'turnIn': 'Turn In',
      'noBounties': 'No bounties posted right now — check back tomorrow.',
      'bountyKill': 'Slay {n} {name}',
      'bountyGather': 'Gather {n} {name}',
      'rankUp': 'Rank-Up Trial ready!',
      'beginTrial': 'Begin Trial',
      'rankMax': 'You stand at the pinnacle — Rank SS.',
      'trialCleared': 'Trial cleared — you rank up!',
      'chLabyrinth': 'Trial Labyrinth',
      'chBeast': 'Beast Den',
      'chBandit': 'Bandit Raid',
      'chBanditCamp': 'Bandit Camp',
      'chWarlord': 'Warlord\'s Stronghold',
      'seeBoard': 'Show me the notice board.',
      'askRank': 'Where do I stand?',
      'askTrial': 'I\'m ready for the trial.'
    },
    'inn': {
      'title': 'Guild Inn',
      'gold': 'Your purse: {n} ⛃',
      'blurb': 'A warm bunk for a weary adventurer.',
      'member': 'You are a permanent guest — rest as you please.',
      'night': 'Rest the night — {n} ⛃',
      'pass': 'Permanent stay — {n} ⛃',
      'rest': 'Rest',
      'bunk': 'Guild Bunk',
      'rent': 'Rent a bunk',
      'poor': 'Not enough gold.',
      'bought': 'You are now a permanent guest of the Guild Inn.'
    },
    'housing': {
      'gold': 'Your purse: {n} ⛃',
      'forSaleBlurb': 'This house stands empty and for sale. Buy it and make it your own.',
      'ownedBlurb': 'This house is yours. Furnish it, or sell it back.',
      'buy': 'Buy the house — {n} ⛃',
      'sell': 'Sell the house — {n} ⛃',
      'bought': 'You bought the {name}.',
      'sold': 'House sold. {n} ⛃ refunded.',
      'poor': 'Not enough gold.',
      'alreadyOwned': 'You already own this house.',
      'shopTitle': 'Furniture Shop',
      'furnitureBought': 'Bought: {name}.',
      'editorHint': 'Step inside your house to arrange the furniture you have bought.',
      'editorTitle': 'Furnish',
      'selected': 'Selected',
      'place': 'place',
      'grab': 'move',
      'remove': 'remove',
      'rotate': 'rotate',
      'closeHint': 'Aim inside · place where you look.',
      'placedToast': 'Placed {name}',
      'pickFirst': 'Pick a furnishing first',
      'grabbedToast': 'Picked up — G to drop, X to remove',
      'removedToast': 'Removed',
      'recycledToast': 'Removed — back in your stock',
      'houses': { 'small': 'Small House', 'middle': 'Middle House', 'villa': 'Villa' },
      'sign': { 'title': 'For Sale Sign', 'forSale': 'For Sale — {n} ⛃', 'owned': 'Your House' },
      'furniture': {
        'bed': 'Bed', 'table': 'Table', 'stool': 'Stool', 'cupboard': 'Cupboard',
        'chest': 'Chest', 'shelf': 'Shelf', 'wallTorch': 'Wall Torch',
        'wallCarpet': 'Wall Carpet', 'floorCarpet': 'Floor Carpet',
        'roundCarpet': 'Round Carpet', 'candle': 'Candlestick'
      }
    },
    'poi': {
      'placeTitle': 'Name this marker',
      'placeholder': 'Marker name',
      'default': 'Marker',
      'save': 'Save',
      'placed': 'Marker placed',
      'deleted': 'Marker removed',
      'delete': 'Delete marker'
    },
    'town': {
      'talkChoice': 'Talk',
      'tradeChoice': 'Show me your wares. (Trade)',
      'payFine': 'Pay fine',
      'sheatheFirst': 'Sheathe your weapon first.',
      'wantedNoTalk': 'Settle your fine before we talk.',
      'noFine': 'You owe nothing.',
      'finePaid': 'Fine paid: {n} gold.',
      'fineNoGold': 'You need {n} gold to pay the fine.',
      'guardFine': 'You owe {n} gold — report to the barracks officer.',
      'knockedOut': 'Beaten senseless. You come to some time later.',
      'weaponDropped': 'They knocked your {name} from your grip — grab it off the ground before it walks.',
      'murderedRobbed': 'They cut you down and stripped you clean — {n} gold gone.',
      'stove': 'Cooking Stove',
      'cook': 'Cook',
      'gateOpen': 'Open the gate',
      'gateClose': 'Close the gate',
      'gateNowOpen': 'The gate grinds open.',
      'gateNowClosed': 'The gate slams shut.',
      'doorOpen': 'Open the door',
      'doorClose': 'Close the door',
      'doorPick': 'Pick the lock',
      'labels': {
        'barracks': 'Barracks',
        'prison': 'Prison',
        'trader': 'Trader',
        'smithy': 'Smithy',
        'armoury': 'Armoury',
        'alchemist': 'Alchemist',
        'courthouse': 'Courthouse',
        'mayorManor': 'Mayor\'s Manor',
        'fineGoods': 'Fine Goods',
        'estate': 'Estate', 'tavern': 'Tavern',
        'fineTrader': 'Fine Trader'
      }
    },
    'settings': {
      'title': 'Settings',
      'continue': 'Continue',
      'graphics': 'Graphics',
      'audio': 'Audio',
      'keyboard': 'Keyboard',
      'gameplay': 'Gameplay',
      'language': 'Language',
      'lang_en': 'English',
      'lang_de': 'Deutsch',
      'readSpeed': 'Read speed',
      'readSpeedNote': 'Characters per second for the dialogue typewriter and auto-advance (default 15).',
      'other': 'Other',
      'exit': 'Exit game',
      'back': 'Back',
      'reset': 'Reset',
      'detail': 'Detail',
      'detail_low': 'Low',
      'detail_med': 'Medium',
      'detail_high': 'High',
      'sound': 'Sound',
      'music': 'Music',
      'voice': 'NPC Voice',
      'svm': 'Ambient Voices',
      'pressKey': 'Press a key…',
      'otherNote': 'More options arrive later.',
      'jump': 'Jump',
      'sprint': 'Sprint',
      'camera': 'Camera',
      'lookBack': 'Look back',
      'placePoi': 'Place marker',
      'torch': 'Torch',
      'map': 'Map',
      'hotbar': 'Hotbar',
      'quickSave': 'Quick save',
      'quickLoad': 'Quick load'
    },
    'svm': {
      'weaponsDown': 'Put that weapon away!',
      'weaponWarn1': 'What are you doing? No weapons in here!',
      'weaponWarn2': 'Remove your weapon, or it will hurt — a lot!',
      'payFineFirst': 'Pay your fine at the barracks first.',
      'trespass': 'You are not welcome here — leave!',
      'theft': 'Thief! Hands off what is not yours!',
      'murder': 'Murderer! Guards, to me!',
      'murderCall': 'A murderer! Cut him down — he doesn\'t leave here alive!',
      'greet': 'Move along, wanderer.'
    },
    'inv': {
      'title': 'Inventory',
      'empty': 'Nothing here yet',
      'equip': 'Equip',
      'unequip': 'Unequip',
      'use': 'Use',
      'open': 'Open',
      'drop': 'Drop',
      'equipped': 'Equipped',
      'ready': 'Ready',
      'readied': 'Readied',
      'damage': 'Damage',
      'protection': 'Protection',
      'value': 'Value',
      'requires': 'Requires',
      'twoHanded': 'Two-handed',
      'crit': 'Crit chance', 'handling': '1H Handling',
      'dmgBlunt': 'Blunt', 'dmgStrike': 'Strike', 'dmgPierce': 'Pierce', 'dmgMagic': 'Magic',
      'resistBlunt': 'Blunt Resist', 'resistStrike': 'Strike Resist', 'resistPierce': 'Pierce Resist', 'resistMagic': 'Magic Resist',
      'str': 'Strength',
      'dex': 'Dexterity',
      'maxHp': 'Max. HP',
      'maxMana': 'Max. Mana',
      'mana': 'Mana',
      'circle': 'Circle',
      'scrollCast': 'Scroll — no circle needed',
      'hotbarFull': 'Spell hotbar full (keys 4–0). Unassign one first.',
      'boundKey': 'Bound to key {key}',
      'categories': {
        'melee': 'Melee', 'ranged': 'Ranged', 'ammo': 'Ammo', 'armor': 'Armor', 'rune': 'Runes',
        'magic': 'Magic', 'potion': 'Potions', 'food': 'Food', 'docs': 'Documents', 'misc': 'Misc'
      }
    },
    'items': {
      'itmw_dagger': 'Dagger', 'itmw_swordShort': 'Short Sword', 'itmw_swordLong': 'Longsword', 'itmw_swordWar': 'War Sword', 'itmw_axeBattle': 'Battle Axe', 'itmw_axeHand': 'Hand Axe', 'itmw_axeWar': 'War Axe', 'itmw_hammerWar': 'War Hammer',
      'itmw_clubWood': 'Wooden Club', 'itmw_mace': 'Mace', 'itmw_morningStar': 'Morning Star', 'itmw_lanceIron': 'Iron Lance', 'itmw_lanceDragonslayer': 'Dragonslayer Lance',
      'itmw_foil': 'Foil', 'itmw_sabre': 'Sabre', 'itmw_rapier': 'Rapier', 'itmw_scimitar': 'Scimitar', 'itmw_estoc': 'Estoc',
      'itmw_broadsword': 'Broadsword', 'itmw_bastardSword': 'Bastard Sword', 'itmw_claymore': 'Claymore', 'itmw_zweihander': 'Zweihänder', 'itmw_flamberge': 'Flamberge', 'itmw_runeblade': 'Runic Greatsword',
      'itmw_spikedClub': 'Spiked Club', 'itmw_flail': 'Flail', 'itmw_battleMace': 'Battle Mace', 'itmw_warMaul': 'War Maul', 'itmw_greatHammer': 'Great Hammer', 'itmw_titanMaul': 'Titan Maul',
      'itmw_spear': 'Spear', 'itmw_halberd': 'Halberd', 'itmw_glaive': 'Glaive', 'itmw_warScythe': 'War Scythe', 'itmw_warPike': 'War Pike',
      'itrw_bowShort': 'Short Bow', 'itrw_bowLong': 'Long Bow', 'itrw_crossbowLight': 'Light Crossbow', 'itrw_crossbowHeavy': 'Heavy Crossbow', 'itmu_arrow': 'Arrow', 'itmi_crackedArrow': 'Cracked arrow', 'itmu_bolt': 'Bolt',
      'itar_armorLeather': 'Leather Armor', 'itar_armorGuard': 'Guard Armor',
      'itar_armorLeatherLight': 'Light Leather Armor', 'itar_armorLeatherMedium': 'Medium Leather Armor',
      'itar_armorLeatherHeavy': 'Heavy Leather Armor',
      'itru_runeFire': 'Fire Bolt Rune', 'itsc_scrollFire': 'Fire Bolt Scroll',
      'itru_runeIce': 'Ice Bolt Rune', 'itsc_scrollFireball': 'Fireball Scroll',
 'itru_runeFireStorm': 'Fire Shower Rune', 'itsc_scrollFireStorm': 'Fire Shower Scroll', 'itmi_scrollBlank': 'Blank Scroll', 'itmi_scrollReturn': 'Scroll of Return',
      'itmi_bagEmpty': 'Empty Bag', 'itmi_bagSpells': 'Bag of Spells',
      'itru_runeFireball': 'Fireball Rune', 'itru_runeIceLance': 'Ice Lance Rune', 'itru_runeZap': 'Zap Rune', 'itru_runeThunderbolt': 'Thunderbolt Rune',
      'itru_runeHealLight': 'Lesser Healing Rune', 'itru_runeHeal': 'Healing Rune', 'itru_runeSummonWolf': 'Summon Wolf Rune', 'itru_runeSummonIceGolem': 'Summon Ice Golem Rune', 'itmi_runeBlank': 'Blank Rune Stone',
      'itri_ringStr': 'Ring of Strength', 'itri_ringDex': 'Ring of Dexterity', 'itam_amuletMana': 'Amulet of Power',
      'itri_kingsSignet': 'The King\'s Signet', 'itwr_royalWrit': 'Sealed Royal Writ',
      'itmi_gem': 'Gemstone', 'itri_ringSovereign': 'Sovereign\'s Solitaire', 'itam_amuletAbyssal': 'Heart of the Deep',
      'itpo_potionHp': 'Essence of Healing', 'itpo_potionMana': 'Essence of Mana', 'itpo_elixirStr': 'Elixir of Strength',
      'itfo_apple': 'Apple', 'itfo_bread': 'Loaf of Bread', 'itfo_meat': 'Raw Meat', 'itfo_grilledMeat': 'Grilled Meat', 'itfo_mushroom': 'Mushroom',
 'itmi_skin': 'Animal Skin',
 'itmi_leather': 'Leather',
 'itmi_hardenedLeather': 'Hardened Leather',
 'ittr_fur': 'Pelt',
 'ittr_horn': 'Monster Horn', 'ittr_teeth': "Monster Teeth", 'ittr_claw': "Monster Claw", 'ittr_wing': "Monster Wing", 'ittr_scale': "Monster Scale", 'ittr_hearth': "Magic Hearth", 'ittr_poison': "Vial of Poison",
      'itwr_map': 'Map of the Dreamland', 'itwr_tabletDex': 'Ancient Stone Tablet',
      'itwr_mapFloor1': 'Map — The Caves', 'itwr_mapFloor2': 'Map — The Mountain', 'itwr_mapFloor3': 'Map — The Forest',
      'itwr_mapFloor4': 'Map — The Crypt', 'itwr_mapFloor5': 'Map — The Abyss', 'itwr_mapFloor6': 'Map — The Fungal Deep',
      'itwr_mapFloor7': 'Map — The Volcano', 'itwr_mapFloor8': 'Map — The Frozen Waste', 'itwr_mapFloor9': 'Map — The Rotting Mire',
      'itwr_bookFounding': 'The Founding of Dreamis', 'itwr_bookDescents': 'On the Nine Descents', 'itwr_noticeBounty': 'Militia Notice',
      'itmi_keyRusty': 'Rusty Key', 'itmi_keyAbyssVault': 'Abyssal Vault Key', 'itmi_keyGlacierVault': 'Glacier Vault Key', 'itmi_cageKey': 'Cage Key', 'itmi_lockpick': 'Lockpick', 'itmi_torch': 'Torch', 'itmi_gold': 'Gold Coins',
      'itmi_rawSteel': 'Raw Steel', 'itmi_heatedSteel': 'Heated Steel', 'itmi_roughBlade': 'Rough Blade',
      'itfo_herb': 'Meadow Herb', 'itmi_flask': 'Empty Flask', 'itfo_stew': 'Hearty Stew',
      'itmi_pickaxe': 'Pickaxe', 'itmi_ironOre': 'Iron Ore', 'itmi_goldOre': 'Gold Ore', 'itmi_stoneChunk': 'Stone Chunk',
      'itmi_lumberAxe': 'Lumber Axe', 'itmi_woodStem': 'Wood Stem', 'itmi_woodStick': 'Wood Sticks',
      'itfo_rice': 'Rice', 'itfo_berry': 'Berries',
      'itfo_riceBread': 'Rice Bread', 'itfo_fruitSalad': 'Fruit Salad', 'itfo_meatHangover': 'Meat Hangover',
      'itfo_mushroomStew': 'Mushroom Stew', 'itfo_heartyRoast': 'Hearty Roast', 'itfo_arcaneBroth': 'Arcane Broth',
      'itwr_recipeRiceBread': 'Recipe: Rice Bread', 'itwr_recipeFruitSalad': 'Recipe: Fruit Salad',
      'itwr_recipeMeatHangover': 'Recipe: Meat Hangover', 'itwr_recipeMushroomStew': 'Recipe: Mushroom Stew',
      'itwr_recipeHeartyRoast': 'Recipe: Hearty Roast', 'itwr_recipeArcaneBroth': 'Recipe: Arcane Broth',
      'itwr_recipeScrollFireball': 'Recipe: Fireball Scroll',
      'itfo_healPlant': 'Healing Plant',
      'itfo_healHerb': 'Healing Herb',
      'itfo_healRoot': 'Healing Root',
      'itfo_manaNettle': 'Fire Nettle',
      'itfo_manaHerb': 'Fire Herb',
      'itfo_manaRoot': 'Fire Root',
      'itfo_swiftLeaf': 'Swiftleaf',
      'itfo_kingsSorrel': 'King\'s Sorrel',
      'itpo_elixirDex': 'Elixir of Dexterity',
      'itpo_elixirHp': 'Elixir of Life',
      'itpo_elixirMana': 'Elixir of Mana',
      'itpo_elixirArcaneWell': 'Elixir of the Arcane Well', 'itpo_elixirWarMastery': 'Elixir of Mastery'
    },
    'craft': {
      'spellCrystal': 'Crystal Ball',
      'writeScrollFireball': 'Write a fireball scroll',
      'woodwork': 'Woodworking Bench',
      'splitSticks': 'Split sticks', 'fletchBolts': 'Fletch bolts', 'fletchArrows': 'Fletch arrows', 'carveLockpicks': 'Carve lockpicks',
      'forge': 'Forge', 'anvil': 'Anvil', 'grindstone': 'Grindstone',
      'alchemy': 'Alchemy Bench', 'cauldron': 'Cauldron', 'bed': 'Bed',
      'tanningRack': 'Tanning Rack', 'workbench': 'Workbench', 'scrollDesk': 'Writing Table',
      'runeShrine': 'Rune Shrine', 'createRune': 'Create rune', 'needCircle': 'Requires Circle {circle}',
      'runecraftFireBolt': 'Rune: Fire Bolt', 'runecraftFireball': 'Rune: Fireball', 'runecraftFireStorm': 'Rune: Fire Shower',
      'runecraftIceBolt': 'Rune: Ice Bolt', 'runecraftIceLance': 'Rune: Ice Lance', 'runecraftZap': 'Rune: Zap', 'runecraftThunderbolt': 'Rune: Thunderbolt',
      'runecraftSummonWolf': 'Rune: Summon Wolf', 'runecraftSummonIceGolem': 'Rune: Summon Ice Golem', 'runecraftHealLight': 'Rune: Lesser Healing', 'runecraftHeal': 'Rune: Healing',
      'sleep': 'Sleep', 'sleepTitle': 'Sleep until…', 'slept': 'You slept {n} hours.',
      'sleepMorning': 'Morning', 'sleepAfternoon': 'Afternoon', 'sleepEvening': 'Evening', 'sleepMidnight': 'Midnight', 'sleepUntilN': 'Sleep until {h}:00',
      'nothing': 'You have nothing to make here.',
      'reforgeArrows': 'Reforge arrows', 'heatSteel': 'Heat the steel', 'forgeBlade': 'Hammer a blade',
      'grindBlade': 'Grind the sword', 'brewHealing': 'Brew a healing potion',
      'cookStew': 'Cook a stew', 'grillMeat': 'Grill the meat',
      'bedTrespass': "You slept in {name}'s bed.",
      'smeltIron': 'Smelt iron ore', 'smeltGold': 'Smelt gold ore',
      'tanSkin': 'Tan the skins', 'hardenLeather': 'Harden the leather',
      'craftArmorLight': 'Craft light leather armor', 'craftArmorMedium': 'Craft medium leather armor',
      'craftArmorHeavy': 'Craft heavy leather armor',
      'craftRingStr': 'Forge a ring of strength', 'craftRingDex': 'Forge a ring of dexterity', 'craftAmuletMana': 'Forge an amulet of power',
      'craftRingSovereign': 'Forge the Sovereign\'s Solitaire', 'craftAmuletAbyssal': 'Forge the Heart of the Deep',
      'needTalent': 'Requires {talent}',
      'bakeRiceBread': 'Bake rice bread', 'makeFruitSalad': 'Make a fruit salad',
      'cookMeatHangover': 'Cook a meat hangover', 'cookMushroomStew': 'Cook a mushroom stew',
      'cookHeartyRoast': 'Cook a hearty roast', 'brewArcaneBroth': 'Brew an arcane broth',
      'notLearned': 'You do not know this recipe.',
      'learnedRecipe': 'Learned: {recipe}',
      'alreadyKnown': 'You already know this recipe.',
      'brewMana': 'Brew a mana potion',
      'brewStrongHealing': 'Brew strong healing potions',
      'brewElixirStr': 'Distil an elixir of strength',
      'brewElixirDex': 'Distil an elixir of dexterity',
      'brewElixirHp': 'Distil an elixir of life',
      'brewElixirMana': 'Distil an elixir of mana',
      'brewElixirArcaneWell': 'Distil an elixir of the arcane well', 'brewElixirWarMastery': 'Distil an elixir of mastery'
    },
    'spellcraft': {
      'title': 'Spell Creation',
      'create': 'Create spell',
      'range': 'Range', 'duration': 'Duration', 'name': 'Name', 'namePh': 'Name your spell…', 'unnamed': 'Unnamed spell',
      'empty': 'Socket at least one effect rune to shape a spell.',
      'manaCost': 'Mana cost: {n}',
      'tierLine': 'Power grows with your mana pool (current: {n} → {tier})',
      'tipMagnitude': 'Power at your tier: {n}',
      'tier': { 'weak': 'Weak', 'normal': 'Normal', 'strong': 'Strong', 'exceptional': 'Exceptional', 'godlike': 'Godlike' },
      'runeName': {
        'effectFire': 'Fire Rune', 'effectIce': 'Ice Rune', 'effectLightning': 'Lightning Rune',
        'effectHeal': 'Healing Rune', 'effectMana': 'Mana Rune', 'effectLight': 'Light Rune'
      },
      'fx': {
        'effectFire': 'Fire damage {n}', 'effectIce': 'Ice damage {n}', 'effectLightning': 'Lightning damage {n}',
        'effectHeal': 'Heals {n}', 'effectMana': 'Restores {n} mana', 'effectLight': 'Light for {n} s'
      },
      'tip': {
        'effectFire': 'Hurls a bolt of searing fire.',
        'effectIce': 'Launches a shard of biting frost.',
        'effectLightning': 'Strikes with a crackling arc of lightning.',
        'effectHeal': 'Mends the caster\'s wounds.',
        'effectMana': 'Slowly replenishes the caster\'s mana.',
        'effectLight': 'Conjures a glowing orb that follows the caster.'
      },
      'test': 'Test spell', 'saveScroll': 'Save as Scroll', 'saveRune': 'Save as Rune',
      'savedScroll': 'Scroll inscribed: {name}', 'savedRune': 'Rune engraved: {name}',
      'testStart': 'Test cast readied — twenty seconds of free casting.',
      'testOver': 'The test spell fades.',
      'noIdea': 'You have no idea how to shape spells — the mages might teach you.'
    },
    'mining': {
      'veinIron': 'Iron Ore Vein', 'veinGold': 'Gold Ore Vein', 'veinStone': 'Stone Vein',
      'mine': 'Mine',
      'needPick': 'You need a pickaxe.',
      'got': 'Mined {item}',
      'depleted': 'The vein is exhausted.',
      'collapsed': 'The exhausted seam collapses into rubble.'
    },
    'lumber': {
      'treePine': 'Pine Tree', 'treeOak': 'Oak Tree',
      'chop': 'Chop',
      'needAxe': '[E] (lumbers axe required)',
      'got': 'Chopped {item}',
      'felled': 'The tree is felled.'
    },
    'hints': {
      'move': '(WASD) Move',
      'run': '(Shift) Run',
      'jump': '(Space) Jump',
      'jumpTouch': 'Jump',
      'joystick': 'Left stick: Move',
      'dragLook': 'Drag right side: Look'
    },
    'objective': 'Find the Dream Shards',
    'clickToLook': 'Click to look around',
    'npcLine': 'Psst… the dream is fading. Gather the glowing shards!',
    'complete': {
      'title': 'The dream deepens…',
      'body': 'You found every dream shard. The dreamscape will remember you.',
      'again': 'Dream again'
    }
  },
  'gameName': 'dreamion',
  'cancel': 'Cancel',
  'close': 'Close',
  'ok': 'Ok',
  'continue': 'Continue',
  'tapToContinue': 'Tap to continue',
  'clickToContinue': 'Click to continue',
  'stage': 'Stage',
  'rewards': 'REWARDS',
  'tip': 'Tip',
  'crazyGamesOnly': 'This game is only available on',
  'startTouch': 'Tap to Start',
  'startDesktop': 'Click to Start',
  'startSubhint': 'Roll upward — change direction to dodge the gaps and obstacles!',
  'hints': {
    'tapToTurn': 'Tap to change direction',
    'clickToTurn': 'Click / Space to change direction'
  },
  'powerups': {
    'invuln': 'Invincible',
    'magnet': 'Coin Magnet',
    'dodge': 'Dodge Master',
    'slowmo': 'Slow Motion',
    'push': 'Push Force',
    'racer': 'Racer!'
  },
  'secondChance': {
    'title': 'Keep rolling?',
    'body': 'Watch a short ad to revive and continue your run.',
    'watch': 'Watch & Continue',
    'skip': 'Skip'
  },
  'result': {
    'win': 'STAGE CLEAR!',
    'lose': 'GAME OVER',
    'fell': 'You fell into a gap!',
    'crashed': 'You crashed into an obstacle!',
    'tiles': 'Tiles',
    'winReward': 'incl. +{n} stage bonus',
    'double': 'Double coins',
    'firstRunDouble': '2× — first run today!',
    'almost': 'Almost! {n} more tiles to clear.',
    'retry': 'Retry'
  },
  'ads': {
    'watch': 'Watch',
    'revive': 'Revive',
    'secondChance': 'Second Chance',
    'doubleCoins': '2× Coins',
    'plusCoins': '+{n} coins'
  },
  'achievements': {
    'title': 'Achievements',
    'subtitle': 'Hit lifetime milestones to earn coins.',
    'claim': 'Claim',
    'claimed': 'Claimed',
    'progress': '{c} / {t}',
    'items': {
      'tiles1k': { 'name': 'Globetrotter', 'desc': 'Travel 1,000 tiles in total.' },
      'tiles5k': { 'name': 'Marathoner', 'desc': 'Travel 5,000 tiles in total.' },
      'tiles10k': { 'name': 'Long Hauler', 'desc': 'Travel 10,000 tiles in total.' },
      'tiles100k': { 'name': 'Voyager', 'desc': 'Travel 100,000 tiles in total.' },
      'stage5': { 'name': 'Getting Started', 'desc': 'Reach stage 5.' },
      'stage10': { 'name': 'Seasoned', 'desc': 'Reach stage 10.' },
      'stage20': { 'name': 'Veteran', 'desc': 'Reach stage 20.' },
      'clears25': { 'name': 'Clearing House', 'desc': 'Clear 25 stages in total.' },
      'clears100': { 'name': 'Centurion', 'desc': 'Clear 100 stages in total.' },
      'bestRun100': { 'name': 'Sprinter', 'desc': 'Travel 100 tiles in a single run.' },
      'bestRun250': { 'name': 'Distance Demon', 'desc': 'Travel 250 tiles in a single run.' },
      'coins5k': { 'name': 'Coin Collector', 'desc': 'Collect 5,000 coins in total.' },
      'coins50k': { 'name': 'Treasurer', 'desc': 'Collect 50,000 coins in total.' },
      'items50': { 'name': 'Unboxer', 'desc': 'Grab 50 item boxes in total.' },
      'items250': { 'name': 'Hoarder', 'desc': 'Grab 250 item boxes in total.' }
    }
  },
  'missions': {
    'title': 'Daily Missions',
    'subtitle': 'Complete goals each day for coins.',
    'claim': 'Claim',
    'done': 'Claimed',
    'types': {
      'coins': 'Collect {n} coins today',
      'tiles': 'Travel {n} tiles in one run',
      'items': 'Grab {n} item boxes today',
      'clears': 'Clear {n} stages today'
    }
  },
  'endless': {
    'badge': 'Endless',
    'toEndless': 'Endless Mode',
    'toCampaign': 'Campaign',
    'best': 'Best: {n}'
  },
  'boon': {
    'title': 'Choose a boon',
    'names': {
      'secondChance': 'Second Chance',
      'startPowerup': 'Head Start',
      'coinBoost': 'Coin Rush'
    },
    'descriptions': {
      'secondChance': 'Begin the next stage with a Second Chance shield.',
      'startPowerup': 'Begin the next stage with a random power-up.',
      'coinBoost': '1.2× coins for the whole next stage.'
    }
  },
  'upgrades': {
    'title': 'Upgrades',
    'subtitle': 'Spend coins to power up permanently.',
    'level': 'Lv.{n}',
    'maxedOut': 'MAXED',
    'sellBack': 'Sell +{n}',
    'spotlight': 'Spend!',
    'unlocksAtStage': '🔒 Stage {n}',
    'names': {
      'powerupDuration': 'Power Boost',
      'magnetRange': 'Magnet Range',
      'coinValue': 'Coin Value',
      'itemLuck': 'Lucky Boxes',
      'dodgeApprentice': 'Dodge Apprentice',
      'deathMagnet': 'Death Magnet',
      'autoCollect': 'Auto-Collect',
      'rollingBoulder': 'Rolling Boulder'
    },
    'descriptions': {
      'powerupDuration': 'All power-ups last longer (+0.75s per level).',
      'magnetRange': 'The Coin Magnet reaches further.',
      'coinValue': 'Each coin you grab is worth more.',
      'itemLuck': 'Item boxes appear more often.',
      'dodgeApprentice': 'Auto-dodge one deadly tile, then recharge (10s; −0.5s per level).',
      'deathMagnet': 'On death, grab every coin within 4 tiles — bank what you would have lost.',
      'autoCollect': 'Always collect coins from nearby tiles — a permanent 1-tile magnet.',
      'rollingBoulder': 'Roll straight through box obstacles, unharmed.'
    },
    'secondChance': {
      'name': 'Second Chance',
      'description': 'Start each run with angel wings — survive one crash or fall. Active until used.',
      'active': 'ACTIVE',
      'watch': 'Free'
    }
  },
  'battlePass': {
    'title': 'Battle Pass',
    'progress': '{current} / {total}',
    'daysLeft': '{n}d left',
    'maxed': 'BATTLE PASS COMPLETE',
    'xpProgress': '{current} / {total} XP',
    'howToEarn': 'How to earn XP',
    'perAttempt': 'per run',
    'perStageFinish': 'per stage clear',
    'unlockHint': 'Reach {n} XP to unlock the next reward — unclaimed rewards stay until you tap them.'
  },
  'dailyRewards': {
    'title': 'Daily Rewards',
    'subtitle': 'Sign in every day to keep your streak.',
    'day': 'Day {n}',
    'dayShort': 'D{n}'
  },
  'skins': {
    'title': 'Ball Skins',
    'subtitle': 'Spend coins to unlock and equip new looks.',
    'equip': 'Equip',
    'equipped': 'Equipped',
    'locked': 'Stage {n}',
    'new': 'New!',
    'rarity': {
      'common': 'Common',
      'rare': 'Rare',
      'epic': 'Epic'
    }
  },
  'options': {
    'title': 'Options',
    'general': 'General',
    'audio': 'Audio',
    'language': 'Language',
    'difficulty': 'Difficulty',
    'soundEffects': 'Sound Effects',
    'voice': 'NPC Voice',
    'music': 'Music',
    'musicTrack': 'Music Track',
    'musicTracks': {
      'cozy': 'Cozy Harmony',
      'trance': 'Trance Tunnel'
    },
    'close': 'Save & Close',
    'difficulties': {
      'easy': 'Easy',
      'medium': 'Medium',
      'hard': 'Hard'
    },
    'difficultyHints': {
      'easy': 'Slower travel speed — more time to react.',
      'medium': 'The standard, balanced pace.',
      'hard': 'Faster travel speed — tighter, more precise timing.'
    }
  },
  'adsBlocked': {
    'title': "Couldn't show ad",
    'body': 'We tried to show you a video so you could earn your reward, but something on your browser is blocking ads.',
    'allowPrefix': 'Please allow ads on',
    'allowSuffix': '(or pause your ad-blocker for this game) and try again.',
    'gotIt': 'Got it'
  },
  'saveStatus': {
    'restoredTitle': 'Cloud save restored',
    'restoredBody': '+{n} bonus coins for the recovery',
    'tap': 'tap',
    'pausedTitle': 'Cloud sync paused',
    'pausedBody': 'Playing offline. Your progress is saved here.',
    'retry': 'Retry',
    'dismiss': 'dismiss'
  },
  'loading': {
    'tooLong': 'Loading taking too long? Try disabling your ad blocker and refresh.'
  },
  'license': {
    'denied': 'Access Denied: Please purchase a license.'
  }
}
