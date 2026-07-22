~~A full skin and leather system that will be used later for the production of armors.
You can already add some recipes for creating armors out of leather,
like Light leather armor, Medium leather armor and heavy leather armor.
The player can get skins from monsters that have a skin and fur, e.g. like cave guardian, bears etc. (not goblin, not orc, not harpy etc.).
The player can find the skin inside of the plunder container of a dead monster
if he has the appropriate skinning skill learned. Take a look at the modding data on how Gothic 2 is handling this.
Generally it looks by the monster ID and based on the monster ID it inserts one, two, or whatever amount of skin item for that monster type.
I want the same granular system that allows me to add monster trophies manually per monster ID.
Furthermore Use the tanning rack from the gauntlet to allow processing recipes for 3x skin -> 1x leather and 2x leather -> hardened leather.
The leather and the hardened leather will be used to manufacture light leather armor, medium leather armor, and heavy leather armor.
In the armorer's house the NPC that is assigned to this house should also be a teacher for learning how to skin animals and how to take trophies.
He should also be able to teach the player how to process skin to leather and to hardened leather and how to create armors.
Those teachings generally take one to two learning points (gained from the player's level ups).
In Gothic 2 learning was always done through dialogues, basically like you would learn in the real world from other persons, Therefore I would like to also have it here in dreamion.
The player talks, for example, to the armorer and the armorer has some dialogue options like "Can you teach me something?"
The teacher then answers with a small sentence, something like:
"Yes of course I am a teacher for leather processing and for assembling armor. What would you like to learn?"
After that the learning menu opens, similar to the strength and one-hand and two-hand teacher.
I want you to redo all teachers that they have and teaching dialogue line like that for the new armorer teacher.
Document the new skin processing system under armorer-job.md
Fan out subagents.~~

~~XX I need a full cooking system that uses herbs, mushrooms, and fruits in order to bake and cook Food.
NPCs and the player can use the stove interactable for that.
Recipes can be acquired on scrolls from merchants and as loot in the dungeon and in the surroundings from chests, for example.  
At least a stew recipe, a rice bread recipe, a fruit salad recipe, a Meat Hangover recipe and a Mushroom Stew recipe.
Food and cooked food generally have benefits in replenishing health but some fruit and mushroom-based processed food
always have a mana restoring effect. Choose the restoring values carefully.
Add also some recipes that allow for percentual recovery of mana and health.
All mushrooms always replenish some amount of mana. Document the new cooking system under cook-job.md.
Fan out subagents.~~

~~XX Add more herb variants similar to the Gothic 2 plants, where there are 3 tiers of plants for health(heal plant, bigger healplant etc.) and for mana(mana vessel etc.)
and one plant with a sprint effect, 1 plant that needs to be used for permanent potions(Strenght potion).
One plant(called "Powerroot") for permanent strength boost(+1 strength on consumption), + 5 on brewed potion of strength.
One plant(called "Swiftherb") for permanent dexterity boost(+1 dexterity on consumption), + 5 on brewed potion of dexterity.
Add potion recipes to the alchemy lab interactable like in Gothic 2. The player needs to learn alchemy potion recipes from an alchemy teacher to unlock those
in the interactable. Add a teacher called Gremlis to the Alchemy labs house with appropriate teacher dialog and some basic introduction dialogs.
Add a small Herb (e.g. parchement list of herbs to gather ca.3 different, total 6 plants) gathering quest, with a free recipe to learn as the quest reward and some xp.
Fan out subagents.
Use ultra high fidelity textures and models for the herbs as they need to be extra easy to distinguish from the ground and from each others.
Place some common herbs along all floors, even future ones. rare herbs are mostly found in high-reward chests or in very special cases on a few dungeon floors.
Document the alchemy system under alchemy-job.md.~~

~~XX I need Different tiers of NPCs and their gear, currently NPCs are pretty much indistinguishable, even Female and male are hat
to differentiate. Every NPC should have at least a dagger as a weapon equipped, stronger NPCs should equip swords or rapiers. I need you to give it another try with ultra high fidelity textures for females and males
Add 10 different hair styles and different hair color for females and 10 different for males haircuts.
Add 5 different dress designs as female cloth, add 10 different male cloth, citizen armor, leather armor etc.
Each NPC equips his best weapon he can wear, check how Gothic 2 does it. Show the equipped weapons visibly on each of the NPCs right hip.
Bow/Crossbow on the back like in Gothic 2. Also the player needs to show the weapons on the character in ThirdPersonView.
Every NPC, also Bandits and Maraudeurs need to show the equipped and drawn weapon. If a Bandit attacks you, it should draw his weapon and hold it in
his right hand(1H) or with both hands(2H weapon). The NPCs also need to make a sword swing animation that indicates the NPC is actually attacking. This is very crutial to the
game feel, dont do this badly, verify in chrome the sword swing looks like one of a real swordsman. The thirdperson Player charater also needs to do such sword swing animation.
Fan out subagents. Do your absolute best and amaze me with the results. Dont do shortcuts.~~

~~XX Currently when I go into LevelEditor mode and change something in the world like move an object and add some bookshelfs, this changes
do get persisted in LocalStorage, which is nice, but not across all players. In this early stage, especially if I am editing the game world
on a localhost address I want this changes to be persisted in code also, so all instances of the game get updated and have the new world.
I want to use the LevelEditor as the main way to build the world out with objects to use and decorate.
Add the following wood workers bench recipes, replace the old ones.
1 wood stem -> 20 wood sticks,
20 wood sticks + 1 iron ore -> 20 bolts ,
20 wood sticks + 1 iron ore -> 20 arrows,
10 wood sticks + 3 iron ore -> 10 lockpicks,
Add another wood workers bench to the LevelEditorPanel so I can place it myself in the world.
And the town walls to the West where the Mage Tower is located. I need you to add some simple houses there which contain a
lot of beds and cupboards for changing and sleeping so that traders and people with a profession can go there to sleep.
sleeping houses. Create an ultra high fidelity sleep animation (NPC is animated from standing to leaning against the bed,
then putting his feet on the bed end and the had on the pillow, finally lying on the bad asleep).
This animation need to be reversed for standing up out of bed.
All Town folk NPCs except for Town guards need a sleep routine, that sets their Waypoint near a bed and changes their routine to
sleep. Check how Gothic 2 has done it in the Modding data. Generally almost all NPCs go to sleep latest by 22:00.
Adjust the day night cycle to 24 minutes per day cycle.
Monsters also go to sleep on the ground from 22:00 in the open world(not in dungeon).
Fan out subagents.~~

~~XX fix overlapping textures flicker. Currently there are several models that have overlapping textures,
which leads to a flickering when the player looks at it but also if he moves at it since the textures or
the planes are constantly fighting against visibility to the camera. I need you to fix that by options in
the rendering or by separating the planes
just far enough so that they don't overlap exactly anymore and fight for rendering.
Take a look at every house and every texture in the world and the dungeons for that.~~

~~XX I need a full map system like it works in the Gothic 2 game, check the moddata. basicly it allows to open a scroll that contains an image of the current world
where the player is and the a small contrasty arrow is pointing in to the direction the player is looking and the position is the position on the z-plane, the horizontal plane.
The player needs to find or purchase the map from traders(insert some for the town and for the dungeon floors at the general goods trader).
Draw a ultra high fidelity map texture for each map.
The map works like in Gothic 2, upon "M" click the player draws a map from his pocket(add hand animation similar to the rune draw animation)
. Books and Message scrolls should work the same, player clicks on Notice item or book item in the inventory(open button),
then the player draws the item and a book appears in front of the player, showing the text content of the book. Its important, that its easy to add new books
and Message scrolls as they are used to store important information about quests and the world as an emmersive interaction.
Make it feel ultra smooth and good looking. Take screens from the internet how it works in Gothic 2 visually.~~

~~XX Fix monster and enemies movement, currently the jump very slowly instead of walking/running towards the player.
Some monsters seem not to get close enough to attack. Its also barely visible that they attack. Add a ultra high fidelity teeth clenching animation vfx that
imitates an animal bite and therefore an attack, the vfx is rendered at their head and should be contrasting to the monsters body.
I would like the dungeon to show a minimalistic minimap. The minimap should have a Fog of war effect in the dungeon that hides monster positions.
The player can buy(general goods trader Bartok) and find a map of a series of dungeon floors(e.g. floor 1-10 and floor 11-20) that show the map of the floor and helps with labyrinths, but the
the player still have to explore the area to remove the fog of war on the dungeon map.
Fan out subagents~~

~~XX I want you to remix the Gothic 2 music so that it would not infer Copyright claims, but have a very similar feel and instrument use.
Please first check out these 4 files, decode them to .mp3 files and then remix them as small 16-bit 22k herz .ogg files.
"C:\Users\konst\Desktop\G2Modding\_work\data\Music\NewWorld\_NewWorld.sty"
"C:\Users\konst\Desktop\G2Modding\_work\data\Music\NewWorld\_Taverne.sty"
"C:\Users\konst\Desktop\G2Modding\_work\data\Music\NewWorld\_Khorinis.sty"
"C:\Users\konst\Desktop\G2Modding\_work\data\Music\NewWorld\_DragonLocationStd.sty"
In the end they should make a Gothic 2 player feel at home, but should not be claimable as stolen.
After that use _Khorinis.sty remixed version /public/music/town.ogg for the world background music. If the player enters the adventurers guild or the tavern, the background
should very smoothly and with a good bridge transition to the _Taverne.sty remixed version tavern.ogg and vice versa when exiting the guild house.
This transition need to be so unnoticble that it is not interrupting the players immersion.
If this process of conversion works out, after implementing the above write a memory todo to convert the rest of the music in
C:\Users\konst\Desktop\G2Modding\_work\data\Music\NewWorld and C:\Users\konst\Desktop\G2Modding\_work\data\Music\AddonWorld.~~

~~The castle and the rich people district is not at all what I described it to be. Take another pass at creating the rich peoples district with the
following instructions.
I would like to create a rich peoples district in the town of Dreamis, therefore we need to extend the town to one side of the town extensions, I would like the entry to the
rich district to be right of the Adventurers guild, I assume its the east direction.
Add a whole in that wall and add a fancy stairs object that leads the player up a higher level of the world, from that elevated level
add a big plane for new rich peoples houses, those are ultra high fidelity texture and ultra high detail models of fancy houses with
flags, decorations on the houses and a new distinct design. Take all the learning from the professions houses to not make the same mistakes them again.
Add 2 versions of this rich peoples house and add them to the LevelEditorPanel so I can place them myself, include a new fountain design that I can place myself, add lanterns to the LevelEditor.
Also create a super duper fancy castle with multiple levels, the castle need to be consistent in its design and not just be a square of stone textures.
Make multiple passes on the castle to make extra fancy, don't decorate the inside of the castle yet. I need the castle as a placable object too in the LevelEditor.
In the castle the king and his family resides and give very unique and lenghty challenges.
Also the entrance is currently almost completely blocked by other houses, move the entrance further south, where there is more open space to see the path, add a path from the main square street to the rich peoples district and the castle.
The rich peoples district needs to be on the second floor, you get up there with the discribed fancy stairs.
fan out subagents. Amaze me with astonishing results and ultra high fidelity models and textures.
Add a houses category to the LevelEditor that allows placing the rich house as an object in the LevelEditor.
At night(22-08 o'clock) when people are sleeping, all houses doors(Except for Adventurers Guild house) are locked and can only be unlocked with lockpicking.~~


- [x] scroll writing system at a writing table.
  ~~I would like to introduce a scroll writing system, that allows the player to 
  write his own magic scrolls and store them in his inventory. Magic scrolls are like in Gothic 2 rare
  highly powerful spells incantations that can be used once and then they are gone. The player can 
  write a scroll by going to a writing table interactable, which is placed in the Adventurers guild house and through the.
  LevelEditorPanel. Magic scrolls cost only a fraction of the mana needed to cast(generally 5-15 mana based on 
  spell power and level), but are one-use objects, which balances them. They are supposed to help the player
  to overcome hard encounters with costly utilities. Magic spells scrolls can be bought in the Magic guild tower
  from the magic goods trader "Haynold" that usually reads books on the first floor of the Magic Guild Tower.
  Use ultra high fidelity textures for the scrolls and the writing table. The player can write a scroll by interacting with the writing table,
  which opens a scroll writing modal. Usually a scroll recipe consist of 1 blank scroll and 1-3 ingredients of one or multiple
  items. Create a fireball scroll recipe for the beginning. The scrollwriting needs to be learnt from a Mage first, the trader Haynold
  can teach the Scrollwriting to the player with a dialogue option "Can you teach me something?" and then the teaching modal opens,
  similar to the strength and one-hand and two-hand teacher.
  Fan out subagents. Document the new scroll writing system under scrollwriting.md.
  I would like to make the learning of the scroll writing skill more immersive. After the player has payed for the scroll writing skill, close the teaching modal and Haynold opens an important dialog called DIA_HAYNOLD_SCROLLWRITING_LEARN, basicly the first dialog line from Haynold is: "I see you are interested in learning the art of magic scroll writing, it is a fine art. Every new magic scroll starts with a recipe, that you can find or buy from traders, I myself am selling a few of them.", second dialog line "Read the recipe scroll carefully and memorize the ingedients as they are crucial for the success of the scroll writing process. Before you begin, you need a blank scroll and the ingredients for the recipe. Use the mortar to pulverize the ingredients and mix it with a bit of alcohol from the writing desk to create a magic ink.", third dialog line: "Once you have the magic ink, you can start to write the magic scroll by drawing the magical rune from the recipe letter.", fourth dialog line: "This is basically all you need to know to start writing your first magic scroll.". I will give you a small quest to gather the ingredients for your first scroll recipe.". Also right after learning the player should be able to talk to the teacher Haynold and the teacher should give him a small quest to gather some ingredients for the first scroll recipe. After learning scroll writing, a note is added to the players journal explaining all neccessary steps and tips in a "Magic ccrolls writing" entry. The quest also needs to be added to the journal with a "My first magic scrolls" quest entry, that explains the quest and the ingredients needed for the first scroll recipe, but the player needs to read the recipe first to know the ingredients, a hint in the quest log needs to mention that the player needs to read the recipe Haynold gave the player.~~

- [x] books with helpful information and lore.
  ~~It should be possible to read books at a bookstand, basicly like in Gothic 2, where the player can read books and 
  gain helpful information about the world, the lore and the history of Dreamion. But give also a fixed 50XP for each new book read for the first time.
  Don't add any books yet except for a testing book stand with a book in the Adventurers Guild first floor.
  The bookstand in the Magic Guild Tower is placed the wrong way around, please check if the model is wrongly rotated
  or just the one instance is incorrectly rotated.
  Fan out subagents. Document the new scroll writing system under book.md and unter the GDD.~~

- [x] housing system.
  ~~I would like to introduce a housing system, that allows the player to  
  purchase a free house on the towns house market (one small 1000        
  gold, one middle sized 5000 gold and 1 villa 25000 gold) by reading    
  the selling sign post in front of the house -> entering a house        
  purchase modal, where the player can acquire the house(not furnished    
  at the beginning). Once a house is bought(the sign post now allows  
  selling the house at 60% of its original gold value) The player can    
  then start decorating the house, therefore he can go to the sign post  
  outside the house and select from a list of furniture(Bed, Table,      
  stool, all interactable objects, Cupboard, wall torches, wall          
  carpets, carpets and other house decor.) that the player can buy to    
  directly place, for this purpose an independent HousingEditor appears   
  similar to the LevelEditorPanel. The HousingEditor(same controls for   
  placement, movement etc. like in the LevelEditor mode) only shows       
  inside the walls of the players house and only displays the objects    
  the player has purchased at the sign post. When the player interacts   
  with the sign post and that house is owned by him, as soon as he       
  enters his house, the HousingEditor panel appears to place and        
  remove(back to the panel capacity, objects are recycled after          
  removing from house) objects and interactables inside the house. The   
  player can close the HousingEditor by clicking the close button. If   
  the player has no house objects acquired, no HousingEditor is shown.
  In order to have enough space for the new house buying options. Extend the wall to the west of the town, so there is more space for
  private houses. Also remove that weird block from the world and there grey boxes that serve no purpose.
  Fan out subagents~~

- [x] 2 more patrizier house design.
~~I need you to create 2 more distinct patrizier house design, learn from the mistakes of the first two patrizier house designs and make 
them more distinct and fancy. Add them to the LevelEditorPanel, so I can place them myself in the world.
They should feature the same possibilities and be of the same quality, don't do shortcuts, keep the design consistent.
Before finishing use the chrome mcp to place the new houses in a new section of the /gauntlet test world and enter the house
interior to inspect the house for inconsistencies from the inside and outside, the houses should be easily walkable as a player character, 
also reaching floor 2 of the house. Avoid hard-wire objects into the house design that could be reusable objects like chimneys or beds.~~ 

- [x] Gothic 2-like dialogue texts and speech model.
~~So I would like to have you analyze all the dialogs in the Gothic 2 modding data here C:\Users\konst\Desktop\G2Modding\_work\data\Scripts\Content. I want to have a very accurate Gothic 2-like speech model which basically uses Gothic 2-like 
dialogue generation because the Gothic 2 dialogues are written in a very specific way. They use sarcasm and a lot of rude words to convey a feeling that you, as a player, are not wanted there 
as long as you have not achieved anything. As soon as you start to be useful for the community, you then rank up in the guild and therefore also are treated better but at the beginning you are basically like a worm that has no value to the community or to the guild.
To be especially important for dialogues that are early in the player's game journey. With the rising of a rank in the Mage Guild, the player will be treated better in their specific guild.
Generally ambient NPCs, like traders and other NPCs that are sitting around town and so on, also are quite reserved. They don't welcome people in general although there are specific NPCs that are also friendly from the beginning but it's not the norm.
It is really important that this Gothic 2 feeling comes over in the dialogues. Therefore I would like you to study the German language that is used in the modding scripts and create the 
model out of it so that you have a very similar type of speech in every dialogue that you create. After you have created this model, I would like you to go over each and every dialogue that we have in the game and apply the speech model to the existing dialogues. You should not change the objectives, specifics 
of the dialogues, or the general sentence but just the wording and how people are treating and valuing the player. As I said this has mostly impact on quests as they have quite a time-based position in the player's journey. Let's say the very first quest that the player gets is quite unlikely
to be given to the player in the later stages of the game because they are prerequisites, for example. Include the dialogues with the guild master as I have already created voice-overs for all of his dialogues. For all the other dialogues where there are already voiceovers, please redo them and delete 
the voiceover file that already exists for this dialogue. As I said, exclude the guild master. And also exclude the priest that is giving a preacher in front of the fountain because I think that this one turned out quite well.
If you need to document something for this model in order to be able to reuse it, please create a project-wide skill or memory that
reuses this Gothic 2-like speech model for future text and dialogue line generation. There will also be books and scrolls that contain text further on in the game development process. 
I don't want you to apply this Gothic 2 speech mean model to these books and text because those are not directly targeting a specific player
but the user of the scroll. They should be quite neutral but still in a Gothic 2 like text model way. When writing a traders dialog, the dialog label should end with (Trade) which signals to the player that it is a trade window opening dialog.
When writing a teach dialog(like e.g. the Haynold "What can you teach me"), the dialog label should end with (Learn) which signals to the player that it is a learning menu opening dialog.
Adjust existing dialog labels in that regard(trade and learn dialogs). Fan out subagents.~~

- [ ] minigames for puzzles for dungeon loot, like Zanzarah lockpick game, 2048 like, candy crusher etc.
  ~~I would like to create some mini game puzzles that are easy to solve but keep the player entertained and distracted from the
  core loop of leveling and monster slaying and quest solving. The mini games should be easy to understand and not too complex,
  but still challenging enough to keep the player engaged.
  Let's start with 3 simple games that have no progression system and are just for fun and distraction. 
  The first one is a lockpicking mini game, that is similar to the one in Zanzarah, where the player has 
  move 4 stones on a 3x3 board to make them all disappear, check web image references for that.
  The second one is a 2048 like mini game but with Dreamion monster images that merge together to stronger versions
  The third one is a candy crusher like mini game, where the player has to match 3 or more candies of the
  same color to clear them from the board. Each mini game should have its own unique visual style and 
  sound effects. The mini games should be accessible from an interactable called Arcade Machine and be placable
  via the LevelEditor, add one directly in the /gauntlet, add a new walled section left of the player starting point.
  Fan out subagents. Use ultra high details textures for the mini games and the arcade machine.
  Document the new mini games under minigames.md.
  Write the minigames into standalone files each and feature flag the feature with .env variable MINIGAMES_ENABLED.~~

- [x] Gothic 2 like spells
  ~~I want you to go through the Moddata of Gothic 2 and implement all common runes from the fire, ice, lightning and summoning tree. Leave out the weird Beliars spells.
  All these spells should also be available as magic scrolls recipes(for now add them all to Haynold trade inventory for testing.).
  Be precise and don't leave out spells. Each spell need to be distinctive in its appearance, I mean that they should not reuse the exact same vfx
  for e.g. fireball and fire bolt, since our graphic style is very detail-less already.
  Add all spells on the /gauntlet station for testing and add a bag container item(add a general empty 
  one, then the special one with the spell runes and scrolls) that contains 1x of each spell rune and
  10x of each spell scroll. 
  Add a cheat to insert the bag into the players inventory for testing purposes.
  Add 4 additional hotkeys for the Hotbar F5-F8, reassign the default 
  Quick Save to F9 and Quick Load to F12.~~

- [x] TES Oblivion like spell creation
  ~~I would like to experiment with a TES Oblivion like spell creation system, where the player can create
  his own spells by combining different runes and effects. The player can combine a maximum of 3 runes 
  to create a spell. Each rune has a specific effect, like fire damage, ice damage, lightning damage, healing,
  mana restoration, etc. The player can also choose the range and duration of the spell. Generally the spell properties of the 
  created spell should also be linked to the players mana pool(max mana available) during the creation process,  
  if the player has <= 30 mana, the spell has weaker properties(mana cost, duration, damage etc.),.
  if the player has 31 - 60 mana the spell has normal spell properties.
  if the player has 61 - 100 mana the spell has stronger spell properties.
  if the player has 101 - 150 mana the spell has exceptional spell properties.
  if the player has > 151 mana the spell has godlike spell properties.
  The created spell can then be saved as a scroll or added as a manually names rune. The player 
  needs to learn the basic spell creation from a mage teacher (in the mage tower, "Rykar")
  before being able to create his own spells. The spell creation itself is done in a spell creation menu 
  after interacting with the crystal ball interactable(Mob), such one is placed in the magic tower, if not yet
  done, add this model to the LevelEditorPanel and reimport the crystal ball model with ultra high fidelity
  textures. The spell creation menu is a modal that shows the 3 rune slots, 
  the range and duration sliders, and a preview of the spell effect.
  The player can also name the spell and save it as a scroll or rune(once created, 
  the recipe for this custom rune appears in the writing desk menu to recreate the magic spell scroll).
  The spell creation menu should be intuitive and easy to use, with tooltips for each rune and effect. 
  The player can also test the created spell in a test area in the magic tower before saving it.
  Don't add any quests around it yet, as it's a testing feature. Flag the feature with an OBLIVION_SPELL_CREATION feature
  flag in .env for easy disabling if not wanted. Fan out subagents. Document the new spell creation system under spell-creation.md.~~
  
- [x] rune creation mob and rune magic teachers
  ~~Add a rune creation interactable using the Orrery model from the mage tower, Press E during the '"E" to create rune' billboard
  to open a rune creation modal, that allows the player to create a rune from recipe, that you can only learn from a mage teacher proficient
  in the magic category of the spell, e.g. if you want to create a fireball rune, you need to find the fire magic rune teacher and learn
  the recipe to create the fireball rune from him. Add Vylan NPC as the ice mage teacher and give him a working place in the Mage Tower(add routines etc.).
  Add Serpentis NPC as the fire mage teacher and give him a working place in the Mage Tower(add routines etc.). 
  Add a new NPC called "Zyron" as the lightning mage teacher and give him a working place in the Mage Tower(add routines etc.). 
  Add a new NPC called "Aetheris" as the summoning mage teacher and give him a working place in the Mage Tower(add routines etc.).
  Add a new NPC called "Fontradis" as a general magic + healing magic + utilility magic teacher and give him a working place in the Mage Tower(add routines etc.).
  Each of this new teachers should have a teaching dialogue line like "Which spells can you teach me?" and 
  then the teaching modal opens, similar to the strength and one-hand and two-hand teacher.
  after acquiring a spell recipe through this menu, the modal closes and there is a teaching dialog Similar to the
  DIA_HAYNOLD_SPELLWRITING_LEARN dialog, which explains the process and the steps to create the spell and how to use it.
  The player can then go to the rune creation interactable and create the rune from the recipe and look up the note in the journal.
  Additionally each of the new teachers has "Am I ready for the next magic circle?" dialog similar to gothic 2 mage dialogs
  and a "I want to learn the XX circle of magic(XX LP)", with XX circle beeing e.g. cirlce 4 and XX LP beeing e.g. 20 LP.
  Fan out subagents.~~

- [x] improved villa house design. and elevated district in the western part of the town dreamis.
  ~~I would like you to create another elevated district like the rich people's district that we have added to the top eastern part of the town. 
  This time I want this elevated district to be in the western part of the town dreamis.
  I don't know exactly what will be placed up there but I would like to create it.
  The elevated part has no holes that allow the player to jump down from it or glitch down to it and fall in an area where there is no collision.
  To improve the villa house of the housing system that we have added, please do another revision and increase the quality of:
  , every texture, the general look of the windows, the staircase, the arrangement of the staircase
  ,the fence on the staircase that prevents falling from an upper floor down
  , the interior wall design
  Also if possible can you add a few side rooms to the villa house to make it look like a real villa with a more complex design? Maybe add a few round towers or one or two round towers on one of the edges so that it looks very unique and distinct from the normal houses and the professional houses.~~

- [x] Boss: Cyclops
~~The player needs to kill the cyclops boss before a door opens to a     
room with the portal gate to the non yet existing 11th floor. The      
cyclops is a huge monster, built works like the other monsters and     
have the extruded geometry. Use absolute ultra high detail grade for   
creating the Cyclops boss enemy. the cyclops has a melee and a ranged  
attack, the ranged attack is a boulder toss attack, that throws a      
huge boulder at the players position after a 1.2 seconds wind up       
animation the melee attack an aoe slam with a huge tree club        
model, that the cyclops swings at the player when he gets close. If    
the player is too far from the boss, the boss starts to throw          
increasingly faster and with less down time between each throw(like    
a rage throw state), the accuracy and movement prediction for the      
boulder throw also increase the longer the cyclops stays in the throw  
rage. the shortest wind up goes down to 0.6 seconds and 0.5 seconds    
between each throw. The cyclops is especially weak at his eye on his   
head and weak on his head, so a bow or crossbow shot is the strongest  
weapon to use for this, but the player has to find out himself or      
struggle otherwise. All actions of the Cyclops need to be visualized   
with ultra high detail vfx and animations of the body parts. Give the  
general 10th floor a foresty and mountainous look with big boulders    
laying around and forming the pathways to the boss arena. Amaze me     
big times! I was a highly detailed Cyclops design, animations and vfx  
plus a great boss challenge enemy~~

- [x] full job system
  ~~I would like to create a full job system, just like in Gothic 2 you first have to collect approval votes from
  all craftsman master like the Smith Gorlan, the Trader Bartok, the Jewelerist Isolde, 
  the Armourer Dorn and the Alchemist Vera. In order to get the approval votes, the player has to do 
  1 quests for them and prove his worth. After that the player can go to the any of the craftsman masters
  and ask to become the apprentice of said master(For the whole flow and the type of dialogs, check the 
  Gothic 2 apprentice system related dialogs under C:\Users\konst\Desktop\G2Modding\_work\data\Scripts\Content.
  I basically want the same type of flow, first the player asks if he can become an apprentice, then
  the first master gives the apprentice quest(resolves once the player has qualified and chosen one master/job type), so 
  the player has to gather 3 approval out of 5 available. Once he has 3 he can report to any craftsmanship master
  in order to ask for the apprentice job.
  The player has 1 unique benefit from each master job. E.g. The smith allows the player to smith his own weapons
  from iron ore found in the dungeon and crafting some swords at a smithy, these weapons can be sold for good gold
  directly to the Smith Gorlan with a special dialog option: "I have crafted a weapons, I need my pay!"(which pays the 80% of item value for the weapon
  , in contrast to selling weapons to a trader, which only pays 1/5 = 20% of the original weapon value, only works for self crafted items, not for found or bought).
  Also each handcrafted weapon has a small boost to 1H or 2H weapon proficiency of 5-10% for the player, as
  the player has crafed the weapon himself and to his own specifications.
  The trader Bartok allows the player to sell items at 50% of their standard value price(only the self found or crafted items, not bought items).
  The jewelerist Isolde allows the player to craft rings and amulets from gems and gold ore and sell them at 40% of their standard value price(only the self crafted ones). 
  She also has some unique Goldsmithing recipes she only teaches her apprentices(like legendary level amulets and rings that can nowhere be found and 
  match loot find from dungeon floor 100). 
  The armourer Dorn allows the player to craft armours from iron ore and/or leather found in the dungeon and
  crafting some armours at a smithy, these armours can be sold for good gold directly to the Armourer 
  Dorn with a special dialog option: "I have crafted an armour, I need my pay!"(which pays the 100% of item value for the armour, 
  in contrast to selling armours to a trader, which only pays 1/5 = 20% of the original armour value, 
  only works for self crafted items, not for found or bought). those armor recipes generally need a big amount of resources, like 4 leather for light
  leather armor, 6x leather and 10 iron ore for the normal leather armor and 6x hardened leather and 30 iron ore for the hardened leather armor.
  The alchemist Vera masters job allows the player to sell potions at 70% of their standard value price(only the self brewn). 
  Vera also teaches the player 2 unique potion recipes that are not available anywhere else in the world, one is a potion that increases
  the players max mana by 10% permanently and the other is a potion that increases the players weapon skills by 5% permanently(capped at 100%).
  which makes this job very valuable for long term planning players.
  As always use ultra high detail models and textures for the job system and the crafting recipes.
  Since craftsman are generally not angry people, dont add the "you are worthless" modifier to the dialogs
  regarding the job-system. But of cause the player has to prove himself, though the masters are rather
  friendly in trying to find a new apprentice.
  Fan out subagents. Once you are done, document the new job system under job-system.md.~~

- [x] Bandit camp hostage quest
  ~~I would like to create a bandit camp hostage quest, 
  where the player has to rescue a hostage from a bandit camp on floor 3. 
  The bandit camp is located in the forest area of floor 3. The bandit camp is guarded by several bandits,
  and the player has to defeat them in order to rescue the hostage. 
  The hostage is a young girl who has been kidnapped by the bandits, and she is scared and needs help.
  In order to make this realistic create a reusable cage object with a door that can be opened and closed with a special key 
  that one of the bandits have in their plunder inventory, so that the player can free the hostage from the cage.
  The cage should be ~ 3x3x2meters big(ultra high detail textures and model) and have a small door that can be opened and closed with a key. 
  The cage should be placed in the bandit camp and the player has to find the key from one of the bandits in order to free the hostage.
  Once the bandits are all dead and the cage opened, the girl has an important dialog triggering on approach to her: 
  "Thanks for helping me stranger! I was so scared, I thought I would never see my family again." (continue the dialogs in a Gothic 2 like fashion, reward the player with XP and gold).~~

- [x] fungal themed floor 11, ~~mushrooms big mushroom objects instead of trees. Be very creative, amaze me please with a unique design,
  not just the average quadratic world or quadratic labyrinths. Add themed Mushroom monsters.~~


- [ ] a spiral structure themed floor 12, the exit portal is on the 20th floor of a tower-like structure but without walls, that consists of
  round stairs(or ramps), similarly to the mage tower stairs, but much wider, which allows for fights on the stairs
  . every mayor floor has a big roundish plattform with 1-2 monsters waiting for the player. ultra-HD).

- [ ] water themed floor 13, water springs and natural water fountains,
  decorative objects everywhere. Decorative waterfalls, new monster, blue slime(shoots bluish water bullets vfx, magic)

- [ ] a vulcan themed floor 14, boulders make up a round passage labyrinth that leads up to an elevated vulcan
  area with lava and a vulcan monsters(fire golem, hellhound, balance new monsters accordingly),
  fire golem shoots fireballs from a distance(runs up to ranged distance on aggro to attack with ranged spells) and switches to melee if the player comes too close.
  has a melee attack with a lava rock club(take club positioning and vfx from Cyclops, create new lava club texture model, ultra high detail).

- [ ] crystal themed floor 15, crystal decorative objects everywhere. Cave like,
  crystal golem(melee only, very weak to blunt, weak to magic, very strong vs strike) and tiny crystal golems(molerat size), crystal stalactites

- [ ] full leveling up process simulation.
  I would like you to do 3 iterations of the leveling up process to test the gameplay experience
  of exploring the dungeon, slaying monsters and ranking up in the adventurers guild and doing quests.
  . Check how fluid the player can level up from level 1 to level 10 and see how the leveling up process works in detail.
  Check the balance of monster placements in the dungeon, their difficulty and the loot they drop.
  Check the quest difficulty and the quest rewards, check the gold and xp balance for the player.
  Try out every major fighting style like melee, ranged and magic and see how the player can level up with each of them. note down the experience and difficulties in level-progression-simulation.md
  After that try to smooth the leveling up process and make it more fun and less grindy, if possible.
  Then adjust the balance of monster placements in the dungeon, their difficulty and the loot they drop, but also the chest loot.
  its important not only to do the math calculations, but also to navigate the player visually through the
  game and dungeon floors, so you can find inconsistencies better and more easily and experience the battle system first hand.


- [x] add trophies to the plunder screens of the monsters
  ~~Lets redo the item id naming to the Gothic 2 style naming with a it_ prefix, itmw_ prefix is e.g. a melee weapon.
  itrw_ is a ranged weapon. itmi_ is either a miscellaneous item or a mission item(not sellable at traders). 
  itsc_ -> magic spell scrolls, itru_ magic runes, ittr_ -> trophy items, itwr_ -> written items likes message scrolls and books.
  itri_ -> rings, itam_ -> amulets, itar_ -> armors, itpo_ -> potions. If I forgot a category, ask me and make a recommendation.
  Add trophies to the plunder screens of the monsters. Allow easy addition of new monster per trophy items and amount, 
  so e.g. { 'ittr_claw': { 1: ["monWolf", "iceWolf"], 2: ["monBear", "monCaveGuardian", ...] }, 'ittr_wolffur': { 1: ["monWolf", "iceWolf"] }, 'ittr_bearfur': { 1: ["monIceBear", "monThornyBear"] } }.
  General trophies include teeth(all animal like
  monsters with teeth(normal monsters 2 teeth, chunky big monsters yield always 4 teeth), mostly predators like wolfs, 
  bears(4 teeth), crawlers etc. show me a full list off all assigned monsters at the end for double checking).
  claws:  mostly predators like wolfs(1 claw), bears(2 claws),
  crawlers(1 claw), cave guardian(2 claws) etc. show me a full list off all assigned monsters at the end for double checking).
  fur: monsters with fur (1 fur), bears(1 fur), cave guardian(1 fur), forest stalker, ice wolf etc. show me a full list off all assigned monsters at the end for double checking).
  horns: only for monsters with horns like the ThornyBear(1 horn), I don't know if there are other monsters with a dedicated horn trophy, maybe later.
  wings: dragonfly, harpy, mire harpy etc.
  scales: only for monsters with scales like the alligator like reptile, dragons, more maybe later.
  hearths: all golems, Cyclops, Ogre, dragon, hydra - generally big/gigantic monsters, always 1 hearth.
  poison: all poisonous monsters - always 1 vial of poison yield, 4 vials for poisonous bosses.~~

