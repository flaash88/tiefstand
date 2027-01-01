# UI, HUD, onboarding, audio, settings and final polish for "Tiefstand" (state: January 2027)

Reading notes for the report writer:

- Research date 2026-12-31. Valve pages were read from stored copies (compatibility page copy dated 2026-10-27; accessibility page copy undated). Re-check both before submission to Valve.
- Ratings **[MUST] / [SHOULD] / [NICE]** in the "Checklist" blocks are the researcher's judgement for a Steam release of a small 2D PC game. They are derived from the cited sources but are not themselves sourced. They sit under "Inferences" for that reason.
- "Player sentiment" marks forum/Steam-discussion material. "Low authority" marks vendor blogs and unsigned summaries.
- Excluded on purpose (covered elsewhere): inventory/crafting UI depth, item texts, loot, Steam publishing logistics, AI disclosure, combat mechanics.
- Project facts used for tailoring (TypeScript/Phaser, DOM/CSS interface, Electron, German first, 2+ co-op, voiced radio, compass wish, save not via JSON download, "why lower the sea" unclear in the prototype) come from the task brief and the project owner's decisions file, not from web sources.

---

## 1. HUD design: permanent versus contextual, diegetic versus overlay, scaling, text size, contrast, colour

### Takeaway
Hard numbers exist for text: Valve requires at least 9 px glyph height at 1280x800 for Deck Verified (12 px recommended), Microsoft asks for 18 px default at 1080p on PC, and the cross-industry "large text" bar is 38 px at 1080p. For what to show, the Subnautica line of games is the closest reference: minimal overlay, no map, beacons as the only markers, and the two documented complaints are marker clutter and a talkative PDA.

