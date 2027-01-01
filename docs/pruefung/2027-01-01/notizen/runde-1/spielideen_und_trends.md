# Game design ideas, trends and success factors for "Tiefstand" (survival-craft / underwater exploration, status December 2026)

Notes on reading: "Cited Findings" are sourced facts. "Inferences" are my own adaptation ideas for Tiefstand, each tagged with effort (L = low, M = medium, H = high). Player-forum sources are labelled "(player sentiment)". Weak/aggregator sources are labelled "(weak source)". 33 tool calls were used; several sub-topics could not be sourced and are listed under Gaps instead of being filled from memory.

## 1. What successful survival-craft / exploration games 2023-2026 have in common; genre trends and oversaturation

### Takeaway
The hits share a fresh setting or premise, a hand-authored world with a clear goal, low-friction survival systems and co-op; the genre still has the best hit rate on Steam, but generic "trees, cabins, furnaces" entries and unfinished early-access launches are what players are tired of. A 2D game carries extra market risk, so Tiefstand should be positioned as survival-craft/exploration, not as a platformer.

### Cited Findings
- Subnautica 2 entered Early Access on 14 May 2026 (PC, Xbox, Game Pass) at US$29.99; the studio reported 1 million sales in the first hour and 2 million within 12 hours — [Gematsu](https://www.gematsu.com/2026/05/subnautica-2-early-access-sales-top-two-million-in-12-hours), [GosuGamers](https://www.gosugamers.net/entertainment/news/78481-subnautica-2-sinks-its-teeth-deeper-with-four-million-copies-sold-within-a-week)
- Four million copies were passed five days after release (studio announcement); Alinea estimates 4.1M copies and $100M in week one, the fastest-selling new Steam release of 2026 at that point — [Gematsu](https://gematsu.com/2026/05/subnautica-2-early-access-sales-top-four-million), [Alinea Analytics](https://alineaanalytics.substack.com/p/subnautica-2-passes-4m-sold-and-100m)
- Steam concurrency peaked above 467,000 shortly after launch; the build still had technical teething problems — [PC Games Hardware](https://www.pcgameshardware.de/Subnautica-2-Spiel-75276/News/Early-Access-Steam-Spielerzahlen-Erfolg-1534702/)
- Only the first story chapter is in the Early Access build; the studio expects 2-3 years of Early Access — [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- PC Gamer's early-access verdict on Subnautica 2: balanced base building/crafting (fabricator pulls from storage), light storytelling about vanished settlers as a highlight, working co-op with convertible saves; main complaint is that it is unfinished, plus an easy-to-miss habitat tool and unexplained tool batteries — [PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/)
- Unknown Worlds frames Subnautica as an exploration game in which survival mechanics serve exploration; no weapons, no quest log — [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Hit-rate data (How To Market A Game, Jan 2026): in 2025, 15 of 72 Open World Survival Craft releases reached 1,000 reviews (20.8%; 24.47% in 2024) versus roughly 3% across all games; the genre fell out of the top-10 list by number of hits for the first time (rank 2 in 2023, rank 5 in 2024). Metroidvania: 3 hits of 269 (1.1%); 2D platformer: 0.18% — [How To Market A Game](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)
- 1,000 reviews typically corresponds to $150,000+ revenue; a well-marketed game reaches about 150 reviews on its own, more requires players who really like it — [How To Market A Game](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)
- Steam Page Analyzer (count of 27 Sep 2026): 90 OWSC-tagged releases in 2025, 92 in 2024, already 90 in 2026 (+39% on the same weeks of 2025), 468 further unreleased store pages; 28.3% of OWSC games released Jan 2024-Jun 2025 reached 1,000 reviews versus 4.2% Steam-wide, the best of 23 niches measured — [Steam Page Analyzer niche report](https://www.steampageanalyzer.com/niches/open-world-survival-craft), [Steam Page Analyzer blog](https://www.steampageanalyzer.com/blog/steam-niches-2026-filling-fastest). Note: release counts differ from How To Market A Game (72 vs 90 for 2025) because of different counting rules.
- GameDiscoverCo sizes OWSC at 10.65% of the Action super-genre with $5.34B lifetime revenue (standouts Rust, ARK, Palworld) — [GameDiscoverCo](https://newsletter.gamediscover.co/p/which-genres-have-ruled-steam-a-new)
- Abiotic Factor (1.0 in July 2025) got 92/100 from PC Gamer: novel setting (scientists in an underground lab), hand-built spaces you move into, a very long tech tree, linear one-goal-at-a-time main quest, co-op with player specialities; weak points are combat feel and repetitive "fix the machine" objectives — [PC Gamer review](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- A PC Gamer writer attributes survival-craft fatigue to sameness of setting rather than the genre itself: "homogeneity of trees, cabins, furnaces, and caves" — [PC Gamer via Yahoo](https://malaysia.news.yahoo.com/fell-love-abiotic-factor-minute-232309537.html); similar argument in [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-restored-my-faith-in-survival-games)
- Dave the Diver (2023): PC Gamer credits novelty — the loop keeps gaining new segments, fed to the player gradually instead of front-loaded tutorials — [PC Gamer](https://www.pcgamer.com/au/dave-the-diver-is-exactly-the-kind-of-out-of-nowhere-hit-that-makes-gaming-exciting/)
- Core Keeper 1.0 (27 Aug 2024): ~31,000 concurrents at 1.0 and 91% positive from 26,000+ reviews; PC Gamer 86; 2-8 player drop-in/drop-out co-op — [PCGamesN](https://www.pcgamesn.com/core-keeper/1-0-steam), [PC Gamer](https://pcgamer.com/games/survival-crafting/core-keeper-review), [Steam](https://store.steampowered.com/app/1621690/Core_Keeper/)
- Pacific Drive (2024) was deliberately built for people who dislike survival games: no eating/drinking/sleeping, crafting from nearby storage, hold-to-craft sub-parts — [PC Gamer](https://www.pcgamer.com/how-driving-survival-game-pacific-drive-is-being-built-for-people-who-dont-like-survival-games)
- Enshrouded was described at launch as so forgiving it barely counts as survival, and still was a hit — [PC Gamer](https://www.pcgamer.com/co-op-survival-rpg-enshrouded-forgiving-survival-systems-in-a-surprisingly-massive-open-world)
- 2026 is described as the year of the early-access blockbuster (Slay the Spire 2, Windrose, Subnautica 2) — [Outlook Respawn citing Alinea](https://respawn.outlookindia.com/gaming/gaming-news/subnautica-2-sells-41m-copies-hits-100m-in-record-breaking-week) (weak source)

### Inferences
- Tiefstand's premise (draining a sea, walking on what was seabed) is exactly the kind of setting novelty reviewers reward; it must be visible in the first screenshot and the first 10 minutes. (L)
- "Bonus-only food" and no starvation match the direction of Pacific Drive, Enshrouded and Subnautica's exploration-first stance; this is a selling point, not a missing feature. (L)
- The 2D presentation should be marketed under survival-craft / exploration / base building tags; hit rates for 2D platformer and Metroidvania are an order of magnitude worse.
- With 5-10 h of content and a full story, a complete 1.0 launch (plus demo) avoids the main complaint levelled even at Subnautica 2: "not finished".

### Gaps
- Subnautica 2's state in December 2026 (which roadmap updates actually shipped, current review score) was not verified; only May-June 2026 sources were retrieved.
- No fresh data retrieved for Valheim, Raft, Palworld, V Rising, Grounded 2, Sons of the Forest, Lethal Company-style games; they are not covered beyond passing mentions.
- No GameDiscoverCo/Gamalytic revenue data specific to short (5-10 h) 2D survival-craft games was found.

## 2. Core loop and pacing for a short hand-crafted survival-craft game

### Takeaway
The proven short-game loop is a clean two-phase rhythm (go out with a limited resource - return to a safe hub - upgrade), in which the limiting resource is time, air or light rather than hunger, and each return unlocks one new verb. Tedious meters (fuel, exposure) were cut by the teams that tried them.

### Cited Findings
- Dave the Diver's first prototype mixed diving and restaurant and failed because players could not focus on either; splitting into day (dive) and night (serve) fixed it — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- The director worried how many dive/cook rounds players would tolerate and added Yakuza-style side content so the core loop would not become boring — [Famitsu GDC 2024 report](https://www.famitsu.com/news/202403/24337967.html)
- Side content must feed the loop: VIP guests demand specific ingredients (a reason to dive with a target) and success unlocks new restaurant options; mechanics introduced at the wrong time break the flow — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- The dive area is a closed but constantly changing space (currents, weather, fish positions), chosen because it was more manageable than a full open ocean — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- In Dredge, time only advances while moving or fishing, so distance costs daylight; the calm daytime tempts players to stay out too long — [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-), [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Dredge cut fuel management (tedious or punishing either way) and drifting waves; unlockable abilities stay useful across the whole map to encourage revisits — [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Dredge lets horror-averse players finish the main quest in daytime; night has its own rewards (some things are easier to spot) — [WellPlayed](https://www.well-played.com.au/black-salt-games-on-night-fishing-and-cosmic-horror-in-dredge/)
- Pacific Drive: run out, collect, open a gateway home before things escalate; the garage is the quiet safe moment for repair, upgrades and route planning. The team dropped a radiation-exposure meter because players already had enough to manage — [Kotaku](https://kotaku.com/pacific-drive-roguelite-survival-crafting-release-date-1850094457), [Unreal Engine interview](https://www.unrealengine.com/en-US/developer-interviews/pacific-drive-is-a-run-based-driving-survival-game-with-an-ever-changing-mysterious-landscape), [PC Gamer](https://www.pcgamer.com/how-driving-survival-game-pacific-drive-is-being-built-for-people-who-dont-like-survival-games)
- Subnautica starts the player with about 45 seconds of air; descent is voluntary, but blueprints and story clues sit deeper, so players choose the risk themselves — [Game Studies (Evans)](https://gamestudies.org/2301/articles/evans)
- Abiotic Factor: resources in the hand-built facility do not respawn, while portal worlds reset weekly for repeat trips; the reviewer felt this came close to farming — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)

### Inferences
- Session loop for Tiefstand: harbour/base (safe, bright) - walk the exposed flats - dive the remaining pools with limited air/light - return - spend - open the next sluice. Each sluice opening should add one new verb (new tool, new activity, new NPC), the Dave the Diver "the game is bigger than you thought" beat. (M)
- Gating by air, pressure and light (three independent upgrade tracks) gives "one more dive" targets without any hunger meter. Avoid adding fuel/durability chores; Dredge and Pacific Drive both removed comparable meters. (L)
- The 12-part day (owner-approved) can work like Dredge: daylight for relaxed work on the flats, night for higher risk with night-only finds (bioluminescent species, tide-pool spawns), and the main quest completable in daylight. (M)
- "NPC orders" as dive targets (an inhabitant wants a specific fish/part) replicate the VIP mechanic and give side quests a reason inside the loop. (L-M)
- Non-respawning hand-placed resources plus a few renewable spots (pools that refill at night/tide) avoid grind in a 5-10 h game. (L)

### Gaps
- No sourced material on Outer Wilds' or A Short Hike's session structure was retrieved.
- No data on ideal session length or "one more run" retention metrics for short games.

## 3. World-change mechanics comparable to lowering the sea level

### Takeaway
Permanent, player-triggered water-level changes are rare and memorable when (a) the change is shown, (b) the revealed space tells a story (bodies, wrecks, tougher enemies) and (c) the rules stay consistent with the fiction. Only one small case in a major game (Dark Souls) and several strategy games were found; the premise is under-used in action/survival.

### Cited Findings
- Dark Souls: turning a lever in New Londo drains the flood water into the Valley of Drakes and makes the lower ruins reachable, including new access routes — [Fextralife wiki](https://darksouls.wiki.fextralife.com/New+Londo+Ruins+Lower)
- What the drained level reveals is the pay-off: piles of corpses and much tougher enemies; it is listed among the series' scariest areas — [WhatCulture](https://whatculture.com/gaming/10-scariest-areas-in-dark-demons-souls-history?page=8)
- The drain is shown as a short cinematic (weak source) — [CyberPost](https://cyberpost.co/how-do-you-lower-water-in-londo-ruins/)
- FAR: Lone Sails (2018) is a side-scroller across a dried-out seabed with ships stranded on dry beds; praised for huge backdrops, wordless storytelling and attachment to the vehicle; Very/Overwhelmingly Positive on Steam — [Wccftech](https://wccftech.com/review/far-lone-sails-hope-never-truly-lost/amp/), [GameSpot](https://gamespot.com/reviews/far-lone-sails-review-come-sail-away/1900-6416909/), [Steam](https://store.steampowered.com/app/609320/FAR_Lone_Sails)
- Its sequel FAR: Changing Tides inverts the premise (a drowned world) and scored 86 at PC Gamer — [PC Gamer](https://pcgamer.com/far-changing-tides-review)
- Terra Nil (2023): the satisfaction is watching your change ripple outwards across the map, ending in a triumphant camera pan; critics note that when rules contradict the fiction, players stumble — [PC Gamer](https://www.pcgamer.com/au/terra-nil-review/), [Adrian Hon](https://adrianhon.substack.com/p/terra-nil)
- Timberborn: water is simultaneously life, power, resource and threat; seasons are changes in water flow (droughts) — [ctrl.blog](https://ctrl.blog/entry/review-timberborn-colonysim.html)
- Flooded: the water level rises every few minutes and swallows shoreline buildings — [Destructoid](https://destructoid.com/?p=373371)
- All Will Fall: a changing water level exposes new parts of the structure holding resources worth extracting quickly — [Prima Games](https://primagames.com/?p=362672)
- Subnautica 2 uses an ecological threat ("bloom", an infection spreading through wildlife and plants) to carry its themes — [GosuGamers](https://www.gosugamers.net/entertainment/news/78454-subnautica-2-dev-doubles-down-on-no-killing-gameplay-tells-fans-to-go-play-sons-of-the-forest)
- Warning on invisible consequences: Dredge shipped a mechanic where NPCs died without warning if not fed; players hated it and it was patched out within about three days — [PC Gamer](https://www.pcgamer.com/au/dredge-dev-says-a-mechanic-that-killed-npcs-without-warning-if-you-let-them-go-hungry-lasted-for-about-3-days-after-the-games-launch-before-they-patched-it-out-because-people-fcking-hated-it/)

### Inferences
- Make every sluice opening a staged set-piece: camera pull-back, water line visibly falling across the world, sound of draining, then silence. The owner already called the lowering impressive in the prototype; this is the game's signature moment and trailer shot. (M)
- Reveal with meaning, as in New Londo: each new band of seabed should expose something that re-frames the story (a wreck that should not be there, a drowned village, a sealed door) and a tougher enemy tier. (M)
- Consequences that make the world feel alive: stranded creatures in shrinking tide pools (rescue, relocate to an aquarium, or harvest), species that adapt (amphibious variants at night), salt crust and plants colonising older flats over in-game days, birds arriving. (M-H; mostly art and placement, little new system)
- Moral trade-off visible in advance, never a silent punishment (Dredge lesson): NPCs argue for and against the next lowering; a fisher loses a fishing ground, a salvager gains a wreck; the radio comments afterwards. (M)
- New routes: former swim-only passages become walkable shortcuts; former safe shallows become dry and lose their fish; remaining deep basins become darker and more dangerous because predators are concentrated there. (M)
- Keep the fiction consistent (Terra Nil critique): where does the water go, why can it not come back, what does the sluice cost. This also answers the owner's observation that the reason for lowering was unclear.

### Gaps
- No sources retrieved for From Dust, Zelda: Tears of the Kingdom water puzzles, Hydroneer, Raft, Subnautica: Below Zero or Metroidvania world-state changes; they are not analysed here.
- No postmortem was found on why permanent water-level change is so rare in action games (likely level-design cost, but unsourced).

## 4. Exploration and discovery; dread and wonder, and translating them to 2D

### Takeaway
Subnautica's dread comes from uncertainty: hearing before seeing, limited visibility, voluntary descent and the contrast with a bright safe base. All of these are lighting, audio and pacing techniques that transfer to 2D; Dave the Diver and Dredge show the concrete tricks.

### Cited Findings
- Dread techniques identified academically: threats audible long before visible; opaque deep water; light sources that can attract danger; depth as the main axis with stranger biomes below; unscripted large creatures; vehicles that can be crushed or attacked; the base as a clean, bright, nearly inviolable refuge — [Game Studies (Evans)](https://gamestudies.org/2301/articles/evans)
- Unknown Worlds names fear of the unknown as the fundamental fear and deliberately exploits fear of man-made objects under water (wrecks, structures) — [PlayStation Blog](https://blog.playstation.com/2018/11/20/terror-in-the-deep-sea-of-subnautica/)
- Players reacted most strongly to big creatures, scary environments and the dark below them; visibility range and fog falloff were tuned per biome — [Fandom interview with Charlie Cleveland](https://www.fandom.com/articles/subnautica-charlie-cleveland-interview)
- Cleveland on why underwater games are hard: slow movement, a mostly blue world, slow projectiles, hard-to-gate movement and large empty volumes between surface and floor — [Vice Motherboard](https://motherboard.vice.com/en/article/qkvy47/there-arent-many-underwater-games-but-subnautica-proves-thats-a-mistake)
- For Subnautica 2 the team values that a new planet resets knowledge: a creature makes a sound and the player cannot tell if it is friendly — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/subnautica-2-devs-say-its-an-exploration-game-first-expanding-on-the-first-games-masterclass-in-designing-player-driven-discovery/)
- Subnautica 2 prefers in-fiction guidance (a base scanner instead of a HUD ping) and refuses a quest log — [PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/), [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Dredge: one unique monster per zone, biggest scares introduced gradually because seen monsters lose impact; open bright vistas by day versus fog and claustrophobia at night; a player-centred fog shader; large creatures faked with a refraction effect on a static model — [Game Developer](https://www.gamedeveloper.com/production/leveraging-the-unseen-to-turn-players-worst-fears-against-them-in-dredge)
- Dredge at night: players look for harbour lights that turn out to be something else — [Unity](https://unity.com/resources/crafting-dredge-cozy-atmospheric-horror)
- Dave the Diver solved flat-looking 2D water by putting 3D objects in the background, later 3D creatures; it balances serene (scenery, turtle photos) and scary, citing ABZU and Subnautica — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Abiotic Factor's lore landed best when found during exploration rather than delivered — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- Terraria rewards settlement care with pylons, i.e. fast travel earned through play — [ProGameGuides](https://progameguides.com/?p=213043)

### Inferences
- 2D dread toolkit (mostly art/audio, L-M each): darkness radius that shrinks with depth; parallax layers in which a huge silhouette crosses far behind the play plane before it is ever met; creature calls that pan left/right and grow louder; a lamp that helps you see but draws certain species; man-made shapes (hull, crane, statue) emerging from murk.
- One signature creature per depth band, first heard, then seen as a shadow, only then encountered (Dredge pacing). (M)
- The exposed seabed is the "bright open vista" and the remaining basins are the "fog"; the contrast gets stronger with every lowering. (L)
- Scanner/databank that fills a logbook, with in-world hints instead of quest markers where possible; the already approved compass and map can be diegetic devices (harbour beacon, sonar buoy placed by the player as a map marker). (M)
- Fast travel earned rather than given: restored lock-keeper huts, cable cars or buoy lines along drained routes. (M)
- Fill the "empty water column" problem by keeping dive spaces compact and vertical (shafts, wreck interiors, kelp walls) rather than open sea.

### Gaps
- No sourced numbers on point-of-interest density or map/compass design best practice were retrieved.
- No source on vehicle design in 2D underwater games.
- The original Subnautica GDC talk (Cleveland, 2019) is referenced by [Game Developer](https://www.gamedeveloper.com/design/video-inside-the-design-of-i-subnautica-i-) but its content was not accessible.

## 5. Side activities that increase variety and retention

### Takeaway
Side activities work when they are surprising, short, tied to characters and feed the core loop; Dave the Diver is the model. Settlement systems (NPC happiness, base as museum) give collecting a visible home.

### Cited Findings
- Dave the Diver ends up with weapon crafting, vegetable farming, boss fights and many minigames, revealed step by step; reviewers call novelty its secret weapon — [PC Gamer](https://www.pcgamer.com/au/dave-the-diver-is-exactly-the-kind-of-out-of-nowhere-hit-that-makes-gaming-exciting/)
- Minigames are drawn from real-world references (a shark-week party, an underwater gas-cutter) and time-limited party/VIP events add short-term tension; the restaurant as a public place justifies surprising visitors with backstories — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- The inspiration for the side-content breadth was the Yakuza series (golf, baseball, fishing, karaoke) — [Famitsu](https://www.famitsu.com/news/202403/24337967.html)
- Terraria NPC happiness depends on crowding, liked/disliked neighbours and preferred biome; happy NPCs give discounts and sell pylons for fast travel — [Theria Games](https://theriagames.com/terraria/guides/npc-happiness), [ProGameGuides](https://progameguides.com/?p=213043)
- Abiotic Factor's base became a museum of the group's adventures through trophies, furniture and decorations brought back from expeditions; cooking (soups) gives buffs — [PC Gamer review](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review), [PC Gamer guide](https://www.pcgamer.com/au/games/survival-crafting/abiotic-factor-guide/)
- Dredge keeps things fresh by letting players choose between story, boat upgrades or just fishing; fishing minigames are optional and an accessibility option removes penalties — [80.lv](https://80.lv/articles/black-salt-games-on-the-development-of-dredge-the-pale-reach-dlc), [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Core Keeper's pleasure beyond mining is setting up production lines so machines do the grunt work — [PC Gamer](https://www.pcgamer.com/au/games/survival-crafting/core-keeper-review/)

### Inferences (candidate activities for Tiefstand, each tied to the premise)
- Tide-pool rescue / aquarium and museum (already planned for later): stranded species from each lowering can be saved into tanks; the museum visibly fills. (M)
- Harbour tavern ("Hafenstube", already approved) as the Dave-style public place: guests with requests, a cook who needs a specific catch, occasional event nights. (M)
- Spear/line fishing with a light skill check that only helps (Dredge rule). (L-M)
- Wreck salvage with a cutting-torch minigame; mudflat "wattwandern" finds after each lowering; treasure maps that only make sense at a certain water level. (M)
- Dive records and time trials (already planned), photo requests from an NPC naturalist (snap a creature before it disappears with the next lowering). (L-M)
- Hidden radio stations (already in the prototype) as collectibles that add music tracks or stories. (L)
- Inhabitants with preferences for neighbours/locations and small perks when content (Terraria happiness, light version). (M)
- Rule from Dave the Diver: introduce at most one new activity per story beat, always via a character, and let it pay back into the dive loop.

### Gaps
- No sources retrieved for Starbound colonies/tenants, Stardew Valley's museum/community centre, card games, music or seasonal events; these are not evidenced here.
- No retention data (hours played, completion) attributable to specific side activities.

## 6. Combat and bosses in 2D survival-craft

### Takeaway
Memorable bosses are progression gates that require preparation (summon item, arena, gear) and return a key item; underwater combat feels good when slow movement is paired with precise, committal weapons. Feedback/hit-feel is the most common weakness even in top-rated survival games.

### Cited Findings
- Core Keeper: some bosses roam the map, others are summoned with a crafted item; they are hard enough to need several attempts and strategies; each main boss yields an item needed to progress, plus several optional bosses — [PC Gamer](https://www.pcgamer.com/au/games/survival-crafting/core-keeper-review/)
- Terraria bosses act as gatekeepers that unlock materials, NPCs, biomes or the next stage; the first boss is a low-pressure warm-up with a second phase; summoning uses crafted items at specific times — [Bamboo Gaming](https://www.bamboogaming.net/terraria/bosses), [TV Tropes](https://tvtropes.org/pmwiki/pmwiki.php/Characters/TerrariaBosses), [BeatCop guide](https://beatcopgame.com/terraria-boss-progression-guide/)
- Arena preparation is part of the fight in Terraria: rows of platforms, lighting, movement aids — [Terraria Wiki arena guide](https://terraria.wiki.gg/wiki/Guide%3AArena); Terraria's creator names as his favourite a boss that requires preparing the terrain beforehand and constantly moving backwards — [PCGamesN](https://www.pcgamesn.com/terraria/favorite-boss-redigit)
- Dave the Diver: weapons are fast but demand precision; because movement under water is slow, a miss cannot be corrected quickly, so distance and angle matter. The harpoon came from the director's earlier game — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)
- Dredge tried and cut a first-person harpoon gun (aiming problems, and it invited shooting things players should not) — [Game Developer](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Abiotic Factor's weakest area is combat: unsatisfying melee impact, spongy early enemies, minimal damage feedback, choppy hit detection with a poor host — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- Demand for weapons in underwater survival exists: parts of the Subnautica community keep asking for them, and one country's playtesters overwhelmingly wanted to manufacture weapons; the studio offers deterrence tools (sound pulse, flares, multi-tool) instead — [GosuGamers](https://www.gosugamers.net/entertainment/news/78454-subnautica-2-dev-doubles-down-on-no-killing-gameplay-tells-fans-to-go-play-sons-of-the-forest), [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)

### Inferences
- Tiefstand occupies the gap Subnautica leaves open: real combat in a deep-sea dread setting. Two combat feels are a natural differentiator: agile on dry seabed (melee, ranged), slow and committal under water (harpoon, lance, deterrents). (M-H)
- Boss per depth band as the sluice gate: prepare (bait/summon item crafted from that band's materials), choose the arena (fight it stranded in a shallow pool, or in its deep basin), win a part needed for the next sluice. (H)
- Use the water level inside fights: a phase where the basin drains or refills, turning swimmer into walker and back. (H, high impact, unique to the premise)
- Budget for hit feedback (hit-stop, knockback, sound, damage numbers optional): cheap relative to content and the area where even a 92-rated peer is criticised. (L-M)
- Offer deterrent tools alongside weapons (flare, sound pulse) so dread survives; enemies in the deep should sometimes be avoid-only.
- Difficulty options (story/normal/hard) are cheap insurance for a story-led game; Dredge exposes penalties as accessibility toggles. (L)

### Gaps
- No sourced analysis of Hollow Knight or Starbound boss design, telegraphing standards or co-op boss scaling formulas was retrieved.
- No data on which difficulty options players of short survival games actually use.

## 7. Base building

### Takeaway
A base is satisfying when it is the safe, bright counterpart to the world, when it removes logistics friction (craft from storage) and when it displays the player's history; NPCs moving in on simple, legible conditions turns building into progression.

### Cited Findings
- In Subnautica the base is clean, bright and functioning, almost inviolable, while nearly nowhere outside is safe — [Game Studies (Evans)](https://gamestudies.org/2301/articles/evans)
- Subnautica 2 rebuilt base construction as push/pull sculpting of a core shape with a resizable brush (walls, furniture, windows, moon pools); a small team needed over a year for it — [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Reviewers single out that Subnautica 2's fabricator draws materials from storage containers, and that scavenging is not grueling while expansion still feels earned — [PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/)
- Pacific Drive treats all containers in the garage as one pool for crafting and auto-crafts sub-parts on hold — [PC Gamer](https://www.pcgamer.com/how-driving-survival-game-pacific-drive-is-being-built-for-people-who-dont-like-survival-games)
- Abiotic Factor lets players move into pre-existing purposeful rooms instead of a blank canvas; the base grows from one workbench into kitchen, trap fortress and trophy museum — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- Terraria housing has simple readable requirements (enclosed room, light, a comfort item, a flat-surface item, an entrance) before an NPC moves in — [Bamboo Gaming](https://www.bamboogaming.net/terraria/npc-housing)
- Subnautica 2's roadmap lists base-building tool improvements among co-op priorities — [PC Gamer](https://pcgamer.com/games/survival-crafting/subnautica-2-roadmap-updates)

### Inferences
- A base that changes role with the water line: built under water in act one (air lock, moon pool, pressure), later standing in a tidal zone, finally high and dry. Modules can gain new functions when exposed (moon pool becomes a workshop pit, ballast tank becomes a cistern, observation dome becomes a greenhouse). (H, but a signature feature)
- Alternatively or additionally, "move into" existing structures revealed by draining (lock-keeper house, wreck, pumping station), which costs level art rather than a building system. (M)
- Shared storage for crafting from day one; pin recipes; this is now baseline expectation. (L)
- Room conditions for inhabitants (bed, light, a personal item found in the world) so that exploration finds unlock residents. (M)
- Trophy wall / museum pieces from bosses and rare finds placed in the base. (L-M)
- Modular rooms are much cheaper than a free-form sculpting tool; Subnautica 2's approach took a dedicated team more than a year.

### Gaps
- No sources retrieved on Valheim's comfort/rested system, Starbound building, or on power/oxygen network design; not evidenced here.
- No examples found of bases that transition between underwater and dry states.

## 8. Co-op design for 2-4 players

### Takeaway
The praised pattern is "a single-player game you can add people to": optional, drop-in, saves that are not hostage to one host, inventories per player, story progress shared but not skippable behind someone's back. The most common criticisms are host-only saves and progression completed by others.

### Cited Findings
- Subnautica 2: optional four-player co-op described by the team as "a single-player game you can add people to"; solo saves convert to multiplayer, individual inventories persist across host changes, progression is shared so late joiners catch up, players are not leashed together; playtests still produced fear in groups — [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- The first co-op update after launch targets proximity voice chat, emotes, player revive, trading, HUD signals and more character customisation, i.e. these were the missed features — [GamingBolt](https://gamingbolt.com/subnautica-2-early-access-roadmap-includes-sprint-voice-chat-and-trading-along-with-new-content), [PC Gamer](https://pcgamer.com/games/survival-crafting/subnautica-2-roadmap-updates)
- Enshrouded's server-wide quest progression (one player finishes a step for everyone, even those offline) caused loud complaints and nearly 5,000 votes for per-player progression; the developer promised changes — [PC Gamer](https://www.pcgamer.com/enshroudeds-promising-early-access-has-a-problemquest-progression-is-server-wide-which-means-a-single-player-could-hog-all-the-fun-times-to-themselves), [GamesRadar](https://www.gamesradar.com/enshrouded-players-frustrated-to-discover-that-one-player-can-progress-quests-for-everyone-on-the-survival-rpgs-16-person-servers-even-if-youre-not-actually-online)
- Players of another survival game ask for less shared progression because absentees miss story events (player sentiment) — [Voyagers of Nera feedback board](https://voyagersofnera.featureupvote.com/suggestions/666481/comment/735796)
- Grounded's Shared Worlds let any group member host the same world when the original host is offline; existing worlds can be converted — [Shacknews](https://shacknews.com/article/131883/grounded-shared-worlds), [Destructoid](https://destructoid.com/?p=339934)
- Saving progress only for the host draws furious reviews (player sentiment) — [Steam forum, Atlas Fallen](https://steamcommunity.com/app/1230530/discussions/0/6363075944119256933); "bare minimum" co-op deters purchases (player sentiment) — [Steam forum, Cubic Odyssey](https://steamcommunity.com/app/3400000/discussions/0/600778473160628686)
- Abiotic Factor's co-op strengths: shared discovery, downtime roleplay, complementary specialities (ranged, melee, cooking) — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- Core Keeper: 2-8 player drop-in/drop-out online co-op; a console reviewer's reader regretted the lack of local co-op — [Steam](https://store.steampowered.com/app/1621690/Core_Keeper/), [Nintendo Life](https://nintendolife.com/reviews/nintendo-switch/core-keeper)
- Steam Remote Play Together: only the host must own and install the game; it is enabled automatically for titles listed with local multiplayer, local co-op or shared/split screen; officially up to four players, quality depends on connections — [Steamworks documentation](https://partner.steamgames.com/doc/features/remoteplay), [TechCrunch](https://techcrunch.com/?p=1895334), [PC Gamer](https://www.pcgamer.com/reminder-remote-play-together-is-one-of-steams-best-features)

### Inferences
- Minimum co-op bar for Tiefstand (2 players, optionally up to 4): drop-in/out, solo save convertible, per-player inventory and appearance (already required by the owner), world state (water level, base, quests) shared. (H for online netcode; M for shared-screen local)
- Sluice openings and boss summons should require all present players to confirm (two-key mechanism fits the fiction) so nobody "hogs" the big moments; offer a journal/recap for a partner who missed a session. (L-M)
- Pings, shared map markers, revive, emotes and proximity/positional voice are the first things Subnautica 2 players asked for; plan pings, markers and revive for launch. (M)
- Shared-screen local co-op plus Remote Play Together is a low-cost way to offer "online" two-player play if full netcode slips; a side-view 2D camera suits a shared screen, but the exploration premise (players apart) argues for split or dynamic camera. (M)
- Co-op-only flavour, not co-op-only content: two-person tasks (one operates the lock wheel, one dives the intake) that solo players do with an NPC or a gadget. (M)

### Gaps
- No sourced comparison of host migration implementations or netcode cost for small teams.
- No data on what share of survival-craft buyers play in co-op.
- Proximity voice reception in small co-op survival games is evidenced only via roadmap demand, not via reviews.

## 9. Story delivery without interrupting play

### Takeaway
The praised pattern is: one clear goal at a time, the "what" stated and the "how" left open, lore found in the world, a human voice on the radio for company, and consequences that are announced rather than sprung on the player.

### Cited Findings
- Abiotic Factor: linear main quest with one goal at a time (escape), pointing to the what and leaving the how open; lore most engaging when discovered — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- Subnautica 2: silent protagonist, an AI companion reachable only at its terminal, PDA entries and prioritised voice logs, no quest log, story released in chapters, an optional audio drama for background lore — [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- The mystery of what happened to earlier settlers is the highlight of Subnautica 2's light storytelling — [PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/)
- Subnautica places blueprints and narrative mysteries in the deep so that story curiosity pulls players into danger — [Game Studies (Evans)](https://gamestudies.org/2301/articles/evans)
- Firewatch builds its story on the radio relationship with a supervisor who is one of the player's few human contacts; cited by a GDC narrative review as a masterclass in environment-driven plot — [GDC Narrative Review (Laks)](https://media.gdcvault.com/gdc2018/GameNarrativeReview/Laks_GNR-James-Laks-Firewatch.pdf)
- Outer Wilds makes accumulated knowledge the only progression, turning the player into an investigator — [GDC Narrative Review (Le)](https://media.gdcvault.com/GDC+2021/Game+Narrative+Review+2021_LAWRENCE+LE.pdf)
- Dave the Diver uses eccentric characters and humour to explain its many systems (GDC 2024 talk); cutscenes were not originally planned — [GDC schedule](https://schedule.gdconf.com/session/characters-and-humor-problem-solving-aid-in-dave-the-diver/902890), [Tech4Gamers interview](https://tech4gamers.com/dave-the-diver-interview-mintrocket/)
- Pacific Drive teases its mystery out in the wild during runs and keeps UI diegetic to bond player and car — [Game Developer](https://gamedeveloper.com/design/the-secret-sauce-of-pacific-drive-s-spooky-vibes-maintaining-your-car), [Game Developer](https://gamedeveloper.com/business/how-pacific-drive-uses-a-diegetic-ui-to-help-players-fall-in-love-with-a-car-)
- Unannounced permanent consequences backfire (Dredge NPC deaths, patched out in days) — [PC Gamer](https://www.pcgamer.com/au/dredge-dev-says-a-mechanic-that-killed-npcs-without-warning-if-you-let-them-go-hungry-lasted-for-about-3-days-after-the-games-launch-before-they-patched-it-out-because-people-fcking-hated-it/)

### Inferences
- The radio is Tiefstand's Delilah: one recurring voice that reacts to what the player just did (new depth record, first night outside, a lowering) and carries the "why". Reactive barks tied to world events matter more than long scripted calls. (M)
- Three layers: radio (present, voiced), inhabitants in the hub (voiced, personal stakes in the next lowering), found objects on the seabed (text: logbooks, signs, bottle messages) whose location tells half the story. (M)
- "Knowledge gates" alongside gear gates: a tide table, a sluice code or a chart found in the world lets the player do something they physically could have done before. (M)
- Long-term consequences and endings (already in the game book) should be foreshadowed by NPC arguments and by visible world changes after each lowering, so choices feel informed.
- Keep a simple objective line/compass (owner request) even though Subnautica refuses one; Abiotic Factor shows one-goal-at-a-time clarity is praised.

### Gaps
- No sourced examples on multiple-endings reception in short survival games.
- Outer Wilds and Firewatch are evidenced only via student GDC narrative reviews, not developer postmortems.

## 10. Audio: adaptive music, depth soundscapes, and reception of AI-generated voices

### Takeaway
Sound is repeatedly named as a core part of deep-sea atmosphere (hear before you see; music that knows when to stay silent). AI voices are a real reputational risk on Steam: disclosure is mandatory, critics have marked games down for it, a hit studio partly reversed course, and successful games use AI far less often than the average release.

### Cited Findings
- Subnautica lets players hear many creatures long before meeting them; lighting does the rest — [Game Developer](https://gamedeveloper.com/design/why-you-should-care-about-subnautica)
- Creature sounds are unique per species and positioned in surround so a leviathan behind the player sounds behind (weak source, student blog) — [Towson University blog](https://wpstudents.towson.edu/rfland2/?p=105)
- Below Zero's composer worked without a dynamic music system and therefore had to decide deliberately how often music plays versus silence — [SPIN](https://www.spinmagazine.com/2021/05/ben-prunty-subnautica-below-zero/)
- Fans describe the original soundtrack as gentle enough to fade out during busy work and prominent while travelling (player sentiment) — [Steam forum](https://steamcommunity.com/app/1962700/discussions/0/599644333221646301)
- Steam AI disclosure: 49.9% of October 2026 releases carried one (1.7% in January 2024; 13.2% over 2024; 24% in 2025; 40.1% in 2026 to early November). Art appears in 63% of disclosures, voices in 7%. Among 2026 releases with under 10 reviews 47% disclose AI, among those with at least 1,000 reviews only 14% — [Dexerto](https://dexerto.com/gaming/almost-half-of-all-new-steam-games-use-ai-now-3423933), [Gadget Review](https://www.gadgetreview.com/49-9-of-all-new-games-released-on-steam-in-october-disclosed-using-ai-content-up-from-1-7-of-games-in-january-2024)
- Since Valve's January 2026 revision, disclosure focuses on content players see or hear (art, sound, narrative, localisation) — [PowerUp Gaming](https://powerupgaming.co.uk/2026/11/02/almost-half-of-steams-october-releases-disclosed-ai-use/)
- A Steam Labs contributor notes a vocal group of players who simply will not buy games containing generative AI — [PC Gamer](https://www.pcgamer.com/software/ai/the-boffin-behind-valves-steam-labs-says-the-number-of-steam-releases-featuring-genai-in-2025-is-1-in-5-with-7-percent-of-all-games-on-there-now-incorporating-it-weve-octupled-last-years-figure); a poll shows PC gamers also distrust that developers disclose honestly — [PC Guide](https://www.pcguide.com/news/pc-gamers-remain-skeptical-of-steams-ai-disclaimers-poll-shows-many-believe-game-devs-are-hiding-it/)
- The Finals (2023) drew backlash from players and voice actors for AI text-to-speech commentary — [VGC](https://videogameschronicle.com/news/the-finals-studio-responds-to-backlash-at-its-decision-to-use-ai-voice-acting), [Decrypt](https://decrypt.co/203768/ai-voices-used-in-the-finals-game-voice-actors-protest)
- Arc Raiders (Oct 2025) mixed recorded actors with TTS built on consenting, contracted actors' voices; Eurogamer scored it 2/5 citing the AI voices as an ethical and artistic compromise; the game nevertheless sold over 4 million in its first month — [Inverse](https://www.inverse.com/gaming/arc-raiders-ai-voice-controversy-nexon-ceo-every-video-game), [Top Gear](https://www.topgear.com/car-news/gaming/extraction-shooter-arc-raiders-already-a-hit-its-ai-voice-acting-has-ruffled-some), [Windows Central](https://www.windowscentral.com/gaming/arc-raiders-ai-voice-lines-trained-on-paid-actors-lets-talk)
- Embark later called part of the criticism fair and replaced some AI lines with human recordings, while keeping TTS for the rest — [PC Gamer](https://www.pcgamer.com/games/third-person-shooter/there-was-some-really-fair-criticism-arc-raiders-devs-understand-why-players-were-so-upset-about-its-ai-use-but-admit-that-it-was-too-impractical-to-record-every-voice-line/), [Kotaku](https://kotaku.com/arc-raiders-replaced-ai-generated-content-human-recorded-dialogue-voices-2000678774), [Dot Esports](https://dotesports.com/?p=1620026)
- Players listening for AI in Arc Raiders noticed repeated lines and flat, context-blind quips (weak source) — [AllThings.how](https://allthings.how/?p=5144)

### Inferences
- Honest assessment: the owner has decided on AI voices. For a game meant to chart on Steam this is the single design decision with the clearest documented downside (mandatory store disclosure, a buyer segment that refuses such games, critics who deduct points, and the fact that games reaching 1,000+ reviews disclose AI three times less often than tiny releases). It is not fatal (Arc Raiders sold millions), but an unknown indie has no brand to absorb it.
- Mitigations in order of strength: (1) human actors for the two or three voices that carry the story (radio, main characters), which for a 5-10 h game is a small script; (2) AI only as placeholder during development; (3) if AI stays, fictional justification helps only where the voice is diegetically synthetic (an automated harbour announcement, a machine), disclose precisely, and avoid flat repeated barks.
- Audio features worth building (L-M each): low-pass and reverb that increase with depth; per-species calls with stereo panning audible before the creature is on screen; a title leitmotif (already approved) that returns in variations at each sluice opening; music that drops out entirely in the deepest zones so creature sound carries the tension; distinct ambience for exposed seabed (wind, dripping, gulls) versus water.
- Radio stations found in the world double as a diegetic music player on the flats.

### Gaps
- No reliable primary source on how Subnautica's or Subnautica 2's adaptive music system actually works was found; one fan-wiki-style site making detailed claims (including composer attribution for Subnautica 2) looked unreliable and was not used.
- No quantitative study of Steam review sentiment for AI voices specifically (as opposed to AI art) was found; evidence is case-based.
- No source on reception of AI voices in small indie narrative games specifically.

## 11. Onboarding and motivation clarity

### Takeaway
Teach through characters and play, state the goal and the reason early, and hook within minutes: demo players typically stop after about a quarter of an hour. Even Subnautica 2 is criticised when "figure it out yourself" hides an essential tool.

### Cited Findings
- Dave the Diver originally had no tutorial and playtests turned chaotic; the fix was to let characters and humour introduce each system — [Famitsu](https://www.famitsu.com/news/202403/24337967.html), [Inven Global](https://www.invenglobal.com/articles/18786/gdc24-blending-humor-and-gameplay-insights-from-dave-the-divers-session)
- Subnautica 2's hands-off onboarding is liked in principle, but the building tool is easy to miss and tool batteries are unexplained until they run out; playtesters asked for more guidance — [PC Gamer](https://www.pcgamer.com/uk/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/), [Wccftech](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Abiotic Factor gives one clear goal at a time with an obvious overall motive (escape) — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review)
- FAR: Lone Sails works without tutorial or explanation, with sparse prompts, but as a short mood piece without systems depth — [TechRaptor](https://techraptor.net/content/far-lone-sails-review), [Wccftech](https://wccftech.com/review/far-lone-sails-hope-never-truly-lost/amp/)
- When a game's rules do not make sense within its own fiction, that becomes a hurdle for players — [Adrian Hon on Terra Nil](https://adrianhon.substack.com/p/terra-nil)
- Demo benchmarks (developer survey, ~130 games): median demo playtime about 14 minutes, average about 20; medians by revenue tier 7 / 18 / 38 / 65 minutes — [How To Market A Game](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)
- Advice from Mark Brown's own demo: 15 minutes of content was too little; aim for 30-90 minutes and release the demo before Next Fest — [GMTK newsletter](https://gmtk.substack.com/p/how-to-make-a-great-steam-next-fest)
- Zukowski: do not debut the demo during Next Fest and have strangers play it first — [Unity blog](https://unity.com/blog/steam-next-fest-developer-tips-unity), [How To Market A Game](https://howtomarketagame.com/?p=4010)
- Dave the Diver's director playtests as different player personas (tycoon fan one day, Subnautica fan the next) and notes anything difficult, inconvenient or boring — [Game Developer](https://gamedeveloper.com/design/dave-the-diver)

### Inferences
- The owner could not tell why the sea is being lowered. Fix in the first five minutes with a personal, visible stake rather than exposition: something or someone the player wants is down there and can only be reached on foot (a sunken home, a trapped person on the radio, a harbour that needs the land), plus the first sluice opening inside the first 10-15 minutes as proof of the premise. (M; includes the intro rework the owner already asked for)
- Each later lowering should restate the reason in one line from a character who wants it and one who fears it.
- First 15 minutes checklist: move, dive once and nearly run out of air, bring something back, craft one upgrade, open sluice one, see the world change. That is also the demo's spine; end the demo right after the second band is revealed and a silhouette is seen in the deep. (M)
- Essential tools must be handed over by a character, never left to be discovered (Subnautica 2 habitat-tool lesson). (L)
- Run "stranger playtests" with personas (builder, fighter, story reader) before any public demo.

### Gaps
- No controlled data on how early goal clarity affects refund rates or reviews.
- The "first 90 seconds" claim circulates on marketing blogs without a primary dataset and is therefore not listed as a finding.

## 12. Endgame and replayability for a short game

### Takeaway
Evidence is thin; what was found points to cheap mode variants (no-survival/creative, hardcore), post-launch content drops and repeatable zones rather than an elaborate endgame. Completion rates in long survival games are low, which favours a finishable 5-10 h game.

### Cited Findings
- Subnautica ships alternative modes, e.g. a freedom mode identical to survival but without hunger and thirst — [Wikipedia mirror](https://wikipedia.com/wiki/Subnautica)
- Pacific Drive's director floated extra survival systems as a post-launch hardcore mode — [PC Gamer](https://www.pcgamer.com/how-driving-survival-game-pacific-drive-is-being-built-for-people-who-dont-like-survival-games)
- Core Keeper kept adding free content after 1.0 and its 1.0 world generation lets players set world parameters at start — [Wikiwand](https://www.wikiwand.com/en/articles/Core_Keeper), [Inverse](https://www.inverse.com/gaming/core-keeper-xbox-game-pass-release)
- Abiotic Factor uses weekly-resetting portal worlds as its repeatable content and planned 1.1 goals beyond 1.0 — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/abiotic-factor-review), [PC Gamer via Yahoo](https://malaysia.news.yahoo.com/im-not-big-fan-survival-200536718.html)
- Dredge extended a compact game with a paid expansion (The Pale Reach) — [80.lv](https://80.lv/articles/black-salt-games-on-the-development-of-dredge-the-pale-reach-dlc)
- In one well-reviewed survival game only about 4% of players finished, per Steam achievement stats quoted by a player (player sentiment) — [Steam forum](https://steamcommunity.com/app/1967630/discussions/0/4554911223882923474)

### Inferences
- Low-cost replay options for Tiefstand: hard mode (less air, tougher bosses), a "one breath"/permadeath challenge, speedrun timer and dive-record boards (records already planned), achievements for each ending and for rescuing every stranded species. (L-M)
- New Game Plus that keeps appearance and base blueprints while making different lowering choices fits the "world with memories and long-term consequences" pillar and gives a reason to see another ending. (M)
- Post-story free roam with the sea at its lowest (and perhaps one optional refill event) lets completionists finish museum and side quests. (L-M)
- A small post-launch content drop (one new basin, one boss) is the proven way short hits stay visible.

### Gaps
- No sources retrieved on New Game Plus, seeds, mod support or challenge-run reception for short survival-craft games; all of the above options are inference.
- No reliable completion-rate benchmark for 5-10 h games.

## 13. Common reasons survival-craft games get "Mixed" reviews

### Takeaway
The recurring causes are grind without reward, a world that feels empty, missing quality-of-life basics, unfinished or thin content at launch, technical problems, weak combat feedback and co-op that mishandles saves or progression.

### Cited Findings
- Resource grind is described as worse in survival games than elsewhere; guides routinely recommend automation to escape it — [AV Club](https://www.avclub.com/heres-why-survival-games-are-a-total-bore)
- TerraTech Worlds' mixed score is explained by players as too little content, too little creative freedom and too much grind for too little reward (player sentiment) — [Steam forum](https://steamcommunity.com/app/2313330/discussions/0/4292566446029403043)
- Pax Dei's Mixed rating: a world that feels empty, heavy grind, missing fast travel and minimap — [Sportskeeda](https://sportskeeda.com/mmo/5-reasons-pax-dei-early-access-disappointing)
- Icarus: many reviews call the base game empty or incomplete without DLC (review-summary site) — [Vaporlens](https://vaporlens.app/app/1149460/icarus)
- Even Abiotic Factor's console review notes resource grinding that gets old and humour that repeats — [ZTGD](https://ztgd.com/?p=167961)
- "The world feels very empty" as a reason players stop (player sentiment) — [Vintage Story forum](https://www.vintagestory.at/forums/topic/3085-why-i-stopped-playing/)
- Subnautica 2's first roadmap prioritises sprint, storage cache and co-op basics, which commentators read as an admission of current pain points — [FinalBoss](https://finalboss.io/subnautica-2s-roadmap-says-a-lot-about-what)
- Co-op failures that generate negative reviews: host-only saves and server-wide progression — [Steam forum, Atlas Fallen](https://steamcommunity.com/app/1230530/discussions/0/6363075944119256933), [PC Gamer on Enshrouded](https://www.pcgamer.com/enshroudeds-promising-early-access-has-a-problemquest-progression-is-server-wide-which-means-a-single-player-could-hog-all-the-fun-times-to-themselves)
- Demo/launch stability: a crash in the first minutes on Steam's front page is the scenario to avoid — [How To Market A Game](https://howtomarketagame.com/?p=4010)

### Inferences (avoid-list for Tiefstand)
- No resource should need more than a handful of repeats; raise yields instead of adding nodes. Every exposed band needs enough hand-placed points of interest that a minute of walking always shows something (wreck, creature behaviour, NPC, readable object).
- Baseline QoL at launch: craft from storage, recipe pinning, sprint/fast swim upgrade, map markers, generous autosave (the owner already rejected JSON download saves), rebindable keys, controller support.
- Ship complete: full story at 1.0; if Early Access is used at all, state clearly what is missing.
- Co-op: per-player inventory, any-player-can-host or convertible saves, confirmed joint progression.
- Polish combat feedback and performance before content breadth.

### Gaps
- No systematic analysis (e.g. review-text mining across the tag) was found; the list is assembled from individual cases and player posts.
- No data on how strongly each cause affects the Steam review percentage.
