# Combat research for "Tiefstand" (2D side-view survival-craft, dry seabed + underwater, 2+ co-op)

Status: research run on 2026-12-31 (UTC). Web sources only; no playtests. Numbers were read from the linked pages in this session unless marked UNVERIFIED. Classic references carry their year. Secondary "rule of thumb" blogs are labelled as such; Steam/Backloggd/forum posts are labelled as player sentiment. No direct quotes are used; everything is paraphrased.

Reading aid for the report writer: "frames" always means frames at 60 fps (1 frame = 16.7 ms).

---

## 1. Game feel fundamentals with concrete values

### Takeaway
Published values cluster tightly: hit-stop of roughly 2-4 frames for light hits, 4-8 for medium, 6-12 for heavy, reserved longer freezes (12-20 frames) for kills and boss moments; input response under 100 ms; jump forgiveness of about 5-6 frames coyote time and 6-9 frames buffer; post-hit invulnerability of roughly 0.67 s (Terraria) and dodge invulnerability of roughly 0.43 s (Dark Souls 3 medium roll). None of this needs damage numbers; it is all timing, motion and sound.

### Cited Findings
Hit-stop / hit pause
- A game-feel reference article gives this scale: light/fast hits 2-4 frames, standard hits 5-8, heavy/charged hits and parries 8-12, boss slams and finishing blows 12-20, and says anything beyond 20 frames reads as a bug (secondary rule-of-thumb source, undated) — [gamejuice: hit stop](https://gamejuice.pages.dev/articles/hit-stop-frame-trick)
- A second rule-of-thumb source gives similar per-weapon numbers: daggers/claws 2-3 frames, swords/bows 4-6, maces/hammers/greatswords 6-10, and claims about 4 frames for Hyper Light Drifter dash contacts (the HLD figure is not confirmed by a primary source) — [freegamesprites: 7 juice tricks](https://freegamesprites.com/es/news/game-feel-2d-combat-juice-tricks)
- Two independent Godot tutorials both default their freeze helper to 0.08 s (about 5 frames) at 5 % time scale — [uhiyama-lab: Godot hitstop](https://uhiyama-lab.com/en/notes/godot/hit-feedback-hitstop/), [dev.to: screen shake and hit-stop](https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh)
- One frame of contact (about 16 ms at 60 fps) is too short for the eye to read what was hit; stretching it over several frames is the purpose of hit-stop — [uhiyama-lab: Godot hitstop](https://uhiyama-lab.com/en/notes/godot/hit-feedback-hitstop/)
- A teaching example uses a 12-frame (0.2 s) freeze only on the killing blow and warns that freezing on every small hit makes a game feel sticky — [Coddy: hit stop lesson](https://coddy.tech/learn/pygame/sound_and_game_feel/hit_stop)
- Implementation advice: freeze only attacker and target (not UI or audio), drive the pause with unscaled time, tune duration per hit strength, restore cleanly — [bugnet: fixing hitstop](https://bugnet.io/blog/how-to-fix-hitstop-or-freeze-frame-feeling-off)
- Test advice: compare a 50 ms hold against no hold at two display refresh rates, confirm buffered inputs survive the pause and one collision triggers the pause only once — [seeles.ai glossary: hit stop](https://www.seeles.ai/game-glossary/hit-stop-freeze-frame)
- Players notice missing hit-stop: PC Gamer reported the community reaction when the Monster Hunter Wilds beta shipped with visibly less hit-stop than earlier entries — [PC Gamer: MH Wilds hitstop](https://www.pcgamer.com/games/rpg/capcom-if-youre-listening-monster-hunter-wilds-needs-its-hitstop-back)
- Smash Bros. multiplies hitlag by 1.5 for electric attacks, i.e. hit-stop length is used as a per-damage-type signal — [SmashWiki: Hitlag](https://ssbwiki.com/Hitlag)

Screen shake, knockback, flash, permanence (Vlambeer, 2013)
- Jan Willem Nijman's talk "The Art of Screenshake" (Control Conference, Amsterdam, November 2013) takes a dull side-scrolling shooter and applies 30 small tweaks — [Game Developer: Vlambeer talk](https://gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games)
- The tweak list, as reconstructed step by step by a developer: animation and sound, lower time-to-kill, higher rate of fire, bigger bullets, muzzle flash, faster bullets, reduced accuracy, impact effects, hit reactions, enemy knockback, permanence (corpses/debris), camera lerp, screen shake, player knockback, hit pause, weapon recoil, bigger explosions — [DK Liao: Art of Screenshake recreation](https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects); the same list appears in a University of Bayreuth lecture deck — [Uni Bayreuth: Game Feel slides](https://medienwissenschaft.uni-bayreuth.de/wp-content/uploads/GxD-10-Game-Feel.pdf)
- Nuclear Throne concrete values (from a Rock Paper Shotgun interview, summarised second-hand): a shot kicks the camera 6 pixels relative to the aim direction and adds 4 to a shake value that decays quickly; the value is the maximum pixel offset in any direction — [infovore: Making game feel](https://infovore.org/tag/feel/)
- Squaring a 0-1 "trauma" value before applying shake makes light hits barely move the camera and big hits kick hard — [dev.to: screen shake and hit-stop](https://dev.to/saltmire/godot-4-screen-shake-and-hit-stop-in-one-script-11eh)
- Counterpoint from developers who tried the interactive version of the talk: several of the tricks become distracting when stacked, and one team was criticised for too much shake (forum sentiment) — [Make Games SA thread](https://makegamessa.com/discussion/comment/16542)

Input response, coyote time, buffering, forgiveness
- Input-to-response under 100 ms feels tight, above 100 ms is noticeable, around 200 ms feels sluggish (Mick West, cited); Hollow Knight, Monster Hunter Rise and Halo Infinite are reported under 100 ms; the author measured Dark Souls 3 at about 60-100 ms — [Game Developer: Anatomy of an enemy attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- Celeste's forgiveness list from its designer (2020): coyote time, jump buffering, halved gravity at the jump peak, corner correction and more — [Maddy Thorson: Celeste and Forgiveness](https://maddymakesgames.com/articles/celeste_and_forgiveness/)
- Celeste's coyote window is 5 frames; Neon White allows 0.3 s — [WPI game mechanics wiki: Coyote Time](https://dgmiwiki.wpi.edu/mechanic/coyote_time). A third-party reimplementation lists Celeste's grace constant as 0.1 s (6 frames), so the two sources differ by one frame — [Summer Engine skill page](https://www.typingmind.com/skills/summerengine-celeste-momentum-platforming)
- Recommended jump buffer: 100-150 ms, i.e. 6-9 frames (secondary rule-of-thumb source) — [gamejuice: coyote time and input buffering](https://gamejuice.pages.dev/articles/coyote-time-input-buffering)
- Dead Cells (GDC 2019, "Dead Cells: What the F*n!?", Sébastien Bénard, 34 min): the game hides roughly 30-40 small assists; named examples are a late jump after leaving a ledge and an automatic ledge pull-up when a jump falls just short — [80.lv: Dead Cells hidden tricks](https://80.lv/articles/dead-cells-hidden-tricks-that-make-the-game-feel-fair), [Game Developer: GDC talk video](https://gamedeveloper.com/design/video-how-cheating-and-making-player-life-easier-helped-i-dead-cells-i-shine)

Invulnerability frames
- Terraria: 0.67 s of invulnerability after any hit, 0.33 s if the hit did 1 damage, 1.33 s with the Cross Necklace accessory, 0.13 s in PvP — [Terraria wiki: Invincibility frame](https://terraria.wiki.gg/wiki/Invulnerability_frames)
- Dark Souls 3 medium roll: invulnerable from frame 1 for 433 ms — [Game Developer: Anatomy of an enemy attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- Hollow Knight: a successful nail parry grants 0.25 s of invulnerability; only attacks with a white trail can be parried — [Hollow Knight wiki: Combat](https://hollowknight.wiki/w/Combat_(Hollow_Knight))

### Inferences
- Starting values the team can test against (60 fps): boat hook light hit 3 frames hit-stop, hammer 7-8 frames, charged hammer / weak-point hit 10-12 frames, boss phase break or kill 12-18 frames; never above 20. Under water, keep the same hit-stop but lengthen knockback travel time instead, because drag already slows everything.
- Post-hit invulnerability target 0.6-0.8 s on land; under water consider the upper end (0.8-1.0 s) because the player cannot leave the hitbox as quickly.
- A dodge (dash on land, burst-swim under water) with roughly 0.3-0.45 s of invulnerability starting on frame 1 is in line with the references.
- Coyote time 5-6 frames, jump buffer 6-9 frames, attack buffer of similar size; input latency budget under 100 ms. Because Tiefstand runs in a browser (fact project decision, measure real input latency there: browser frame pacing and vsync can eat a large share of the 100 ms budget.
- Shake should be an additive, decaying, capped value (Nuclear Throne model) with a user slider down to 0 (see question 9).
- In 2-4 player co-op, global time-scale freezes hit every player. Freeze only attacker and target, or shorten hit-stop for hits landed by other players.

### Gaps
- Hollow Knight's own post-hit invulnerability time and nail hit-stop were not found on the wiki page fetched; a commonly repeated figure of about 1.3 s is UNVERIFIED and must not be quoted as fact.
- Dead Cells' roll invulnerability length and attack-cancel windows were not found in an accessible primary source (the GDC talk itself is video-only and was not transcribed here).
- "Juice it or lose it" (Jonasson and Purho, 2012) and Game Maker's Toolkit episodes are referenced by the sources above but were not opened; no numbers are taken from them.
- No primary source was found for sound layering (number of layers, pitch variation percentages). Only general advice exists in the sources read.

---

## 2. Readable hits WITHOUT damage numbers

### Takeaway
Omitting numbers and bars is a respected, deliberate choice (Hollow Knight, Monster Hunter, ARC Raiders), but only works if the enemy itself shows its state: hit reactions, stagger, visible damage stages, sound. The one recurring complaint is long boss fights with no progress signal at all.

### Cited Findings
- ARC Raiders had health bars, damage numbers and hit indicators in its earlier PvE-only build and removed them; the studio relies on smoke, sparks, flames through cracked plating and breaking armour to show state — [GamesRadar: ARC Raiders health bars interview](https://www.gamesradar.com/games/battle-royale/arc-raiders-studio-founder-is-an-enemy-health-bar-hater-saying-they-turn-games-into-an-excel-sheet-and-immersion-is-better-than-answers-served-on-a-silver-platter), [GamingBolt summary](https://gamingbolt.com/?p=631203)
- Neither Hollow Knight nor Silksong shows boss health bars; a Destructoid writer calls this a missed motivational aid and proposes in-world alternatives such as armour breaking, bruising or bleeding — [Destructoid: Silksong boss health bars](https://www.destructoid.com/hollow-knight-silksong-is-great-but-theres-one-issue-dating-back-to-the-original-they-really-should-have-addressed/)
- Hollow Knight counts stagger by number of hits, not damage; a stagger incapacitates the boss for a couple of seconds and is the player's heal or big-attack window — [Hollow Knight wiki: Combat](https://hollowknight.wiki/w/Combat_(Hollow_Knight))
- Monster Hunter works without a health bar because players learn to judge a monster's condition; Skull and Bones is given as the negative case where the enemy ship barely changes visually until the bar is empty (opinion piece, 2024) — [Galaxus: Games don't need health bars](https://www.galaxus.de/en/page/games-dont-need-health-bars-32559)
- Kotaku's feedback essay (2016): an enemy that limps, gasps or stumbles communicates progress better than a shrinking bar — [Kotaku: Your shooter deserves better feedback](https://kotaku.com/your-shooter-deserves-better-feedback-1786202370)
- The counter-argument from Witchfire's creative director (2020): instant hit animations as the only indicator work mainly for low-health enemies, because fast weapons would otherwise stun-lock everything; his solution is numbers and bars on by default with a HUD option to switch them off — [The Astronauts: Damage numbers and health bars, why](https://www.theastronauts.com/2020/02/damage-numbers-and-health-bars-why/)
- One Dave the Diver review wished the weapons had more audible impact — [Softpedia: Dave the Diver review](https://www.softpedia.com/reviews/games/pc/dave-the-diver-review-537345.shtml)
- Player sentiment (itch.io comments on small games): some enjoy counting hits without bars; others ask why an earlier visual damage state (enemies turning "hollow") was removed — [itch.io comment](https://itch.io/post/13811922), [itch.io comment](https://itch.io/post/13509632)

### Inferences
- Tiefstand's "no damage numbers" rule is defensible, but it shifts the workload to art and audio. Minimum per enemy: a hurt flash, a flinch or knockback, and at least two visible damage stages (for example cracked shell, torn fin, leaking ink, slower movement) for anything that takes more than about 4 hits.
- Weakness hits must look and sound different from normal hits (distinct colour flash, longer hit-stop, distinct pitch), otherwise the deterministic weakness bonus is invisible. Smash's longer hitlag for electric hits is a precedent for encoding hit type in freeze length.
- Bosses need a phase or progress signal that is not a number: armour plates breaking, changed silhouette, music layer change. A bar is optional; a state signal is not.
- A stagger system counted in hits (Hollow Knight) fits a no-numbers game well: the player can count hits, not hit points.
- An optional "show enemy health" accessibility toggle (off by default) follows the Witchfire logic without breaking the design intent.

### Gaps
- Whether Dead Cells offers a toggle for damage numbers, and whether Subnautica or Dave the Diver display any, was not verified in this session.
- No quantitative player research on bars versus no bars was found; all evidence is opinion and design commentary.

---

## 3. Telegraphing and fairness

### Takeaway
The best-sourced benchmark is Dark Souls 3: signal plus attack never shorter than about 340 ms, against a human perceive-think-act chain of roughly 240 ms. Fairness comes from readable silhouettes, sound cues and a punish window after the attack; the common complaint in modern action games is delayed swings whose actual strike is too fast to react to.

### Cited Findings
- Model Human Processor values (Card, Moran, Newell, 1986, as cited): perceiving about 100 ms (50-200), thinking about 70 ms (30-100), acting about 70 ms (25-170) — [Game Developer: Anatomy of an enemy attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- In Dark Souls 3 the attack signal plus attack lasts at least 340 ms and longer for new moves; the active hitbox is only 2-4 frames; the end pose holds at least 240 ms when used as bait and at least 170 ms before the return; the return (punish window) is generally the longest phase — [same article](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- The same analysis notes that hitboxes are often several times the weapon size (clarity suffers, missed-hit frustration drops) and that sound cues teach rhythm — [same article](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- Design framing: every enemy attack poses a question to the player, and a hit only feels fair if the player knew what was being asked; animation wind-up is the most common carrier — [Game Developer: Enemy attacks and telegraphing](https://gamedeveloper.com/design/enemy-attacks-and-telegraphing)
- Difficulty is largely the amount of downtime; waiting time demanded of the player should be proportional to the window of opportunity they get afterwards — [Game Developer: Designing for difficulty readability in ARPGs](https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs)
- Hollow Knight marks parryable attacks with a white trail, a consistent visual language across enemies — [Hollow Knight wiki: Combat](https://hollowknight.wiki/w/Combat_(Hollow_Knight))
- Terraria escalates rather than hides: in Expert mode the Eye of Cthulhu's chain dash becomes more frequent as its health drops — [Terraria wiki: Bosses](https://terraria.wiki.gg/wiki/Bosses)
- Player sentiment (Steam, Elden Ring): complaints focus on long delays followed by a strike too fast to react to, and on attacks that cannot be read on first sight — [Steam discussion](https://steamcommunity.com/app/1245620/discussions/0/3719440044270966891)
- Subnautica 2's developers stated in 2026 that a no-weapons design only works if creature encounters feel fair, readable and engaging, and admitted more work was needed — [Kotaku: Subnautica 2 weapons](https://kotaku.com/subnautica-2-weapons-kill-fish-knife-weapons-updates-changes-unknown-worlds-2000697909)

### Inferences
- Proposed wind-up floors for Tiefstand (inference from the 240 ms reaction chain and the 340 ms Dark Souls floor): easy at least 600 ms, normal at least 450 ms, hard at least 350 ms from first visible cue to active hitbox for melee attacks; never below about 300 ms on any difficulty. Under water add about 30-50 % because the player's escape speed is lower.
- Scale difficulty through wind-up and recovery length and enemy count, not only through health and damage; the readability article supports downtime as the main lever.
- Every attack needs a cue in two channels (silhouette change plus sound) so that it stays readable in murky water and for players with impaired hearing or vision (see question 9).
- Off-screen attackers are a classic unfairness source in side-view games; give ranged and charging enemies an on-screen edge indicator or forbid them from starting an attack while off-screen. This is an inference; the Dead Cells talk is known to cover this topic but was not verified here.

### Gaps
- No sourced per-difficulty wind-up values for Hollow Knight, Dead Cells, Terraria, Core Keeper or Cuphead were found. The floors above are derived, not quoted.
- Cuphead's telegraph design was only found in a low-quality blog and is not used.

---

## 4. Player kit depth for a short game

### Takeaway
Reviewers punish breadth without depth: Starbound shipped many weapons with special abilities and combat was still called its weakest part, and Dave the Diver is criticised for escalating encounters without giving the player a dodge. A short game is better served by few archetypes that each change how the player moves and commits.

### Cited Findings
- PC Gamer's Starbound 1.0 review (2016, score 84): combat is the most frequent activity and the weakest element; weapons have neat special powers (example: a broadsword with a blink-explosion) but outside mission bosses there is little interesting to do with them — [PC Gamer: Starbound review](https://www.pcgamer.com/starbound-review/)
- Starbound community analysis during the nightly builds: most one-handed weapons had no special attack at all, and right-click abilities made two-handers dominate (forum sentiment) — [Starbound forum thread](https://community.playstarbound.com/threads/a-cheerful-examination-looking-at-nightlys-progress.113136/)
- A newspaper review of Starbound 1.0 names the lacklustre combat as its single complaint — [The Star (Malaysia) via PressReader](https://www.pressreader.com/malaysia/the-star-malaysia-star2/20160829/281621009762099)
- Dave the Diver, player review: later encounters get harder while the tool set does not grow, and the game has no dodge until the final boss introduces one for that fight only (player sentiment) — [Backloggd review](https://www.backloggd.com/u/isaiaheverin/review/894053)
- Dave the Diver, press: aggressive fish are hard to fend off and some bosses are fiddly because of limited aiming angles — [Push Square review](https://pushsquare.com/reviews/ps5/dave-the-diver); moving during combat can be difficult, though each boss feels different — [Twinfinite review](https://twinfinite.net/reviews/dave-the-diver-review/)
- Dave the Diver's kit: an upgradeable harpoon, harpoon heads with status effects found in caches, and firearms picked up during a dive as fallback — [TheXboxHub review](https://www.thexboxhub.com/dave-the-diver-review/); control scheme is hold attack, aim with the stick, release to fire — [RPGamer review](https://www.rpgamer.com/review/dave-the-diver-review/)
- Hollow Knight's kit: one nail with upgrades, charged Nail Arts, spells, and equippable charms that modify play — [TrueAchievements walkthrough: game basics](https://www.trueachievements.com/game/Hollow-Knight/walkthrough/2)
- Dead Cells shipped about 50 weapons, each intended to change how the player approaches enemies — [Game Developer: 50 weapons in Dead Cells](https://www.gamedeveloper.com/design/designing-each-of-the-50-weapons-in-i-dead-cells-i-to-feel-distinctive); during Early Access the team found players defaulting to long-range weapons, which removed the intended challenge and forced rebalancing — [Game Developer: watching people play Dead Cells](https://gamedeveloper.com/design/how-watching-people-play-i-dead-cells-i-incorrectly-influenced-its-designers)

### Inferences
- For 5-10 hours, 4-6 weapon archetypes with clearly different commitment are enough: fast poke with reach (boat hook), slow heavy with stagger and armour break (hammer), retrievable ranged (harpoon), plus 2-3 gadgets (net, lure/noise maker, light/flare). Depth should come from a charged variant per weapon and from upgrades, not from more base weapons.
- A dodge on both land and water from the first hour is the most clearly evidenced must-have; its absence is the main mechanical criticism of Dave the Diver.
- The Dead Cells lesson applies directly to the harpoon: if ranged is safe and unlimited it becomes the only weapon. A single retrievable harpoon (must be reeled or picked up) limits this without ammo bookkeeping and fits the "no durability" rule.
- Because loot is deterministic and there is no durability, weapon identity has to come from moveset; random stat rolls (the Starbound beta model) are not available as a variety source and, per the sources, did not make that combat good anyway.

### Gaps
- Weapon counts available in the first 5-10 hours of Terraria and Core Keeper were not researched.
- No primary Chucklefish post-mortem on Starbound combat was found.

---

## 5. Underwater combat that feels good

### Takeaway
Underwater combat is the genre's weak spot: Aquaria and Song of the Deep are praised for atmosphere and criticised for floaty, imprecise fighting. Dave the Diver's model (oxygen is the health bar, harpoon first, non-lethal tools pay better, bosses restart instantly) is the best-received template; Subnautica shows that weak or absent weapons create dread but also persistent player pushback.

### Cited Findings
Dave the Diver
- All damage is taken from the oxygen meter; there is no separate health — [TV Tropes: Dave the Diver characters](https://www.tvtropes.org/pmwiki/pmwiki.php/Characters/DaveTheDiver); running out costs nearly everything carried — [NoobFeed guide](https://www.noobfeed.com/articles/dave-the-diver-12-things-to-avoid)
- Failing a boss restarts the fight immediately rather than ending the dive — [Destructoid review](https://www.destructoid.com/review-dave-the-diver/), [RPGamer review](https://www.rpgamer.com/review/dave-the-diver-review/)
- Fish have much more health at night — [NoobFeed guide](https://www.noobfeed.com/articles/dave-the-diver-12-things-to-avoid)
- Softpedia lists the diving and harpoon mechanics among the game's strengths (score 9.5) — [Softpedia review](https://www.softpedia.com/reviews/games/pc/dave-the-diver-review-537345.shtml)
- Criticism: see question 4 (no dodge, limited aim angles, movement during combat).

Subnautica and Subnautica 2
- Director Charlie Cleveland explained in a 2016 Steam post that the absence of guns was his decision, motivated by real-world gun violence, and that the player should not be at the top of the food chain — [MCV: Subnautica dev on guns](https://www.mcvuk.com/subnautica-dev-our-game-is-a-vote-towards-a-world-with-less-guns/), [Kotaku](https://kotaku.com/1768973476)
- Subnautica 2 (early access, 2026) has no lethal weapons and its leviathans cannot be killed; the design lead frames this as a move toward Alien: Isolation-style tension — [inkl / GamesRadar](https://www.inkl.com/news/subnautica-2-tries-to-be-more-like-alien-isolation-than-silent-hill-2-which-is-why-the-leviathans-are-invincible-now)
- That choice drew strong criticism from part of the player base, modders added killable creatures, and the studio answered with distraction and avoidance tools plus balance changes instead of weapons — [Notebookcheck](https://www.notebookcheck.net/Dev-says-go-play-Sons-of-the-Forest-to-Subnautica-2-players-furious-over-no-weapons.1303080.0.html), [GosuGamers](https://www.gosugamers.net/entertainment/news/78454-subnautica-2-dev-doubles-down-on-no-killing-gameplay-tells-fans-to-go-play-sons-of-the-forest), [Kotaku](https://kotaku.com/subnautica-2-weapons-kill-fish-knife-weapons-updates-changes-unknown-worlds-2000697909)

Aquaria (2007) and Song of the Deep (2016)
- Aquaria uses twin-stick style free aiming because movement is possible in every direction; a genre review site rates combat as its hardest aspect to recommend, citing awkward controls and enemy design that conflicts with them — [Metroidvania Review: Aquaria](https://metroidvaniareview.com/aquaria/); another review finds the controls fine for exploration but fiddly in fights — [Pocket Gamer: Aquaria](https://www.pocketgamer.com/aquaria/review/)
- Song of the Deep: GamesRadar calls the combat pointless and easy to avoid — [GamesRadar review](https://gamesradar.com/song-of-the-deep-review); New Game Network describes the submarine controls as unresponsive and lacking platformer precision — [New Game Network review](https://www.newgamenetwork.com/article/1508/song-of-the-deep-review); Game Informer disagrees on combat, saying encounters that force strafing and weapon mastery are where the game works best, while still naming finicky controls its biggest weakness — [Game Informer review](https://gameinformer.com/games/song_of_the_deep/b/pc/archive/2016/07/08/song-of-the-deep-review); the SCMP review describes the result as a floaty shooter — [SCMP review](https://www.scmp.com/culture/arts-entertainment/article/2007260/game-review-song-deep-sinks-under-weight-its)

### Inferences
- The recurring failure is imprecise movement combined with enemies designed as if movement were precise. Under water the player needs: fast acceleration and deceleration (drag on top speed, not on responsiveness), a burst-swim dodge, and enemies with longer telegraphs than on land.
- Underwater combat must not be avoidable-and-pointless (Song of the Deep). Tiefstand's deterministic loot plus weakness/rescue bonus gives every encounter a reason; keep it that way by tying key crafting materials to specific creatures.
- Tiefstand has a structural advantage the references lack: the same enemy can be fought in water (it is strong, the player is slow) or stranded after a sluice opens (it is weak, the player is agile). That makes "drain first" a tactical weapon and gives the rescue-instead-of-kill bonus a natural moment.
- Oxygen as the single underwater resource (Dave the Diver) reduces HUD load and makes every hit a time cost. The already-decided "bundle left behind on running out of air" (fact project decision pairs with this; the Dave the Diver precedent suggests boss arenas should be exempt and restart on the spot.
- 360-degree aim under water is expected (Aquaria, Dave the Diver); the Dave the Diver complaint about limited angles argues for true analogue aim rather than 8 directions.
- Subnautica's lesson for a game that does have weapons: dread survives only if some creatures cannot be beaten with the current kit. Use a few stalker-class creatures that must be evaded or distracted until a late tool or a lowered water level changes the balance.

### Gaps
- Ecco the Dolphin, Depth and Barotrauma were not researched in this session; nothing about them is asserted.
- No source gave numeric movement values (acceleration, drag coefficients, projectile speeds) for any underwater game.
- Harpoon charge and reel timings for Dave the Diver were not found in a reliable source.

---

## 6. Enemy design and variety: how many types

### Takeaway
Named examples give about 5-6 distinct enemy entries per hour of main-path play for a dense hand-crafted action game (Hollow Knight) and far lower densities for sandbox games stretched over many hours. For a 5-10 hour Tiefstand, about 25-40 distinct enemy types across all areas (5-8 per area) is a defensible target; 15-20 hours would need roughly 50-80.

### Cited Findings
- Hollow Knight: the Hunter's Journal has 168 obtainable entries, 164 counted, 146 required for the hunter achievement — [Hollow Knight wiki: Hunter's Journal](https://www.hollowknight.wiki/w/Hunter%27s_Journal_(Hollow_Knight)); main story length on HowLongToBeat is quoted at about 26.5-27 hours, completionist about 60 — [Twinfinite](https://twinfinite.net/?p=922036), [SVG](https://www.svg.com/398724/how-long-does-it-take-to-beat-hollow-knight)
- Terraria (current version): 391 enemies in total, 158 of them pre-Hardmode and 231 Hardmode — [Terraria wiki: Enemies](https://terraria.wiki.gg/wiki/enemies)
- Core Keeper (1.x): 67 enemies in total of which 20 are counted as bosses on the enemies page — [Core Keeper wiki: Enemies](https://core-keeper.fandom.com/wiki/Enemies); the first outer biome lists about 8 enemy entries (cavelings, larvae, cocoon, burrower, boss) — [Core Keeper wiki: Biomes](https://core-keeper.fandom.com/wiki/Biomes)
- Dave the Diver: more than 100 catchable species in the base game — [Pro Game Guides fish list](https://progameguides.com/dave-the-diver/dave-the-diver-fish-list/); a data site lists 337 fish and creature entries including DLC as of mid-2026 — [meowdb: Dave the Diver fish](https://meowdb.com/db/dave-the-diver/fish); main story about 25 hours, main plus extras 34, completionist 51.5 (HowLongToBeat figures) — [Deku Deals listing](https://www.dekudeals.com/items/dave-the-diver?platform=all)
- Dead Cells: 29 biomes in total of which 10 are DLC; main story about 14 hours, main plus sides 32, completionist 92 — [TheGamer](https://www.thegamer.com/dead-cells-how-long-beat/), [IsThereAnyDeal stats](https://isthereanydeal.com/game/dead-cells/stats/)
- Variants as a cheap multiplier: Valheim's star levels add 50 % damage and 100 % health per star and double drops, with visual tells (figures from the community wiki, relayed by a hosting knowledge base) — [gamever: Valheim stars](https://gamever.io/knowledge-base/stars-and-the-hidden-group-penalty-how-valheim-scales-enemies)
- Time-of-day variants: Dave the Diver's night dives feature much tougher fish — [NoobFeed guide](https://www.noobfeed.com/articles/dave-the-diver-12-things-to-avoid)
- Faction behaviour as variety: Core Keeper armour sets make certain enemy factions passive — [Core Keeper wiki: Enemies](https://core-keeper.fandom.com/wiki/Enemies)

### Inferences
- Density arithmetic (my calculation from the figures above): Hollow Knight about 164 entries / 27 h = about 6 per hour including bosses. Core Keeper about 47 non-boss enemies over a much longer sandbox playtime gives well under 2 per hour. Dave the Diver's "enemies" are mostly passive fish, so its count is not comparable.
- Tiefstand sits between the two (hand-crafted like Hollow Knight, sandbox loop like Core Keeper). Target for 5-10 h: 25-40 distinct types; with a wet and a stranded behaviour state per aquatic creature, each type effectively plays as two encounters, which stretches the roster without recolours.
- Per area, cover the standard roles: swarmer, charger, ranged, armoured (needs hammer or weak point), ambusher, one environmental hazard, and from the second area on one stalker that cannot yet be killed.
- Use variants sparingly and visibly (Valheim tells): at most one elite or night variant per base type, with a silhouette or behaviour change, not only a palette swap.

### Gaps
- Terraria's enemy count at its 2011 release, per-biome counts for Terraria and Dead Cells, Dead Cells' total enemy count and Starbound's monster counts were not found.
- Core Keeper's playtime: the only figure found was a seven-entry sample with internally inconsistent values, so it is not used.
- No source was found on how players perceive recolours specifically; respawn rules of the reference games were not researched beyond Core Keeper's note that some creatures spawn once with the area.

---

## 7. Non-lethal options and weakness systems

### Takeaway
Dave the Diver is the closest working model: the same creature yields a tiered reward depending on how it was taken (lethal low, harpoon mid, alive high), with a clear quantity difference and dedicated tools. Killing still pays; skill pays more.

### Cited Findings
- Star ratings: one star for small fish killed outright or hit with knives, bombs, rocks or guns; two stars for harpoon catches (and for large fish that are killed); three stars for fish taken alive with tranquiliser or net — [PlayerAssist: fish star level](https://www.playerassist.com/fish-star-level-matter-dave-diver-answered/)
- Yield: two-star fish give three pieces of meat and three-star fish give five — [same source](https://www.playerassist.com/fish-star-level-matter-dave-diver-answered/)
- Large creatures such as sharks must be tranquilised and then lifted by a salvage drone (unlocked through story progress) or caught in steel net traps to count as three-star — [Prima Games: 3-star sharks](https://primagames.com/gaming/how-to-catch-3-star-sharks-in-dave-the-diver), [TheGamer beginner tips](https://www.thegamer.com/dave-the-diver-beginner-tips-tricks/)
- Small fish can be netted several at a time for three stars — [TheGamer beginner tips](https://www.thegamer.com/dave-the-diver-beginner-tips-tricks/)
- Lethal weapons give less meat outside boss fights, so tranquiliser and net guns are the efficient choice for ingredient runs — [TV Tropes: Dave the Diver](https://tvtropes.org/pmwiki/pmwiki.php/VideoGame/DaveTheDiver)
- Friction point (player sentiment, 2022 Steam thread): players could not work out how to get three-star sharks and assumed it was impossible, i.e. the non-lethal route for big creatures was under-explained — [Steam discussion](https://steamcommunity.com/app/1868140/discussions/0/6118730946098565120)
- Destructoid's review likewise names poorly explained mechanics as its main criticism of the game — [Destructoid review](https://destructoid.com/reviews/review-dave-the-diver)

### Inferences
- Make the base kill reward complete enough to progress, and express the weakness or rescue bonus as extra quantity or an extra item of the same deterministic table (Dave the Diver's 3 versus 5 pieces is a 67 % uplift). That keeps normal kills from feeling punished.
- Rescue must be mechanically different from killing, not just a button prompt: for example carry or push the stranded creature back to water under time pressure while other enemies are active.
- Teach the bonus rule in the first area with one unmissable example and show it in the bestiary (weakness discovered, rescue done). The Dave the Diver shark thread shows what happens when the rule is hidden.
- Without damage numbers, the bonus needs its own feedback moment (distinct sound, loot pop with a marker), otherwise players will not connect cause and effect.

### Gaps
- Monster Hunter part breaks, Metal Gear non-lethal ranking, Undertale's spare system and Pokémon-style capture were named in the brief but not researched in this session; no claims are made about them.

---

## 8. Boss design: count, length, retry, co-op scaling

### Takeaway
Comparable games ship roughly one boss per 1-2.5 hours of main path. For 5-10 hours, 4-6 required bosses plus 2-3 optional ones is in range. Published fight-length guidance centres on 2-6 minutes for story bosses, instant retry is the praised pattern, and co-op health scaling in Terraria is sub-linear per player (x1.35 for two, x2.63 for four).

### Cited Findings
Counts
- Terraria: 33 bosses in total: 8 pre-Hardmode (7 obtainable in any one world), 10 Hardmode, 14 event bosses, 1 special-seed boss — [Terraria wiki: Bosses](https://terraria.wiki.gg/wiki/Bosses)
- Core Keeper: the wiki's boss page counts 18 bosses (20 with seasonal variants) — [Core Keeper wiki: Bosses](https://core-keeper.fandom.com/wiki/Bosses); a May 2026 guide counts 20 named bosses, 22 with seasonal variants, of which 10 are progression bosses — [Shockbyte guide](https://shockbyte.com/ja/blog/how-many-bosses-are-in-core-keeper). The two counts differ, probably by version.
- Core Keeper's 1.0 release added five bosses, a new end-game biome and two combat styles — [Core Keeper wiki: 1.0.0.1](https://core-keeper.fandom.com/wiki/1.0.0.1)
- Hollow Knight: 47 bosses counting variants and free DLC — [Hollow Knight wiki: Bosses](https://hollowknight.wiki/w/Bosses_(Hollow_Knight))
- Dave the Diver: 14 bosses, some story-required and some tied to side quests — [Dot Esports: all bosses](https://dotesports.com/dave-the-diver/news/all-dave-the-diver-bosses-listed)

Structure, summon, environment
- Terraria bosses are mostly summoned with items or triggered by interacting with the environment — [Terraria Fandom: Boss](https://terraria.fandom.com/wiki/boss)
- Core Keeper's Omoroth is summoned by fishing with a special lure at a whirlpool, i.e. the summon uses a side activity — [Shockbyte guide](https://shockbyte.com/pt-br/blog/how-many-bosses-are-in-core-keeper)
- Core Keeper phase thresholds: Glurch enrages at 30 % health; the Hive Mother becomes more dangerous at 60 % — [Scalacube: Core Keeper bosses](https://scalacube.com/blog/core-keeper/how-many-bosses-are-in-core-keeper)
- Titan Souls design rule: a boss should be fairly easy to survive if the player concentrates on surviving and hard to land the kill on — [Game Developer: Titan Souls deep dive](https://gamedeveloper.com/design/game-design-deep-dive-one-hit-kills-in-i-titan-souls-i-)

Length and attempts
- A general design reference gives typical lengths: under 2 minutes for early bosses, 2-6 minutes for main story bosses, 6-15 minutes for multi-phase finals, with fatigue as the risk above that (secondary source) — [Webiano: boss fight](https://webiano.digital/knowledge-base/gaming/game-design/boss-fight/)
- PC Gamer's boss-design feature argues that a boss needing ten, twenty or thirty attempts indicates a balance failure — [PC Gamer: How to make a great boss fight](https://www.pcgamer.com/au/how-to-make-a-great-boss-fight/)
- A 2009 Game Developer blog proposes judging bosses by player deaths with a "three deaths" threshold — [Game Developer: Rule of 3 deaths](https://gamedeveloper.com/design/rule-of-3-deaths-in-a-boss-fight)
- Small-team data points (itch.io developer comments): one team planned 3-5 minute bosses; another saw testers clear the first boss in 3-4 attempts — [itch.io comment](https://itch.io/post/11973481), [itch.io comment](https://itch.io/post/9320996)

Retry flow
- Dave the Diver restarts the player at the start of a boss fight on death, allowing immediate retries — [Destructoid review](https://www.destructoid.com/review-dave-the-diver/)
- Hollow Knight's dream bosses cost no currency on failure — [Hollow Knight wiki: Dream Boss](https://hollowknight.wiki/w/Dream_Boss)

Co-op scaling
- Terraria Expert mode multiplies boss health by a multiplayer factor: 1.00 for one player, 1.35 for two, 1.92 for three, 2.63 for four, 3.44 for five, 4.31 for six, 5.22 for seven, 6.16 for eight; health is fixed when the boss spawns — [Terraria wiki: Expert Mode](https://terraria.wiki.gg/wiki/Expert_Mode)
- Terraria respawn time is 10 s (15 s Expert); in multiplayer with a boss within 250 tiles it is 20 s (30 s Expert) — [Terraria wiki: Expert Mode](https://terraria.wiki.gg/wiki/Expert_Mode)
- Terraria gives a treasure bag to every player who damaged the boss — [Terraria wiki: Expert Mode](https://terraria.wiki.gg/wiki/Expert_Mode)
- Core Keeper's Omoroth has 90,772 health solo and 479,097 with eight players on Standard (about 5.3 times), and re-scales whenever a player joins or leaves — [gamever: Omoroth](https://gamever.io/knowledge-base/core-keeper-how-to-summon-and-beat-omoroth-the-sea-titan)
- Valheim: the community wiki states creatures gain 30 % effective health per additional player within 100 m, updated whenever the creature takes damage — [Valheim Fandom: Creatures](https://valheim.fandom.com/wiki/Enemies); Steam posters quote other figures for bosses (20 % health and 4 % damage per extra player capped at five; older posts say 40 %), so the boss numbers are disputed — [Steam discussion](https://steamcommunity.com/app/892970/discussions/0/4361247820935203657)

### Inferences
- Boss density (my arithmetic): Dave the Diver 14 bosses / about 25 h = one per 1.8 h; Core Keeper has 10 progression bosses; Terraria has 7 before Hardmode. For Tiefstand at 5-10 h: 4-6 required bosses and 2-3 optional world bosses. At 15-20 h: 8-10 required.
- Fight length targets to test: first boss 1.5-3 minutes, mid bosses 3-5, final boss 6-8 with a mid-fight checkpoint or phase restart. Attempt targets: median 2-4 attempts on normal, 90th percentile under 10.
- Retry: respawn at the arena entrance with consumables restored and no bundle loss inside boss arenas; walk-back under 20 seconds.
- Co-op: scale boss health by about +35 % for the second player and about +55-70 % for each further player (Terraria curve), re-scale on join or leave (Core Keeper), and add pattern changes (extra targets, split attention) rather than only health.
- Tiefstand-specific: at least half of the bosses should use the water level as a phase mechanic (drain mid-fight to strand the boss, or the boss floods the arena). No reference game in this research does this, so it is a differentiator rather than a borrowed pattern.
- Give boss rewards to every participant (Terraria bags) so co-op does not create loot disputes; with deterministic loot this is simple.

### Gaps
- Dredge and Subnautica having no bosses was stated in the brief but not checked in this session.
- Core Keeper's boss count at its 2022 early-access launch was not found.
- No reference game published target fight lengths; the minute ranges come from a secondary design reference and small-team anecdotes.
- Core Keeper's general per-player scaling formula was not found; only the Omoroth end points are sourced.

---

## 9. Difficulty and accessibility

### Takeaway
Three difficulty levels satisfy the baseline guideline, but the admired games add granular assists that can be changed at any time and carry no penalty: Hades' stacking damage resistance, Celeste's speed and invincibility toggles, Dead Cells' sliders. Published telemetry shows default difficulty dominates (about half of players) and that options exposed by default get mass use.

### Cited Findings
- Hades God Mode: 20 % damage resistance immediately, plus 2 percentage points per death, capped at 80 % (reached after 30 deaths); can be toggled at any time; Supergiant chose a 20 % start so that it is noticeable without breaking the game — [Inverse: God Mode interview](https://inverse.com/gaming/hades-god-mode-interview), [GamesRadar guide](https://www.gamesradar.com/hades-god-mode-achievements)
- Accumulated resistance persists on the save even when the mode is switched off — [GameSkinny](https://www.gameskinny.com/6lr1s/does-hades-god-mode-disable-achievements-trophies)
- Hades II reportedly lets players set the cap anywhere between 20 % and 80 % (secondary source) — [RogueRanker: Hades 2 God Mode](https://rogueranker.com/hades-2-god-mode/)
- Celeste Assist Mode: game speed adjustable in 10 % steps down to 50 %, infinite stamina, extra or infinite air dashes, invincibility, chapter skip — [Game Developer: Celeste assist options](https://gamedeveloper.com/design/check-out-i-celeste-s-i-remarkably-granular-assist-options), [Giant Bomb wiki](https://giantbomb.com/wiki/Games/Celeste_2018); it does not block achievements or mock the player — [Giant Bomb](https://www.giantbomb.com/-/3030-58634/); the intro text was later reworded to be less judgemental — [VICE: Celeste assist mode change](https://www.vice.com/en/article/celeste-assist-mode-change-and-accessibility); the guidelines site lists it as a best-practice example — [Game Accessibility Guidelines: Celeste](https://gameaccessibilityguidelines.com/celeste-assist-mode)
- Dead Cells "Breaking Barriers" update (version 2.9, June 2022, made with AbleGamers): continue mode with 1, 3, 7 or infinite lives; auto-hit for the primary melee weapon; percentage sliders for trap damage, enemy damage and enemy health; a more lenient parry window; slower traps; full map reveal; hold-to-jump — [Nintendo Life](https://www.nintendolife.com/news/2022/06/dead-cells-accessibility-focused-update-adds-assist-mode-difficult-options-and-more), [SteamDB patch notes](https://steamdb.info/patchnotes/8969896), [Games Press release](https://www.gamespress.com/Dead-Cells-Breaking-Barriers-Free-Update-Makes-Game-More-Accessible-to)
- The Dead Cells team wanted a game-speed slider but could not add one without breaking the game — [SteamDB patch notes](https://steamdb.info/patchnotes/8969896)
- Reported slider ranges: enemy health and enemy damage in 2.5 % steps down to 20 %, trap damage in 20 % steps down to 20 % (secondary guide) — [iTechGuides](https://www.itechguides.com/dead-cells-assist-mode-and-difficulty-settings-explained/)
- Game Accessibility Guidelines relevant to combat: wide choice of difficulty levels (basic); remappable controls (basic); adjustable game speed (basic); avoid flickering images and repetitive patterns (basic); no essential information by colour alone or by sound alone (basic); haptics toggle or slider (basic); difficulty changeable during play (intermediate); avoid or offer alternatives to held buttons (intermediate); avoid button mashing and QTEs (intermediate); auto-aim style assists (intermediate); more than one input device (intermediate); option to turn off background movement (intermediate); avoid sudden unexpected movement (advanced) — [Game Accessibility Guidelines: full list](https://gameaccessibilityguidelines.com/full-list/)
- Usage data: in Star Wars Jedi: Survivor a little over 52 % played on the middle difficulty, 14.5 % on the easy-equivalent setting and 4 % on the hardest — [GamesRadar](https://www.gamesradar.com/accessibility-leaders-are-using-star-wars-jedi-survivor-to-highlight-the-importance-of-easy-modes), [Gamepressure](https://www.gamepressure.com/newsroom/star-wars-jedi-survivor-proves-that-soulslikes-need-difficulty-le/z457bf)
- PCGamesN reports that a third of XCOM 2 players beat the game on easy — [PCGamesN](https://www.pcgamesn.com/xcom-2/difficulty)
- Ubisoft: about 95 % of players keep subtitles on when they are on by default, and about 75 % switch them on at least once — [PC Gamer](https://www.pcgamer.com/is-pc-gaming-for-everyone-yet)
- More than half of Call of Duty: Modern Warfare II players used accessibility settings — [Game Informer](https://gameinformer.com/news/2023/12/13/more-than-half-of-all-call-of-duty-modern-warfare-ii-players-used-the-games)
- Microsoft cites an estimate that about 20 % of players worldwide have disabilities — [Microsoft Game Dev: accessibility](https://developer.microsoft.com/en-us/games/resources/productinclusion/accessibility/)

### Inferences
- Keep the three levels but implement them as presets over separate parameters (enemy damage, enemy health, telegraph length, oxygen drain, bundle-loss rule), and expose those parameters individually under an assist menu. This costs little once the presets exist and matches Dead Cells and Celeste.
- A Hades-style creeping resistance suits a game with corpse runs: for example +2 % damage resistance per death up to a cap, opt-in.
- Required toggles derived from the guidelines: screen-shake intensity slider (0-100 %), flash reduction, hit-stop on/off, hold versus toggle for charge and aim, aim assist strength, colour-independent telegraphs, visual equivalents for audio cues, full remapping, changeable difficulty mid-game.
- In co-op, difficulty should be changeable by the host mid-session; per-player assists (damage taken, aim assist) should stay individual so mixed-skill pairs work. This is an inference; no source covered per-player assists in co-op.

### Gaps
- No published share of players using Hades God Mode, Celeste Assist Mode or Dead Cells Assist Mode was found.
- Xbox Accessibility Guidelines were not opened; photosensitivity thresholds (flash rate limits) are therefore not quoted.
- Subnautica's mode list (Survival, Freedom, Hardcore, Creative) was not verified in this session.
- A Valheim difficulty-modifier table was only found as a forum repost and is not used.

---

## 10. Co-op combat for 2-4 players

### Takeaway
The survival-craft references mostly use respawn rather than downed-and-revive, keep friendly fire off or reduced by default, scale boss health sub-linearly, and thin out spawns for small groups. Readability with several players is barely documented and must be tested directly.

### Cited Findings
- Terraria multiplayer is cooperative by default with PvP as an opt-in toggle; dead players respawn on a timer that is longer while a boss is nearby (figures in question 8) — [Terraria wiki: Multiplayer/PvP](https://terraria.wiki.gg/PvP), [Terraria wiki: Expert Mode](https://terraria.wiki.gg/wiki/Expert_Mode)
- Core Keeper added PvP at 1.0 as an option players enable in the pause menu, with team assignment — [Core Keeper wiki: 1.0.0.1](https://core-keeper.fandom.com/wiki/1.0.0.1); on death a standard character respawns at the spawn point after a few seconds, and hardcore characters can spectate living players — [Core Keeper wiki: Death](https://core-keeper.fandom.com/wiki/Death)
- Abiotic Factor (up to six players) defaults friendly fire to half damage, configurable from 0 to 2x — [Wabbanode: friendly fire setting](https://wabbanode.com/help/abiotic-factor/how-to-configure-friendly-fire-on-your-abiotic-factor-server), [Co-Optimus](https://www.co-optimus.com/game/12976/pc/abiotic-factor.html)
- Abiotic Factor reduced enemy density for solo players and small groups after feedback about inconsistent difficulty; some spawns are skipped when fewer players are present — [SteamDB patch notes](https://steamdb.info/patchnotes/14435781), [PCGamesN](https://www.pcgamesn.com/abiotic-factor/community-update-1)
- Valheim scales creature health by nearby players within 100 m rather than by players on the server — [Valheim Fandom: Creatures](https://valheim.fandom.com/wiki/Enemies)
- Player view (Steam, Valheim): bosses feel easier in multiplayer because each added player brings full damage and splits the boss's attention while health scaling is modest — [Steam discussion](https://steamcommunity.com/app/892970/discussions/0/4361247820935203657)
- Dave the Diver is single-player (store listing shows one offline player) — [Deku Deals listing](https://www.dekudeals.com/items/dave-the-diver?platform=all)
- Subnautica 2 has no weapons at all, so it offers no co-op combat model — [Notebookcheck](https://www.notebookcheck.net/Dev-says-go-play-Sons-of-the-Forest-to-Subnautica-2-players-furious-over-no-weapons.1303080.0.html)

### Inferences
- Friendly fire: off by default for weapons; consider letting gadgets (net, knockback) affect partners harmlessly for slapstick without grief. Optional host toggle.
- A short downed state suits Tiefstand better than a plain respawn because of the oxygen theme: a downed diver can be revived by a partner sharing air within a window (suggested 10-20 s to test), otherwise the bundle rule applies. This is a design inference, not a sourced pattern.
- Scale by players near the encounter (Valheim) rather than players in the session, so a partner at base does not inflate a fight.
- Readability checklist to test with four players on screen: distinct character silhouettes or colours (already a requirement (project decision): co-op characters must be distinguishable), enemy target indicator showing who is being targeted, off-screen partner markers, reduced particle intensity for other players' hits.
- Shared boss progress with individual loot (Terraria bags) avoids repeat grinding per player in a hand-crafted world.

### Gaps
- Necesse was not researched. Revive timers in any reference game were not found.
- No source covers target indicators or visual clutter management for 2D side-view co-op.
- Whether Core Keeper has any revive mechanic besides respawn was not confirmed.

---

## 11. Death and stakes

### Takeaway
All three corpse-run references limit what is at risk: Hollow Knight takes currency and a third of the resource meter, Core Keeper keeps equipment and hotbar on the player, Dave the Diver waives the penalty for bosses. Losing the fighting kit itself is avoided.

### Cited Findings
- Hollow Knight: death moves all Geo into a Shade at the death location, caps the Soul meter at 66 %, marks the Shade on the map; dying again before recovery destroys the first Shade and its Geo — [TrueAchievements walkthrough: game basics](https://www.trueachievements.com/game/Hollow-Knight/walkthrough/2)
- Core Keeper: a tombstone holds the inventory except equipped items and the hotbar row; equipped armour loses 15 % durability; respawn after a few seconds — [Core Keeper wiki: Death](https://core-keeper.fandom.com/wiki/Death)
- Terraria: a tombstone marks the death spot; in Master mode players drop all coins — [Terraria wiki: Death](https://terraria.wiki.gg/wiki/death), [Terraria wiki: Master Mode](https://terraria.wiki.gg/wiki/Master)
- Dave the Diver: running out of oxygen costs nearly the whole haul, but a boss failure restarts the fight instead — [NoobFeed guide](https://www.noobfeed.com/articles/dave-the-diver-12-things-to-avoid), [TheGamer beginner tips](https://www.thegamer.com/dave-the-diver-beginner-tips-tricks/)
- Hollow Knight exempts dream bosses from Geo loss — [Hollow Knight wiki: Dream Boss](https://hollowknight.wiki/w/Dream_Boss)

### Inferences
- The decided "bundle stays behind when air runs out" rule project decision should follow the Core Keeper split: weapons, tools and worn gear stay with the player; gathered materials go into the bundle. Otherwise the retrieval run is fought without a kit and frustration compounds.
- Mark the bundle on the map and compass, do not delete it on a second death on easy and normal (Hollow Knight's double-death loss is the harshest element of that system), and exempt boss arenas.
- Because water level changes, a bundle dropped under water may later lie on dry ground or vice versa. That is a pleasant side effect, but verify bundles can never end up in unreachable geometry after a sluice change.
- Checkpoint spacing target: no more than about 60-90 seconds of travel from respawn to the place of death in normal exploration, under 20 seconds for bosses. These are proposals; no source gave spacing numbers.

### Gaps
- No quantitative research on corpse runs and risk-taking, nor published frustration thresholds, was found.

---

## 12. Controller support for a mouse-aimed 2D game

### Takeaway
Steam Deck Verified is the concrete external checklist: complete default controller mapping, correct glyphs, no keyboard-only input, legible text at 1280x800, playable frame rate. Stick aiming in the references is hold-to-aim, release-to-fire (Dave the Diver) or twin-stick (Aquaria); 8-direction aim is criticised.

### Cited Findings
- Verified requires that the default controller configuration reaches all content without the player changing in-game settings, and that no non-controller glyphs appear while using controller inputs — [Steamworks: Steam Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat), [Steamworks: hardware compatibility](https://partner.steamgames.com/doc/steamhardware/compat?l=english)
- On-screen glyphs must match the active input device; mouse and keyboard glyphs should not show when they are not active — [Steamworks: Steam Deck compatibility (German page)](https://partner.steamgames.com/doc/steamdeck/compat?l=german)
- Text entry must work with a controller via an on-screen keyboard — [Steamworks: Steam Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
- The default configuration must reach a playable frame rate, defined as 30 fps at 800p on Steam Deck and 30 fps at 1080p on Steam Machine — [Steamworks: Steam Deck compatibility (Romanian page)](https://partner.steamgames.com/doc/steamdeck/compat?l=romanian)
- The game should support 1280x800 or 1280x720 with legible text and sensible defaults — [Steam Deck: Verified](https://steamdeck.com/verified)
- A game Verified on Steam Deck is automatically Verified on Steam Machine — [Steamworks: Steam Deck compatibility](https://partner.steamgames.com/doc/steamdeck/compat)
- Dave the Diver on controller: hold the attack button, aim with the analogue stick, then fire — [RPGamer review](https://www.rpgamer.com/review/dave-the-diver-review/); limited aim angles are a named complaint — [Push Square review](https://pushsquare.com/reviews/ps5/dave-the-diver)
- Aquaria uses twin-stick style aiming because the player moves freely in all directions — [Metroidvania Review: Aquaria](https://metroidvaniareview.com/aquaria/)
- Guidelines list auto-aim style assists and support for more than one input device as intermediate-level requirements — [Game Accessibility Guidelines: full list](https://gameaccessibilityguidelines.com/full-list/)

### Inferences
- Plan twin-stick from the start: left stick move, right stick aim with full analogue angle, triggers for primary and secondary, bumper for dodge, face buttons for jump, interact, gadget. On land, offer optional auto-facing melee so the right stick is only needed for ranged.
- Add aim assist for stick aim only (soft cone snap toward the nearest valid target, stronger on easy), plus a visible aim line for the harpoon under water.
- Switch glyphs live on last input device; this is a hard Verified criterion and cheap to build early, expensive to retrofit.
- UI text and combat telegraphs must stay readable at 1280x800 on a 7-inch screen; test telegraph colours and enemy silhouettes at that size.
- Tiefstand is currently a browser game (project decision); the Steam criteria apply to the packaged build, so controller handling must not depend on browser-only gamepad behaviour.

### Gaps
- No source gave concrete aim-assist parameters (cone angles, snap strength) for 2D games.
- Typical binding layouts of Terraria and Core Keeper on controller were not researched.

---

## 13. Playtesting and tuning practice

### Takeaway
Hard published benchmarks for small 2D teams are scarce. What exists: a reaction-time method for attack timing, attempt-count heuristics for bosses (roughly 3-4 attempts good, 10 or more a warning sign), and Motion Twin's lesson that watching real players reveals dominant strategies designers did not foresee.

### Cited Findings
- Method: break each enemy attack into signal, active and recovery phases and compare against measured human perceive-think-act times; this lets a designer check fairness on paper before playtests — [Game Developer: Anatomy of an enemy attack in Dark Souls 3](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3)
- Boss attempts: PC Gamer treats ten or more attempts as a sign of bad balance — [PC Gamer: How to make a great boss fight](https://www.pcgamer.com/au/how-to-make-a-great-boss-fight/); a 2009 developer blog uses three deaths as the point where a boss starts hurting the experience — [Game Developer: Rule of 3 deaths](https://gamedeveloper.com/design/rule-of-3-deaths-in-a-boss-fight); a student design project defined an acceptable range as 10-30 attempts by personal preference, showing how much targets vary by audience — [student project report via CORE](https://core.ac.uk/download/214073353.pdf)
- A jam team reported testers beating its first boss in 3-4 attempts and considered that appropriate — [itch.io comment](https://itch.io/post/9320996)
- Dead Cells in Early Access: observation showed players leaning on long-range weapons, which undercut the intended challenge and triggered a weapon-system rework — [Game Developer: watching people play Dead Cells](https://gamedeveloper.com/design/how-watching-people-play-i-dead-cells-i-incorrectly-influenced-its-designers)
- Dead Cells' assist-mode beta produced the feedback that players who do not need assists will use them anyway — [Nintendo Life](https://www.nintendolife.com/news/2022/06/dead-cells-accessibility-focused-update-adds-assist-mode-difficult-options-and-more)
- Vlambeer's first balance tweaks in its talk are lowering time-to-kill and raising rate of fire before any visual effect is added — [DK Liao: Art of Screenshake recreation](https://dkliao.itch.io/the-art-of-screenshake-recreation/devlog/451576/quick-breakdown-of-all-the-effects)
- Readability tuning: the main difficulty dial is how much downtime the player gets between threats — [Game Developer: Designing for difficulty readability in ARPGs](https://www.gamedeveloper.com/game-platforms/designing-for-difficulty-readability-in-arpgs)

### Inferences
- Minimum telemetry to log locally per session (no large playtest needed): hits to kill per enemy type and weapon, seconds to kill, damage taken per encounter, cause of each death, deaths per hour, boss attempts and boss fight duration, share of kills per weapon, share of weakness or rescue outcomes.
- Starting targets on normal difficulty (proposals to be validated): common enemies die in 2-4 light hits or 1-2 heavy hits; armoured enemies 5-8 hits or 2-3 weak-point hits; no regular enemy above about 10 seconds to kill solo; deaths per hour 1-3 in exploration; no single weapon above about 50 % of kills (Dead Cells lesson); weakness or rescue used in at least a third of eligible encounters by the third area.
- With no damage numbers, use an internal debug overlay (hit points, hit-stop frames, i-frame state, wind-up timers) that never ships in the player build.
- With three AI developers and one human tester (project setup), scripted bot runs can cover timing consistency, but feel, readability and fairness still need human hands; recruit 5-8 external first-time players per milestone and record them without coaching.

### Gaps
- No reliable published benchmarks for time-to-kill or deaths per hour in comparable 2D games were found; the targets above are proposals derived from general guidance.
- No post-mortems from Pugstorm (Core Keeper), Mintrocket (Dave the Diver) or Re-Logic (Terraria) on combat tuning were found in this session.

---

## 14. Synthesis: checklist with test benchmarks (must / should / nice)

### Takeaway
Tiefstand's decided design is sound against the references, with three evidence-backed risks: underwater combat feeling floaty, the no-numbers rule leaving hits unreadable, and the harpoon becoming the only weapon. The checklist below turns the findings into testable items.

### Cited Findings
- All sourced facts are listed under questions 1-13; this section adds no new claims. Key anchors: hit-stop ranges — [gamejuice](https://gamejuice.pages.dev/articles/hit-stop-frame-trick); reaction and attack timing — [Game Developer: Dark Souls 3 attack anatomy](https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3); invulnerability — [Terraria wiki](https://terraria.wiki.gg/wiki/Invulnerability_frames); coyote time — [WPI wiki](https://dgmiwiki.wpi.edu/mechanic/coyote_time); co-op scaling — [Terraria wiki: Expert Mode](https://terraria.wiki.gg/wiki/Expert_Mode); non-lethal tiers — [PlayerAssist](https://www.playerassist.com/fish-star-level-matter-dave-diver-answered/); assists — [Inverse: Hades God Mode](https://inverse.com/gaming/hades-god-mode-interview), [Nintendo Life: Dead Cells](https://www.nintendolife.com/news/2022/06/dead-cells-accessibility-focused-update-adds-assist-mode-difficult-options-and-more); Deck criteria — [Steamworks](https://partner.steamgames.com/doc/steamdeck/compat)

### Inferences
MUST-HAVE (ship-blocking)
1. Hit-stop per weapon class: light 2-4 frames, heavy 6-10, kill or weak-point 10-12, boss moments up to 18; never above 20. Freeze attacker and target only. Test: frame-step a recording and count.
2. Three-part hit confirmation on every hit without numbers: white flash on the enemy (1-3 frames), flinch or knockback, layered impact sound. Test: mute the game and check hits still read; then cover the screen and check hits still read by sound.
3. Visible damage states: at least two stages on any enemy above about 4 hits, and a non-numeric phase signal on every boss.
4. Distinct weak-point feedback (sound, flash colour, longer hit-stop) so the deterministic bonus is perceivable.
5. Telegraph floors: first cue to active hitbox at least 450 ms on normal (600 easy, 350 hard), about 30-50 % longer under water; each attack cued in two channels. Test: log wind-up per attack from the debug overlay.
6. Input latency under 100 ms measured in the real browser build and the packaged build.
7. Forgiveness: coyote time 5-6 frames, jump and attack buffer 6-9 frames, ledge assist.
8. Post-hit invulnerability 0.6-0.8 s on land (0.8-1.0 s under water) with clear blink; dodge on land and burst-swim under water with about 0.3-0.45 s invulnerability from frame 1.
9. Underwater movement with fast acceleration and stop; drag limits top speed only. Test: time from full speed to stop and from stop to full speed, each under about 0.25 s.
10. Full analogue aim for harpoon on mouse and right stick; a single retrievable harpoon or equivalent limiter so ranged is not a free dominant strategy. Test: no weapon above 50 % of kills in telemetry.
11. Oxygen rule is clear in combat (one resource, visible, audible warning), with boss arenas exempt from bundle loss and instant boss retry (walk-back under 20 s).
12. Bundle keeps weapons and tools on the player; bundle marked on map and compass; never unreachable after water-level changes.
13. Roster: 25-40 enemy types for 5-10 h, 5-8 per area, each area covering swarmer, charger, ranged, armoured, ambusher, hazard; 4-6 required bosses plus 2-3 optional.
14. Kill reward complete for progression; weakness or rescue adds a clear extra (around +50-70 % or a bonus item), taught once in the first area and tracked in the bestiary.
15. Co-op: friendly fire off by default; boss health about x1.35 for two players and about x2.6 for four, re-scaled on join and leave and counted by proximity; loot for every participant; characters and targets distinguishable.
16. Three difficulty presets changeable mid-game, built on separate parameters.
17. Accessibility baseline: remapping, screen-shake slider to 0, flash reduction, hold or toggle options, no information by colour or sound alone.
18. Controller: complete default twin-stick mapping, live glyph switching, readable at 1280x800.
19. Internal debug overlay and local telemetry for time-to-kill, deaths, boss attempts.

SHOULD-HAVE
1. Charged variant on each melee weapon and on the harpoon; hit-counted stagger on large enemies and bosses.
2. Screen shake as a decaying, capped, squared-trauma value; small camera kick on harpoon fire.
3. Permanence: debris, ink, broken shells remain for a while after fights.
4. Granular assist menu on top of presets (enemy damage, enemy health, telegraph length, oxygen drain, optional Hades-style +2 % resistance per death).
5. Stick-only aim assist, stronger on easy.
6. Downed state with partner revive by sharing air (10-20 s window to test).
7. At least half of the bosses use the water level as a phase mechanic; some summoned through side activities.
8. One stalker creature per later area that cannot be killed until a late tool or drained level.
9. Elite, night or stranded variants with a visible silhouette or behaviour change.
10. Spawn density reduced for solo play, raised mildly for groups.
11. Boss targets: median 2-4 attempts, 90th percentile under 10; first boss 1.5-3 min, mid 3-5, final 6-8.

NICE-TO-HAVE
1. Optional enemy-health indicator as an accessibility toggle (default off).
2. Hit-stop on/off and intensity option.
3. Per-player assists in co-op.
4. Sound-reactive creatures tied to the noise of weapons and tools.
5. Host option for friendly fire and for harsher bundle rules on hard.
6. Bestiary entries that fill in as weaknesses and rescues are discovered.
7. Game-speed assist (Celeste-style) if the engine allows it; Dead Cells could not add one.

Assessment of the decided design
- No damage numbers: fine, provided items 2-4 are done; this is where most art and audio effort will go.
- No weapon durability: unproblematic; none of the criticism found concerns its absence.
- Deterministic loot with weakness and rescue bonus: well supported by Dave the Diver's tier model; needs explicit teaching.
- Land plus water combat: the strongest differentiator and the highest risk; budget separate tuning passes for each medium and for the transition when a sluice opens mid-fight.

### Gaps
- All benchmark numbers in this checklist are starting values derived from the cited references, not validated on Tiefstand. They need a playable build to confirm.
- Whether 5-10 hours is enough overall is only addressed here through enemy and boss counts; story and side-activity length belong to the parallel research strands.