- [ ] different loading screens for dungeon floors and town.
      create a screenshot of the town dreamis from the top view at an slight angle, it should contain most of the town layout.

- [x] ~~Hydra(Boss only), Dragon(Boss only), Slime King(Boss only), Ogre, skeleton, skeleton mage, skeleton wolf, 
      alligator like reptile(find a good name and model design), like always ultra high detail grade on textures and models
      and animations and vfx, amaze me!~~


- [x] Beastiary and Arena
      ~~Please build a /beastiary route, where the player can explore all monster designs and fight styles.
      first create a huge world with each monster spawned with 10 meters of distance from each other, so the player has space to fight.
      Also create a big ultra-HD area(placable in LevelEditor) and place the arena close to the player starting point.
      In front of the arena put an Arena Postsign that allow to fight one specific monster in the arena, choosable from a arena menu/modal/screen after 
      interacting with the Arena Postsign. The goal is not only to have the Arena prepared for later, but
      also be able to check each fight tactics visually. In the Arena menu, show Monster level, monster hp, monster damage, monster type, monster weaknesses and resistances, 
      monster special abilities, monster loot drops, monster trophies, monster behavior patterns, and any other relevant information that can help the player prepare for the fight. 
      The player should be able to select a monster from the list and then enter the arena to fight it. 
      After defeating the monster, the player should receive a reward based on the difficulty of the fight and the rarity of the monster.~~

