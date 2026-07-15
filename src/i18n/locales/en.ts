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
      'hornCutting': 'Horn Cutting'
    },
    'dia': {
      'you': 'You',
      'advance': 'Click to continue',
      'exit': 'End conversation',
      'town': {
        'merchant1': 'Fresh wares from over the sea!',
        'smith1': 'The forge is hot — what do you need?',
        'citizen1': 'Dreamis keeps me busy from dawn to dusk.',
        'citizen2': 'Good day to you.',
        'guard1': 'Move along, keep the peace.',
        'guard2': 'I will keep watch.',
        'noble1': 'You are not of the high families, are you?',
        'noble2': 'I mean no offence.',
        'mayor1': 'I govern Dreamis. State your business briefly.',
        'mayor2': 'I will be brief.',
        'tradeLine': 'Take a look at my goods.'
      },
      'dungeon': {
        'intro1': 'This portal leads into the caves below. Cut down what lurks there and find the portal to the next depth.',
        'intro2': 'To slip back in without the long walk, use a Scroll of Return. Here — take this one.',
        'intro3': 'If your scrolls run out, the entrance portal carries you home to Dreamis — never to a floor you left behind.',
        'jumpIntro': 'Say the word — which depth shall I open?',
        'gotScroll': 'Received: Scroll of Return'
      },
      'guild': {
        'hello1': 'Welcome to the Adventurers\' Guild, delver. I am Guildmistress Aria.',
        'hello2': 'Take a bounty from the board, clear the dungeon, and climb the ranks — F all the way to SS.',
        'boardLine': 'Here is what the guild has posted. Take your pick, and mind the deadlines.',
        'rankInfo': 'You are Rank {rank} with {pts} guild points. Reach {next} to earn your next trial.',
        'rankReady': 'You have proven yourself — you may attempt the rank-up trial whenever you are ready.',
        'trialBrief': 'A special trial awaits: a labyrinth to solve or a camp to break. Only the worthy return.',
        'trialGo': 'The trial portal is open. Go — and come back a higher rank.'
      },
      'gwen': {
        'helloChoice': 'Greetings.',
        'hello1': 'A new face in the dream. You look lost, wanderer.',
        'hello2': 'I am only passing through.',
        'questChoice': 'You seem troubled — can I help?',
        'quest1': 'I lost a silver ring somewhere near the old pond.',
        'quest2': 'Bring it back and I will reward you well.',
        'acceptChoice': 'I will find your ring.',
        'accept': 'Consider it done.',
        'acceptReply': 'The dream will guide your steps. Thank you.',
        'declineChoice': 'Find it yourself.',
        'decline': 'That is not my concern.',
        'declineReply': 'Hmph. As you wish, stranger.',
        'turninChoice': 'I found your ring.',
        'turnin': 'Here — your silver ring.',
        'turninReply': 'You have my thanks! Take this gold, you earned it.',
        'thanksChoice': 'How are you faring?',
        'thanks': 'Much better, thanks to you. The dream feels kinder now.'
      },
      'rook': {
        'talkChoice': 'What is this place?',
        'talk1': 'A gathering of echoes, friend. Nothing here is quite real.',
        'talk2': 'Then I will tread carefully.'
      },
      'edgar': {
        'helloChoice': 'Show me your wares.',
        'hello1': 'Ah, a customer! Coin is coin, even in a dream.',
        'tradeChoice': 'Let us trade.',
        'trade1': 'Take a look — everything has its price.'
      },
      'warden': {
        'helloChoice': 'Warden.',
        'hello1': 'Keep the peace and we will have no trouble, wanderer.',
        'payChoice': 'I would settle my fines.',
        'noCrime': 'You owe nothing. Keep it that way.',
        'paid': 'Paid in full — {n} gold. The guards will stand down.',
        'noGold': 'You are {n} gold short. Come back when you can pay.'
      },
      'mara': {
        'helloChoice': 'Greetings, Mara.',
        'hello1': 'You have a kind face. Perhaps you can help me.',
        'questChoice': 'What troubles you?',
        'quest1': 'I lost my ring near here. Would you find it?',
        'accept': 'I will look for it.',
        'turninChoice': 'I found your ring.',
        'turnin': 'Here it is.',
        'turninReply': 'Bless you! Take this gold for your trouble.'
      },
      'bran': {
        'helloChoice': 'Well met, Bran.',
        'hello1': 'Wolves have been circling the outskirts. It is not safe.',
        'questChoice': 'Can I help with the wolves?',
        'quest1': 'Kill the pack and I will pay you well.',
        'accept': 'The wolves are as good as dead.',
        'turninChoice': 'The wolves are dead.',
        'turnin': 'Your wolf trouble is over.',
        'turninReply': 'Fine work! Here is your reward, hunter.'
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
      'askRank': 'Tell me about the guild ranks.',
      'askTrial': 'I am ready for the rank-up trial.'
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
      'tradeChoice': 'Trade',
      'payFine': 'Pay fine',
      'sheatheFirst': 'Sheathe your weapon first.',
      'wantedNoTalk': 'Settle your fine before we talk.',
      'noFine': 'You owe nothing.',
      'finePaid': 'Fine paid: {n} gold.',
      'fineNoGold': 'You need {n} gold to pay the fine.',
      'guardFine': 'You owe {n} gold — report to the barracks officer.',
      'stove': 'Cooking Stove',
      'cook': 'Grill meat',
      'cookDone': 'You grill the meat over the flames.',
      'cookNoMeat': 'You have no raw meat to cook.',
      'gateOpen': 'Open the gate',
      'gateClose': 'Close the gate',
      'gateNowOpen': 'The gate grinds open.',
      'gateNowClosed': 'The gate slams shut.',
      'doorOpen': 'Open the door',
      'doorClose': 'Close the door',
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
      'pressKey': 'Press a key…',
      'otherNote': 'More options arrive later.',
      'jump': 'Jump',
      'sprint': 'Sprint',
      'camera': 'Camera',
      'lookBack': 'Look back',
      'placePoi': 'Place marker',
      'torch': 'Torch',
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
      'greet': 'Move along, wanderer.'
    },
    'inv': {
      'title': 'Inventory',
      'empty': 'Nothing here yet',
      'equip': 'Equip',
      'unequip': 'Unequip',
      'use': 'Use',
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
      'runeFire': 'Fire Bolt Rune', 'scrollFire': 'Fire Bolt Scroll',
      'runeIce': 'Ice Bolt Rune', 'scrollFireball': 'Fireball Scroll',
 'runeFireStorm': 'Fire Shower Rune', 'scrollFireStorm': 'Fire Shower Scroll', 'scrollReturn': 'Scroll of Return',
      'ringStr': 'Ring of Strength', 'ringDex': 'Ring of Dexterity', 'amuletMana': 'Amulet of Power',
      'potionHp': 'Essence of Healing', 'potionMana': 'Essence of Mana', 'elixirStr': 'Elixir of Strength',
      'apple': 'Apple', 'bread': 'Loaf of Bread', 'meat': 'Raw Meat', 'grilledMeat': 'Grilled Meat', 'mushroom': 'Mushroom',
 'leather': 'Leather',
 'fell': 'Pelt',
 'monsterHorn': 'Monster Horn',
      'map': 'Map of the Dreamland', 'tabletDex': 'Ancient Stone Tablet',
      'keyRusty': 'Rusty Key', 'keyAbyssVault': 'Abyssal Vault Key', 'keyGlacierVault': 'Glacier Vault Key', 'lockpick': 'Lockpick', 'torch': 'Torch', 'gold': 'Gold Coins',
      'rawSteel': 'Raw Steel', 'heatedSteel': 'Heated Steel', 'roughBlade': 'Rough Blade',
      'herb': 'Healing Herb', 'flask': 'Empty Flask', 'stew': 'Hearty Stew'
    },
    'craft': {
      'forge': 'Forge', 'anvil': 'Anvil', 'grindstone': 'Grindstone',
      'alchemy': 'Alchemy Bench', 'cauldron': 'Cauldron', 'bed': 'Bed',
      'sleep': 'Sleep', 'sleepTitle': 'Sleep until…', 'slept': 'You slept {n} hours.',
      'nothing': 'You have nothing to make here.',
      'reforgeArrows': 'Reforge arrows', 'heatSteel': 'Heat the steel', 'forgeBlade': 'Hammer a blade',
      'grindBlade': 'Grind the sword', 'brewHealing': 'Brew a healing potion',
      'cookStew': 'Cook a stew', 'grillMeat': 'Grill the meat',
      'bedTrespass': "You slept in {name}'s bed."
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
