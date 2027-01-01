# Item systems and loot / item-drop design in survival-craft and exploration games (state: December 2026)

Scope note: target is a small hand-crafted 2D side-view underwater survival-craft game (5-10 h, 2+ player co-op, real combat, bosses, later Steam release). Source quality is mixed: official/community wikis (good for numbers), press reviews (good for reception), Steam/feedback-board threads (labelled as player opinion), and a few SEO-style fan sites (flagged where used). All text is paraphrased; no wiki text copied.

## 1. Item taxonomy and realistic item counts

### Takeaway
Big sandbox games ship thousands of items (Terraria ~5,000-6,200, Core Keeper ~1,900-2,300), but their first public versions were small: Terraria's original release covered item IDs 1-234 and Core Keeper's Early Access launch was announced with 140 items and 3 bosses. For a 5-10 hour game the launch-version numbers, not the 10-years-later numbers, are the relevant benchmark.

### Cited Findings
- Terraria: a third-party database indexes 6,195 items for version 1.4.5.8 — [bamboogaming item database](https://www.bamboogaming.net/terraria/items)
- Terraria: a community "master checklist" counted 5,030 legitimately obtainable inventory items for PC version 1.4.1, with category splits such as 239 accessories, 103 crafting items, 36 crafting stations, 174 critters, 73 fish (older, 1.4.1-era figure) — [Terraria Master Item Checklist (Google Sheet)](https://docs.google.com/spreadsheets/d/1I_Fw_4hj9yN5kEiDYl130Mp-p3PMhuWAyCstJ3W0sGM/edit)
- Terraria: item IDs 1-234 are the items of the original official release; later patches added blocks of IDs (e.g. 1.2.3 alone added IDs 1966-2288) — [Terraria Wiki, Item IDs](https://terraria.wiki.gg/wiki/Item_IDs/cs)
- Terraria's wiki groups items by shared traits (armor, blocks, weapons etc.) and lists the ways items are obtained (enemy drops, breaking blocks/furniture, vendors, crafting) — [Terraria Wiki, Items](https://terraria.wiki.gg/wiki/Items)
- Core Keeper: one game-file-based database lists 1,919 items in 71 categories (e.g. 126 valuables, 97 materials, 18 scanners, 54 seasonal items) — [core-keeper.run-digital.com item database](https://core-keeper.run-digital.com/en/items/)
- Core Keeper: another game-file-based wiki counts 2,280 entries: 450 equipment, 99 weapons, 119 tools, 189 consumables, 146 creatures, 800 building pieces, 143 materials, 6 music, 328 other (different counting method, includes creatures/buildables) — [corekeeper.wiki items](https://corekeeper.wiki/items)
- Core Keeper: 212 accessories (76 rings, 64 necklaces, 40 off-hand, 8 bags, 6 lanterns, 18 pouches) with dedicated slots (2 ring, 1 necklace, 1 off-hand, 1 bag, 1 lantern, 4 pouch); set bonuses count each distinct item once — [Core Keeper Wiki, Accessories](https://core-keeper.fandom.com/wiki/Accessories)
- Core Keeper: 126 "valuables" exist mainly to be sold for Ancient Coins; most have "poor" rarity; only 2 double as crafting materials — [Core Keeper Wiki, Valuables](https://core-keeper.fandom.com/wiki/Valuables); [run-digital valuables list](https://core-keeper.run-digital.com/en/items/category/valuable/)
- Core Keeper's Early Access launch content was announced as three bosses and 140 items plus combat, base building, farming and cooking (2021 article, older) — [PC Gamer](https://www.pcgamer.com/core-keeper-looks-kind-of-like-stardew-valley-but-in-a-cave/)
- Starbound: a cheat-ID list site claims more than 4,500 items (low-quality secondary source; not verified against starbounder.org) — [mejoress.com](https://www.mejoress.com/starbound-item-id-full-list/)
- Stardew Valley museum: exactly 95 donatable items (42 artifacts + 53 minerals); the building has 102 display slots — [Stardew Valley Wiki, Archaeology Office/Museum](https://stardewvalleywiki.com/Archaeology_Office); [playnews.gg](https://www.playnews.gg/en/guides/stardew-valley-the-museum-is-42-artifacts-and-53-minerals-and-the-real-reward-comes-at-the-60th-donation-not-the-95th)
- Stardew Valley's Collections tab tracks separate catalogues: items shipped, fish, artifacts, minerals, cooking, and more — [Stardew Valley Wiki, Collections](https://stardewvalleywiki.com/Collections)
- Dave the Diver: more than 100 kinds of fish/marine life in the base game, each diving zone with its own ecosystem; fish lists are organised by depth band (0-50 m, 130-250 m, etc.) and day/night — [Pro Game Guides](https://progameguides.com/dave-the-diver/dave-the-diver-fish-list/); [Dot Esports](https://dotesports.com/dave-the-diver/news/all-fish-in-dave-the-diver)
- Dave the Diver "In the Jungle" DLC (2026): community trackers report roughly 82 species across three zones, with some slots still unconfirmed — [gamebrief.net](https://www.gamebrief.net/blog/dave-the-diver-jungle-dlc-all-fish-guide-2026)
- Valheim: 69 trophies across nine wiki sections (trophies as their own item category: decoration, boss-power unlock, crafting ingredient, ballista targeting) — [timesaver.gg, citing the Valheim Wiki](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- Subnautica 2 (Early Access since 14 May 2026): a fan wiki lists 25 tools, equipment pieces and vehicles; a checklist site counts 16 tools/equipment (6 equipment, 8 tools) — [bloxodes wiki](https://bloxodes.com/wiki/subnautica-2/gear); [game-checklists.com](https://game-checklists.com/subnautica2/tools-checklist/)
- Terraria Bestiary: 546 entries in total (creature catalogue as a parallel "collection") — [Terraria Wiki, Bestiary](https://terraria.wiki.gg/wiki/Beastiary)

### Inferences
- Category list that recurs across the sampled games (derived from the category breakdowns above): raw resources; refined materials (bars/ingots); tools with tiers; weapons by type; armor + accessories with dedicated slots; consumables/food/buffs; ammunition; building pieces/furniture (by far the largest bucket in Core Keeper: 800 of 2,280); sell-only valuables; quest/key items (Terraria has a dedicated "quest" rarity); collectibles (museum items, creature catalogue, trophies); upgrades; currency; fish/creature catalogue.
- Realistic target for a 5-10 h game: roughly 120-250 distinct items. Anchors: Terraria 1.0 = 234 item IDs, Core Keeper EA launch = 140 items. A Subnautica-style game gets by with only ~16-25 tools/equipment/vehicles because raw materials and blueprints carry the rest. This range is my estimate, not a sourced figure.
- Building/decoration pieces inflate counts cheaply but need little design; unique equipment and consumables are the expensive part. A short game should budget "few but distinct" tools/weapons (2-4 tiers) and spend the count on fish/creature catalogue entries and salvage valuables, which double as collection content.
- A sell-only "valuables" category (Core Keeper: 126) is a cheap way to make wrecks/chests rewarding without adding power creep; it fits wreck salvage thematically.

### Gaps
- No reliable total item counts found for Subnautica 1, Valheim, Stardew Valley (whole game) or Dave the Diver (whole game) within the search budget.
- Starbound's exact item count is unverified (only a low-quality ">4,500" claim).
- No source found that gives item counts for small 5-10 h indie survival-craft games specifically; the 120-250 recommendation is an inference.

## 2. Item properties: rarity, durability, stacks, weight, tiers, modifiers, sets

### Takeaway
Colour-coded rarity is cheap, universally understood and worth having even in a small game (Core Keeper uses 6 tiers, Terraria 13 numbered + 3 special). Durability is the most contested property: critics call breakable weapons annoying unless the whole game is built around them, and Elden Ring dropped it entirely. Tiny inventories and missing stacking are a top complaint in Subnautica 1 and again in Subnautica 2.

### Cited Findings
- Core Keeper rarity: six tiers — Poor (valuables), Common (basic items), Uncommon (early/mid progression), Rare (high-tier gear and set pieces), Epic (strong gear, often from bosses), Legendary (very few items, extremely strong weapons or progression-critical); rarity is shown by item-name colour — [Core Keeper Wiki, Rarity](https://core-keeper.fandom.com/wiki/Rarity)
- Core Keeper legendary items shine a light ray and play a distinct sound when dropped, and cannot be deleted — [Core Keeper Wiki, Rarity](https://core-keeper.fandom.com/wiki/Rarity)
- Terraria rarity: 13 numbered tiers from Gray (-1) and White (0) through Blue, Green, Orange, Light Red, Pink, Light Purple, Lime, Yellow, Cyan, Red to Purple (11), plus three special tiers: Quest (amber, turn-in items only), Expert (animated rainbow, Expert-exclusive items and Treasure Bags) and Master (animated fiery red) — [Terraria Wiki, Rarity](https://terraria.wiki.gg/wiki/Rarity)
- Terraria modifiers (prefixes) can move an item's rarity up or down by up to two tiers from its base rarity — [Terraria Wiki, Rarity](https://terraria.wiki.gg/wiki/Rarity)
- Core Keeper equipment sets: each distinct item counts once towards a set bonus (two identical rings do not count twice) — [Core Keeper Wiki, Accessories](https://core-keeper.fandom.com/wiki/Accessories)
- Core Keeper applies a 15% durability loss to equipped armor on death (durability used as death penalty rather than constant upkeep) — [Core Keeper Wiki, Death](https://core-keeper.fandom.com/wiki/Death)
- Durability criticism (opinion pieces): Game Informer argued in 2019 that breakable weapons could have held back even Breath of the Wild; TheGamer calls weapon degradation a bad idea in every game unless it is a founding building block; Prima notes Elden Ring removed durability so players can simply use the gear they like — [Game Informer](https://www.gameinformer.com/opinion/2019/08/01/we-deserve-better-from-games-with-breakable-weapons); [TheGamer](https://www.thegamer.com/breakable-weapons-gamedead-island-2-zelda/); [Prima Games](https://primagames.com/featured/weapon-durability-was-never-good-and-wont-be-fun-zelda-totk)
- Counter-position: degradation creates meaningful friction and only becomes a problem when it does not fit the game — [Limited Run Games blog](https://limitedrungames.com/blogs/news/a-celebration-of-weapon-degradation)
- Developer rationale for degradation (Dead Island 2): melee degradation is the counterpart to ammo for ranged weapons and is meant to push players through the whole arsenal; the studio describes its tuning as generous — [Push Square](https://www.pushsquare.com/news/2022/09/weapons-in-dead-island-2-will-degrade-with-use-but-dev-explains-werre-generous-with-it)
- Weight vs slots: Dave the Diver uses a weight limit set by the Cargo Box; exceeding it slows swimming sharply and raises drowning risk; the box is upgradeable — [Touch Tap Play](https://www.touchtapplay.com/what-to-upgrade-first-in-dave-the-diver/); [gamepressure](https://www.gamepressure.com/dave-the-diver/tips-and-tricks/z310d77)
- Tool-tier gating by depth: Dave the Diver's diving suit sets the maximum depth (going deeper drains oxygen faster); listed steps start at 40 m, 80 m, 150 m — [Touch Tap Play](https://www.touchtapplay.com/what-to-upgrade-first-in-dave-the-diver/); [ESTNN](https://estnn.com/how-to-upgrade-diving-gear-in-dave-the-diver)
- Subnautica 2 EA: reviewers report a 15-slot starting backpack and stacks of only 10 for some items, described as padding; Kotaku calls the reduced personal storage a frustration — [Gamers Heroes](https://www.gamersheroes.com/honest-game-reviews/subnautica-2-early-access-review/); [Kotaku](https://kotaku.com/should-i-play-subnautica-2-in-early-access-or-wait-unknown-worlds-2000697371). Conflict: another site states the game has no inventory stacking at all — [antberry.com](https://antberry.com/does-subnautica-2-have-inventory-stacking-storage-system-explained/) (may reflect different patch states).
- Player feedback (official Subnautica 2 feedback board): request for resource stacks, even only up to 10, as the single biggest desired change — [subnautica2.nolt.io](https://subnautica2.nolt.io/11380)
- Player complaint (Steam, 2018, 133-comment thread): Subnautica 1 has no stacking in lockers and returning to base turns into inventory micromanagement — [Steam discussion](https://steamcommunity.com/app/264710/discussions/0/2949168687323333655)
- Sell value as a property: Core Keeper valuables list a sell price per item (e.g. 120-127 Ancient Coins for mid-tier relics, 500 for the best) — [Core Keeper Wiki, Valuables](https://core-keeper.fandom.com/wiki/Valuables); [run-digital](https://core-keeper.run-digital.com/en/items/category/valuable/)

### Inferences
- Worth it in a short hand-crafted game: 4-5 rarity colours (common/uncommon/rare/epic/legendary) because they also drive loot feedback; tool/suit tier gating by depth (matches the sluice/sea-level theme directly); set bonuses for 2-4 armor sets; hand-authored unique items with one special effect each; stack sizes generous enough that the first complaint is not "inventory".
- Likely bloat for 5-10 h: random prefix/reforge systems (Terraria's works because of thousands of hours of replay), 10+ rarity tiers, weight AND slot limits at once, constant tool/weapon durability upkeep.
- If durability is wanted for theme, the lower-friction variants seen in sources are: consumable resource instead of breakage (oxygen, battery, ammo), or durability only as a death penalty (Core Keeper's 15%).
- Weight-based carry limit fits a diving game (Dave the Diver) because "how much can I haul up" is the core risk/reward decision; in that case keep slots generous.

### Gaps
- No design-talk source found that quantifies which properties are "worth it" for short games; the split above is inference from reception.
- Terraria reforging costs/odds and exact stack sizes (9,999 in current versions) were not fetched.
- No sourced data on upgrade-path systems (e.g. Core Keeper reinforcement/upgrade costs).

## 3. Drop design: loot tables, drop rates, pity, boss loot, conditional drops

### Takeaway
The standard structure is a weighted table with guaranteed entries plus chance entries, scaled by biome/tier (Starbound documents it cleanly). Documented "fair-feeling" rates sit at 5-50% for normal collectibles and 100% for boss rewards; sub-1% rates (Terraria's 0.2% Rod of Discord, 0.04% biome keys) are a known frustration source, and Valheim added a pity counter for trophies in 2026.

### Cited Findings
- Starbound treasure pools: a pool has sub-pools selected by planet tier (highest tier not exceeding current difficulty); each sub-pool has guaranteed entries plus one weighted pick, where chance = weight / total weight — [Starbounder, Treasure](https://starbounder.org/Treasure)
- Starbound example numbers: Basic Chest always gives "valuable treasure" and a "maybe weapon" roll plus 1-4 basic rolls (10/40/40/10%); a basic roll is 32% money, 16% healing item, 16% ore, 12% thrown weapon, 8% manipulator module, 5% weapon, 5% tool, 3% tech card, 1% each upgrade module/instrument/costume; "maybe weapon" = 65% basic treasure, 25% weapon, 10% shield — [Starbounder, Treasure](https://starbounder.org/Treasure)
- Starbound: if a pool is rolled several times without duplicates allowed, rare entries appear more often than their weights suggest — [Starbounder, Treasure](https://starbounder.org/Treasure)
- Valheim trophy drop tiers: 5%, 10%, 15%, 30%, 33%, 50% or 100%; bosses and Hildir's minibosses are 100% — [timesaver.gg, citing Valheim Wiki + Iron Gate patch notes](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- Valheim pity counter (patch 1.0.20, 2026, per secondary source): for drops at 30% or lower a counter guarantees the item within about 2 ÷ chance attempts — max 40 kills at 5%, 20 at 10%, 13 at 15%, 6-7 at 30%; the counter is per item and persists across sessions; trophy chance also rises with creature star level — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector); corroborated in passing by [4netplayers](https://www.4netplayers.com/en/blog/valheim/valheim-trophies-69-monster-drops-crafting/) and a mod description noting Valheim uses a pity timer instead of a flat percentage — [Thunderstore TrophyPercent](https://thunderstore.io/c/valheim/p/Combifightet/TrophyPercent/)
- Before that change, Steam threads show the typical frustration: players reporting 50-100+ kills without a 10-15% trophy — [Steam (Fenring)](https://steamcommunity.com/app/892970/discussions/0/3731827719868597652); [Steam (Drake)](https://steamcommunity.com/app/892970/discussions/0/3103515720273492045); [Steam (Wolf)](https://steamcommunity.com/app/892970/discussions/0/3464974615694928113)
- Valheim boss trophies: 100% drop, and placing one unlocks that boss's Forsaken Power; the first boss is summoned with two Deer Trophies (random drop from deer) — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector); [allthings.how](https://allthings.how/?p=169274)
- Terraria Treasure Bags (Expert/Master): contain the boss's normal drops plus one Expert-exclusive item (with a few exceptions); Hardmode bags have a 1/16 chance of a developer item set; example in-bag chances: boss masks 14.29%, Wall of Flesh emblems 25% each, Meowmere 20%, Empress wings 10%, Slime Staff 3.33% — [Terraria Wiki, Treasure Bag](https://terraria.wiki.gg/wiki/Treasure_Bag)
- Terraria: bosses and minibosses often have a guaranteed drop or guarantee one item from a list — [Terraria Wiki, Loot](https://terraria.wiki.gg/Loot)
- Terraria rare drops: Rod of Discord 1/500 (0.2%; 1/400 in harder mode) from one specific enemy; raised to 1% in the anniversary seed; it can later be upgraded via Shimmer after the final boss — [Terraria Wiki, Rod of Discord](https://terraria.wiki.gg/wiki/Rod_Of_Discord)
- Terraria biome keys: 1/2500 (0.04%) from any enemy in the matching biome in Hardmode; the rate was raised from 1/4000 in 1.2.3; the wiki recommends building a farm — [Terraria Wiki, Keys](https://terraria.wiki.gg/wiki/Keys); [Terraria Wiki, Key mold](https://terraria.wiki.gg:443/wiki/Key_mold); [Terraria Wiki guide](https://terraria.wiki.gg/wiki/Farming_Biome_Keys_or_Key_Molds)
- Terraria's wiki gives the formula for "at least one drop": 1 − (1 − chance)^kills — [Terraria Wiki, NPC drops](https://terraria.wiki.gg/wiki/NPC_drops)
- Conditional drops by capture method (Dave the Diver): 1 star for small fish killed with guns/knives/bombs, 2 stars for harpooned fish, 3 stars for fish tranquilised or netted alive; large fish need a salvage drone (unlocked mid-game) or steel net traps for 3 stars; higher stars mean better price/recipes; some fish are photo-only and count as 3 stars; fish vary by depth and day/night — [Steam discussion (player explanation)](https://steamcommunity.com/app/1868140/discussions/0/3805027864673182759); [Prima Games](https://primagames.com/gaming/how-to-catch-3-star-sharks-in-dave-the-diver); [PC Invasion](https://www.pcinvasion.com/how-to-catch-3-star-sharks-in-dave-the-diver/); [kosgames completionist guide](https://kosgames.com/?p=43183)
- Scanning as drop substitute (Subnautica 2): glowing wreck fragments are scanned at short range; several scans complete a blueprint; fragments are placed per biome/depth — [sub2wiki.wiki (fan site)](https://sub2wiki.wiki/fragments/)
- Subnautica 2 Bioscanner records lifeforms to unlock biological upgrades ("BioMods"), i.e. creature scanning feeds progression — [thegameswiki](https://thegameswiki.com/subnautica-2/wiki/tools)
- Pity systems in general: a pity timer raises the chance after each miss or guarantees the drop after N misses; streaks are statistically normal but read as unfair — [webiano knowledge base, Loot table](https://webiano.digital/knowledge-base/gaming/game-design/loot-table/); soft pity + hard pity on top of a weighted table, validated with a Monte Carlo simulation (2026 tutorial) — [gamedev.net summary of git-amend video](https://gamedev.net/news/3360-stop-bad-rng-build-a-pity-system/); pity and duplicate protection as established practice in Old School RuneScape — [OSRS Wiki, Bad luck mitigation](https://oldschool.runescape.wiki/w/Dry_Protection)
- Need-based weighting: Bunker Punks adds ammo to the loot table a second or third time when the player is low — [Game Developer](https://gamedeveloper.com/design/making-loot-drops-more-engaging-in-bunker-punks)
- Destiny at launch: engrams frequently resolved into lower-tier items than their colour promised, which players hated and Bungie changed — [Game Developer, Psychology and Destiny's loot system](https://www.gamedeveloper.com/design/psychology-and-destiny-s-loot-system)
- Player complaint (Steam thread title): Core Keeper boss drops perceived as random without structure — [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/4847651722862788441)
- Core Keeper bosses drop a named boss chest plus unique items (e.g. Glurch: chest, eye, ring, necklace; Ghorm: chest, horn, stomach bag) — [BisectHosting boss list](https://www.bisecthosting.com/blog/core-keeper-bosses-list-locations-ghorm-raakar-slime-morpha)

### Inferences
- My calculation from the wiki formula: at 0.2% a player needs about 1,150 kills for a 90% chance; at 5% without pity about 13% of players are still empty-handed after 40 kills (0.95^40). In a 5-10 h game nothing required or advertised should be below roughly 5%, and anything ≤30% should carry a pity counter (Valheim's 2 ÷ chance rule is an easy template).
- Recommended drop skeleton for a short game: every enemy = 1 guaranteed common material + 1 chance material (20-50%) + optional trophy/collectible (5-15% with pity); every boss = 100% unique reward (weapon/tool/ability) + 100% trophy + choice or weighted pick from a small table; chests/wrecks = Starbound pattern (always one "valuable" + 1-3 weighted rolls, scaled by depth tier).
- Capture-vs-kill quality (Dave the Diver stars) is the strongest theme-fit conditional drop for a diving game: weapon choice changes loot quality, which gives nets/tranquilisers/harpoons distinct roles without more loot tables.
- Scanning fragments is a deterministic alternative to RNG drops for blueprints; it rewards exploration and suits wrecks on an exposed seabed.
- Never let a drop's displayed rarity over-promise (Destiny lesson): a purple beam must contain a purple item.

### Gaps
- Core Keeper concrete drop percentages were not retrieved (the game-file databases list them per item but pages were not fetched).
- Starbound's hunting-weapon mechanic (different monster drops when killed with bows/hunting weapons) could not be confirmed from the truncated wiki page.
- No sources retrieved on Monster-Hunter-style breakable-part harvesting, weak-point or stealth-kill drop bonuses, resource-node respawn timers, or fishing loot tables.
- The Valheim pity details rest on one secondary site citing the wiki and patch notes; Iron Gate's own patch notes were not read directly.

## 4. Loot feel / "juice" and collection logs

### Takeaway
Pickup feedback is a system of its own: magnet radius, tier-specific sounds, beams for top rarity, and a visible "inventory ticks up" moment. Collection logs (Terraria Bestiary, Stardew museum/collections, Dave the Diver Marinca cards) turn one-time drops into long-term goals and can reveal information progressively.

### Cited Findings
- Terraria pickup range: default 2.625 tiles around the player; equipment extends it for specific item types (e.g. coin-magnet rings add 21.875 tiles for coins); pulled items accelerate towards the player — [Terraria Wiki, Items](https://terraria.wiki.gg/wiki/Items)
- Terraria despawn rule: no time limit, but once more than 400 dropped items exist the oldest vanish — [Terraria Wiki, Stack/Items](https://terraria.wiki.gg/wiki/Stack); [Terraria Wiki, Difficulty](https://terraria.wiki.gg/wiki/Difficulty)
- Terraria 1.4.5.0 unified dropped-item hitboxes to 16×16 px — [Terraria Wiki, Stack/Items](https://terraria.wiki.gg/wiki/Stack)
- Core Keeper: legendary drops emit a light beam and a special sound — [Core Keeper Wiki, Rarity](https://core-keeper.fandom.com/wiki/Rarity)
- Design blog on pickups: pickups act as sensory confirmation and behaviour reinforcement; suggested techniques are growing magnet radius, a different sound per item tier, and surprise rare drops from common actions — [gamedesign.hongmoe.com](https://gamedesign.hongmoe.com/?p=138)
- Academic survey: "juice" means abundant feedback relative to input, mechanically superfluous but making actions feel significant — [Pichlmair & Johansen, Designing Game Feel (arXiv)](https://arxiv.org/pdf/2011.09201)
- Practical tip: layer pickup sounds (e.g. a bright chime plus a soft whoosh) — [itch.io blog](https://itch.io/blog/1059831/making-a-game-feel-juicy-with-simple-effects)
- Terraria Bestiary: 546 entries; info unlocks by kill count (1 kill: name/portrait/biome; ~10: stats; ~25: list of drops; ~50: exact drop rates and amounts); bosses reveal everything after one kill; 10% completion (55 entries) unlocks the Zoologist vendor, who sells more as completion rises (e.g. items at 25%, 35%, 70%, full completion) — [Terraria Wiki, Bestiary](https://terraria.wiki.gg/wiki/Beastiary); [Terraria Wiki, Zoologist](https://terraria.wiki.gg/Zoologist); [allthings.how](https://allthings.how/terraria-how-to-get-the-zoologist-npc-requirements-and-items-sold/)
- Stardew Valley museum: rewards at donation milestones every 5 items (seeds, paintings, furniture ...) and for specific artifacts; undonated items show a teaser description telling the player to donate them — [Stardew Valley Wiki, Museum](https://stardewvalleywiki.com/Library); [TheGamer museum guide](https://www.thegamer.com/stardew-valley-museum-complete-list-artifacts-minerals/)
- Stardew 1.6.9 changed the Collections tab so artifact/mineral descriptions only appear after donation (description as reward) — [Stardew Valley Wiki, Collections](https://wiki.stardewvalley.net/Collections)
- Dave the Diver Marinca: each fish card stores the best star quality achieved; a full 3-star collection is a completionist goal with its own guides; bosses and photo-only creatures also have cards — [Steam discussion](https://steamcommunity.com/app/1868140/discussions/0/3805027864673182759); [kosgames guide](https://kosgames.com/?p=43183); [steamah guide](https://steamah.com/dave-the-diver-guide-to-a-full-3-star-marinca/)
- Subnautica 1's 2.0 update added resource bars on item icons and HUD pinning of up to six recipes, praised as helping players remember goals after a break — [PSX Extreme](https://psxextreme.com/reviews/second-look/second-look-subnautica/)

### Inferences
- Minimum juice set for a small 2D game: pickup magnet with acceleration, distinct pickup sound per rarity tier, beam/glow on the top one or two tiers, pickup log line ("+3 Kelp"), first-time-found popup that also writes the journal entry, "new" marker in inventory until hovered.
- Auto-pickup with magnet is the genre default in the 2D references (Terraria); underwater, slow-sinking or floating drops need a longer no-despawn window — Terraria's "cap by count, not by timer" rule avoids losing loot during fights.
- One journal with three tabs (creatures/fish with capture stars, salvage/relics, items) with progressive reveal (Terraria's kill thresholds) plus milestone rewards (Stardew's every-5 pattern) and a vendor/unlock tied to completion (Zoologist) covers collection motivation for 5-10 h at low cost.
- Showing drop sources and rates in the journal after N kills (Terraria) doubles as the "where do I find X" fix from section 7.

### Gaps
- No developer talk found specifically on loot beams/drop sounds in Terraria, Core Keeper or Dave the Diver; juice findings come from blogs and one academic survey.
- No sourced details on Core Keeper's own collection/achievement log or on Stardew's Community Center bundles (not searched within budget).
- No data on player preference for auto-pickup vs manual pickup.

## 5. Co-op loot rules

### Takeaway
The friendliest documented pattern is Terraria's: every player who damaged the boss gets their own client-side Treasure Bag. For progression, Subnautica 2 shares world state and (mostly) blueprints while personal inventory stays personal. Death penalties that drop gear are a recurring complaint (Valheim); Core Keeper and Enshrouded keep equipped gear and only drop the backpack/materials.

### Cited Findings
- Terraria: each player who damaged the boss receives one Treasure Bag; bags are client-side and vanish if the player leaves — [Terraria Wiki, Treasure Bag](https://terraria.wiki.gg/wiki/Treasure_Bag)
- Terraria death rules: Classic characters drop only coins (half, three-quarters or all depending on world difficulty); Mediumcore drops all items; Hardcore is permadeath; dropped items/coins can be picked up by other players; respawn time is longer in multiplayer with a boss nearby (e.g. 20-30 s instead of 10-15 s) — [Terraria Wiki, Difficulty](https://terraria.wiki.gg/wiki/Difficulty); [Terraria Wiki, Death](https://terraria.wiki.gg/wiki/death)
- Core Keeper death: a tombstone at the death spot holds the inventory except equipped gear and the hotbar row; armor loses 15% durability; the tombstone is marked on the map; no keep-inventory setting existed as of a 2023 developer reply — [Core Keeper Wiki, Death](https://core-keeper.fandom.com/wiki/Death); [Steam discussion with dev reply](https://steamcommunity.com/app/1621690/discussions/0/3878218962824522522)
- Valheim: players criticise losing all items plus skill levels on death and ask for separate sliders for item drop and skill loss and for co-op revives (player opinion) — [Steam discussion 1](https://steamcommunity.com/app/892970/discussions/0/3827550531048810405); [Steam discussion 2](https://steamcommunity.com/app/892970/discussions/0/3763353492978995421/?ctp=2)
- Enshrouded (developer reply on Steam, 2024): gear and equipment are kept on death, crafting materials and resources are dropped; players contrast this favourably with Valheim — [Steam discussion](https://steamcommunity.com/app/1203620/discussions/0/4142816719795452110)
- Valheim's pity counter belongs to the player whose game processes the kill, not necessarily the last hitter (a co-op edge case) — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- Subnautica 2 (EA, up to 4 players, cross-play): storage lockers and world state are shared; held inventory, equipped gear and oxygen are personal; Unknown Worlds has said non-shared inventories are planned — [egamersworld](https://egamersworld.com/blog/subnautica-2-multiplayer-guide-how-to-co-op-with-f-3Rtek_ORT-); [sn2wiki.org (fan site)](https://sn2wiki.org/guides/subnautica-2-co-op-guide/); [Wikipedia](https://en.wikipedia.org/wiki/Subnautica_2)
- Subnautica 2 blueprint sharing: several sources say one player's fragment scan unlocks the recipe for everyone — [egamersworld](https://egamersworld.com/blog/subnautica-2-multiplayer-guide-how-to-co-op-with-f-3Rtek_ORT-); [pixelnitro](https://pixelnitro.com/subnautica-2-crossplay-guide-how-to-play-co-op-on-steam-xbox-and-ps5-2026-tutorial/); contradicted by a fan wiki saying each player should scan the fragment themselves — [sub2wiki.wiki](https://sub2wiki.wiki/fragments/)
- Subnautica 2: all mechanics, areas and story beats work solo; co-op is optional — [egamersworld](https://egamersworld.com/blog/subnautica-2-multiplayer-guide-how-to-co-op-with-f-3Rtek_ORT-)
- Subnautica 2 hands-on: an existing player can craft and hand essential tools (scanner etc.) to a newcomer; a second player means more carrying capacity but also more food/water demand — [Inven Global](https://www.invenglobal.com/articles/22118/better-together-even-as-squid-bait-co-op-in-subnautica-2)
- Shared-storage side effect (mod comment, player anecdote): crafting-from-storage in multiplayer pulled materials out of another player's portable locker — [Nexus Mods comments](https://www.nexusmods.com/subnautica2/mods/246?tab=posts)

### Inferences
- Recommended defaults for a 2+ player co-op game without PvP: per-player (instanced) boss rewards for everyone who took part; shared blueprint/scan/world progression; personal carried inventory; shared base storage with the option of a personal locker; free item dropping/handing over for trading (no trade UI needed).
- World drops from ordinary enemies and nodes can stay shared-on-the-ground if they are abundant; anything unique or pity-tracked should be per player to avoid "who got the trophy" friction.
- Death rule with the least friction in sources: keep equipped gear + hotbar, drop the rest in a marked container at the death spot (Core Keeper), make the harsher variant a world option. Underwater this maps naturally to a "sunk cargo bag" with a beacon.
- A late joiner needs a catch-up path (hand-me-down tools, shared blueprints); otherwise the second player spends the session re-gathering.

### Gaps
- No sources retrieved for Raft's co-op loot/death rules.
- No survey-quality data on what players prefer (shared vs instanced); only forum opinions and the direction of recent releases.
- Core Keeper's per-player handling of boss chest loot in multiplayer was not confirmed.
- The exact Subnautica 2 fragment-sharing behaviour is contradictory across fan sources and may have changed between EA patches.

## 6. Economy sinks and long-term motivation

### Takeaway
Dave the Diver shows the strongest loot sink for a diving game: everything caught is converted (restaurant → money → four gear upgrade tracks → deeper dives). Sell-only valuables, collection milestones and completion-gated vendors are the other proven low-cost sinks.

### Cited Findings
- Dave the Diver loop: director Jaeho Hwang describes the core idea as turning the fish you just caught straight into sushi, later layered with combined dishes; one character closes the whole loop from seabed to plate — [Inven Global](https://www.invenglobal.com/articles/22989/the-food-of-dave-the-diver)
- Dave the Diver was inspired by a real restaurant that catches fish in the morning and serves them at night — [Game Developer interview](https://gamedeveloper.com/design/dave-the-diver)
- GDC 2024 talk (Jaeho Hwang): varied side activities were added deliberately to counter the monotony of the two-part daily loop, and humour/characters were used to explain complex systems — [Inven Global GDC24 report](https://www.invenglobal.com/articles/18786/gdc24-blending-humor-and-gameplay-insights-from-dave-the-divers-session); [GDC schedule entry](https://schedule.gdconf.com/session/characters-and-humor-problem-solving-aid-in-dave-the-diver/902890)
- Dave the Diver money sink: four permanent gear tracks bought with gold — Air Tank (max oxygen), Diving Suit (max depth), Cargo Box (carry weight), Harpoon Gun (damage/bigger fish) — [Touch Tap Play](https://www.touchtapplay.com/what-to-upgrade-first-in-dave-the-diver/); the cargo box is described as the final limiter of how lucrative a dive can be — [Digital Trends](https://digitaltrends.com/gaming/dave-the-diver-tips-and-tricks)
- Dave the Diver quality sink: 3-star fish give the best prices and recipes; a fish farm breeds caught fish, with 3-star parents producing 3-star offspring more often (player report) — [PC Invasion](https://www.pcinvasion.com/how-to-catch-3-star-sharks-in-dave-the-diver/); [Steam discussion](https://steamcommunity.com/app/1868140/discussions/0/3806156352189909849)
- Core Keeper: valuables are sold to merchants for Ancient Coins (best single item 500 coins) — [run-digital valuables](https://core-keeper.run-digital.com/en/items/category/valuable/)
- Terraria: all items can be sold to NPC vendors, very common ones (dirt, wood) for nothing — [Terraria Wiki, Items](https://terraria.wiki.gg/wiki/Items)
- Terraria: the Zoologist's stock grows with Bestiary completion, up to a travel pylon at full completion — [Terraria Wiki, Zoologist](https://terraria.wiki.gg/Zoologist)
- Stardew Valley museum: milestone rewards for total donations, starting at 5 items — [TheGamer](https://www.thegamer.com/stardew-valley-museum-complete-list-artifacts-minerals/)
- Valheim trophies as sinks: decoration on stands, boss-power unlock, crafting ingredient, boss-summon cost (2 deer trophies), conversion to coal — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- Subnautica 2 Tadpole: a small submersible with a swappable modular chassis (scout vs multi-seat hauler) as a mid-game crafting goal — [MetaForge review](https://metaforge.app/subnautica-2/subnautica-2-early-access-review-better-in-every-way)

### Inferences
- For a 5-10 h game one conversion loop is enough: salvage/fish → currency or upgrade parts → 3-5 gear tracks (oxygen, depth/pressure suit, cargo, weapon, light). Each track should have 3-4 steps so there is a purchase roughly every 30-45 minutes.
- Every drop should have at least two uses (craft + sell, or craft + collection) so duplicates never feel worthless; Core Keeper's "poor"-rarity valuables show a clean way to label pure sell items.
- Trophies with a function (unlock a power, decorate the base, summon the next boss) are a cheap long-term goal and give bosses a guaranteed, visible reward.
- Records (deepest dive, biggest fish, best capture rating per species) are free extra motivation once a journal exists; this is my suggestion, not sourced.

### Gaps
- No sales/retention data linking these sinks to player engagement.
- The GDC talk itself was not watched; only a press summary was used.
- No sources on trader design in Valheim/Core Keeper (prices, stock rotation) within budget.

## 7. Common mistakes and player complaints, and praised fixes

### Takeaway
The most consistent complaints are about inventory logistics (too little space, no stacking, materials must be carried to craft), upkeep/grind, punishing death drops and unprotected RNG. The most praised fixes in 2025-2026 are crafting directly from nearby storage and recipe pinning, both standard in Subnautica 2.

### Cited Findings
- Genre-fatigue opinion piece: strict carry limits plus scarce resources turn survival crafting into logistics, with constant trips to unload and restock — [Yahoo/AT&T syndication of an opinion article](https://currently.att.yahoo.com/att/love-survival-crafting-games-cant-210016533.html)
- Subnautica 1 (Steam, 2018, player opinion): materials had to be in the player's inventory to craft, forcing manual locker runs — [Steam discussion](https://steamcommunity.com/app/264710/discussions/0/1693785669855051924)
- Subnautica 2: crafting stations (fabricator, processor, modification station, vehicle fabricator) pull resources from nearby storage, and players can pin up to 8 recipes — [Subnautica 2 Fandom Wiki, Crafting](https://subnautica2.fandom.com/wiki/Crafting)
- PC Gamer's early-access impressions call the game well balanced and accept automatic resource pulling from containers as appropriate for a mature genre — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/after-all-that-drama-subnautica-2-is-good/)
- A fan site reports shared base crafting as the most praised quality-of-life feature among players — [antberry.com](https://antberry.com/best-subnautica-2-qol-improvements-players-are-loving-so-far/)
- Still criticised in Subnautica 2 EA: small inventory, low or missing stacking, slow oxygen-capacity progression, brisk battery drain turning long dives into supply runs — [Kotaku](https://kotaku.com/should-i-play-subnautica-2-in-early-access-or-wait-unknown-worlds-2000697371); [Gamers Heroes](https://www.gamersheroes.com/honest-game-reviews/subnautica-2-early-access-review/); [MetaForge](https://metaforge.app/subnautica-2/subnautica-2-early-access-review-better-in-every-way)
- Despite that, Subnautica 2 held about 93% positive from roughly 70,000 English Steam reviews (secondary source figure) — [eatproteins.com review roundup](https://eatproteins.com/subnautica-2-review/)
- Popular mods as a signal of unmet needs: global storage pull across bases, 100-slot inventories/lockers, chain-crafting of missing sub-parts, and a printout of total required materials — [Nexus Mods, Global Storage Pull comments](https://www.nexusmods.com/subnautica2/mods/246?tab=posts); [Nexus Mods, Ultimate QoL](https://www.nexusmods.com/subnautica2/mods/595)
- RNG frustration without protection: Valheim trophy threads (50-100+ kills without a 10-15% drop) preceded the 2026 pity counter — [Steam](https://steamcommunity.com/app/892970/discussions/0/3103515720273492045); [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- Death-penalty complaints: Valheim's combined item drop and skill loss; requests for separate settings — [Steam](https://steamcommunity.com/app/892970/discussions/0/3827550531048810405)
- Information fix: Terraria's Bestiary reveals an enemy's drop list after about 25 kills and exact rates after about 50 — [Terraria Wiki, Bestiary](https://terraria.wiki.gg/wiki/Beastiary)
- Information fix: the Core Keeper game-file databases advertise "where to get it and what it is used for" per item, showing that players look this up externally — [core-keeper.run-digital.com](https://core-keeper.run-digital.com/en/items/)

### Inferences
- Checklist of avoidable mistakes for a small game: (1) inventory too small for the recipe complexity; (2) no or tiny stacks for raw materials; (3) crafting requires materials in the backpack; (4) drops with no use or no sell value; (5) required items behind low unprotected RNG; (6) no in-game hint where a material comes from; (7) death takes equipped gear; (8) upkeep meters (battery, oxygen) tuned so tight that dives become supply runs.
- Matching fixes with evidence of praise: craft from nearby storage; recipe pinning with have/need counters; item tooltip lines "Found in: <biome/depth> / Dropped by: <enemy>" once discovered; pity counter; generous stacks; keep gear on death.
- A material tooltip with "used in N recipes" plus "source" is cheap to build from the same data tables as the loot tables and removes the need for an external wiki for a 5-10 h game.

### Gaps
- No quantitative study of Steam review topics; evidence is individual threads, press reviews and mod popularity.
- No direct source for "where to find" tooltips being praised in a specific named game; the recommendation is inferred from Terraria's Bestiary design and the existence of external lookup databases.
- Claims from antberry.com and eatproteins.com are secondary/aggregator content and should be treated as indicative only.

## 8. Underwater-specific item ideas

### Takeaway
The underwater references converge on the same gear verbs: breathe (tanks, rebreather), go deeper (pressure/depth suit), see (flashlight, flares, sonar), move (fins, scooter/booster, small sub), find your way (beacons), learn (scanner), harvest/capture (harpoon, net, tranquiliser, salvage drone) and open wrecks (cutter, repair tool). Subnautica 2 has no weapons at all, so combat-capable diving gear is where a game with real combat can differentiate.

### Cited Findings
- Subnautica 2 EA tool list: Air Bladder, Bioscanner, Scanner, Distraction Flare, Feedback Resonator, Flashlight, Habitat Builder, Isotonic Water, Repair Tool, Sonic Resonator, Survival Multitool, Tadpole Dock — [Dexerto wiki](https://www.dexerto.com/wikis/subnautica-2/tools/)
- Subnautica 2 equipment: Rebreather (saves oxygen at depth), fins (swim speed), air tanks in capacity tiers; crafted from materials such as fiber mesh and chips — [game-checklists.com](https://game-checklists.com/subnautica2/tools-checklist/)
- Subnautica 2 has no weapons: all tools are collection, survival or utility; resonator-type tools stun or deter creatures, and an upgraded resonator fires a projectile that breaks hardened obstacles — [thegameswiki](https://thegameswiki.com/subnautica-2/wiki/tools-and-equipment); [bloxodes wiki](https://bloxodes.com/wiki/subnautica-2/gear)
- Subnautica 2 Scanner shows a radar-style hologram (per dev vlog, pre-release wiki note); a wearable booster ("Wakemaker") was described pre-release as replacing the hand-held Seaglide so it no longer blocks the view (pre-release information, not verified in the EA build) — [thegameswiki history page](https://thegameswiki.com/subnautica-2/wiki/tools-and-equipment)
- Subnautica 2 Tadpole: compact submersible with swappable chassis roles, including a multi-seat co-op hauler — [MetaForge](https://metaforge.app/subnautica-2/subnautica-2-early-access-review-better-in-every-way)
- Subnautica 2 co-op guides suggest tool-based roles: scanner carrier, builder, material hauler, route planner with beacons — [sn2wiki.org](https://sn2wiki.org/guides/subnautica-2-co-op-guide/); [subnautica2guides.com](https://subnautica2guides.com/en/crafting/early-tools)
- Dave the Diver gear: Air Tank, Diving Suit (depth), Cargo Box (weight), Harpoon Gun with exchangeable tips and upgrade steps (Old → Pump → Shark harpoon gun); rifles and melee weapons are found in chests or crafted; net gun (3 → 5 nets per magazine when upgraded), steel net gun, hush dart/tranquiliser, net bombs, bug net, heavy-duty gloves for urchins, underwater scooter, salvage drone for large fish, underwater cargo box for mid-dive storage — [Sportskeeda](https://www.sportskeeda.com/esports/things-upgrade-first-dave-diver); [GINX](https://www.ginx.tv/en/?p=49644); [re-actor.net netting guide](https://re-actor.net/dave-the-diver-guide-to-netting-and-hush-darting); [gamepressure](https://www.gamepressure.com/dave-the-diver/tips-and-tricks/z310d77); [VideoGamer](https://www.videogamer.com/guides/dave-the-diver-jellyfish)
- Dave the Diver: some creatures resist the harpoon (jellyfish) or darts (a crab species), forcing tool variety — [PC Invasion](https://pcinvasion.com/?p=372758); [Steam discussion](https://steamcommunity.com/app/1868140/discussions/0/3805027459319523899)
- Barotrauma diving suit: protects against pressure, takes an oxygen tank in a slot; a standard tank lasts about 5.5 minutes, a premium "oxygenite" tank lasts about 3 times longer and adds 30% movement; putting the wrong tank type in harms the diver; the bulky combat suit cannot be stowed in the inventory and narrows the field of view — [Barotrauma Fandom Wiki, Diving Suit](https://barotrauma.fandom.com/wiki/File:Affliction_Husk_Infection.png); [Official Barotrauma Wiki, Combat Diving Suit](https://www.barotraumagame.com/wiki/Combat_Diving_Suit)
- Barotrauma diver kit: battery-powered underwater scooter (can tow an unconscious crewmate), handheld sonar pointing to caves/objectives, sonar beacon for finding the way back, plasma cutter for wrecks, tool belt for tanks/medicine/ammo, several spare tanks per trip — [GamePretty diving guide](https://gamepretty.com/barotrauma-diving-guide-for-beginners/); [SteamAH diving guide](https://steamah.com/barotrauma-the-ultimate-diving-guide/)
- Dave the Diver's director names Abzû and Subnautica as inspirations — [PC Gamer](https://pcgamer.com/dave-the-diver-was-inspired-by-a-real-oceanside-seafood-restaurant-and-metal-gear-solid)

### Inferences
- Theme-fit item list for a game where sluices lower the sea level (my synthesis): oxygen tanks in 3-4 tiers; pressure suit tiers that map to depth zones still flooded; lamp/flare/glow-stick line for dark trenches; scanner for wreck fragments and creatures (feeds blueprint + journal); harpoon with swappable tips (damage types), net gun and tranquiliser for capture quality; salvage cutter/crowbar for wreck containers; lift bag or salvage drone to send heavy loot up; beacon/buoy as death-bag marker and navigation aid; scooter/booster as mid-game movement upgrade; a two-seat sub or hauler sled as co-op goal.
- The dual state "exposed seabed vs still flooded" suggests dual-use gear: e.g. a tool that works as pickaxe on dry ground and as cutter underwater, and drops that change with water level (dried-out vs living specimens) — design suggestion, not sourced.
- Since Subnautica 2 deliberately has no weapons and Dave the Diver mixes harpoon, guns and melee, a combat-focused 2D diving game can position itself between them with distinct weapon roles underwater vs on dry seabed.
- Oxygen as the universal "durability" resource: tanks refilled at base/air pockets replace tool-breakage upkeep and keep the tension thematic.

### Gaps
- No sources retrieved for Abzû, Aquaria, Raft or Under The Waves item systems within the budget.
- Subnautica 1's full tool/vehicle list (Seaglide, Seamoth depth modules, etc.) was not fetched from the wiki; details above rely on Subnautica 2 sources.
- The pre-release Subnautica 2 details (Wakemaker, scanner hologram) come from a wiki history page written before launch and may not match the current EA build.

## Overall objective: must-have / should-have / nice-to-have checklist

### Takeaway
A 5-10 h co-op underwater survival-craft game needs a compact, legible item set (~120-250 items), deterministic boss rewards, protected RNG, low-friction inventory/crafting and a journal that turns drops into goals; elaborate modifier systems and durability upkeep are optional at best.

### Cited Findings
- Benchmarks used: Terraria launch = item IDs 1-234 — [Terraria Wiki](https://terraria.wiki.gg/wiki/Item_IDs/cs); Core Keeper EA launch = 140 items, 3 bosses — [PC Gamer](https://www.pcgamer.com/core-keeper-looks-kind-of-like-stardew-valley-but-in-a-cave/)
- Boss reward benchmark: Valheim boss trophies 100% with a gameplay unlock; Terraria per-player Treasure Bags — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector); [Terraria Wiki](https://terraria.wiki.gg/wiki/Treasure_Bag)
- RNG benchmark: Valheim trophy tiers 5-50% with pity at ≤30% — [timesaver.gg](https://timesaver.gg/blog/valheim-trophies-list-drop-rates-trophy-collector)
- QoL benchmark: craft from nearby storage and pin up to 8 recipes in Subnautica 2 — [Subnautica 2 Fandom Wiki](https://subnautica2.fandom.com/wiki/Crafting)
- Collection benchmark: Terraria Bestiary 546 entries with progressive reveal; Stardew museum 95 items with milestone rewards — [Terraria Wiki](https://terraria.wiki.gg/wiki/Beastiary); [Stardew Valley Wiki](https://stardewvalleywiki.com/Archaeology_Office)

### Inferences
Must-have
- Clear item categories with icons: resources, refined materials, tools (tiered), weapons (3-5 types), suit/armor + 2-4 accessory slots, consumables (food/oxygen/buffs), ammo, building pieces, key/quest items, valuables (sell-only salvage), trophies.
- 4-5 rarity colours used consistently in names, tooltips and drop effects.
- Data-driven weighted loot tables per enemy/container/depth tier with guaranteed + chance entries (Starbound pattern).
- Every boss: 100% unique reward + 100% trophy, per player in co-op.
- No required drop below ~5%; pity counter for anything ≤30%.
- Stacking for materials, sort button, craft from nearby/base storage, recipe pinning.
- Pickup magnet, pickup sound, pickup log, first-find popup.
- Tooltip with description, use ("used in N recipes") and source once discovered.
- Co-op: personal carried inventory, shared progression/blueprints, hand-over by dropping; death keeps equipped gear and leaves a marked bag.
- Depth/pressure gating via suit tiers and oxygen tank tiers.

Should-have
- Journal/compendium with tabs (creatures, salvage, items), progressive reveal and milestone rewards.
- Capture-quality system (kill vs harpoon vs net/tranquiliser) for fish/creatures.
- Scannable wreck fragments for blueprints.
- Sell loop with a trader and 3-5 gear upgrade tracks.
- 2-4 armor/suit sets with set bonuses; a handful of unique items with special effects.
- Rarity-specific drop effects (beam/sound for top tiers); "new item" markers.
- Biome/depth/time-of-day specific spawn and drop tables.
- Weight-based cargo limit with upgradeable cargo box (if hauling is a core tension).

Nice-to-have
- Random modifiers/reforging, expert-mode extra boss loot, developer/vanity rare items.
- Monster-part harvesting, weak-point bonus drops.
- Fish farm/breeding, base decoration trophies with light or buffs.
- Completion-gated vendor (Zoologist pattern), records board.
- Durability only as optional difficulty setting or death penalty.
- Modular co-op vehicle with cargo chassis.

### Gaps
- The prioritisation is my synthesis of the cited reception and benchmarks; no single source ranks these features for small games.
- Tool-call budget was exceeded slightly; several named games (Raft, Abzû, Aquaria, Under The Waves, Monster Hunter, Stardew Community Center) remain unresearched and are listed as gaps in the sections above.