### Cited Findings
- Deck Verified text rule: readable from 12 inches (30 cm); no glyph below 9 px tall at 1280x800; 12 px is Valve's recommended floor; Valve also recommends user-adjustable text size and contrast — [Steamworks, Steam Deck and Steam Machine Compatibility Review, stored copy 2026-10-27](https://partner.steamgames.com/doc/steamhardware/compat)
- Steam Machine gets no display tests at all, because screen size and type vary; only Deck is checked for resolution and legibility — [Steamworks compat](https://partner.steamgames.com/doc/steamhardware/compat)
- Deck resolution rule: the game has to run at a Deck-supported resolution, native 1280x800 preferred, 1280x720 also recommended — [Steamworks compat](https://partner.steamgames.com/doc/steamhardware/compat)
- Microsoft's XAG 101 sets PC default text at 18 px or more at 1080p (36 px at 4K), console at 26 px at 1080p, measured as body height (ascender to descender), with scaling up to 200 percent without loss of content — [XAG 101 Text display (archived page, content moved to docs.xbox.com)](https://learn.microsoft.com/xbox/accessibility/xbox-accessibility-guidelines/101)
- Text inside button glyphs falls under the same minimum in XAG 101, and glyphs should scale along with text — [XAG 101](https://learn.microsoft.com/xbox/accessibility/xbox-accessibility-guidelines/101)
- Accessible Games Initiative tag criteria (Xbox Accessibility Feature Tags v2.0.1): a "clear text" style tag needs 26 px default at 1080p (17 px at 720p), a sans-serif font or option, and 4.5:1 contrast against all backgrounds, for menu and HUD text alike; the "Large Text" tag needs 38 px at 1080p (25 px at 720p) by default or via an option — [Xbox Accessibility Feature Tags 2.0.1](https://learn.microsoft.com/xbox/accessibility/accessibility-feature-tags) (the exact name of the first tag was not in the excerpt read)
- Valve's own "Adjustable Text Size" recommendation matches that upper bar: scale up to at least 38 px tall at 1080p or 76 px at 4K — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- Contrast rule of thumb repeated by Unity's accessibility primer: 4.5:1 for normal text, 3:1 for large text, 7:1 or more for a high-contrast mode — [Unity blog, accessibility basics](https://unity.com/blog/video-game-accessibility-basics)
- Colour: Valve's "Color Alternatives" tag wants key information never carried by colour alone (pair with shape, pattern, icon or text) and advises against full-screen colour filters; where presets exist, per-element colour choice is preferred — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- Game Accessibility Guidelines (basic tier) contain the same two rules: nothing essential by fixed colour alone, nothing essential by sound alone — [GAG basic](https://gameaccessibilityguidelines.com/basic/)
- Subnautica ships without a world map; Robert Yang's level-design analysis (2018) reads that omission as what keeps exploration dangerous and confusing, and notes that SOS beacons arrive roughly hourly during the first half and then stop — [Radiator blog, 2018](https://www.blog.radiator.debacle.us/2018/02/mapping-sea-floors-of-subnautica.html)
- Below Zero's project lead confirmed the stance as a principle: no fully functional 3D map and no readily available fast travel — [Prima Games interview with David Kalina](https://primagames.com/gaming/subnautica-below-zero-interview-david-kalina)
- Subnautica 2 (early access from 14 May 2026) again has no in-game map; the reported reasons are the difficulty of flattening a 3D world and the wish that players explore by themselves, decided after internal debate — [MeinMMO, 2026](https://mein-mmo.de/en/the-most-requested-survival-game-on-steam-forgoes-an-important-feature-which-could-confuse-players,1565904/)
- Criticism of the diegetic helper: PC Gamer's Subnautica 2 piece argues the PDA's stream of notifications turns from helpful to irritating and undercuts the isolation the game aims for — [PC Gamer, 2026](https://www.pcgamer.com/uk/games/survival-crafting/subnautica-2-could-become-a-chilling-horror-game-if-only-it-would-shut-up/)
- Player sentiment on marker clutter: an Unknown Worlds forum thread complains that beacons crowd the screen (even though they can be toggled) and that players fall back on wiki maps — [Unknown Worlds forum](https://forums.unknownworlds.com/discussion/comment/2368155)
- Player sentiment on thin markers: a Subnautica player notes the HUD chip gives only a target marker with no range or depth — [Straight Dope board](https://boards.straightdope.com/t/subnautica/807227?page=7)
- Unknown Worlds scheduled "HUD improvements" for its 1.2 co-op update, i.e. the launch HUD was treated as unfinished — [Wccftech roadmap summary, 2026](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Ultrawide: a PCGamingWiki proposal describes the core problem as HUD elements pinned to far corners (long eye travel) versus games that keep the HUD in a 16:9 centre block — [PCGamingWiki community](https://community.pcgamingwiki.com/topic/6072-proposal-evaluate-centering-of-hud-elements-on-ultrawide-displays)
- Player sentiment is split, which argues for an option: Back 4 Blood players disliked a HUD that became centred, Space Marine 2 players asked that an edge HUD stay optional, Fallout 4 players report a stretched HUD at 21:9 — [Back 4 Blood thread](https://steamcommunity.com/app/924970/discussions/0/5545618081293474801); [Space Marine 2 thread](https://community.focus-entmt.com/focus-entertainment/space-marine-2/forums/6-general/threads/44713-ultrawide-support-new-patch-ui-hud-only-not-supported-still); [Fallout 4 thread](https://steamcommunity.com/app/377160/discussions/0/3834298320210044113)
- Valve recommends supporting aspect ratios beyond 16:9 and 16:10, including much wider or taller ones — [Steamworks, Getting your game ready for Steam Deck](https://partner.steamgames.com/doc/steamdeck/recommendations)

### Inferences
- A DOM/CSS interface makes scaling cheap: one root font-size / CSS variable can drive a "UI scale" slider. The Deck check is then a matter of verifying that no element computes below 9 px at 1280x800 (target 12 px) at the default scale.
- For a 2D side view with a depth mechanic, the permanent set can stay small (health, air while submerged, depth, hotbar); time of day, compass and quest tracker work as contextual or toggleable elements. This follows the Subnautica pattern and avoids its two documented complaints (marker clutter, chatty helper).
- Checklist (researcher's rating):
  - [MUST] No text or glyph below 9 px at 1280x800 at default scale; aim for 12 px (Deck), and 18 px at 1080p (XAG PC).
  - [MUST] HUD anchored with percentage/safe margins; nothing stretched at 16:10 and 21:9; test 1280x800, 1920x1080, 2560x1080/3440x1440.
  - [MUST] Critical states (low air, low health, danger) shown by icon/shape/animation plus sound, never colour alone.
  - [MUST] Text contrast 4.5:1 against the game scene (use panel or outline behind HUD text).
  - [SHOULD] UI scale slider (roughly 75 to 200 percent) and HUD opacity or "minimal HUD" toggle.
  - [SHOULD] Ultrawide option: HUD at edges or in a centred 16:9 block.
  - [SHOULD] Air/depth elements appear only when relevant (submerged), fade when full.
  - [SHOULD] Marker filter: show/hide per marker type, cap simultaneous on-screen markers, show distance and depth difference on markers.
  - [SHOULD] Notification queue with priority and rate limit (lesson from the Subnautica 2 PDA criticism).
  - [NICE] Fully hideable HUD (screenshot mode), per-element toggles.

### Gaps
- No source was retrieved for Dead Space's diegetic HUD, Dave the Diver's dive HUD or Dredge's HUD; Game UI Database and Interface In Game were not consulted. Statements about those games would be unsourced.
- No authoritative "safe area" percentage for PC was found; safe margins are a console/TV convention and remain an unsourced practice here.
- No source quantifies HUD clutter complaints; the evidence is forum sentiment only.

---

## 2. Menu and settings standards on PC, and Valve's accessibility labels

### Takeaway
The expected baseline has been stable for a decade (free resolution choice, uncapped/selectable frame rate, full remapping including extra mouse buttons and hold/toggle, borderless mode, settings reachable in-game), and missing pieces still produce refunds and negative threads. Valve's accessibility labels (live since June 2025, optional, self-declared) give a concrete target list; most are cheap for a 2D game.

### Cited Findings
- Durante's PC Gamer editorial (6 Oct 2014) names three essentials: any resolution, populated from the OS rather than a fixed list; variable frame rate; remapping of every action, ideally with several keys per action, extra mouse buttons (M4/M5) and a hold-or-toggle choice — [PC Gamer, 2014](https://www.pcgamer.com/the-features-pc-gamers-wantan-open-letter-to-developers-and-gamers/)
- The same editorial's closing page asks that resolution, refresh rate, input mapping and windowed/fullscreen (ideally borderless) be reachable from the main menu, and that every option carry an explanatory tooltip — [PC Gamer, 2014, page 3 (search excerpt)](https://www.pcgamer.com/the-features-pc-gamers-wantan-open-letter-to-developers-and-gamers/?page=3)
- PC Gamer's port guide adds: options changeable in-game without dropping to the main menu, native resolution auto-detected, key bindings exposed — [PC Gamer, "Stop making horrible console ports"](https://www.pcgamer.com/stop-making-horrible-console-ports-a-guide)
- Escape convention per PC Gamer staff: Escape opens the game menu, a second press closes it, and inside a submenu it steps one layer up — [PC Gamer, mouse-and-keyboard sins](https://www.pcgamer.com/uk/what-are-the-worst-mouse-and-keyboard-control-sins/)
- A PC Gamer writer judges a developer by the options menu on first launch (music slider not defaulting to 100 percent, motion blur switchable) and asks for an always-available controls overview — [PC Gamer, controls cheat sheet](https://www.pcgamer.com/every-pc-game-should-have-a-controls-cheat-sheet)
- Reviewers check this first: a Game Developer blog recalls that TotalBiscuit's "WTF is" videos opened with a critique of the options menu, bindings included — [Game Developer blog](https://gamedeveloper.com/design/a-ramble-about-input-methods-and-audiences)
- Player sentiment, missing rebinding: Going Under's Steam forum has a long thread calling the absence inexcusable, started by a player with a broken key — [Steam discussion](https://steamcommunity.com/app/1154810/discussions/0/3058492406522604330)
- Player sentiment, missing basics: a buyer of "A Game About Digging A Hole" refunded over no graphics settings, a fixed frame cap, wrong ultrawide FOV and no key binds — [Steam discussion, 2025](https://steamcommunity.com/app/3244220/discussions/0/783166115771582274)
- Valve's accessibility labels: announced April 2025, live on store pages and in search in June 2025; filling them in is optional; PC Gamer reported more than 5,000 games had entered data at launch — [PC Gamer, June 2025](https://www.pcgamer.com/gaming-industry/steams-store-now-lets-you-search-for-games-by-accessibility-features-like-narrated-game-menus-and-adjustable-difficulty-and-more-than-5-000-games-have-already-added-their-accessibility-details-to-the-database); [gHacks, 13 June 2025](https://www.ghacks.net/2025/06/13/steam-now-displays-accessibility-support-for-games-on-store-pages-and-search/)
- Labels and criteria as listed on the Steamworks page (stored copy, date unknown). Developers declare them through the Accessibility Feature Wizard on the store page's Basic Info tab — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features):
  - Gameplay: **Adjustable Difficulty** (granular controls preferred; presets need an explanation of differences); **Save Anytime** (automatic plus manual saves, separate slots so an autosave never overwrites a manual one).
  - Audio: **Custom Volume Controls** (each audio type adjustable and mutable; music, effects, ambience, speech recommended); **Narrated Game Menus**; **Stereo Sound**; **Surround Sound**.
  - Visual: **Adjustable Text Size**; **Subtitle Options**; **Color Alternatives**; **Contrast Controls**; **Camera Comfort** (shake, blur, bob adjustable or absent; avoid taking camera control away); **Playable without Vision**.
  - Input: **Keyboard Only Option**; **Mouse Only Option**; **Touch Only Option**; **Playable without Quick Time Events** (hold instead of mashing); **Playable at Your Own Pace** (no timers on narrative text or dialogue choices); **Chat Text-to-speech**; **Chat Speech-to-text**.
- The June 2025 launch coverage listed fewer labels (difficulty, save anytime, volume, narrated menus, stereo, surround, text size, subtitles, colour alternatives, camera comfort); the current page adds contrast, no-vision and the input group, so the catalogue has grown since launch — [GamingOnLinux, June 2025](https://www.gamingonlinux.com/2025/06/steam-adds-accessibility-features-to-store-pages-and-filters-for-searching); [PC Gamer follow-up](https://www.pcgamer.com/gaming-industry/steam-adds-more-accessibility-features-and-valve-says-its-just-the-start-wants-players-with-disabilities-to-provide-more-feedback-and-suggestions)
- Game Accessibility Guidelines, basic tier, relevant to a settings screen: remappable controls, adjustable sensitivity, separate volume controls or mutes for effects/speech/music, all settings remembered, accessibility features described in-game, a wide choice of difficulty — [GAG basic](https://gameaccessibilityguidelines.com/basic/)
- XAG 107 gained a guideline that difficulty be changeable at any time (text truncated in the excerpt read) — [XAG version history](https://learn.microsoft.com/ar-sa/xbox/accessibility/xag-version-history)
- Valve asks that display resolution and other device-specific settings stay out of cloud-synced data — [Steamworks Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- A Unity developer preparing for Deck reports that pausing on controller disconnect was needed for the controller-support flag — [80.lv, Ardenfall interview](https://80.lv/articles/best-practices-for-bringing-your-unity-game-to-steam-deck) (developer's statement; not checked against Valve's text)

### Inferences
- Tiefstand can plausibly claim these Steam labels with modest work: Adjustable Difficulty, Save Anytime, Custom Volume Controls, Stereo Sound, Adjustable Text Size, Subtitle Options, Color Alternatives, Camera Comfort, Playable at Your Own Pace, Playable without Quick Time Events, Keyboard Only Option. Each must be true in the shipped build, since labels are self-declared and publicly searchable.
- Checklist (researcher's rating):
  - [MUST] Volume sliders: master, music, effects, ambience, voice; each can go to zero; sensible defaults below maximum.
  - [MUST] Display: window mode (windowed / borderless / fullscreen), resolution list from the system, VSync, frame cap; settings apply without restart.
  - [MUST] Full key rebinding including mouse buttons (M4/M5), conflict warning, reset to default; a controls overview screen.
  - [MUST] Language selection on first launch and in settings.
  - [MUST] Subtitles on by default or offered before the first voiced line (see section 3).
  - [MUST] Settings reachable from pause menu and main menu; Escape opens/closes/steps back; all settings persist.
  - [MUST] Quit and overwrite/delete confirmations; "unsaved since X" hint on quit.
  - [SHOULD] UI scale, screen shake intensity (0 to 100 percent), flash reduction, hold/toggle per action (sprint, crouch, interact-hold).
  - [SHOULD] Difficulty/assist changeable mid-game.
  - [SHOULD] Auto-pause on focus loss (single player) with a toggle; mute-in-background toggle.
  - [SHOULD] Controller layout picture, glyph style auto-detect with manual override, stick dead zone and sensitivity.
  - [SHOULD] Device-specific settings stored locally, not in cloud saves.
  - [NICE] Tooltip per option, colour-blind presets plus per-element colours, high-contrast mode.

### Gaps
- No current (2025/2026) journalistic "settings every PC game needs" list was retrieved; the cited editorial sources date from 2011 to 2020. They are consistent with the 2025 Steam labels, but freshness is limited.
- No named, sourced case of a prominent 2025/2026 indie launch criticised for missing rebinding or ultrawide was captured beyond forum threads.
- Whether Valve audits accessibility labels is not stated in the material read.

---

## 3. Subtitles and voiced radio dialogue

### Takeaway
Subtitle standards are well documented: about 38 to 40 characters per line, two lines, semi-opaque background, speaker name, size option, and subtitle settings offered before the first spoken line. For radio chatter over gameplay the references are Firewatch (interruptible, restartable conversations) and Subnautica (PDA voice), where the documented risk is over-talking.

### Cited Findings
- Ian Hamilton's reference article (Game Developer, originally 2015) gives: about 38 characters per line (TV standards range 37 to 40), two lines (three only exceptionally), outline as the minimum and semi-opaque letterboxing at about 50 percent as a sensible default, a quarter-second gap between consecutive subtitles, about one second for a single word and 2 to 2.5 seconds per line — [Game Developer, How to do subtitles well](https://www.gamedeveloper.com/audio/how-to-do-subtitles-well-basics-and-good-practices)
- Sizes cited there: 28 px as a 10-foot minimum for 1080p UI text (Amazon) and 46 px for HD broadcast subtitles (Channel 4), with subtitles expected to be clearly above the UI minimum — [Game Developer, How to do subtitles well](https://www.gamedeveloper.com/audio/how-to-do-subtitles-well-basics-and-good-practices)
- The same article lists the options worth offering: font size steps, speaker indication (none/colour/name), edge effect, background on/off and opacity, with size and background named as the two that matter most; a CNet poll it quotes (self-selected sample) had 79 percent of respondents playing with subtitles on — [Game Developer, How to do subtitles well](https://www.gamedeveloper.com/audio/how-to-do-subtitles-well-basics-and-good-practices)
- Game Accessibility Guidelines cap subtitles at 40 characters per line and two lines, on a solid or semi-opaque background, ideally with outline or shadow as well — [GAG, subtitle presentation](https://gameaccessibilityguidelines.com/?p=111)
- IGDA's accessibility group uses 38 characters per line — [IGDA GASIG top ten](https://igda-gasig.org/how/game-accessibility-top-ten-se/)
- Speaker names should precede dialogue lines, per the Canada Media Fund's summary of Hamilton's GDC 2019 talk — [CMF, Subtitles in video games](https://cmf-fmc.ca/now-next/articles/subtitles-in-video-games-the-best-practices/)
- That talk grouped player complaints into three: size, contrast, amount of text; Assassin's Creed Origins is named as a game whose subtitle options (size, background, speaker name) earned recognition — [80.lv, 10 golden rules on subtitles](https://80.lv/articles/10-golden-rules-on-subtitles-for-games)
- Xbox store criteria for the "subtitle options" tag: subtitles for all speech, configurable before gameplay or the first cinematic on first launch, speaker identified (colour only together with text), at most two lines normally — [Microsoft, accessibility metadata criteria](https://learn.microsoft.com/gaming/game-publishing/concepts/metadata-accessibility)
- Accessible Games Initiative "Large & Clear Subtitles": 32 px default at 1080p, scalable to at least 46 px on PC, no HUD element over or under the subtitles, background with adjustable transparency including solid black with white text — [Xbox Accessibility Feature Tags 2.0.1](https://learn.microsoft.com/xbox/accessibility/accessibility-feature-tags)
- Valve's "Subtitle Options" label: cover all speech and essential audio, identify speakers, keep clear of HUD elements, sans-serif, optional background with adjustable opacity, subtitle size separate from UI size — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- Film practice for comparison: Netflix's template guide allows 42 characters per line for most Latin-alphabet languages — [Netflix timed text style guide](https://backlothelp.netflix.com/hc/en-us/articles/219375728)
- Reading speed of 15 to 20 characters per second appears in a developer write-up of the same talk — [DEV Community post](https://dev.to/prasanth_sivakumar/beyond-the-script-a-masterclass-in-video-game-subtitling-2114) (low authority; not confirmed against the talk)
- Firewatch's dialogue system was built around the player interrupting at any moment; the GDC 2017 talk describes its path from an interrupt-heavy bark system to long conversations that can restart — [GDC Vault, "Do You Copy?"](https://gdcvault.com/play/1024000/Do-You-Copy-Dialog-System); [GDC news](https://gdconf.com/news/come-gdc-2017-hear-firewatchs-unique-dialog-system-works)
- In Firewatch, looking at an interactable or a notable place offers the option to radio the partner, so chatter is initiated by the player's attention — [PC Gamer, Firewatch preview](https://www.pcgamer.com/uk/firewatchs-wyoming-fosters-a-bigger-weirder-adventure-than-i-expected/)
- Subnautica 2's first quality-of-life update lists improvements to a voice-log priority system, which indicates that overlapping or badly ordered voice lines were a launch issue — [Wccftech roadmap summary, 2026](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Pacing rules: basic accessibility guidance asks that players advance text prompts at their own pace, and Valve's "Playable at Your Own Pace" label advises against timers on narrative text or dialogue choices — [GAG basic](https://gameaccessibilityguidelines.com/basic/); [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)

### Inferences
- German runs long; with a 38 to 40 character line limit, voiced German radio lines need to be written short or split into more cards. Line length should be enforced in the text pipeline, not left to CSS wrapping.
- Radio lines play during gameplay, so they need a priority queue: story lines interrupt barks, barks never interrupt story lines, lines pause or re-queue when a menu, combat peak or cutscene starts, and an interrupted story line restarts from a sensible point (Firewatch pattern).
- Checklist (researcher's rating):
  - [MUST] Subtitles for every voiced line, speaker name shown, at most two lines of about 38 to 40 characters, background panel.
  - [MUST] Subtitle size at least equal to the largest body text; size option (three steps or slider) and background opacity option.
  - [MUST] Subtitle area never overlapped by HUD, notifications or the hotbar.
  - [MUST] Voice volume slider separate from music/effects; music and ambience duck under voice.
  - [MUST] Manual advance for boxed dialogue; no timed dialogue choices without an off switch.
  - [SHOULD] Radio queue with priorities and interruption rules; no two voices at once.
  - [SHOULD] Dialogue/radio log (history) reachable from the journal, so missed lines can be re-read.
  - [SHOULD] Skip line / skip conversation, with hold-to-skip for cutscenes.
  - [SHOULD] Captions for essential non-speech sounds (alarm, creature nearby) if they carry gameplay meaning.
  - [NICE] Auto-advance toggle with speed setting; speaker portraits or colour in addition to names; "repeat last radio message" key.

### Gaps
- No source was found for dialogue-box conventions specific to 2D games (advance key, text speed, auto-advance defaults) or for dialogue-history features; those checklist items rest on common practice.
- Pacific Drive's radio and the detailed behaviour of Subnautica's PDA queue were not researched.
- The 15 to 20 characters-per-second figure is not confirmed by a primary source.

---

## 4. Onboarding and tutorials

### Takeaway
Demo data show how little time a new player gives: the median demo session is about 14 minutes, and higher-earning games hold players far longer. Terraria is the standing warning for wiki dependence; Core Keeper and Dredge show the lighter-touch alternative (ease in slowly, minimal prompts that still exist).

### Cited Findings
- Demo benchmark (Chris Zukowski, Oct 2022, 130 self-reported games from two Next Fests and a general survey): overall median playtime 14 minutes, 30th percentile 10, 70th percentile 22, mean 19.75 — [How To Market A Game, 2022](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)
- By later revenue tier (62 released games): 7 minutes (bronze), 18 (silver), 38 (gold), 65 (diamond); linear/story demos had a median of 14 minutes, replayable ones 18.5 — [How To Market A Game, 2022](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)
- One developer in that survey moved the default difficulty to easy and saw median playtime rise from 15 to 42 minutes; the article's remedies are surveys, watched playtests, per-phase analytics and bug checks at drop-off points — [How To Market A Game, 2022](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)
- Top wishlist earners of the October 2022 fest had medians from 80 minutes up to 3 hours (Soulstone Survivors 3 h, Manor Lords 1 h 20 min), with one 10-minute outlier — [How To Market A Game, Next Fest Oct 2022](https://howtomarketagame.com/?p=2599)
- Zukowski's working assumption for festivals is that visitors give many games a one-to-five-minute try and stay only if hooked — [How To Market A Game](https://howtomarketagame.com/?p=3915)
- In his October 2024 fest survey the median game needed about five demo players per wishlist — [How To Market A Game, Oct 2024](https://howtomarketagame.com/?p=4248)
- Terraria, 2011 review: the only help on entering the world is a handful of cryptic hints from the Guide NPC; the missing tutorial and slow start are listed as drawbacks — [PC Gamer, Terraria review 2011](https://pcgamer.com/terraria-review-2011)
- GamesRadar's Terraria review says the Guide is little use early and that players without wiki homework end up digging aimlessly — [GamesRadar, Terraria review](https://www.gamesradar.com/au/terraria-review)
- Player sentiment keeps the "wiki game" label alive in 2026 threads — [Steam discussion](https://steamcommunity.com/app/105600/discussions/0/594021734614586387)
- Core Keeper is praised for the opposite: Shacknews notes it avoids overwhelming the player at the start and eases into the resource loop, where Terraria tends to overwhelm — [Shacknews, Core Keeper review](https://shacknews.com/article/141134/core-keeper-review)
- Dredge's team found that players asked for tutorials even on mini-games that could be understood faster by looking; they added pop-ups and kept them minimal — [Black Salt Games launch interview](https://blacksaltgames.com/dredge-launch-interview-with-development-team)
- Dredge also shipped a mechanic that killed NPCs without warning when neglected and removed it about three days after launch because players hated it — [PC Gamer on Dredge](https://www.pcgamer.com/uk/dredge-dev-says-a-mechanic-that-killed-npcs-without-warning-if-you-let-them-go-hungry-lasted-for-about-3-days-after-the-games-launch-before-they-patched-it-out-because-people-fcking-hated-it/)
- Subnautica steers without a quest list: radio/SOS beacons appear at intervals in the first half and pull the player into new areas; guidance thins out later — [Radiator blog, 2018](https://www.blog.radiator.debacle.us/2018/02/mapping-sea-floors-of-subnautica.html)
- Subnautica 2's designers describe the game as exploration first and name the first game's player-driven discovery as the lesson they kept — [PC Gamer interview, 2026](https://www.pcgamer.com/games/survival-crafting/subnautica-2-devs-say-its-an-exploration-game-first-expanding-on-the-first-games-masterclass-in-designing-player-driven-discovery/)
- A solo developer's playtest report: testers lost their way after the first mission until a simple arrow to the next one was added, after which the problem disappeared — [ModDB, Sequence Storm playtesting](https://www.moddb.com/features/get-testers-playing-your-indie-game-now)
- Guidelines: interactive tutorials and simple clear language are basic-tier items; Hollow Knight's map system is described by a fan-critic as not very approachable — [GAG basic](https://gameaccessibilityguidelines.com/basic/); [GameSpot, Silksong love letter](https://www.GameSpot.com/articles/hollow-knight-silksong-love-letter/1100-6500662/)

### Inferences
- The developer's own prototype finding ("why do I lower the sea?" stayed unclear) is the kind of first-hour failure the sources describe. Motivation needs to be stated in play within the first minutes, by voice and by a visible consequence, not in a text screen.
- A hand-crafted world allows Subnautica-style steering (a radio call, a visible landmark, a light in the distance) plus one optional explicit aid (compass marker for the active goal). Offering the explicit aid as a toggle keeps the open feel for players who want it.
- With a 5 to 10 hour game, the first 15 minutes are also the likely demo. The benchmark suggests designing that slice so a median player still has a reason to continue at minute 15 to 20.
- Checklist (researcher's rating):
  - [MUST] First goal and its reason clear within about two minutes of control; first sluice/sea-level change reachable inside the first 15 minutes.
  - [MUST] Controls taught at the moment of first use with a small contextual prompt showing the actually bound key or glyph; prompt disappears after success.
  - [MUST] Every prompt and tutorial text re-readable later (journal/help page); controls overview in the pause menu.
  - [MUST] No unexplained punishment (death, loss, timer) before its rule has been shown once.
  - [MUST] Active goal always answerable: journal entry plus an optional compass/edge marker.
  - [SHOULD] Hints only after hesitation (idle or failed attempts), not up front; hint frequency option.
  - [SHOULD] Lower default difficulty for the first hour, or a difficulty prompt worded by play style.
  - [SHOULD] Anonymous opt-in analytics or at least local logs for drop-off points during playtests and the demo.
  - [NICE] In-world codex that fills as things are scanned/found; recap line on loading a save ("Last time...").

### Gaps
- No sources were retrieved for how Celeste, Starbound, Dave the Diver and Hollow Knight teach in their first 15 minutes; Dave the Diver's often-mentioned long tutorial phase is not sourced here.
- The demo benchmark is from 2022 and self-reported; no newer median-playtime benchmark was found. Valve publishes no aggregate.
- No dataset of common first-hour failure points from Next Fest feedback was found; evidence is single-developer accounts.

---

## 5. Map and navigation UI

### Takeaway
There are two proven schools: "earned" maps (Hollow Knight: buy the map, buy the pen, buy the position marker) and "no map, only beacons" (Subnautica). Both generate praise for discovery and recurring complaints about approachability, so the safe design is a map with an earned element plus optional comfort (position marker, pins), and shared markers for co-op.

### Cited Findings
- Hollow Knight: an area map must be bought from Cornifer inside the area; if he is missed, Iselda sells it at a somewhat higher price; the Quill is needed to fill maps in; holding the quick-map key overlays the map while the character keeps moving — [Hollow Knight Wiki, Map and Quill](https://hollowknight.wiki/w/Map_and_Quill_%28Hollow_Knight%29)
- Seeing one's own position requires the Wayward Compass charm, and pins for points of interest are separate purchases — [Wikipedia, Hollow Knight](https://en.wikipedia.com/wiki/Godmaster)
- Cornifer can be heard humming before he is seen, so sound leads the player to the map seller — [game-mechanics notes on Hollow Knight](https://saschb2b.github.io/game-mechanics/games/hollow-knight/map-and-discovery) (unsigned analysis page)
- Critics praise the system for making mapping an involved act of exploration — [AV Club](https://www.avclub.com/hollow-knights-ingenious-map-system-ensures-theres); [Unwinnable](https://unwinnable.com/?p=64066)
- The same design draws criticism: the Silksong compass (a tool slot spent to see your own position) is described as a love-hate feature at odds with the games' focus on discovery — [AV Club on Silksong's compass](https://www.avclub.com/our-love-hate-relationship-with-silksongs-compass)
- Team Cherry's own account of building the map (four planned areas around a central crossroads, grown from there) is in a 2017 interview — [PC Gamer, How to design a great Metroidvania map](https://www.pcgamer.com/uk/how-to-design-a-great-metroidvania-map)
- Subnautica family: no map by principle (see section 1); player sentiment in Below Zero's forum is that the lack of a map sends people to external maps — [Steam discussion](https://steamcommunity.com/app/848450/discussions/0/2282708683269984743)
- Subnautica 2's co-op update improved throwable location tags and the signal system, i.e. player-placed markers are the supported navigation tool — [COGconnected, 2026](https://cogconnected.com/?p=391719); [PCGamesN, 2026](https://www.pcgamesn.com/subnautica-2/update-buddy-system)
- Valheim keeps a separate map per player; a Cartography Table merges explored areas, and only the pins of the last player who recorded are kept on the table — [Valheim hosting guide](https://help.freakhosting.com/games/valheim/using-the-cartography-table-map-sharing)
- Demand for more: popular Valheim mods add real-time shared exploration, shared pins and pings that show who pinged and the distance — [Thunderstore, OneMapToRuleThemAll](https://thunderstore.io/c/valheim/p/DrummerCraig/OneMapToRuleThemAll); [Thunderstore, PingMark](https://thunderstore.io/c/valheim/p/JoksterCube/PingMark/)
- Player request in another co-op game spells out the wanted feature set: temporary pings visible to all, named markers, a colour or icon per player, host can clear markers — [SnowRunner ideas board](https://community.focus-entmt.com/focus-entertainment/snowrunner/ideas/15672-shared-map-markers-for-co-op-multiplayer)
- Accessibility: when a map can be zoomed, XAG asks for a way to navigate it without scrolling, for example a text list of points of interest — [XAG version history](https://learn.microsoft.com/ar-sa/xbox/accessibility/xag-version-history)

### Inferences
- For a side view with sea level as the core mechanic, a map that shows the current water line and, greyed, the areas a further lowering would expose would tie navigation to the game's own idea. This is a design suggestion, not a sourced convention.
- A compass bar (the developer's stated wish) suits a mostly horizontal world; in a side view it needs a vertical cue as well (arrow up/down or depth difference in metres), since the Subnautica complaint was markers without range or depth.
- Checklist (researcher's rating):
  - [MUST] Map screen with fog that reveals as explored, own position, legend, zoom/pan, and the active goal marked.
  - [MUST] Custom pins (several icons/colours) and deletion; pins persist in the save.
  - [MUST] Compass or edge arrow for the active goal with distance and above/below indication; can be switched off.
  - [MUST] Co-op: partner position on map and compass, coloured per player.
  - [SHOULD] Depth read-out near the air gauge; depth lines on the map.
  - [SHOULD] Co-op ping key (temporary marker with name and distance) and shared pins.
  - [SHOULD] Fast-travel points listed on the map, selectable from the map, with unlock feedback.
  - [SHOULD] Quick-map overlay that does not pause (hold key).
  - [NICE] Earned map detail (buy/find charts per region), text list of discovered places, unexplored-exit hints.

### Gaps
- No sources were retrieved for Terraria's or Core Keeper's map UI, nor for general Metroidvania map conventions beyond Hollow Knight.
- No source on compass-bar design details (width, icon density, distance fade) was found.
- Hollow Knight map prices (30 to 80 Geo) come from an unsigned analysis page and were not verified against the wiki.

---

## 6. Game feel and juice beyond combat

### Takeaway
Forgiving input windows are standard and documented by Celeste's designer; the camera has a full published taxonomy (Itay Keren); UI motion has usability-research numbers (about 100 ms for feedback, 200 to 300 ms for larger changes). Shake and flashes need an intensity option.

### Cited Findings
- Celeste's designer lists ten assists, among them coyote time, jump buffering, halved gravity at the jump peak, corner correction for jumps and dashes, stored lift momentum for a few frames, and wall jumps accepted from 2 pixels away at a 320x180 resolution (about a quarter tile) — [Maddy Thorson, Celeste & Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/)
- The article gives no frame counts; a university design wiki records Celeste's coyote time as 5 frames and Neon White's as 0.3 seconds — [WPI design wiki, Coyote Time](https://dgmiwiki.wpi.edu/mechanic/coyote_time)
- A reimplementation reference lists Celeste's jump grace constant as 0.1 seconds (six frames at 60 fps) and variable-jump time as 0.2 seconds — [Celeste movement reference](https://www.typingmind.com/skills/summerengine-celeste-momentum-platforming); this differs slightly from the 5-frame figure above (83 ms versus 100 ms)
- A jump buffer of 100 to 150 ms (6 to 9 frames at 60 fps) is recommended by a game-feel article — [Game Juice, coyote time and input buffering, 2026](https://gamejuice.pages.dev/articles/coyote-time-input-buffering) (low authority)
- Camera: Keren's guide frames camera work as three problems (attention, interaction, comfort) and catalogues techniques with examples, including position-locking (Terraria), camera-window, lerp and physics smoothing, forward focus and dual-forward-focus (Super Mario World, Cave Story), cue-focus where objects attract or repel the camera (Insanely Twisted Shadow Planet, Limbo), region-based anchors (Donkey Kong Country, Vessel), zoom-to-fit, cinematic paths for story beats, and position-averaging for several players (Never Alone) — [Itay Keren, Scroll Back, Game Developer](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)
- The guide warns that projected-focus (leading the extrapolated position) behaves poorly around jumps and landings, and that sudden camera motion causes discomfort even in 2D — [Scroll Back](https://www.gamedeveloper.com/design/scroll-back-the-theory-and-practice-of-cameras-in-side-scrollers)
- Vlambeer's "Art of Screenshake" talk (2013) shows a dull shooter improved through 30 small changes — [Game Developer on the talk](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)
- Nijman's concrete Nuclear Throne values: on firing, the camera is pushed 6 pixels back from the aim point and 4 is added to a shake value that decays quickly — [Infovore, quoting a Rock Paper Shotgun interview](https://infovore.org/tag/feel/)
- His summary line from that talk, as cited in a university lecture deck: "Just fill your game with love and tiny details." — [Uni Bayreuth lecture slides on game feel](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)
- Shake must be adjustable: Valve's "Camera Comfort" label asks that shake, blur and bob can be reduced or switched off and that the camera is not taken from the player automatically — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- UI motion: Nielsen Norman Group puts most interface animations between 100 and 500 ms, simple feedback such as a toggle near 100 ms, and larger changes such as a modal at 200 to 300 ms, and notes animations are more often too long than too short — [NN/g, animation duration](https://nngroup.com/articles/animation-duration)
- SAP's design system sets state changes such as hover at under 100 ms — [SAP Fiori, timing](https://www.sap.com/design-system/fiori-design-web/v1-139/foundations/interaction/timing)
- Moving content: XAG 117 asks that anything that scrolls, blinks or auto-updates can be paused or stopped — [XAG 117](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117)
- Water transitions matter: a Game Developer essay singles out how good submerging and surfacing feel in Subnautica, with creatures audible before they are visible and lighting used to set mood — [Game Developer, Why you should care about Subnautica](https://gamedeveloper.com/design/why-you-should-care-about-subnautica)
- Ambient detail: Strange Horticulture's developers describe swaying plants, a candle put out at day's end and changing weather outside as small touches added to deepen the theme — [Game Developer, Deep Dive: Strange Horticulture](https://gamedeveloper.com/design/deep-dive-strange-horticulture)

### Inferences
- For the sea-lowering moment, Keren's catalogue offers the tools: zoom-to-fit to pull back and show the water line fall, a short cinematic path to the newly exposed area, and cue-focus to draw the eye to what appeared. Combined with a brief music drop (see section 7) this stages the event without a cutscene. The staging itself is a design inference.
- Two players on one screen are not the case here (online co-op), so each client keeps its own camera; position-averaging is only relevant if local co-op is ever added.
- Checklist (researcher's rating):
  - [MUST] Jump forgiveness: coyote time about 80 to 100 ms, jump buffer about 100 to 150 ms, variable jump height.
  - [MUST] Camera with smoothing and mild look-ahead in the facing/swim direction; no hard snaps; tested at 30 and 60+ fps.
  - [MUST] Distinct enter/exit-water feedback: splash, sound filter change, movement change.
  - [MUST] Every interaction answers within about 100 ms (sound, highlight or animation).
  - [MUST] Screen shake and flash intensity options; no forced camera take-over longer than a few seconds without skip.
  - [SHOULD] UI transitions 100 to 300 ms with ease-out; none above 500 ms; instant option or reduced-motion setting.
  - [SHOULD] Region-specific camera framing (wider underwater and in large caverns, tighter indoors).
  - [SHOULD] Staged sea-level drop: pull-back, audio change, visible aftermath (wet surfaces, stranded things, new paths lit).
  - [SHOULD] Ambient life: fish schools reacting to the player, plants swaying, particles in water, day/night and weather shifts.
  - [SHOULD] Short fades on scene changes; loading longer than about one second shows an indicator.
  - [NICE] Corner correction on ledges, landing dust/bubbles, squash-and-stretch on the character, idle animations.

### Gaps
- No source with tuned values for 2D swimming feel (acceleration, drag, turn rate) was found.
- No source on fade/loading-screen timing conventions in games was found; the one-second threshold is general usability practice, unsourced here.
- Steve Swink's "Game Feel" and the "Juice it or lose it" talk were identified but not read in this pass.

---

## 7. Audio polish

### Takeaway
Published loudness targets exist and are simple to adopt: about -24 LUFS integrated for living-room play, about -18 to -16 LUFS for handheld, true peak at or below -1 dBTP. For an exploration game the documented craft lessons are silence as a deliberate tool, creatures audible before visible, and variation against repetition.

### Cited Findings
- Sony's ASWG-R001 (v1.10, 2013) targets -24 LKFS (±2) for home platforms and -18 LKFS (±2) for portable ones, with -1 dBTP maximum true peak — [VoxBooster roundup of loudness references, 2026](https://voxbooster.com/blog/game-loudness-lufs-compliance-statistics-2026/) (secondary summary of the Sony document)
- Audiokinetic's mastering guide repeats PlayStation's recommendations as of February 2024: measure over at least 30 minutes, -24 LUFS (±2) on console, -18 LUFS (±2) on mobile/portable, -1 dBTP peak, loudness range at most 20 LU — [Audiokinetic blog, Mastering a game with Wwise, part 1](https://audiokinetic.com/ko/blog/mastering-a-game-with-wwise-part1)
- The Game Audio Network Guild's reference sheet (2015) uses -24 LUFS for console titles and -16 LUFS for mobile and handheld — [GANG IESD mix reference levels v03.02](https://www.audiogang.org/wp-content/uploads/2015/04/IESD-Mix-Ref-Levels-v03.02.pdf)
- A 2012 measurement of 52 games found an average near -17.8 LUFS, louder than films and TV at about -23 — [VoxBooster roundup](https://voxbooster.com/blog/game-loudness-lufs-compliance-statistics-2026/)
- Silence: the composer of Subnautica: Below Zero chose to write a large body of music over building a procedural system, says exploration games gain from long stretches with no music, and first planned to leave the surface entirely without music so that its return underwater would reassure — [SPIN interview with Ben Prunty, 2021](https://www.spinmagazine.com/2021/05/ben-prunty-subnautica-below-zero/)
- Praise for Subnautica's sound: GamesRadar credits the sound design with playing on the player's paranoia through distant roars; Game Informer highlights positional audio that warns of predators — [GamesRadar review](https://gamesradar.com/subnautica-review); [Game Informer review, 2018](https://gameinformer.com/games/subnautica/b/pc/archive/2018/02/06/subnautica-game-informer-review)
- Player sentiment on that soundtrack is not uniform: one Steam thread calls it outstanding while another poster turned the music almost off after long play — [Steam discussion, 2026](https://steamcommunity.com/app/1962700/discussions/0/599644333221646301)
- Repetition: a AAA sound designer's method was to count which sounds play most (footsteps, doors), then vary those first, since repeated identical sounds cause listening fatigue; some sounds should stay recognisable on purpose — [A Sound Effect, game audio immersion, 2018](https://www.asoundeffect.com/game-audio-immersion/)
- Pitch shifting each play of a frequent effect is the cheap fix, driven by a single multiplier around 1.0 — [Game Developer, The Power of Pitch Shifting, 2017](https://gamedeveloper.com/audio/the-power-of-pitch-shifting)
- A common code example randomises pitch between 0.9 and 1.1 and picks from several clips — [Unity forum example](https://discussions.unity.com/t/randomising-audio-clips-for-variation/415957) (forum code, illustrative)
- Volume categories expected by Valve's label: music, effects, ambience and speech, each mutable; the stereo label expects left/right placement of positioned sounds and suggests a visual direction cue for critical ones — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- Accessibility basics: separate volume controls for effects, speech and music, and no essential information by sound alone — [GAG basic](https://gameaccessibilityguidelines.com/basic/)
- Sound as navigation: Hollow Knight's map seller is located by his humming before he comes into view — [game-mechanics notes on Hollow Knight](https://saschb2b.github.io/game-mechanics/games/hollow-knight/map-and-discovery) (unsigned analysis page)

### Inferences
- Deck play is handheld; a single master at about -18 to -20 LUFS integrated with -1 dBTP peak is a workable compromise between the home and portable targets. Measuring a 30-minute capture with a free loudness meter is enough for a small team.
- Depth is the natural driver for layered music and ambience in this game: surface (wind, gulls, open mix), shallow (filtered, warm), deep (sparse, low, long silences). Layering stems by depth with slow crossfades is achievable in WebAudio with gain nodes; the composer's remark above shows that a non-adaptive but well-scheduled soundtrack is also an accepted route.
- Voice over gameplay needs ducking of music and ambience by a few dB while a radio line plays, and a radio-filter on the voice to sit apart from the world.
- Checklist (researcher's rating):
  - [MUST] Consistent loudness across music, effects, voice; master measured (target about -18 to -24 LUFS integrated, peak at or below -1 dBTP); no clipping when many sounds overlap.
  - [MUST] Separate buses and sliders: master, music, effects, ambience, voice.
  - [MUST] Ducking under voice; one voice line at a time.
  - [MUST] Frequent sounds (steps, swim strokes, pickups, tool hits, UI clicks) have several variants and/or pitch variation.
  - [MUST] Underwater audio treatment (low-pass, different ambience) and a clear surface/underwater switch.
  - [MUST] Audio resumes correctly after focus loss, device change and suspend; no stuck loops.
  - [SHOULD] Ambience beds per region and depth; music with deliberate pauses; a musical sting for discoveries and for the sea-level drop.
  - [SHOULD] Threat cues audible before the threat is visible, paired with a visual cue.
  - [SHOULD] UI sound hierarchy: quiet hover, clearer confirm, distinct back/error, special sound for rare events.
  - [SHOULD] Mono option; visual indicator for sounds that carry gameplay information.
  - [NICE] Dynamic range preset ("night mode"), per-region reverb, music player in the base.

### Gaps
- No source was found comparing perceived quality of procedurally synthesised (WebAudio oscillator) effects against recorded assets. Experience suggests recorded or professionally designed samples are expected for a paid release, but this remains unsourced.
- No audio-specific sources for Dredge, Dave the Diver, Hollow Knight (beyond the humming cue) or FAR: Lone Sails were retrieved.
- The Sony document was not read directly; its figures come from two secondary sources that agree.
- No published loudness target specific to PC/Steam exists in the material found; the figures are console and mobile guidance.

---

## 8. Save system UX

### Takeaway
Valve's "Save Anytime" label defines the expected behaviour (automatic and manual saves in separate slots). Robustness practice is atomic writes plus rotating backups and a visible, recoverable failure path; in co-op the current reference is host-owned worlds where every player can trigger a save.

### Cited Findings
- "Save Anytime" on Steam means saving at any point through both automatic and manual saves, allowed everywhere except during loading or where it would break the game, with autosaves never overwriting manual saves — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)
- Atomic saving: write the new data to a temporary file and rename it over the real save, so a crash mid-write damages only the temporary file; a full disk and unchecked write errors are named as typical corruption causes — [Bugnet, debugging save corruption](https://bugnet.io/blog/how-to-debug-game-save-corruption-bugs) (vendor blog)
- Backup rotation: copy the previous file to a backup before each overwrite and keep the last three; treat cloud conflict as a normal state with four cases (newer cloud, newer local, corrupt cloud, corrupt local) — [Bugnet, cloud sync conflicts](https://bugnet.io/blog/how-to-debug-save-game-cloud-sync-conflicts) (vendor blog)
- A cross-platform save checklist by an engine programmer advises telling the player when a save is corrupt and letting them delete or overwrite it — [mlarouche gist, save data management](https://gist.github.com/mlarouche/fd31475169ea1439281064f92d90431b)
- Player suggestion from Factorio's forum: validate a fresh save by running it through the load routine, warn on failure and set aside the existing autosaves so that continued play does not overwrite the last good ones — [Factorio forum](https://forums.factorio.com/viewtopic.php?p=548963) (player proposal)
- Valve recommends Steam Cloud for saves so players can move between Deck and PC, asks that device-specific configuration stay out of the cloud, and asks that the first run be tested offline on a fresh account — [Steamworks Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- A consumer guide warns that a mis-clicked cloud conflict prompt between desktop and Deck can roll progress back, and that a corrupted local file can be uploaded as the newest version — [Editorialge save backup guide](https://editorialge.com/?p=306268) (low authority)
- Co-op, Subnautica 2: one player hosts, and any player can save at any time; a single-player save can be converted into a multiplayer session — [GamesBeat preview briefing, 2026](https://gamesbeat.com/subnautica-2-a-deep-dive-into-the-early-access-build-with-dev-leaders-preview-briefing/); [Epic Games Store preview, 2026](https://store.epicgames.com/news/subnautica-2-early-access-preview-deep-sea-discoveries)
- Co-op, Grounded: a "shared world" is a synced save that any player who has joined can host later, which removes dependence on the original host — [GameSpot on Grounded's shared worlds](https://gamespot.com/articles/multiplayer-co-op-saves-get-a-brilliant-reimagining-with-groundeds-shared-worlds-system/1100-6508797/)
- Co-op, Core Keeper: moving a hosted world to another PC required a community guide and manual file copying, with characters stored separately from worlds — [Steam guide thread, 2024](https://steamcommunity.com/app/1621690/discussions/0/4754200750489016394)
- Co-op, Valheim: the map belongs to the character, the world to the host or server — [Valheim hosting guide](https://help.freakhosting.com/games/valheim/using-the-cartography-table-map-sharing)

### Inferences
- In Electron, saves belong in real files under the user-data directory written through the main process (temp file, fsync, rename), not in browser storage; that also lets Steam Cloud (Auto-Cloud) pick them up by path. This follows from the atomic-write advice; no Electron-specific source was read.
- A save-format version number and a migration step are needed from the first public build onward, since demo and release saves will otherwise break; a broken old save is a typical refund trigger. (Inference; no source captured.)
- For a story game with a host-owned world, the guest's fear is losing progress when the host is absent. Options seen in the sources: let any player save, let the single-player save become a co-op session, or make the world save portable (Grounded). Per-player character/inventory files travelling with the guest are the Valheim/Core Keeper model.
- Checklist (researcher's rating):
  - [MUST] Autosave at safe points plus manual save; separate autosave slots (rotating, at least three) from manual slots.
  - [MUST] Visible autosave indicator; "last saved x minutes ago" in pause and quit dialogs; save on quit.
  - [MUST] Atomic write, checksum or parse check on load, automatic fallback to the newest valid backup with a clear message.
  - [MUST] Several profiles/slots with thumbnail, play time, location, date; delete with confirmation.
  - [MUST] Save version field and migration; old saves load after patches.
  - [MUST] Steam Cloud for saves, settings kept local; conflict tested between two machines.
  - [SHOULD] Co-op: any player can trigger a save; guest keeps own character progress; host migration or exportable world.
  - [SHOULD] "Open save folder" button and automatic backup copy before each game update's first load.
  - [NICE] Hardcore/permadeath mode as a separate slot type; manual export/import of a save.

### Gaps
- No well-documented criticism case (named game, press coverage) of lost saves in an indie launch was captured in this pass.
- No Valve source on Auto-Cloud configuration details was read (publishing logistics were out of scope).
- Ironman/permadeath UX conventions were not researched.

---

## 9. Co-op interface details

### Takeaway
Subnautica 2 is a current, well-covered case of which co-op interface pieces players miss: it launched in May 2026 without revives and added proximity voice, emotes, better trading and revives in its August 2026 "Buddy System" update. Shared markers and pings are the other recurring request across co-op survival games.

### Cited Findings
- Subnautica 2 supports up to four players in co-op; PC Gamer's launch guide called the co-op features thin and noted that a downed partner could not be revived — [PC Gamer, How Subnautica 2 multiplayer works, 2026](https://www.pcgamer.com/au/games/survival-crafting/subnautica-2-multiplayer/)
- Update 1.2 ("Buddy System", reported 19 Aug 2026) added proximity voice chat with distance-based spatial audio, emotes (also underwater), improved item trading and co-op revives — [Shacknews, 2026](https://www.shacknews.com/article/150401/subnautica-2-buddy-system-update-12-multiplayer); [Worthplaying, 2026-08-19](https://worthplaying.com/article/2026/8/19/news/150760-subnautica-2-early-access-update-expands-co-op-with-new-voice-chat-revive-system-and-more/)
- Revives in that update cover both creature attacks and passing out from lack of food or oxygen; a tracking tag and interface changes for building arrived alongside — [PCGamesN, 2026](https://www.pcgamesn.com/subnautica-2/update-buddy-system)
- At launch the game offered four pre-made characters, with more customisation promised during early access — [Wccftech, 2026](https://wccftech.com/subnautica-2-new-planet-systems-roadmap/)
- Core Keeper supports up to eight players and added dedicated servers shortly after its early-access start; PC Gamer's review lists it as Steam Deck Verified — [PC Gamer, dedicated servers](https://pcgamer.com/core-keeper-gets-dedicated-servers-teases-first-big-content-update); [PC Gamer review](https://pcgamer.com/games/survival-crafting/core-keeper-review)
- Valheim: maps are per player and merged at a table; mods that add shared pins, real-time shared exploration and named pings with distance are widely used — [Valheim hosting guide](https://help.freakhosting.com/games/valheim/using-the-cartography-table-map-sharing); [Thunderstore, PingMark](https://thunderstore.io/c/valheim/p/JoksterCube/PingMark/)
- Player wish list for shared markers (pings for all, named markers, per-player colour, host can clear) — [SnowRunner ideas board](https://community.focus-entmt.com/focus-entertainment/snowrunner/ideas/15672-shared-map-markers-for-co-op-multiplayer)
- If text or voice chat is built in, Valve has labels for chat text-to-speech and speech-to-text; canned responses should be narrated too — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features)

### Inferences
- With Steam friends and the Steam overlay available, built-in voice chat is optional for a two-player game; a ping key and a small emote/quick-message wheel cover most coordination and avoid chat moderation and accessibility obligations. This is a scope judgement.
- "Bundle left behind on air loss" (the developer's decided death rule) needs a co-op answer in the interface: marker on the bundle for both players, and a revive window before the bundle rule applies.
- Checklist (researcher's rating):
  - [MUST] Join flow through Steam invite/join-game and an in-game friends list or code; clear states (connecting, version mismatch, host left) with a way back to the menu.
  - [MUST] Name tag and distinct colour/appearance per player; partner shown on map and compass; off-screen indicator.
  - [MUST] Revive or rescue prompt with timer and direction to the downed partner.
  - [MUST] Pause behaviour defined and communicated: menus do not pause the world in co-op; safe "AFK" at base.
  - [MUST] Clean handling of disconnect: guest keeps progress, host can continue alone, rejoin restores state.
  - [SHOULD] Ping key and shared pins; small emote or quick-message wheel.
  - [SHOULD] Direct trade or drop-for-partner with pickup protection; "in use by <name>" on containers and stations, or true simultaneous access.
  - [SHOULD] Story sync rules visible: who triggered a dialogue, both hear radio lines, cutscene skip needs both or shows a vote.
  - [SHOULD] Per-player settings stay local (subtitles, volume, key binds).
  - [NICE] Proximity voice, text chat with TTS/STT, spectate while downed, shared photo/log of discoveries.

### Gaps
- No sources were retrieved for Terraria's or Abiotic Factor's co-op interface, for container-in-use indicators, or for pause conventions in co-op; those items are practice-based.
- Core Keeper's and Valheim's ping/emote features were not confirmed from primary sources (mods and hosting guides only).

---

## 10. Controller and Steam Deck interface, with a DOM/CSS UI in Electron

### Takeaway
Deck Verified hinges on five interface points: full controller access by default, correct glyphs with no keyboard icons while a pad is active, automatic on-screen keyboard for text fields, legible text at 1280x800, and no launcher friction. For a DOM interface the proven route is the Gamepad API plus a spatial-navigation layer with focus groups and a layer stack; an open-source library exists.

### Cited Findings
- Valve's checklist (shared by Deck and Steam Machine): default controller configuration reaches all content without the player enabling anything; glyphs match the active device (Deck, Steam Controller or Xbox) and keyboard/mouse icons never show while they are inactive; text entry opens the Steamworks on-screen keyboard or uses a built-in controller text entry in the player's language; default settings reach a playable frame rate (30 fps, at 800p on Deck and 1080p on Steam Machine); no unsupported-hardware warnings; any launcher is fully pad-navigable — [Steamworks compat, stored copy 2026-10-27](https://partner.steamgames.com/doc/steamhardware/compat)
- Badge logic: passing everything gives Verified; most single failures give Playable (examples: having to open the keyboard by hand, picking a community layout, touching the screen for a launcher); a Deck Verified result carries over to Steam Machine — [Steamworks compat](https://partner.steamgames.com/doc/steamhardware/compat)
- Valve names two keyboard calls, ShowFloatingGamepadTextInput (sends key presses) and ShowGamepadTextInput (callback-based), and asks that mouse and stick input work simultaneously without prompts flickering between icon sets — [Steamworks Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- Steam Input's gamepad-emulation guide lets a game query the controller type to show device-specific glyphs; Valve reports about a quarter of controller sessions in 2020 used Steam Input, and nearly half of PlayStation-controller sessions — [Steamworks, Steam Input gamepad emulation best practices](https://partner.steamgames.com/doc/features/steam_controller/steam_input_gamepad_emulation_bestpractices)
- Electron case study (launcher made Deck-compatible, updated Oct 2024): input read through navigator.getGamepads() with an Xbox-One-style mapping; only actionable elements focusable; a footer shows the available buttons for the focused element; naive nearest-element navigation picked wrong targets, so the team moved to focus groups that remember their last focused child and a layer stack where only the top layer (modal, dropdown) is navigable and B pops a layer; SteamOS can be simulated with an environment variable, final tests on the device — [Brainhub, Making Electron apps Steam Deck compatible](https://brainhub.eu/library/making-electron-apps-steam-deck-compatible)
- Norigin Spatial Navigation is an MIT-licensed TypeScript library for directional focus (arrow keys, remotes, gamepads) with a framework-agnostic core package and React bindings, used on browser-based TV apps — [GitHub, Norigin Spatial Navigation](https://github.com/NoriginMedia/norigin-spatial-navigation); [Norigin developer portal](https://devportal.noriginmedia.com/docs/Norigin-Spatial-Navigation/)
- A W3C draft (CSS Spatial Navigation Level 1, 2019) specifies arrow-key focus movement for the web; it is a working draft, not a shipped browser default — [W3C working draft](https://www.w3.org/TR/2019/WD-css-nav-1-20191126/)
- Game-UI middleware built on HTML ships its own JavaScript spatial-navigation module with navigable areas and gamepad support, showing the pattern is standard for HTML game interfaces — [Coherent Gameface interaction manager docs](https://app.unpkg.com/coherent-gameface-interaction-manager@3.0.1/files/docs/features/spatial-navigation.mdx)
- Tiny Glade's controller update used two Steam Input action sets (gameplay and menu) and switched tutorial hints to controller glyphs on the way to seeking Verified — [GamingOnLinux, Feb 2025](https://www.gamingonlinux.com/2025/02/the-beautiful-diorama-builder-tiny-glade-adds-controller-support/page=1/)
- Electron under Steam's game mode: a 2022 report says an Electron app added to Steam on SteamOS only started with the no-sandbox switch — [Steam discussion, 2022](https://steamcommunity.com/app/1675200/discussions/1/4826187053916237100) (old; needs re-testing on current SteamOS)
- Text size is the common stumbling block in Deck reviews according to GamingOnLinux's January 2026 commentary; Valve stated Steam Machine verification would have fewer constraints — [GamingOnLinux, Jan 2026](https://gamingonlinux.com/2026/01/steam-machine-verification-will-have-fewer-constraints-than-steam-deck-but-text-sizing-worries-me)
- Glyph text counts as text: XAG 101 applies the text minimum to the letter inside a button icon — [XAG 101](https://learn.microsoft.com/xbox/accessibility/xbox-accessibility-guidelines/101)

### Inferences
- For Tiefstand the practical plan is: one input layer that normalises keyboard, mouse and Gamepad API into actions; a "last used device" state that swaps all prompts (with a short debounce so prompts do not flicker); DOM focus driven by a spatial-navigation core with explicit groups (hotbar, inventory grid, side panel) and a modal stack; a visible focus ring; A/B (confirm/back) and shoulder buttons for tabs.
- Cursor emulation (moving a pointer with the stick) is the pitfall: it passes "controller works" in a narrow sense but is slow in grids and usually reads as Playable-level quality. Grid UIs need true focus navigation; a free cursor is acceptable only for map panning or placement.
- Text fields (character name, save name, world code) need either the Steam on-screen keyboard call from the Electron main process through a Steamworks binding, or defaults that avoid typing (generated names, pick lists).
- Checklist (researcher's rating; Deck is "desirable", so MUST here means "required for Verified"):
  - [MUST] Every screen operable by pad alone, including first launch, settings, rebinding, save slots and co-op join.
  - [MUST] Glyphs follow the active device; no keyboard icons while a pad is active; prompts update live in tutorials and tooltips.
  - [MUST] On-screen keyboard opens by itself for each text field, or no text entry is required.
  - [MUST] 1280x800 layout verified: no clipped panels, minimum glyph height 9 px (target 12 px).
  - [MUST] Stable 30 fps or better on Deck at default settings; default settings chosen automatically.
  - [SHOULD] Focus memory per panel, wrap-around rules, hold-to-repeat on D-pad, analogue stick navigation with dead zone.
  - [SHOULD] Radial or quick-select menu for tools on pad; shoulder buttons cycle hotbar and tabs.
  - [SHOULD] Pause on controller disconnect; reconnect prompt.
  - [SHOULD] Manual glyph override (Xbox/PlayStation/Switch/Deck) in settings; Steam Input API glyphs if a Steamworks binding is used.
  - [NICE] Gyro or trackpad pointer support for the map, haptics with an intensity slider.

### Gaps
- No verified example of a shipped web-technology (Electron/NW.js/Phaser) game with a published account of its Deck controller work was found; the Electron case study is a launcher. Recollections that some well-known indie games began on web technology were not checked and are left out.
- Which Steamworks binding for Node/Electron exposes the on-screen keyboard and glyph calls was not researched.
- Valve's page carries no date; requirements were read from a stored copy of 27 Oct 2026.

---

## 11. Performance and technical polish

### Takeaway
Launch-week reviews punish first-run crashes, stutter and lost progress, and re-reviews rarely happen. For this stack, Phaser has restored a lost WebGL context automatically since 3.80, but the game must pause and rebuild its own resources on the right events.

### Cited Findings
- Phaser 3.80 added restoration of textures and other WebGL data after a context loss, so games should in most cases recover once the browser restores the context — [Phaser 3.80 changelog, WebGL context restore](https://cdn.jsdelivr.net/npm/phaser@4.1.0/changelog/v3/3.80/WebGLContextRestore.md)
- Phaser emits a lose event (a good moment to pause) and a restore event; custom resources should be rebuilt only after the restore event — [Phaser docs, LOSE_WEBGL](https://newdocs.phaser.io/docs/3.85.2/Phaser.Renderer.Events.LOSE_WEBGL); [Phaser docs, RESTORE_WEBGL](https://newdocs.phaser.io/docs/3.85.2/Phaser.Renderer.Events.RESTORE_WEBGL)
- The changelog shows how to test this by forcing a loss and restore through the WEBGL_lose_context extension — [Phaser 3.80 changelog](https://cdn.jsdelivr.net/npm/phaser@4.2.0/changelog/v3/3.80/WebGLContextRestore.md)
- Khronos' guidance: listen for the lost and restored events on the canvas and recreate GPU resources; a simulation helper exists for testing — [Khronos WebGL wiki, Handling context lost](https://wikis.khronos.org/webgl/HandlingContextLost)
- An older Electron field report (Electron 1.4.6, 2017) saw context loss roughly once every two weeks on weak GPUs, and a page reload did not bring the context back — [hisasann blog, 2017](https://hisasann.github.io/2017/03/28/webgl-webglcontextlost-event) (old version; indicates the failure mode exists in Electron)
- A QA checklist for indie releases names the slow killers of review scores: frame drops in busy areas, streaming stutter, memory leaks that degrade play after an hour, input bugs such as unrecognised controllers, and audio bugs missed because developers play muted — [Bugnet, QA testing checklist](https://bugnet.io/blog/qa-testing-checklist-for-indie-game-releases) (vendor blog)
- The same vendor's Steam launch list stresses that the developer's machine exceeds the stated minimum, and that first-launch crashes, tutorial logic bugs and bad defaults concentrate in exactly the path every reviewer and refunder takes — [Bugnet, Steam launch QA checklist](https://bugnet.io/blog/steam-launch-qa-checklist) (vendor blog)
- Reviews arrive at launch and are rarely revisited after fixes — [Game Developer, 8 tips for a smooth launch](https://www.gamedeveloper.com/programming/8-tips-for-a-smooth-launch-to-your-indie-game)
- A studio postmortem describes the loop of launch crashes and progress loss leading to bad reviews, low visibility and weeks of recovery — [Wayline, Launch day lies](https://www.wayline.io/blog/launch-day-lies-indie-dev-mistakes)
- A Next Fest postmortem mentions another game that withdrew its demo after day one because of crashes from a rushed build — [Game Developer, Freerunners Next Fest postmortem](https://gamedeveloper.com/business/freerunners-steam-next-fest-postmortem)
- Valve's Deck bar is 30 fps at 800p with default settings, and all single-player content should work offline — [Steamworks compat](https://partner.steamgames.com/doc/steamhardware/compat); [Steamworks Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)

### Inferences
- Browser-engine specifics to test in Electron: the game loop must not depend on requestAnimationFrame alone when the window is hidden or minimised (timers throttle), delta time must be clamped after alt-tab or suspend, and co-op hosts must keep simulating in the background. These are known browser behaviours; no source was read for them in this pass.
- Frame pacing matters more than peak frame rate in a scrolling 2D game: test at 60, 120 and 144 Hz and at 30 fps cap, and make movement and camera frame-rate independent.
- Checklist (researcher's rating):
  - [MUST] No crash and no soft-lock in the first hour on a clean machine and a clean Steam account, online and offline.
  - [MUST] Frame-rate-independent simulation; stable pacing at 60 Hz and above; no hitch on autosave.
  - [MUST] Alt-tab, minimise, resize, monitor change, sleep/resume and Deck suspend all return to a working game with audio.
  - [MUST] WebGL context loss handled: pause, wait for restore, rebuild custom resources; fall back to a "restart renderer" dialog instead of a black screen.
  - [MUST] Global error handler: write a log file, show a readable message with "copy details", autosave if possible.
  - [MUST] Memory stable over a two-hour session (no growth from leaked textures, listeners, audio nodes).
  - [SHOULD] Loading under a few seconds with progress indication; assets preloaded per region to avoid mid-play hitches.
  - [SHOULD] In-game "report a bug" that attaches log, version and save.
  - [SHOULD] Version number on the title screen and in logs; co-op version check.
  - [SHOULD] Minimum-spec test on integrated graphics and on the Deck.
  - [NICE] Performance overlay toggle, safe-mode launch option (reduced effects).

### Gaps
- No quantitative study of launch-week technical complaints in indie Steam reviews was found; the evidence is checklists and postmortems.
- Electron/Chromium background throttling and GPU-process crash behaviour in current versions were not sourced.
- Loading-time expectations in numbers were not found.

---

## 12. Accessibility baseline

### Takeaway
The four most complained-about barriers are remapping, text size, colour reliance and subtitle presentation; covering these plus flash limits and a difficulty/assist option meets most of the basic tier and maps directly onto Steam's labels. Flash limits have concrete thresholds.

### Cited Findings
- Game Accessibility Guidelines name the four most common complaints as remapping, text size, colour-blindness and subtitle presentation — [GAG basic](https://gameaccessibilityguidelines.com/basic/)
- The basic tier, paraphrased by category — [GAG basic](https://gameaccessibilityguidelines.com/basic/):
  - Motor: remappable controls, adjustable sensitivity, simple controls or a simpler alternative, the whole interface reachable with the same input as gameplay, a haptics toggle, a game-speed option.
  - Cognitive: no flicker or repetitive patterns, text prompts at the player's pace, interactive tutorials, plain language, a short path from launch to play, clear formatting and readable default size.
  - Vision: strong contrast between text/UI and background, nothing essential by fixed colour alone, readable size.
  - Hearing: subtitles for important speech, presented clearly; nothing essential by sound alone; separate volume controls.
  - General: settings remembered, accessibility features described in-game and on the store page, a wide choice of difficulty, feedback invited.
- Xbox Accessibility Guidelines stand at version 3.2 (8 June 2023) and are split into 23 topic guidelines; Microsoft calls them best practices, not a compliance list — [XAG overview](https://learn.microsoft.com/en-us/gaming/accessibility/guidelines); [Microsoft Learn training module](https://learn.microsoft.com/en-us/training/modules/games-and-platforms1/05-xbox-accessibility-guidelines)
- Photosensitivity (XAG 118): about 1 in 4,000 people can have a seizure from certain visual patterns, often without knowing beforehand; removing risky content is preferred to warning screens — [XAG 118](https://learn.microsoft.com/de-de/gaming/accessibility/xbox-accessibility-guidelines/118)
- Thresholds in XAG 118: a flash is a luminance change of 10 percent or more with the darker state below 0.8; failure is likely when flashes exceed about three per second and cover about 20 percent or more of the screen; lower-intensity flashing can also fail if sustained; the Harding FPA tool is the referenced tester — [XAG 118](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/118); [XAG 118, thresholds excerpt](https://learn.microsoft.com/en-ie/gaming/accessibility/xbox-accessibility-guidelines/118)
- Red flashes are the most provocative according to the web accessibility guidance summarised by Mozilla — [MDN, seizure disorders](https://developer.mozilla.org/en-US/docs/Web/Accessibility/Guides/Seizure_disorders)
- Hold and timing: Valve's label text prefers a hold over button mashing and discourages timers where reactions are not the point; a Dredge demo player asked for a toggle for held buttons — [Steamworks, Accessibility Features](https://partner.steamgames.com/doc/accessibility_features); [Steam discussion, Dredge demo feedback, 2022](https://steamcommunity.com/app/1562430/discussions/0/3390672107116269294) (player sentiment)
- Dredge's developers describe building an accessible fishing mini-game as a design topic in its own right — [Game Developer, Trawling in the deep](https://www.gamedeveloper.com/design/trawling-in-the-deep-how-black-salt-games-made-spooky-fishing-rpg-i-dredge-i-)
- Recognition effect: Assassin's Creed Origins' subtitle options are cited as having earned the game awards — [80.lv, subtitle rules](https://80.lv/articles/10-golden-rules-on-subtitles-for-games)

### Inferences
- Underwater light effects (caustics, lightning, alarm lights, damage flashes) are the photosensitivity risk in this game. Keeping full-screen flashes under three per second, avoiding saturated red strobing, and offering a "reduce flashing" switch addresses the XAG thresholds without a paid Harding test.
- Because the Steam labels are searchable, each implemented feature should be declared in the wizard and listed on an in-game accessibility page.
- Checklist (researcher's rating):
  - [MUST] Remapping; text size option; no colour-only information; full subtitle options (the four top complaints).
  - [MUST] No effect flashing more than about three times per second over a large screen area; flash-reduction option.
  - [MUST] Screen shake option; settings persist; settings reachable before the intro.
  - [MUST] Hold actions have a toggle alternative; no mandatory rapid mashing.
  - [SHOULD] Difficulty/assist options that can be changed any time (damage taken, air consumption, enemy aggression), described concretely.
  - [SHOULD] Mono audio, visual cue for important sounds, high-contrast outline option for interactables.
  - [SHOULD] Accessibility page in the menu and the same list on the store page; Steam labels filled in.
  - [NICE] Game-speed option, one-handed preset, dyslexia-friendly font option, narrated menus.

### Gaps
- No source on Celeste's Assist Mode and the coverage it earned was retrieved in this pass; the "small team praised for accessibility" point is supported only indirectly.
- The Harding test's own pass/fail rules were not read; thresholds are Microsoft's summary.
- No data linking accessibility features to review scores or sales was found.

---

## 13. Localisation-related UI (brief)

### Takeaway
Short interface strings are where length explodes: IBM's figures expect strings of up to ten characters to double or triple in translation. Writing German first helps, because English will mostly be shorter, but later languages need flexible layouts.

### Cited Findings
- IBM's expansion table, reproduced by W3C, expects 200 to 300 percent expansion for English strings of up to ten characters — [W3C, Text size in translation](https://www.w3.org/International/articles/article-text-size/index.en)
- W3C's example: the English word "views" needs 2.8 times the width in German ("-mal angesehen") and three times in Italian; a compound such as "Input processing features" becomes a single long German word — [W3C, Text size in translation](https://w3.org/International/articles/article-text-size)
- A long German compound that cannot wrap pushed controls out of a fixed-width box in W3C's own slide example — [W3C internationalisation talk slides](https://www.w3.org/2007/Talks/1015-ishida-iuc31/slides/Slide0070.html)
- A localisation tool vendor summarises the same IBM table: under 10 characters up to 100 to 200 percent growth, over 70 characters about 30 percent — [SimpleLocalize text expansion calculator](https://simplelocalize.io/tools/text-expansion-calculator/) (secondary summary)
- Valve requires a custom controller text entry to be in the player's language — [Steamworks compat](https://partner.steamgames.com/doc/steamhardware/compat)

### Inferences
- DOM/CSS helps here: flexible boxes, min-width instead of fixed width, wrapping with hyphenation (CSS hyphens with a lang attribute) for German compounds, and no text baked into images.
- Checklist (researcher's rating):
  - [MUST] All strings in external language files with keys; no concatenated sentences; plural and number formatting through Intl APIs; language attribute set for hyphenation.
  - [MUST] Buttons, tabs and tooltips grow or wrap; tested with the longest German strings and with 30 to 40 percent pseudo-expansion.
  - [SHOULD] Decimal comma/point, date and time formats by locale; key names localised (for example Strg/Ctrl).
  - [SHOULD] Font with full Latin Extended coverage now; fallback font stack prepared for Cyrillic and CJK before those languages are announced.
  - [NICE] In-game language switch without restart; per-language subtitle line breaking.

### Gaps
- Font coverage and line-breaking practice for Chinese, Japanese and Cyrillic were not researched.
- No game-specific localisation QA source was read.

---

## 14. Release readiness and QA checklists

### Takeaway
Small-team practice converges on watched, silent playtests in rounds of about five fresh players, repeated after each fix round, with the first-time experience tested by people who have never seen the game. Published launch checklists put first-run QA, in-game bug reporting and a launch-week on-call plan at the top.

### Cited Findings
- Playtest protocol from Game Developer: watch without talking or interfering and note issues plus play length, deaths and emotional reactions — [Game Developer, How many players should you playtest with](https://gamedeveloper.com/design/how-many-players-should-you-playtest-with-)
- A GDC 2026 talk for ultra-small teams frames testing as a loop (hypothesis, playtest round, synthesis, action) and quotes the design-sprint finding that by the fifth participant one is mostly confirming patterns from the first four — [GDC 2026 slides, Brian Cronin](https://media.gdcvault.com/gdc2026/Slides/Cronin_Brian_PlaytestingProcessForUltraSmallTeams.pdf)
- Budget advice from a games user researcher: watching five people play a five-minute grey-box section can be enough for a round — [Wireframe, How to playtest your game on a budget](https://wireframe.raspberrypi.com/articles/how-to-playtest-your-game-on-a-budget)
- One developer refused all help to testers on the grounds that no one will stand beside a customer — [Game Developer, Reflections on playtesting and Puzzledorf](https://www.gamedeveloper.com/game-platforms/reflections-on-playtesting-and-puzzledorf)
- For first-impression tests, testers must be told not to open the game before recording starts; recorded video of sessions is recommended — [ModDB, Sequence Storm playtesting](https://www.moddb.com/features/get-testers-playing-your-indie-game-now)
- The author can never be a first-time player; mixing testers who know of the game with complete strangers shows both expectation gaps and cold-start problems — [Unity blog, How to playtest your first video game](https://unity.com/blog/how-to-playtest-your-first-video-game)
- A 20-point indie launch checklist leads with a full QA pass on each supported platform including minimum-spec hardware and all input devices, in-game bug reporting, a public "now/next/later" board and an on-call plan for launch week — [Bugnet, indie game launch checklist](https://bugnet.io/game-launch-checklist/) (vendor resource)
- Dredge's reputation for polish is credited by its developers to the producer doubling as tester throughout — [AusGamers interview with Black Salt Games, 2023](https://www.ausgamers.com/features/read/3646015)
- Solo-developer lesson: keep a playable build at all times, because other people find far more bugs than the author — [Game Developer, Hang Line postmortem part 2](https://www.gamedeveloper.com/business/hang-line-postmortem-part-2-ten-lessons-i-learnt-making-my-first-indie-game)
- Remedies for early drop-off from the demo benchmark article: open questions to the community, watched sessions, analytics per demo phase, and checking unusual drop-off points for bugs — [How To Market A Game, 2022](https://howtomarketagame.com/2022/10/26/what-is-a-good-median-play-time-for-a-demo-benchmark/)
- Valve's own test request: first run on a new Steam account without a connection — [Steamworks Deck recommendations](https://partner.steamgames.com/doc/steamdeck/recommendations)
- Launch outcomes are path-dependent: early buyers' reviews and word of mouth shape the following days — [Game Developer, Learning from mistakes: the Moon Hunters launch](https://www.gamedeveloper.com/production/learning-from-mistakes-the-moon-hunters-launch)

### Inferences
- With AI agents writing the code, the human developer is the only source of fresh-eyes observation and has already played the prototype. Recruiting five outside players per round (friends of friends, a Discord, Steam Playtest) and recording their first 30 minutes replaces what a studio's QA would give.
- A written "definition of done" per content piece keeps agents from shipping half-finished features. Suggested fields: playable by keyboard and pad; all texts in language files; voiced lines subtitled; sound for each interaction; saved and restored correctly; works in co-op for host and guest; tested at 1280x800; no console errors; entry in the journal/map where relevant.
- Suggested bug triage classes: blocker (crash, save loss, progression stop: fix before any release), major (visible to most players in the first hours), minor, polish. Release gate: zero blockers, zero known majors in the first two hours.
- Checklist (researcher's rating):
  - [MUST] At least three rounds of about five never-seen-it players watched silently through the first 30 to 60 minutes, with fixes between rounds.
  - [MUST] One full playthrough per release candidate, single-player and co-op, on Windows and on a Deck or SteamOS machine.
  - [MUST] Clean-machine first-run test (no dev tools, new Steam account, offline once).
  - [MUST] Save compatibility test across the last public versions; cloud conflict test.
  - [MUST] Input matrix: keyboard and mouse, Xbox pad, PlayStation pad, Deck controls; rebinding of every action tried once.
  - [MUST] Resolution matrix: 1280x800, 1920x1080, 2560x1440, an ultrawide and 4K with UI scale.
  - [SHOULD] Public demo or Steam Playtest weeks before launch with a feedback form and in-game bug report.
  - [SHOULD] Launch-week plan: daily review reading, hotfix path tested beforehand, known-issues post.
  - [SHOULD] Soak test (game left running and played for several hours) for leaks.
  - [NICE] Automated smoke test that boots, loads a save and walks a scripted path on each build.

### Gaps
- The recommended tester count in the Game Developer article was not captured in the excerpt; the "about five per round" figure rests on the GDC 2026 slides and the Wireframe piece.
- No publisher-issued pre-launch checklist and no postmortem listing specifically what interface or polish items were cut was found.
- Compatibility-testing practice for Electron on Linux/Proton was not sourced.

---

## 15. "Love in the details"

### Takeaway
Press and players repeatedly single out incidental animation and small reactive touches, which are cheap relative to systems work. Sourcing for the specific games named in the brief is thin in this pass, so the list below mixes a few sourced examples with clearly marked suggestions.

### Cited Findings
- Idle animations are treated by a Kotaku critic (and GDC microtalk speaker) as the moments when characters show personality outside player control, with Sonic's foot tapping and Arthur Morgan patting his horse as examples — [Kotaku, The quiet importance of idle animations, 2019](https://kotaku.com/1834565022)
- PC Gamer ran features collecting favourite incidental animations and favourite small details, arguing that such details make a world feel as if it exists beyond the player — [PC Gamer, best incidental animations](https://pcgamer.com/the-best-incidental-animations-in-games); [PC Gamer, favourite detail Q&A](https://pcgamer.com/whats-your-favorite-detail-from-a-game-you-love)
- Player sentiment, Stardew Valley: forum users list villagers caught in small private routines (the mayor "gardening" in snow, a character hiding in a bin, one dancing while another plays guitar) and the pet's affection message as favourite touches — [Stardew Valley forum](https://forums.stardewvalley.net/goto/post?id=98842)
- Player sentiment: being able to pet an animal is treated as close to mandatory, with Hades held up against a larger game that lacks it — [Tildes discussion](https://tildes.net/~games/17at/what_kind_of_gaming_details_do_you_guys_like_to_see)
- Developer view: Strange Horticulture's team believes many small additions (moving plants, a candle snuffed at day's end, weather outside the window) add up to a depth that helps players attach to a game — [Game Developer, Deep Dive: Strange Horticulture](https://gamedeveloper.com/design/deep-dive-strange-horticulture)
- Hollow Knight: the map seller hums a tune that is heard before he is found, turning a shop into a small discovery each time — [game-mechanics notes on Hollow Knight](https://saschb2b.github.io/game-mechanics/games/hollow-knight/map-and-discovery) (unsigned analysis page)
- Dredge: reviewers' praise for polish is linked by the team to continuous in-house testing — [AusGamers interview, 2023](https://www.ausgamers.com/features/read/3646015)
- Vlambeer's designer closed his game-feel talk by advising developers to fill their games with small details (quoted in section 6) — [Uni Bayreuth lecture slides](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)

### Inferences
- Cheap relative to effect (researcher's estimate, unsourced): idle and wait animations; sit/lean on benches and edges; creatures that react to light, noise and the player's approach; NPCs with small routines and weather-dependent lines; footprints and drips after leaving water; a title screen whose water level and scenery follow the save's progress; a statistics page (deepest dive, distance swum, creatures catalogued); a credits sequence over a slow pan of the drained world; a hidden radio station (already in the prototype per project notes).
- For this game, the strongest "detail" lever is the world remembering lowered water: stranded boats, plants that dry and regrow as land species, NPC remarks about the new shoreline, sounds that change with the tide line. That matches the developer's stated priority on a living, believable world over additional systems.
- Checklist (researcher's rating):
  - [SHOULD] Two or three idle animations per player character and per main NPC; small reactions when the player waits near something.
  - [SHOULD] One friendly creature that can be petted or fed, with a sound and a tiny effect.
  - [SHOULD] NPC routines and remarks that react to time, weather and the current sea level.
  - [SHOULD] Title screen reflecting progress; proper credits; end-of-game statistics.
  - [SHOULD] Flavour interactions without gameplay value (sit, ring a bell, switch a lamp, play a note).
  - [NICE] Photo mode (hide HUD, free camera within limits, filters); secrets with no marker; rare events seen by few players; seasonal greeting on real-world dates.

### Gaps
- No sources were retrieved for the specific details of Celeste, Dave the Diver, Spiritfarer, Terraria, Starbound, Subnautica or A Short Hike, for title screens that change with progress, photo modes, statistics screens or credits sequences. These are widely known features but unsourced here and should be presented as suggestions, or sourced in a follow-up.
- No cost data (hours per feature) exists in the material; "cheap" is an estimate.