- [ ] Job Recipes and the Actual Items.

- [x] Trailer with claude
  I need you to create a stunning trailer that makes people want to play the game really hard. 
  For this matter please make a lot of camera flights through the city (from a players view perspective, not from the air, in third person camera showing the player character model), 
  showing off the city and their NPC routines:
  The Castle, the adventurers guild from inside. If a scene appears a second time in the final trailer, shoot an evening scene for a more atmospheric visual.
  Then switch to the dungeon, showing each of the dungeon floors in a three-second camera flight while the player is fighting monsters with different weapon types(this is important, as the trailer needs to be a gameplay trailer of real gameplay interactions most of the trailer length)
  , this is essential to give the viewer the feel, that player decisions matter, showing off the unique dungeon designs, and finish with the Cyclops battle in ThirdPersonCamera using bow shots to hit his weakpoint in the eye.
  After you have collected all these camera flight footage scenes, assemble a full-fledged trailer that is worthy of a master expert video editor so that it has beautiful and perfectly
  arranged music according to the scenes in the trailer and also has real nice transitions between each of the scenes that you assemble.
  This is really an important task. You've got to amaze me and really do your absolute fucking best as it decides about the future of this game and how many people want to play it .
  The dungeon will have 100 floors in the final game, don't mention that its only 11 right now.
  

