# Inventory design, crafting UI/UX and item-text writing in survival-craft and exploration games (state: December 2026)

Notes on method: about 40 searches/fetches on 31 Dec 2026. Wiki and patch-note facts are primary or near-primary. Steam/Reddit/forum posts are labelled "(player sentiment)". Where I could not source something in this session it is listed under Gaps, or marked "(own knowledge, unverified)" under Inferences. Game and wiki text is paraphrased, not quoted; phrases in quotation marks are feature names, UI labels or my own examples.

## 1. Inventory models and slot counts: which model fits a short 2D co-op game?

### Takeaway
The 2D reference games (Terraria, Starbound, Stardew, Core Keeper) all use a plain slot grid with stacks, a hotbar and separate equipment slots; category bags/pouches and backpack upgrades are the standard relief valves. Tetris grids and non-stacking resources (Subnautica 1 and 2) and weight limits (Dave the Diver) are the models that draw the most friction complaints, so for a 5-10 hour 2D game a slot grid with auto-sorted category tabs and 2-3 capacity upgrades is the low-risk choice.

### Cited Findings
- Terraria: 40 main slots + 10 hotbar slots (keys 0-9), plus 4 coin slots, 4 ammo slots and dedicated armor/accessory slots — [Terraria Wiki, Inventory](https://terraria.wiki.gg/Inventory)
- Starbound: five auto-sorted bags (main, materials, objects, reagents, food) with 40 slots each = 200; pickups go into the matching bag automatically; a sort button also auto-stacks — [Starbounder, Inventory](https://starbounder.org/Inventory); [Starbounder, The Player](https://Starbounder.org/The_Player)
- Stardew Valley: 12 slots at start, 24 for 2,000g, 36 for 10,000g; both upgrades purchasable from day one — [Stardew Valley Wiki, Inventory](https://stardewvalleywiki.com:443/Inventory)
- Valheim: 8x4 grid = 32 slots including the hotbar row; the 1.0 "Deep North" update added two purchasable extra rows (Wider Pockets, Deep Pockets) up to 48; the guide calls the old grid cramped — [allthings.how, Valheim 1.0 inventory](https://allthings.how/?p=168297)
- Subnautica (2018): 6x8 = 48-cell grid; items occupy rectangles from 1 up to 9 cells (a locker), lockers are also 6x8 — [Subnautica Wiki, Storage](https://subnautica.fandom.com/wiki/Storage)
- Subnautica 2 (Early Access since 14 May 2026): start with 20 inventory slots + 5 hotbar slots; each "biobed" found in abandoned bases adds 3 permanent slots; 4 inventory and 2 tool-slot upgrades exist — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/subnautica-2-inventory-size-biobed-locations/); [allthings.how](https://allthings.how/?p=27018); [GamingBolt](https://gamingbolt.com/subnautica-2-guide-how-to-get-all-6-inventory-upgrades-and-increase-inventory-slots/amp)
- Subnautica 2: resources do not stack in inventory slots, which guides describe as highly restrictive / a nuisance — [NoobFeed](https://noobfeed.com/articles/subnautica-2-get-more-inventory-space); [Insider Gaming](https://insider-gaming.com/how-to-increase-inventory-size-in-subnautica-2-biobeds-explained/)
- Subnautica 2 (player sentiment): inventory-upgrade pods are easy to miss and missing them hurts; another player was sad about starting with a small inventory, a reply calls growing inventory a genre classic that gives progression — [Steam discussion](https://steamcommunity.com/app/1962700/discussions/0/844006002571413464/); [Straight Dope forum](https://boards.straightdope.com/t/subnautica-2-out-in-early-access/1030070)
- Dave the Diver: weight-based carry limit, default 9 kg; exceeding it slows swimming; raised permanently via Cargo Box upgrades in the iDiver app; player-reported upgrade steps 9 → 19 → 28 → 42 → 63 → 94 → 125 → 155 kg — [gry-online guide](https://www.gry-online.pl/poradniki/dave-the-diver/jak-zwiekszyc-limit-udzwigu/z31d8e1); [Touch Tap Play](https://www.touchtapplay.com/what-to-upgrade-first-in-dave-the-diver/); [Steam discussion (player-reported table)](https://steamcommunity.com/app/1868140/discussions/0/3805028278544476406)
- Core Keeper 1.1.0 "Bags & Blasts" (10 Mar 2025) added category Pouches (ore/block, seed/crop, fish, valuables) and hotbar swapping to other inventory rows — [SteamDB patch notes](https://steamdb.info/patchnotes/17528257)
- Abiotic Factor (hybrid example): 12 "pocket" slots at start; backpacks add +3 to +18 slots plus a weight reduction — [Abiotic Factor Wiki, Backpacks](https://abioticfactor.wiki.gg/wiki/Backpacks)
- Hytale (2026 Early Access): 36 stacks plus hotbar, backpack upgrades raise it to 45 — [PC Gamer](https://www.pcgamer.com/games/survival-crafting/hytale-backpack-upgrade-inventory)
- Subnautica grid friction (player sentiment): a Below Zero mod exists solely to make every item 1x1 to cut micromanagement — [Nexus Mods](https://www.nexusmods.com/subnauticabelowzero/mods/682)

### Inferences
- Start/end counts cluster around: start 12-20 "bag" slots plus a 5-10 slot hotbar; end 36-50 personal slots. For 5-10 hours, something like 8-10 hotbar + 16-20 bag slots at start and 2-3 upgrades to roughly 40 fits the references.
- Recommended model for Tiefstand: slot grid with stacks (Terraria/Starbound style), hotbar, equipment/"diver" slots (suit, tank, fins, tool, light), auto-sorted category tabs or pouches (materials / food / gear), and a separate, non-droppable tab for quest items and keys. Backpack/carry upgrades double as progression rewards and as quest rewards.
- Avoid a Tetris grid and non-stacking raw materials: in 2D with many block/material types they multiply clicks without adding decisions; both Subnautica games show the complaints.
- A weight or "dive haul" limit (Dave the Diver) is thematically tempting for dives, but it is a second constraint on top of air. If used at all, apply it only to the dive haul, show it clearly and make it an upgrade track.
- Upgrades that must be found in the world should be signposted (compass/map marker), because missable capacity upgrades are a documented annoyance in Subnautica 2.

### Gaps
- Exact starting slot counts for Core Keeper and Raft were not verified in this session.
- Valheim's carry-weight value (commonly given as 300, raised by a belt) was not verified in this session.

## 2. Quality-of-life features players expect, and which ones were patched in on demand

### Takeaway
Quick stack (also to nearby chests), sort, deposit/loot all, item locking/favourites and crafting from nearby storage are now baseline; nearly every survival-craft hit of 2021-2026 shipped without at least one of them and added it after loud requests. Shipping them at launch is cheaper than a wave of "tedious inventory" reviews.

### Cited Findings
- Terraria: Quick Stack, Loot All and Deposit All arrived in 1.0.6; chest renaming in 1.2.3; the "Quick Stack to Nearby Chests" button and favouriting (Alt+click; favourites cannot be quick-trashed, quick-stacked or deposited) in 1.3.0.1; range increased in 1.4.0.1 and 1.4.4, the latter adding a visual of items flying to their chests; 1.4.5.0 added a "Similar Stack" mode (ores to ores etc.) and a marker for chests in use by another player; radius 37.5 tiles; hotbar items are skipped — [Terraria Wiki, Quick Stack](https://terraria.wiki.gg/wiki/Quick_Stack)
- Core Keeper 0.3.3 (30 Mar 2022, within weeks of the Early Access launch; the refund complaint below is dated 9 Mar 2022): materials in chests next to crafting stations became usable for crafting; quick-stack and sort buttons added to chests; repair switched from scrap to crafting materials — [TechRaptor](https://techraptor.net/gaming/news/core-keeper-update-adds-balancing-and-qof-improvements); [The Nerd Stash](https://thenerdstash.com/core-keeper-0-3-3-update-patch-notes)
- Core Keeper (player sentiment, 9 Mar 2022): a player says they refunded because there was no crafting from chests — [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/5757294878572261997)
- Core Keeper 1.1.0 (10 Mar 2025): quick stack to nearby chests as inventory button and as hotkey with UI closed; item lock button (locked items are not sorted or quick-stacked); fallback icon for invalid slots — [SteamDB patch notes](https://steamdb.info/patchnotes/17528257)
- Valheim (Early Access since Feb 2021, date from own knowledge) only got a quick-stack button with "Hildir's Quest" in Aug 2023; it can also be triggered by holding the use key on a container — [GameStar patch notes](https://www.gamestar.de/artikel/update-valheim-wikinger-sandbox-flexibel-optionen,3399519,seite2.html); [PCGamesN](https://www.pcgamesn.com/valheim/update-auto-stack-hildirs-quest)
- Valheim: when the test branch changed the quick-stack hotkey, players were upset and the developers restored the single-press version; a gamepad R-stick shortcut for "Stack All" exists — [SteamDB PTB notes](https://steamdb.info/patchnotes/11954509)
- Valheim: an earlier patch added auto-stacking when reclaiming a tombstone and keyboard/gamepad hints on the inventory screen — [SteamDB patch notes](https://steamdb.info/patchnotes/8449481)
- Nightingale: crafting from nearby chests was the most requested feature (over 1,500 requests) at launch; the article contrasts Fae Farm (always on, no toggle), Enshrouded (only special Magic Chests feed crafting, normal chests stay safe) and Valheim (mods only, with per-container toggles) — [GamesRadar, 6 Mar 2024](https://www.gamesradar.com/nightingales-most-requested-feature-is-closer-to-home-than-you-might-think)
- Enshrouded (player sentiment, Jan 2024): feature-upvote threads demand that all stations pull from storage, citing Palworld as the model — [Enshrouded Feature Upvote](https://enshrouded.featureupvote.com/suggestions/524283/comment/586451)
- Enshrouded: first major update added crafting whole stacks; 1.0 added in-place chest upgrades, chest renaming and a Quick Stack Station that sorts the backpack into matching Magic Chests — [AOL/patch report](https://www.aol.com/first-major-enshrouded-adds-better-171419835.html); [allthings.how, Enshrouded 1.0 chests](https://allthings.how/enshrouded-1-0-how-to-upgrade-storage-chests-in-place/)
- A guide states flatly that crafting from storage should be default in any survival crafting game — [Prima Games](https://primagames.com/tips/how-to-craft-from-storage-in-enshrouded)
- Subnautica 2: a review singles out crafting from storage as part of what makes base work feel good; update 1.1 (July 2026) added a personal storage buildable and the much-requested FOV slider, explicitly from player feedback — [GamingBolt review](https://gamingbolt.com/subnautica-2-early-access-review-waterworld/amp); [FandomWire patch notes](https://fandomwire.com/subnautica-2-ea-update-1-1-full-patch-notes/)
- Stardew Valley 1.6 (Mar 2024): Big Chest that upgrades a regular chest in place; smarter Organize; held item always returned when a menu closes; items granted in dialogue are no longer lost with a full inventory; buff duration shown in food tooltips; short delay against accidental double-buys; 1.6.9 made colour-variant items sort by colour so sorting is stable — [PC Gamer patch notes](https://www.pcgamer.com/life-sim/stardew-valley-16-update-live-patch-notes/); [ComicBook 1.6.9 notes](https://comicbook.com/gaming/news/stardew-valley-1-6-update-patch-notes)
- The in-place chest upgrade was celebrated by players (a fan thread calls the developer a genius for it) — [OpenCritic/Screen Rant](https://opencritic.com/news/11996/-til-concernedape-is-a-genius-stardew-valley-fan-discovers-easiest-way-to-swap-to-larger-storage-chests)
- Starbound: trash slot gives a moment to rescue an item; drag and drop between action bar and inventory; a mod author notes the base game does not make crafting from chests convenient, and inventory mods are popular — [Starbounder, Getting Started](https://starbounder.org/Guide:Getting_Started/1.0); [Steam Workshop comments](https://steamcommunity.com/sharedfiles/filedetails/comments/1410562400)
- Demand for "what is this used for" tooltips: a Dave the Diver mod adds a tooltip saying what needs an item; a Starbound mod adds spawn name, tags and printable/craftable flags to every description — [Nexus Mods, Dave the Diver](https://www.nexusmods.com/davethediver/mods/21); [Too Much Information: Objects](https://catalogue.smods.ru/archives/258170)
- The Terraria feature is copied into other games by modders (several Minecraft quick-stack mods that name Terraria as the model; a Stardew mod whose author says it was copied from Terraria) — [CurseForge](https://www.curseforge.com/projects/693995); [Nexus Mods, Stardew](https://www.nexusmods.com/stardewvalley/mods/1787)

### Inferences
Checklist (my synthesis of the above for a short 2D co-op game):
- MUST-HAVE: stacking with sensible caps; drag and drop plus shift-click transfer; split stack (half / one); sort button with stable order; quick stack to open chest and to nearby chests; loot all / deposit all; hotbar with number keys and scroll; favourite/lock that protects items from sort, quick stack and trash; trash with undo; craft from nearby storage at base (always on, or opt-in via special chests); recipe list that shows missing materials in red with have/need counts; craft multiple / craft max; tooltips with stats, "used in" and source hint; never lose a granted item when inventory is full (drop at feet or mailbox); co-op: chest "in use" marker and no item duplication/loss when two players touch the same chest.
- SHOULD-HAVE: category tabs or pouches; search/filter in chests and recipe list; "new" marker on first pickup; recipe pinning to HUD; chest naming, colour or icon labels; in-place chest upgrade; item comparison on equip; auto-pickup with magnet range; visual of items flying to chests on quick stack; hotkey for quick stack with UI closed; restock from chest.
- NICE-TO-HAVE: "similar stack" mode; crafting queue; loadouts per dive; auto-pickup filters; shared base storage visible from every station; per-item notes.
- The pattern across Core Keeper, Valheim, Enshrouded, Nightingale and Subnautica 2 is identical: missing storage QoL becomes the top request within days of launch. For a 5-10 hour game there is no long Early Access to fix this in.

### Gaps
- No systematic data on which QoL features are most praised in Steam reviews; evidence here is patch notes, press and individual threads.
- No source found in this session for recipe pinning, craft queues or item comparison as explicit patch additions.
- Palworld's base-wide craft-from-storage is evidenced only via guides and player comments, not its own patch notes.

## 3. Death and inventory

### Takeaway
The dominant pattern in the reference games is a middle path: keep equipment and hotbar, leave the rest in a retrievable marker at the death spot. Full drop-all is the most resented setting; full keep-all is seen as toothless; players repeatedly ask for a setting.

### Cited Findings
- Terraria ties the penalty to character difficulty: Classic drops only coins (50/75/100% depending on world mode), Mediumcore drops all items, Hardcore is permadeath; tombstones exist since 1.1 — [Terraria Wiki, Difficulty](https://terraria.wiki.gg/wiki/Difficulty)
- Starbound: Casual loses 10% pixels and no items; Survival (default) loses 30% pixels and drops everything except tools and weapons at the death spot; nothing drops in instanced missions — [Starbounder, Death](https://starbounder.org/Death); [Starbounder, Difficulty Mode](https://starbounder.org/Difficulty_Mode)
- Starbound (player sentiment): a "Disabled drop for Survival Mode" mod has hundreds of comments, and a thread calls item drop on death a terrible choice given the lack of a minimap — [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/comments/729746228); [Steam discussion](https://steamcommunity.com/app/211820/discussions/0/352788917752692071)
- Core Keeper: a tombstone holds the inventory except equipment and the hotbar row; equipped armor loses 15% durability; no keep-inventory setting existed as of Sep 2023 — [Core Keeper Wiki, Death](https://core-keeper.fandom.com/wiki/Death); [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/3878218962824522522)
- Subnautica: on death you keep what you carried when you last left a base/vehicle and lose what you picked up since; it stays at the death location — [Steam discussion](https://steamcommunity.com/app/264710/discussions/0/365172547939913959); [Steam discussion, Below Zero](https://steamcommunity.com/app/848450/discussions/0/3082124889503679967)
- Dave the Diver: a failed dive loses all collected items except one that the player picks — [Gamepressure](https://gamepressure.com/dave-the-diver/what-are-the-consequences-of-death/zb10d51)
- Palworld: default is dropping all items and equipment, retrievable at the death spot; world settings let players change it — [Game8](https://game8.co/games/Palworld/archives/445278)
- Player sentiment: drop-all plus respawn at spawn discourages long trips; a "keep hotbar" middle option is requested with Core Keeper named as the model; others argue most survival games offer a keep-inventory option — [Vintage Story forum](https://www.vintagestory.at/forums/topic/29-death-punishment/?page=2); [Vintage Story forum, keep hotbar](https://www.vintagestory.at/forums/topic/20088-alternative-difficulty-keep-hotbar-on-death/); [Steam discussion, RuneScape: Dragonwilds](https://steamcommunity.com/app/1374490/discussions/0/604155320470641660)
- Minecraft feedback (player sentiment): the binary keep-inventory rule is criticised as too easy or too brutal; graves are requested as the middle — [Minecraft Feedback](https://feedback.minecraft.net/hc/en-us/community/posts/8740358211469-Implementing-graves-tombstones)
- Co-op detail: Subnautica 2 has an inventory-share popup between players and needed a hotfix for dying while sharing — [Unknown Worlds hotfix notes](https://unknownworlds.com/news/subnautica-2-buddy-system-hotfix-1)

### Inferences
- For a story-driven 5-10 hour co-op game: keep equipment, tools and hotbar; leave collected materials in a marked bundle; show the bundle on map/compass; let the co-op partner pick it up or carry it back; never let it despawn; never drop quest items. Offer a world option "keep everything" for relaxed players.
- Communicate the rule before the first death (tutorial line or loading tip) and at death (list of what stayed behind, where). Subnautica's "what counted as secured" confusion in forums shows the cost of an unexplained rule.
- A Dave-the-Diver-style "save one item" choice is a compact, memorable variant for dive runs.
- project decision Tiefstand already has a decision that a bundle remains to be collected after running out of air. This matches the favoured middle path.

### Gaps
- No quantitative survey on co-op players' preferences was found; evidence is forum sentiment.
- Valheim's exact death rules (skill loss, corpse-run buff) were not verified beyond the tombstone auto-stack patch note.

## 4. Controller and Steam Deck usability

### Takeaway
Valve's Verified checklist touches inventory UI in three places: every function reachable with the default controller layout, correct glyphs only, and text at least 9 px (12 px recommended) at 1280x800. A mouse-first grid UI must get real focus navigation with shoulder-button tabs and face-button verbs; a bare virtual cursor is the pattern players complain about.

### Cited Findings
- Verified requirements: default controller configuration must reach all content without settings changes; glyphs must match the active input and keyboard/mouse glyphs must not appear; text entry must open an on-screen keyboard; no unsupported-device warnings; launchers must be controller-navigable; 30 fps at 800p by default — [Steamworks, Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
- Display (Deck only): support 1280x800 or 1280x720; text readable at 30 cm; smallest character at least 9 px tall at 1280x800, 12 px recommended; user-adjustable text size and contrast recommended — [Steamworks, Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
- A game that is Deck Verified is also Steam Machine Verified — [Steamworks, hardware compat](https://partner.steamgames.com/doc/steamhardware/compat); [GamingOnLinux, Jan 2026](https://gamingonlinux.com/2026/01/steam-machine-verification-will-have-fewer-constraints-than-steam-deck-but-text-sizing-worries-me)
- Blendo Games (Feb 2026): decide font sizes and glyph support early; retrofitting bigger text and glyphs late is painful; test by screenshotting at 1280x800 and counting pixels — [Blendo Games](https://blendogames.com/news/post/2026-02-19-steamdeckverification/)
- Study of 235 console releases 2015-2025: about 14% force a free cursor; players criticise it most on grid/inventory screens (Hogwarts Legacy, Dragon Age: The Veilguard, Marathon); Assassin's Creed Valhalla patched in a snap-based focus mode; conclusion: focus navigation by default, cursor only where layout needs it and with a fallback, decide early — [UX Collective, Jun 2026](https://uxdesign.cc/game-ux-the-cursor-that-wasnt-supposed-to-be-there-f9369dafc451)
- Minecraft console (player sentiment): controller inventory is described as a slow copy of mouse UI; cursor snapping should be a toggle; shortcut parity with keyboard is missing — [Minecraft Feedback](https://feedback.minecraft.net/hc/en-us/community/posts/29559365317005-custom-controller-UI-and-parity-shortcuts-mouse-and-keyboard-on-ps5-to-java); [Minecraft Feedback, snapping](https://feedback.minecraft.net/hc/en-us/community/posts/360078560172/comments/15493047344269)
- Conan Exiles (player sentiment): focus jumping unpredictably between panes and tiny sort icons make gamepad inventory work slow — [Funcom forum](https://forums.funcom.com/t/master-list-of-controller-gamepad-bugs-still-in-effect-after-6-23-patch/300681)
- Stardew 1.6 added trigger buttons that snap the cursor between bundle slots; a popular quick-stack mod notes it works with mouse only — [PC Gamer patch notes](https://www.pcgamer.com/life-sim/stardew-valley-16-update-live-patch-notes/); [Nexus Mods](https://www.nexusmods.com/stardewvalley/mods/1787)

### Inferences
- Minimum controller scheme for inventory: D-pad/stick moves slot focus; bumpers switch tabs (bag / equipment / crafting / journal); triggers switch pane (player ↔ chest); A = pick/place, X = quick transfer, Y = split, stick click = sort/quick stack; persistent button legend at the bottom. Every mouse shortcut needs a pad equivalent.
- Tooltips must appear on focus (not hover) and must not cover the focused slot.
- Design item names and tooltips for 1280x800 from the start: about 12 px minimum glyph height limits a tooltip to roughly 6-8 short lines.
- A browser-based game wrapped for Steam needs glyph switching (keyboard ↔ Xbox ↔ Deck) driven by the last-used input device.

### Gaps
- No good source found on radial menus for quick slots in 2D survival games.
- No press or review source found that rates Terraria's, Core Keeper's or Starbound's controller inventory specifically.

## 5. Accessibility and readability

### Takeaway
The two published guideline sets agree on the basics that hit inventories hardest: a readable default text size with scaling, and never coding rarity or state by colour alone.

### Cited Findings
- Game Accessibility Guidelines, basic tier: use an easily readable default font size; ensure no essential information is conveyed by colour alone (reinforce with a symbol or offer alternative colours); intermediate: allow interfaces to be resized; advanced: allow font size adjustment — [Game Accessibility Guidelines, full list](https://gameaccessibilityguidelines.com/?p=21); [GAG, font size](https://gameaccessibilityguidelines.com/?p=3285)
- Xbox Accessibility Guidelines: minimum default text sizes are measured as body height; text should scale up to 200% without loss of content; colour must not be the only carrier, ideally with player-selectable colours for key elements — [XAG 101](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/101); [XAG 102](https://devdocs.xbox.com/gaming/accessibility/xbox-accessibility-guidelines/102); [XAG 103](https://learn.microsoft.com/da-dk/gaming/accessibility/xbox-accessibility-guidelines/103)
- Valve recommends user-configurable text size and contrast on top of the 9/12 px rule — [Steamworks, Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
- Terraria encodes rarity only through the colour of the item name — [Terraria Wiki, Rarity](https://terraria.wiki.gg/Rarity)

### Inferences
- Rarity/quality: colour plus a second channel (frame shape, corner pip count, or a written tier word in the tooltip's category line).
- Icons: distinct silhouettes per category, dark outline, tested at the smallest slot size on 1280x800; stack counts in a high-contrast font with outline.
- Options worth shipping: UI scale (at least 3 steps), tooltip font size, high-contrast slot frames, hold-versus-toggle for inventory, adjustable tooltip delay.

### Gaps
- No source found with concrete tooltip-delay values or icon-size minimums for pixel-art inventories.

## 6. Crafting UI and progression

### Takeaway
Sources document three recipe-discovery styles in the reference games (unlock on pickup, scan/blueprint, purchase/NPC) and show that what players reward is removal of busywork: crafting from storage, crafting stacks, repair with ordinary materials and clear requirement displays.

### Cited Findings
- Subnautica: scanning fragments completes blueprints, announced by the PDA voice; first pickups of materials trigger short spoken hints about their use — [Subnautica Wiki, PDA dialogue](https://subnautica.fandom.com/wiki/File:DRFVO5.ogg)
- Starbound: Scan Mode marks unscanned objects blue and scanned ones red; scanned objects become printable at the Pixel Printer for pixels — [Starbounder, Scanning Mode](https://starbounder.org/Scan_mode)
- Core Keeper changed repair to use normal crafting materials and salvage to return materials, as an early QoL fix — [The Nerd Stash](https://thenerdstash.com/core-keeper-0-3-3-update-patch-notes)
- Enshrouded gates craft-from-storage behind craftable Magic Chests in several sizes, so the convenience itself is a progression reward — [GameRevolution](https://www.gamerevolution.com/guides/964439-enshrouded-craft-magic-chest-recipe)
- Stardew 1.6 fixed recipe names that did not match the produced item and made build menus show construction time — [PC Gamer patch notes](https://www.pcgamer.com/life-sim/stardew-valley-16-update-live-patch-notes/)
- Hollow Knight's journal shows remaining kills for incomplete entries, a simple progress display inside a collection screen — [Rogue Ranker guide](https://rogueranker.com/?p=9784)
- Core Keeper's cooking pot has an ingredient filter that needed its cap removed, showing that discovery-style cooking needs filtering once ingredient counts grow — [SteamDB patch notes](https://steamdb.info/patchnotes/17528257)

### Inferences
- For Tiefstand, scanning is the thematically strongest discovery loop (wrecks, old sluice machinery, creatures) and pairs with auto-unlock on first pickup for basic recipes. Show locked recipes as silhouettes with a hint line ("scan something in the pump house") so the tree is visible but not spoiled.
- Few stations with clear roles (workbench, forge/smelter, galley, suit bench) and upgrades in place beat many single-purpose stations in a short game.
- Crafting feels rewarding when each recipe changes what the player can do (deeper, longer, new area) and feels like a chore when it is an intermediate part with no use of its own; keep intermediate chains to one or two steps.
- The recipe panel should show: icon, name, output count, ingredients with have/need, station needed, "pin" button, and the item tooltip of the result.

### Gaps
- No design article or GDC talk on crafting-system reward structure was retrieved in this session; the inferences rest on patch-note patterns.
- No sourced comparison of visible tech trees versus hidden recipes.

## 7. Writing item names, descriptions and tooltips

### Takeaway
Practitioners agree: flavour text is optional reading that must earn its space, hint instead of explain, stay inside strict length limits and never obscure function. The cleanest structure in the reference games separates the two jobs visibly: stats/function in one block, one or two flavour sentences in another.

### Cited Findings
- Dark Souls translators (Frognation): flavour text is not needed to play; it hints at lore and rewards players who dig; functional items need wording that fits the world; strict character limits pushed the writing toward compressed, almost poem-like lines; deliberate vagueness leaves room for later additions — [PC Gamer, The art of flavour text](https://www.pcgamer.com/the-art-of-flavour-text/)
- Alexis Kennedy (Failbetter): flavour text is the grouting that gives a setting its sense of place; you cannot force players to read; snippet length crept upward over time and players felt short-changed by shorter ones — [PC Gamer, The art of flavour text](https://www.pcgamer.com/the-art-of-flavour-text/)
- Brian Reynolds (Alpha Centauri): short fragments can sketch factions and philosophies; delivered text should soak in gradually while play continues — [Game Developer summary](https://gamedeveloper.com/design/-it-should-seep-in-by-osmosis-devs-discuss-what-makes-great-flavor-text)
- Souls games tie lore mainly to item descriptions on the inventory screen, so players absorb it while managing equipment — [Game Developer, Narrative design in Dark Souls](https://gamedeveloper.com/design/narrative-design-in-dark-souls); [Game Developer, Story where there is none](https://gamedeveloper.com/design/story-where-there-is-none-lessons-from-demon-s-souls)
- Casey Lucas-Quaid (Magic: The Gathering, Darkest Dungeon 2, Mini Metro): flavour text balances tone, entertainment and clarity; lore should serve gameplay; names should hew to mechanics (the Phoenix Down example signals value, revival and softness at once); use viewpoints outside the main plot; treat each line as a tiny story that implies more than it says — [Wireframe, Breaking the lore](https://wireframe.raspberrypi.com/articles/breaking-the-lore)
- Narrative designer Matthew Weise warns against treating lore writing as the whole of narrative design; item descriptions are one channel in an integrated approach — [Game Developer, Narrative design myths](https://gamedeveloper.com/design/narrative-design-myths-2-it-s-not-just-lore)
- Many Hollow Knight charms follow a two-block pattern in the game strings: one or two sentences of origin/lore, a blank line, then one sentence stating the effect (some are effect-only, some add a caveat in the second block) — [Hollow Knight string file (fan translation repo)](https://www.github.com/HoaPham98/HollowKnight_VN/blob/master/IT_UI-resources.assets-843.txt)
- Silksong's journal gives each entry a neutral description plus a separate personal "Hunter's note"; entries complete after a set number of kills — [Game-Checklists, Silksong journal](https://game-checklists.com/silksong/hunters-journal.html)
- Terraria: hover text = name (rarity colour) + statistics lines (damage, knockback, use time, defense, etc.) + a short "tooltip" line that is often plain function (the torch line simply says it gives light) and sometimes a joke — [Terraria Wiki, Tooltips](https://terraria.wiki.gg/wiki/Tooltips); [Terraria Wiki, List of tooltips](https://terraria.wiki.gg:443/wiki/List_of_tooltips)
- Starbound: every object carries a base description plus one per playable species (apex, avian, floran, glitch, human, hylotl, novakid), about 2,875 objects; the wiki lists racial scan descriptions as a lore channel; a modder notes that without species text the game falls back to the plain description and loses its charm, and that species voice tics (the Floran hiss) carry into scan text — [Too Much Information: Objects (technical note)](https://catalogue.smods.ru/archives/258170); [Starbounder, Lore](https://starbounder.org/Lore); [Starbound forum, racial descriptions tool](https://community.playstarbound.com/threads/hey-race-modders-a-little-something-to-use-for-racial-descriptions.136135/)
- Subnautica: the PDA speaks in deadpan corporate safety language (its first line after the crash rates a minor head injury as the best possible result); material pickups trigger one-line use hints; the studio credits writer Tom Jubert with the universe's humour and imagination — [Subnautica Wiki, PDA dialogue](https://subnautica.fandom.com/wiki/File:DRFVO5.ogg); [Unknown Worlds blog](https://unknownworlds.com/subnautica/?p=1507)
- A practical guide recommends fixing each item's purpose and one lore angle before drafting, documenting UI limits and a shared glossary, and letting systems design flag mechanics that must be stated — [PulseGeek](https://pulsegeek.com/articles/write-item-descriptions-with-lore-context)
- Dave the Diver (player sentiment): a community tips thread opens with the advice to read every tooltip because upgrades, weapons and fish all explain themselves there — [Steam discussion](https://steamcommunity.com/app/1868140/discussions/0/3801651941330462133)

### Inferences
- Recommended tooltip template (top to bottom): Name · category line with tier word ("Werkstoff · selten") · stats or effect in numbers · one functional sentence · one flavour sentence in a visually distinct style · source/use hint ("Findet man: Kelpwald. Braucht man für: Tauchflasche II"). Function always above flavour.
- Length budget (my recommendation derived from the 12 px rule and the Hollow Knight/Terraria examples): name up to about 24 characters in German; functional sentence up to about 80; flavour up to about 120 characters or two short sentences; long lore goes into a separate logbook entry, not the tooltip.
- World-building through items for a drained-sea setting: each flavour line takes exactly one angle (who made it, who lost it, what it was for before the water rose, what the locals call it, a maker's mark, a repair that failed). Recurring names, firms and dates across unrelated items create the "embedded story" effect without lore dumps.
- A Starbound-style second voice is cheap and effective: neutral catalogue line plus a remark from a fixed character (radio operator, harbour master), or a remark that differs per player character in co-op.
- Tone: pick one register for function text (dry, exact) and allow humour only in the flavour line; Subnautica's corporate deadpan works because it is consistent. Avoid placeholder-sounding text: no "A useful item", no restating the name, no generic adjectives; every line must contain one concrete noun or fact that exists only in this world.
- Naming: name signals function first (Phoenix Down principle); use German compound nouns sparingly and check them against the slot width; keep tiers consistent ("Tauchflasche", "Doppelflasche", not three unrelated nouns).
- (Own knowledge, unverified in this session) Hades, Disco Elysium, Outer Wilds and Stardew Valley are often cited for voice-driven item text; no sources were retrieved for them here.

### Gaps
- No GDC talk specifically on item-description writing was retrieved; the PC Gamer feature and the Wireframe piece are the strongest practitioner sources found.
- No sourced length limits (characters per line) from shipped games; the budget above is a recommendation.
- No sources retrieved on Hades, Disco Elysium, Outer Wilds, Stardew Valley or Dave the Diver item-text style.

## 8. Localization of item text (German source, English and more for Steam)

### Takeaway
German alone reaches about 2.5% of Steam accounts; English plus Simplified Chinese reach about two thirds. Text must live in external keyed files with full-sentence strings, plural/gender-aware formatting and room for length changes, and any AI-written or machine-translated text carries both a Steam disclosure duty and a real review risk.

### Cited Findings
- Valve account-language data for 2024 (presented at GDC 2025, as summarised by a vendor blog): Simplified Chinese 33.7%, English 33.5%, Russian 8.2%, Spanish 4.6%, Brazilian Portuguese 2.8%, German 2.5%, Korean 2.2%, French 2.1%, Japanese 1.7% — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/steam-page-localization-guide)
- Valve at devcom 2025: Steam supports 29 languages and two thirds of users have a non-English primary language — [Inven Global](https://www.invenglobal.com/articles/19591/steam-2025-update-localization-new-tools-and-daily-deals-drive-valves-next-growth-phase)
- Chris Zukowski's 2022 survey of 100+ developers: store pages localized beyond English had a median 62 wishlists/week versus 18 for English-only; correlational — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/steam-page-localization-guide)
- Newzoo: the typical Steam game supports two languages; the top 1,000 games have a median of 10 — [GameDev Reports](https://gamedevreports.substack.com/p/newzoo-game-localization-on-pc-and)
- Cost orientation: about EUR 0.10-0.14 per source word for German or Japanese; store-page-only translation about $100-300 per language; ticking a language the game does not support leads to refunds and bad reviews — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/steam-page-localization-guide)
- Translator's guide (2018, older but still standard): keep all text outside code in editable files; put hints in string IDs (speaker, quest, button); give context, gender and tone notes plus screenshots; allow at least 30% more space than English; avoid text baked into graphics; avoid concatenated sentences because German has three genders and four cases; use a font with full Unicode coverage (ß, ü; capital ẞ is missing in some fonts); state character limits; avoid machine translation — [Game Developer, Marianna Sacra](https://www.gamedeveloper.com/programming/the-indie-developer-s-guide-to-a-kickass-game-localization-part-i-how-to-prepare-your-game-for-localization)
- Concatenated fragments cannot be translated reliably; ICU message format provides plural categories (zero, one, two, few, many, other) per language — [Microsoft, String concatenation](https://learn.microsoft.com/it-it/globalization/internationalization/concatenation); [Microsoft, Pluralization](https://learn.microsoft.com/de-de/globalization/internationalization/pluralization)
- Rule of thumb: interpolation instead of concatenation; "Retry" (5 characters) becomes "Erneut versuchen" (17) in German and 2 characters in Chinese, so buttons need flexible width — [Phrase](https://phrase.com/blog/posts/internationalization-beyond-code-a-developers-guide-to-real-world-language-challenges/)
- Typical length relative to English: German about +30%, French +15-20%, Spanish +20-25%, Chinese and Japanese shorter — [IF Craft Corpus](https://pvliesdonk.github.io/if-craft-corpus/corpus-docs/audience-and-access/localization_considerations)
- The Alters (June 2025): players found leftover LLM prompt/response text in background text and in several translations; AI use was undisclosed on Steam; the studio confirmed it after backlash in Steam reviews and on Reddit — [PC Gamer](https://www.pcgamer.com/games/adventure/spitting-in-the-face-of-your-international-audience-the-alters-caught-using-generative-ai-for-background-text-and-translations-despite-not-disclosing-such-on-steam); [TechPowerUp](https://www.techpowerup.com/338485/the-alters-studio-confirms-ai-use-after-community-backlash)
- Steam's AI disclosure (in force since January 2024) was reworded in January 2026: code assistants and other efficiency tools need no disclosure, but generated content that ships and is consumed by players does, explicitly including artwork, audio, narrative and localization — [PC Gamer](https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/); [80 Level](https://80.lv/articles/steam-has-clarified-its-rules-on-the-use-of-ai-in-video-games)
- Northeastern University study of 508,192 English Steam reviews: 63.7% of reviews that explicitly mention generative AI are negative; players read such content as lazy and soulless and distrust under-disclosure; a small share of reviews actually asked for AI to be used, e.g. for translation — [Dexerto](https://www.dexerto.com/gaming/steam-players-are-rejecting-lazy-and-soulless-generative-ai-games-study-finds-3439196/); [GamesRadar, 23 Dec 2026](https://www.gamesradar.com/games/steam-review-study-finds-players-reject-gen-ai-focused-on-what-it-can-automate-rather-than-on-what-players-need-and-are-quick-to-call-out-slop/)
- Suspicion alone can hurt: indie RPG Shrine's Legacy received negative reviews over false AI accusations (Oct 2025) — [Vice](https://www.vice.com/en/article/steam-reviews-have-a-serious-ai-problem-that-needs-to-be-fixed/)
- Unreviewed machine translation produced an embarrassing Japanese store title for one indie game (Aug 2025) — [PC Gamer](https://www.pcgamer.com/games/rpg/a-game-was-unintentionally-listed-as-sh-y-dungeon-on-steam-in-japan-thanks-to-goofed-up-machine-translation)

### Inferences
- Structure per item: stable ID; keys like `item.<id>.name`, `.desc`, `.flavor`, `.source`; for German additionally store grammatical gender and, if items appear inside sentences, the needed article/case forms (or write sentences so the item name only appears in nominative after a colon: "Erhalten: 3× Kupferdraht"). List-style phrasing sidesteps most German case and plural problems.
- German → English text usually gets shorter, German → Russian/French/Spanish stays similar or grows, CJK shrinks but needs larger glyphs and a CJK font; test UI with pseudo-localized long strings.
- Minimum Steam language set by reach: German (source) + English at launch; Simplified Chinese is the largest further lever; store-page translation is cheap and separate from in-game text.
- Honest assessment for this project project decision the game is written by AI coding agents and AI voices are planned): item text, story text, translations and voices are all "content consumed by players" in Valve's sense, so the Steam page will need the AI disclosure. The Alters and the Northeastern study show that the reputational risk is real and that generic, unedited AI prose is exactly what players punish. Mitigations: a human-owned style guide and glossary, a human edit pass over every player-facing string, automated checks for leftover prompt fragments and placeholders, native-speaker review for each added language, and plain disclosure.

### Gaps
- Valve's own GDC 2025 slides were not opened directly; the language shares come via secondary summaries that agree with each other.
- No German-specific game-localization case study (German as source language) was found.

## 9. Voice and audio for items and UI

### Takeaway
Guidance from audio practitioners: UI and pickup sounds are the most-repeated sounds in the game and deserve deliberate design, a clear hierarchy and controlled variation; voiced item information works when it plays over continued gameplay, as Subnautica's PDA does.

### Cited Findings
- Audiokinetic: design UI audio along UI principles (structure, simplicity, visibility, feedback, tolerance, reuse); group sounds by menu area (inventory vs map); feedback is the core job; consonant tonal sounds read as positive; a relaxed game wants softer sounds; endless procedural click variation is not automatically better than consistent sounds — [Audiokinetic blog, part 1](https://blog.audiokinetic.com/approaching-ui-audio-ui-design-perspective-1/); [Audiokinetic, part 2](https://www.audiokinetic.com/en/approaching-ui-audio-ui-design-perspective-2)
- Bjørn Jacobsen: the most frequently heard sounds (footsteps, common interactions) cause listening fatigue through repetition and need the most care; he proposes a "nuisance score" to find offenders — [A Sound Effect](https://asoundeffect.com/game-audio-immersion/)
- A GDC talk on UI sound stresses intention, mapping sounds to player expectation, and limiting variation before feedback becomes ambiguous — [GameDev.net briefing](https://gamedev.net/news/5816/)
- An audio hierarchy should let critical feedback cut through while decorative sounds stay subtle — [SFX Engine guide](https://sfxengine.com/blog/best-practices-for-game-ui-sounds)
- Brian Reynolds praises voiced world-building that plays while the player is busy, with BioShock's tapes as the model — [PC Gamer, The art of flavour text](https://www.pcgamer.com/the-art-of-flavour-text/)
- Subnautica triggers short PDA voice lines on first pickup of a material and on blueprint completion — [Subnautica Wiki, PDA dialogue](https://subnautica.fandom.com/wiki/File:DRFVO5.ogg)
- Terraria added a visual of items flying to chests for quick stack in 1.4.4; a Minecraft port of the feature advertises a satisfying confirmation sound — [Terraria Wiki, Quick Stack](https://terraria.wiki.gg/wiki/Quick_Stack); [Modrinth, Quick Stack](https://modrinth.com/mod/quick-stack)

### Inferences
- Minimum sound set: pickup (pitch rises slightly on rapid consecutive pickups, 3-4 variations), rare-pickup sting, slot move, equip per material class, craft success, craft fail/missing material, quick-stack whoosh, inventory full, new recipe jingle, bundle recovered. Underwater versions can be low-pass filtered.
- project decision only the radio and main characters/residents speak in Tiefstand. A Subnautica-style solution that fits this rule is a radio voice that comments on first-time pickups and scans in one line, never blocking play, with a cooldown so lines do not stack.

### Gaps
- No source found evaluating AI-generated voices for item/log narration in shipped games.

## 10. Common inventory/crafting complaints and how developers fixed them

### Takeaway
The recurring negative themes are: walking between chests to craft, manual sorting, too little or too fiddly space early on, harsh or unclear item loss on death, and controller inventories that are slow copies of mouse UIs. Each has a known, documented fix.

### Cited Findings
- "No craft from chests" → refund statement (Core Keeper, Mar 2022, player sentiment); fixed three weeks later with adjacent-chest crafting — [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/5757294878572261997); [TechRaptor](https://techraptor.net/gaming/news/core-keeper-update-adds-balancing-and-qof-improvements)
- Same request was number one for Nightingale and a top upvote for Enshrouded; Enshrouded answered with Magic Chests and later a Quick Stack Station — [GamesRadar](https://www.gamesradar.com/nightingales-most-requested-feature-is-closer-to-home-than-you-might-think); [allthings.how](https://allthings.how/enshrouded-1-0-how-to-upgrade-storage-chests-in-place/)
- Manual sorting: Valheim took about two and a half years (Feb 2021 launch, own knowledge, to Aug 2023) to add quick stack; Terraria kept extending its version across four major updates — [PCGamesN](https://www.pcgamesn.com/valheim/update-auto-stack-hildirs-quest); [Terraria Wiki, Quick Stack](https://terraria.wiki.gg/wiki/Quick_Stack)
- Space: Stardew's 12 starting slots run out almost immediately per guides, and bigger-backpack mods are popular; Valheim's 1.0 finally added rows; Subnautica 2 players dislike non-stacking resources and missable upgrades — [VGKAMI](https://vgkami.com/?p=47182); [allthings.how, Valheim](https://allthings.how/?p=168297); [NoobFeed](https://noobfeed.com/articles/subnautica-2-get-more-inventory-space)
- Item-size grids: forum complaints and 1x1 mods for Subnautica — [Steam discussion](https://steamcommunity.com/app/264710/discussions/0/1693785669855051924); [Nexus Mods](https://www.nexusmods.com/subnauticabelowzero/mods/682)
- Death loss: Starbound's survival drop spawned a heavily used removal mod; Core Keeper players asked for a keep-inventory setting — [Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/comments/729746228); [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/3878218962824522522)
- Situational tools eating slots: Core Keeper players asked for extra equipment slots for torches, nets and rods; pouches and hotbar-row swapping followed in 1.1.0 — [Steam discussion](https://steamcommunity.com/app/1621690/discussions/0/4754200399770892702); [SteamDB patch notes](https://steamdb.info/patchnotes/17528257)
- Small bugs that read as disrespect for the player's loot: Valheim "take all" not merging stacks after a patch; Stardew losing dialogue rewards with a full inventory (fixed in 1.6) — [Steam discussion](https://steamcommunity.com/app/892970/discussions/1/3887225762858860459); [PC Gamer patch notes](https://www.pcgamer.com/life-sim/stardew-valley-16-update-live-patch-notes/)
- Controller: slow, cursor-based inventories and missing shortcut parity (Minecraft console, Conan Exiles) — [Minecraft Feedback](https://feedback.minecraft.net/hc/en-us/community/posts/29559365317005-custom-controller-UI-and-parity-shortcuts-mouse-and-keyboard-on-ps5-to-java); [Funcom forum](https://forums.funcom.com/t/feedback-who-at-funcom-hates-gamepad-controller-users/254945)

### Inferences
- Complaint → fix map for Tiefstand: chest-walking → craft from nearby/base storage; sorting → sort + quick stack to nearby + lock; early space → generous start, early first upgrade, pouches for bulk materials, dedicated tool slots (lamp, scanner) outside the bag; death loss → keep gear, retrievable bundle, option to keep all; lost rewards → overflow drop or mailbox; controller → focus navigation and full shortcut parity; unclear items → "used in / found at" tooltip lines.
- Two players in one base raises co-op-specific failure modes seen in the sources (chest in use, sharing while dying): lock a chest per user or sync it live, and test item transfers under lag.

### Gaps
- No aggregated dataset of negative Steam reviews by theme was found; the list is assembled from individual threads, mods and patch notes.
