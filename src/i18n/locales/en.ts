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
    'spells': {
      'fireBolt': 'Fire Bolt',
      'iceBolt': 'Ice Bolt',
      'fireball': 'Fireball',
      'fireStorm': 'Fire Shower'
    },
    'progress': {
      'lp': 'Learning Points',
      'xp': 'Experience',
      'level': 'Level',
      'learn': 'Learn',
      'sheet': 'Character',
      'levelUp': 'Level up! +10 LP',
      'xpGain': '+{n} XP',
      'noLp': 'Not enough learning points.',
      'capReached': 'Your teacher cannot teach you more.'
    },
    'talents': {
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
      'firstScrolls': {
        'name': 'My First Magic Scrolls',
        'e1': 'Haynold taught me to write magic scrolls and set me a first task: gather the reagents for my first recipe and inscribe the scroll at a writing desk. He handed me a recipe scroll — I must READ it first to learn which ingredients it needs.',
        'e2': 'I read the recipe. The Fireball scroll takes one blank scroll, two Fire Herbs and one Fire Root. Grind the herbs in a mortar, mix in a little alcohol from the desk for magic ink, then draw the rune to inscribe it.',
        'done': 'I wrote my first magic scroll. Haynold\'s craft is mine now.'
      }
    },
    'note': {
      'scrollwriting': {
        'name': 'Magic Scroll Writing',
        'text': 'Haynold taught me the art of writing magic scrolls. The steps:\n\n1. Every scroll starts from a RECIPE — read a recipe scroll to learn it (buy or find them; Haynold sells a few).\n2. Gather a blank scroll and the recipe\'s reagents.\n3. Grind the reagents in a mortar and mix in a little alcohol from the writing desk to make magic ink.\n4. At the writing desk, draw the spell\'s rune from the recipe to inscribe the scroll.\n\nTip: a written scroll is one-use, but costs only a fraction of the spell\'s mana — keep a few for hard fights.'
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
      'merchantBroke': 'The merchant is out of gold.'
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
      'deepest': 'This is the deepest floor for now.',
      'burning': 'Burning! Get off the lava!',
      'freezing': 'Freezing! Get off the ice!',
      'trapped': 'Snared in the bog!',
      'struggle': 'Struggle free! — mash W A S D',
      'freed': 'You wrench free of the mud.',
      'monCrawler': 'Cave Crawler',
      'monLurker': 'Cave Lurker',
      'monGuardian': 'Cave Guardian',
      'monWarg': 'Mountain Warg',
      'monOgre': 'Crag Ogre',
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
      'monGoblin': 'Goblin',
      'monGnome': 'Cave Gnome',
      'monMolerat': 'Molerat',
      'monOrc': 'Orc Warrior',
      'monThornyBear': 'Thorny Bear',
      'monShadowBear': 'Shadow Bear',
      'monDragonfly': 'Giant Dragonfly',
      'poiShrine': 'Old Shrine',
      'poiRuin': 'Ruined Arch',
      'poiSpring': 'Clear Spring',
      'poiCamp': 'Hunters\' Camp',
      'poiOak': 'The Great Oak',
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
      'readSpeedNote': 'Characters per second for the dialogue typewriter and auto-advance (default 26).',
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
      'weaponWarn1': 'What are you doing? Put your weapon away!',
      'weaponWarn2': 'This is my last warning — no weapons here!',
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
      'str': 'Strength',
      'dex': 'Dexterity',
      'maxHp': 'Max. HP',
      'maxMana': 'Max. Mana',
      'categories': {
        'melee': 'Melee', 'ranged': 'Ranged', 'ammo': 'Ammo', 'armor': 'Armor', 'rune': 'Runes',
        'magic': 'Magic', 'potion': 'Potions', 'food': 'Food', 'docs': 'Documents', 'misc': 'Misc'
      }
    },
    'items': {
      'dagger': 'Dagger', 'swordShort': 'Short Sword', 'swordWar': 'War Sword', 'axeBattle': 'Battle Axe',
      'bowShort': 'Short Bow', 'crossbowLight': 'Light Crossbow', 'arrow': 'Arrow', 'crackedArrow': 'Cracked arrow', 'bolt': 'Bolt',
      'armorLeather': 'Leather Armor', 'armorGuard': 'Guard Armor',
      'armorLeatherLight': 'Light Leather Armor', 'armorLeatherMedium': 'Medium Leather Armor',
      'armorLeatherHeavy': 'Heavy Leather Armor',
      'runeFire': 'Fire Bolt Rune', 'scrollFire': 'Fire Bolt Scroll',
      'runeIce': 'Ice Bolt Rune', 'scrollFireball': 'Fireball Scroll',
 'runeFireStorm': 'Fire Shower Rune', 'scrollFireStorm': 'Fire Shower Scroll', 'scrollBlank': 'Blank Scroll', 'scrollReturn': 'Scroll of Return',
      'ringStr': 'Ring of Strength', 'ringDex': 'Ring of Dexterity', 'amuletMana': 'Amulet of Power',
      'kingsSignet': 'The King\'s Signet', 'royalWrit': 'Sealed Royal Writ',
      'potionHp': 'Essence of Healing', 'potionMana': 'Essence of Mana', 'elixirStr': 'Elixir of Strength',
      'apple': 'Apple', 'bread': 'Loaf of Bread', 'meat': 'Raw Meat', 'grilledMeat': 'Grilled Meat', 'mushroom': 'Mushroom',
 'skin': 'Animal Skin',
 'leather': 'Leather',
 'hardenedLeather': 'Hardened Leather',
 'fell': 'Pelt',
 'monsterHorn': 'Monster Horn',
      'map': 'Map of the Dreamland', 'tabletDex': 'Ancient Stone Tablet',
      'mapFloor1': 'Map — The Caves', 'mapFloor2': 'Map — The Mountain', 'mapFloor3': 'Map — The Forest',
      'mapFloor4': 'Map — The Crypt', 'mapFloor5': 'Map — The Abyss', 'mapFloor6': 'Map — The Fungal Deep',
      'mapFloor7': 'Map — The Volcano', 'mapFloor8': 'Map — The Frozen Waste', 'mapFloor9': 'Map — The Rotting Mire',
      'bookFounding': 'The Founding of Dreamis', 'bookDescents': 'On the Nine Descents', 'noticeBounty': 'Militia Notice',
      'keyRusty': 'Rusty Key', 'keyAbyssVault': 'Abyssal Vault Key', 'keyGlacierVault': 'Glacier Vault Key', 'lockpick': 'Lockpick', 'torch': 'Torch', 'gold': 'Gold Coins',
      'rawSteel': 'Raw Steel', 'heatedSteel': 'Heated Steel', 'roughBlade': 'Rough Blade',
      'herb': 'Meadow Herb', 'flask': 'Empty Flask', 'stew': 'Hearty Stew',
      'pickaxe': 'Pickaxe', 'ironOre': 'Iron Ore', 'goldOre': 'Gold Ore', 'stoneChunk': 'Stone Chunk',
      'lumberAxe': 'Lumber Axe', 'woodStem': 'Wood Stem', 'woodStick': 'Wood Sticks',
      'rice': 'Rice', 'berry': 'Berries',
      'riceBread': 'Rice Bread', 'fruitSalad': 'Fruit Salad', 'meatHangover': 'Meat Hangover',
      'mushroomStew': 'Mushroom Stew', 'heartyRoast': 'Hearty Roast', 'arcaneBroth': 'Arcane Broth',
      'recipeRiceBread': 'Recipe: Rice Bread', 'recipeFruitSalad': 'Recipe: Fruit Salad',
      'recipeMeatHangover': 'Recipe: Meat Hangover', 'recipeMushroomStew': 'Recipe: Mushroom Stew',
      'recipeHeartyRoast': 'Recipe: Hearty Roast', 'recipeArcaneBroth': 'Recipe: Arcane Broth',
      'recipeScrollFireball': 'Recipe: Fireball Scroll',
      'healPlant': 'Healing Plant',
      'healHerb': 'Healing Herb',
      'healRoot': 'Healing Root',
      'manaNettle': 'Fire Nettle',
      'manaHerb': 'Fire Herb',
      'manaRoot': 'Fire Root',
      'swiftLeaf': 'Swiftleaf',
      'kingsSorrel': 'King\'s Sorrel',
      'elixirDex': 'Elixir of Dexterity',
      'elixirHp': 'Elixir of Life',
      'elixirMana': 'Elixir of Mana'
    },
    'craft': {
      'writeScrollFireball': 'Write a fireball scroll',
      'woodwork': 'Woodworking Bench',
      'splitSticks': 'Split sticks', 'fletchBolts': 'Fletch bolts', 'fletchArrows': 'Fletch arrows', 'carveLockpicks': 'Carve lockpicks',
      'forge': 'Forge', 'anvil': 'Anvil', 'grindstone': 'Grindstone',
      'alchemy': 'Alchemy Bench', 'cauldron': 'Cauldron', 'bed': 'Bed',
      'tanningRack': 'Tanning Rack', 'workbench': 'Workbench', 'scrollDesk': 'Writing Table',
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
      'brewElixirMana': 'Distil an elixir of mana'
    },
    'mining': {
      'veinIron': 'Iron Ore Vein', 'veinGold': 'Gold Ore Vein', 'veinStone': 'Stone Vein',
      'mine': 'Mine',
      'needPick': 'You need a pickaxe.',
      'got': 'Mined {item}',
      'depleted': 'The vein is exhausted.'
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