- [ ] Mining and tree cutting skill
  Add a Mining skill -> mining resources output doubles per swing, if successful. Tree cutting resources output doubles per swing, if successful. 
  2 LP each skill, learnt from the smith Gorlan.  Add a new skill talent called "Mining" and "Tree Cutting" that both have and teach dialog with appropriate helpful tips to increase yield on there actions.

- [x] Review all challenge dungeon floors for the adventurers guild regarding their monster placement, its levels and the monster design uniqueness like for the normal dungeon. Update all monster ultra-HD designs of summoned monsters, they should all have a unique desiqn for destinction.

- [x] Full fledged Save system like in Gothic 2
  ~~A full-fledged save and loading system Similarly to how it is implemented in Gothic with 10 dedicated slots of save space.
  This is mainly to allow players to try different ways of play style, to choose different jobs, and so on so that they can reload their save.
  Additionally add an automatic save system every 2.5 minutes. 
  This save should be non-interrupting and safe while the player is playing and be in the background. 
  In order to not compromise the automatic save already existing, create a backup before creating a new automatic save. This should prevent corruption on unforeseeable reloads or any bug that crashes the game.
  On the '/' route ( no automatic rerouting to /world and rename the /world route to /dreamis) Create a full main menu designed with a background image and the same options as in the ESC menu but with an Additional entry at the absolute top called
  "Start Game"(It's only used for the very first play start, which introduces the intro and then goes into the town gameplay. ).
  You also have a Load game option which loads a game from an existing save file -> list all load files. 
  "Save game" option in the ESC menu allows saving to 1 of 10 save slots(can be renamed with a descriptive title like in Gothic 2).
  If the player clicks on Continue in the main menu, this option is only available if
  there is any kind of save file, like an automatic save, a quick save, or any of the slots is filled. 
  Clicking on an active continue option in the main menu Loads the first save available in that order:
  1.) First, automatic save, 2.) Second, quick save, 3.) Third, slot 1 to 10
  any save state persists the current world state into a seperate save file, which basicly includes everything in dreamion_state except for
  Keybindings, gameplay settings, audio settins, graphics settings and other game based settings. A save file includes in particular but not
  exhaustive: herb states(respawn timer etc.), trees, monster positions and their life/state(dead/alive/has loot or already plundered and decaying and everything related),
  NPCs states, current NPC position in the current world, current routine, current aggro state, all quest states, journal state etc.,
  the full player inventory etc., I think you have the general idea. The save system should be robust 
  and not prone to corruption, and should be able to handle large amounts of data without slowing down the game. 
  The save files should be stored in a dedicated folder in the user's documents or appdata folder, and should be easily accessible for backup or transfer purposes(if thats possible for a browser game).~~

