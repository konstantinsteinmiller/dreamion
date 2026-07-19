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


- [ ] different loading screens for dungeon floors and town.

- [ ] full leveling up process simulation.

- [ ] Ogre, skeleton, skeleton mage, skeleton wolf, alligator like reptile(find a good name and model design),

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

- [ ] minigames for puzzles for dungeon loot, like Zanzarah lockpick game, 2048 like, candy crusher etc.
 