- [x] Prolog
  ~~In order to introduce the town of Dreamis to the player in a short sequence, 
  I would like to create an intro scene where the player is sailing on a very fancy and big merchants ship. This scene 
  begins with a look on the sea and then the camera zooms in on the ship and goes to the two men Standing on the deck.
  The player here is one of these two men and the other one is a fellow adventurer who is seeking to join the Adventurers Guild in Dreamis. He introduces 
  the player to the concept and also shows his excitement for the upcoming adventure to delve into the  
  dungeon and find the biggest loot that he can come across in the whole world of Dreamion.
  The intro is a scripted event. As soon as the camera has come back to the player and the fellow adventurer, 
  a dialogue starts between the both and the fellow adventurer, who is called Samson First introduces himself to the 
  player as an Adventurer from Triantos, a distance kingdom. Samson has already explored a small dungeon in 
  his hometown with only 15 floors until the dungeon was completed, now he seeks a greater challenge on the 
  island of Dreamis in the same called town of Dreamis. He introduces the player to the concept of the dungeon
  and the adventurer's guild, how it works, favorably speaks of the excitement of delving into the depths and exploring the unknown.
  The player occasionally asks short questions for clarification.
  After that scene, the camera zooms out and shows the ship sailing towards the island of Dreamis, and then the camera cuts to a view of the island from a distance, 
  showing the town of Dreamis and the surrounding landscape and the Intro ends. 
  The player lands in the harbor of Dreamis after the long voyage and has to find his way, but is greeted by an NPC "Carlson" (important dialog, welcoming the player to dreamis and mentioning the 100+ floor dungeon, which is a bit attraction in Dreamis.),
  The player can ask Carlson about where to find the Adventurers guild and he will give the player directions to the guild. The player can then make his way to the guild and start his adventure.~~

- [x] more ingredients
      in order for the job system to have enough versatile ingredients, add charcoal, sulfur, alcohol(high percentage), fat(harvestable from molerats at all time) as new items itmi_ 

- [x] ~~Armourer job system and recipes
      In order for the armourer apprentice to have something to strive for, Dorn needs to offer
      Armor recipes (1 LP per recipe, 2 LP for the second last stronger recipe and 3 LP for the last and strongest recipe.
      In general, I think there should be the 3 leather armor recipes, light - normal - hardened, 3 adventurer armors, light - normal - professional, and a heroes armor line like heroes knights armor, heroes leather armor(for bow users) and a "heroes mage robe" )
      Find appropriate resource requirements for each of the recipes and make sure that the player can craft them at a smithy or forge.
      I added a forge interactable in front of Dorns house and a tanning rack. Please increase the tanning rack design quality to ultra-HD and improve its structural consistency.~~

- [x] Smithing job system and recipes
      ~~In order for the smith apprentice to have something to strive for, Gorlan needs to offer
      Sword and Axe and Mace recipes (1 LP per recipe, 2 LP for the second last stronger recipe and 3 LP for the last and strongest recipe.
      In general, I think there should be the 5 sword recipes, 5 axe recipes, and 3 Lance recipes. Recipes range from common, uncommon, rare, epic and legendary. 
      Find appropriate resource requirements for each of the recipes and make sure that the player can craft them at a smithing stone interactable.)
      I added a Blacksmith's anvil interactable in front of Gorlan's house. 
      Please increase the Blacksmith's anvil design quality to ultra-HD and improve its structural consistency.
      The player needs first to heat up 3 iron ore into an iron bar at the forge, then he can use the iron bar to craft a sword or axe or lance at the Blacksmith's anvil.
      and shrek the weapon in the water at the shreking interactable, then he can grind the weapon at the grindstone to make it sharp.~~

- [x] Alchemy job system and recipes
      ~~In order for the alchemy apprentice to have something to strive for, Alchemist Vera needs to offer
      potion recipes (heal essence and mana essence are freely learnt after talking to Vera and asking for basic alchemy knowledge
      mana extract potion(1 LP) and health extract potion(1 LP)(new unique designs for the extract bottle, blue - mana, red - health), 
      big mana potion(2 LP) and big health potion(2 LP)(new unique designs for the big bottle, blue - mana, red - health).
      The player can also brew temporary boosting damage and defense potions with recipes from Vera(2 LP each)(new unique designs for the boost bottle, orangish - attack, purpleish - defense).
      The player can also brew permanent stat boosting potions with recipes from Vera(5 LP each)(new unique designs for the stat boost bottle, goldish - strenght + 5, lightgreenish - dexterity + 5, blue - max mana + 5, darkredish - max health + 20, all need 1 legendary King's Sorrel plant)
      Find appropriate resource requirements for each of the recipes and make sure that the player can craft them at a alchemy labs interactable.)
      I added a alchemy labs in Vera's house. 
      Please increase the alchemy labs design quality to ultra-HD and improve its structural consistency.
      The player can brew potions by interacting with the alchemy lab and choosing the appropriate recipe.~~
 

- [x] Party members: 
  ~~So after ranking up to rank E, the player is allowed to join a party of other adventurers or make up his own(rank up challenge quest E->D is with a party where there is another mage accompaning the player).
  Therefore in order to find a new party member,  
  he has to fulfill the quest of a fellow adventurer in the Adventurers Guild or one he has met in the dungeon. Once he has finished this quest, he can then assemble a party of up to three companions by asking them to join the dungeon raid. When the player enters the dungeon, those NPCs follow him to the same dungeon floor. They also follow the player through each portal usage. If the player can talk to each of the companions and release them back to the Adventurers Guild if he deems that advantageous.
  The advantage of having a bigger party is to be able to kill strong enemies but the downside is that you
  have to split up the experience gained among all party members. All gold that is found in chests and through killing
  monsters or NPCs also has to be split up by the amount of players in the team. 
  While it can be beneficial, it is also a burden on the progression of the player's stats and level up timing.
  If the player decides to knock out one of his team members Or even worse, robs them of their gold. This team member will not be able to join the play-us team anymore as he is angry and does not trust
  the player, this can not be elevated by paying a fine, as the adventurer just doesn't trust the player anymore by that time.
  Add 1 mage adventurer(attack dps, weak robes armor), one tank adventurer(heavy armor, but weak weapon skills), 1 bow using adventurer, 1 swift thief adventurer, that specializes on lockpicking, pickpocketing and dexterity weapons, 1 healer + summoner adventurer(uses only healing and summoning spells, only 1 partner summon at the same time allowed).
  All these new adventurers are staying and chatting with each other on the 2nd floor of the adventurers guild and are "beginner"-level at first.
  They can rank up in the guild and level up together with the player and become stronger( as they steal equal XP and gold from dungeon raids). A guild rank is impacting the type of weapons they wield (higher ranks equip higher tier weapons with more damage etc., same for mages, using higher circle rune spells.)
  Like in Gothic 2, if an NPC is in the players party, they are following the player at a 1.5 meter distance behind the players walked path(care for blocking each other if multiple follow)
  and assist the player in combat by shoot/casting or attacking monsters that attack the player or are in < 15 meter sight of the players party members.~~
  
- [x] Damage numbers
  ~~I don't want the damage number of the players attacks and magic shown   
  in a notification, but instead show a white slightly bigger damage     
  number floating upwards from impact point, so if a player is hit with  
  a normal attack, a white damage number on a black text-shadow(for      
  contrast) is floating upwards with a slight wobble and a random 30deg  
  angle, so that there is visual appeal and not repeated monotony. A     
  critical hit shows in an orange damage number on black text-shadow     
  emitted from the NPC/Monster/target hit. A heal works similarly but    
  with a greenish colored healing number floating up on a black          
  text-shadow. If the player is hit, a redish damage number is floating  
  up from the bottom left quarter of the screen(random emit point        
  around the center of the bottom left quarter). That should help seeing damage better and make it visually appealing.~~

- [ ] Realistic NPC model
      I would like to try an experiment with a realistic NPC model, that is not stylized like the current NPCs.
      The model should have realistic proportions and textures and be kept in a rather low poly style(maximum 2000 polys), 
      and should be rigged for animations. 
      The NPC should have a variety of animations for idle, walking, running, attacking, and interacting 
      with objects. The NPC does not need a facial rig for expressions, but for to the voice over text lip-syncing. 
      The goal is to see how a realistic NPC model would fit into the game world and how it would affect the overall aesthetic of the game.
      You have to do your absolute best and make the highest effort possible on this job. Amaze me please!
      Create a new NPC in /gauntlet called "Real Man" (male character) with 2 basic test dialogs.
 
give me an ETA, estimated time      
needed upfront, but don't limit yourself by this time estimation