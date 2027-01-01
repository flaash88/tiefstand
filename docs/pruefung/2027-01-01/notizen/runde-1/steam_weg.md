# Der Weg auf Steam: Anforderungen, Technik, KI-Regeln, Marketing und Recht für ein TypeScript/Vite-Browserspiel (Stand: 31. Dezember 2026)

Scope note: information only, not legal or tax advice. Research date 2026-12-31. Where a figure comes from a secondary source or a stored copy without a visible date, that is stated. Items that could not be confirmed for late 2026 are listed under "Gaps" in each section.

---

## 1. Formal steps: Steamworks onboarding, fee, verification, waiting periods, review, age rating, revenue share, refunds

### Takeaway
The formal path is cheap and open to a private individual (USD 100 per game, sole proprietor allowed), but it has hard lead times: 30 days after paying the fee, a public "Coming Soon" page for at least 2 weeks, plus review queues that Valve itself described as backlogged in November 2026. Germany requires the free Steam content survey (no paid USK needed), and the 14-day/2-hour refund rule applies to every purchase.

### Cited Findings
- Steam Direct fee: USD 100 (or local equivalent) per new app; not refundable; recouped once the game has at least USD 1,000 Adjusted Gross Revenue (store plus in-app); cannot be paid with Steam Wallet; VAT is added where applicable; the app credit is tied to the paying Steam account. — [Steamworks: App fee](https://partner.steamgames.com/doc/gettingstarted/appfee) (stored copy, date not shown)
- Onboarding sequence: sign NDA and Steam Distribution Agreement digitally, pay the fee, supply bank, tax and identity information, then build store page, upload builds, set pricing. — [Steamworks: Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Individuals can onboard: company form "Sole Proprietorship", legal first and last name as company name (no alias/DBA); the bank account holder name must match that legal name; name must match tax documents. — [Steamworks: Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Tax interview: residents of treaty countries give W-8BEN-type information; third-party verification of tax data takes 2–7 business days and tax info is locked meanwhile. — [Steamworks: Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Waiting periods (stated for a partner's first titles): 30 days between paying the app fee and release; store page must be publicly "coming soon" for at least two weeks before release. — [Steamworks: Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding)
- Review times per docs: 1–5 days for store page or build review per the onboarding page; the review-process page advises submitting the store page at least 7 business days before the wanted go-live. — [Steamworks: Onboarding](https://partner.steamgames.com/doc/gettingstarted/onboarding); [Steamworks: Review process](https://partner.steamgames.com/doc/store/review_process)
- 2026 reality check: on 30 Nov 2026 Valve cancelled Steam Next Fest February 2027, naming (a) slower review queues due to a strong rise in games/demos/DLC, (b) the growing size of the fest, (c) longer-than-normal Steam Direct onboarding waits for a wave of new partners; it promised more review staff, new review tools and better self-service guidance before June 2027. No concrete wait times were published. — [KeenGamer, 1 Dec 2026](https://www.keengamer.com/articles/news/valve-cancels-the-february-2027-steam-next-fest/)
- Build review checks include: game installs and launches via Steam without crashing; a price is set; at least one trailer is live; listed features, languages, achievements, Steam Cloud and Workshop actually work; store text/screenshots match the build; EULA/third-party account/DRM disclosed; no in-game review prompts or obtrusive ads. — [Steamworks: Review process](https://partner.steamgames.com/doc/store/review_process)
- Germany: games without a German age rating are hidden from German customers since 15 Nov 2024. The rating is generated automatically and free of charge from Steam's built-in content survey, which must be completed truthfully; a USK rating is the alternative, not a requirement. Some content types are not allowed for sale in Germany at all. — [Steamworks: Age ratings mandatory in Germany](https://partner.steamgames.com/doc/gettingstarted/contentsurvey/germany); [heise, Nov 2024](https://heise.de/-9960810)
- Practical trap reported by users: the health check can show "all good" while the page is still blocked; re-submitting the content survey fixed it. — [Steam discussion, 2024–2025](https://steamcommunity.com/app/1971120/discussions/0/599640352765263281)
- Revenue share: 70/30 up to USD 10M per app, 75/25 on the part above USD 10M, 80/20 above USD 50M (unchanged since October 2018; marginal tiers per app). — [GamesMarket on Valve's 2025 statement](https://gamesmarket.global/average-cut-for-all-non-valve-games-sold-on-steam-in-2025-was-24/); [GameDiscoverCo](https://newsletter.gamediscover.co/p/revealed-the-numbers-behind-steams)
- Refunds: any purchase can be refunded within 14 days if playtime is under 2 hours; Early Access/advance playtime counts toward the 2 hours; requests outside the window may still be looked at. — [Steam Refunds](https://store.steampowered.com/steam_refunds) (stored copy retrieved 31 Dec 2026)
- Pricing rules visible in the Early Access doc: no permanent discount during Early Access; after a price increase, 30 days wait before discounting; a price increase within 30 days of release forfeits the launch discount; Early Access price must not be higher on Steam than elsewhere. — [Steamworks: Early Access](https://partner.steamgames.com/doc/store/earlyaccess)
- Steam Playtest hours do not count against the 2-hour refund window of the later purchase (secondary source). — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/how-to-run-steam-playtest)

### Inferences
- Realistic minimum lead time from "pay fee" to "release" is 30 days on paper, but with identity/tax verification (2–7 business days), store page review, the 2-week Coming Soon minimum and the 2026 queue backlog, planning 2–3 months of pure formalities is prudent; marketing needs (see section 7) make 6–12 months of Coming Soon the sensible target anyway.
- For a 5–10 hour game the 2-hour refund window covers 20–40 % of the content. That is less dangerous than for a 2-hour game, but a weak first two hours (onboarding, performance, co-op connection problems) directly converts into refunds.
- The German rating is a must for a German-language game: without the completed content survey the game is invisible in its primary market.

### Gaps
- Exact identity-verification procedure (documents, KYC provider) is not described on the onboarding page.
- Actual late-2026 review and onboarding wait times: Valve gave no numbers.
- Regional pricing rules and Valve's current recommended price matrix were not retrieved; pricing norms for 5–10 h 2D survival-craft games could only be approximated from examples (Necesse USD 10 base, see section 8).
- IARC as a route on Steam was not confirmed; only the Steam content survey and USK were found.

---

## 2. Valve's AI rules, player reaction, and legal points for AI-generated art, code and voices

### Takeaway
Since January 2026 Valve only requires disclosure of AI output that players consume (art, audio, text, store/marketing assets) and of live-generated content; AI coding helpers are explicitly out of scope. For Tiefstand this means: code by Claude Code/Codex needs no Steam disclosure, but AI art and AI voices must be declared and will be shown on the store page, and 2026 evidence (studies and several review-bombing cases, one as recent as 25–29 December 2026) shows that disclosed generative-AI assets carry a measurable commercial penalty.

### Cited Findings
**Valve's rules**
- Games with generative AI have been allowed on Steam since January 2024, provided the use is disclosed; the disclosure appears on the store page in a section titled "AI Generated Content Disclosure". — [VGC, Jan 2026](https://www.videogameschronicle.com/news/valve-has-significantly-rewritten-steams-rules-for-how-developers-much-disclose-ai-use); [GameMeca, 20 Jan 2026](https://www.gamemeca.com/en/view.php?gid=1770331)
- January 2026 rewrite of the disclosure form (spotted by Simon Carless around 16 Jan 2026): efficiency gains from AI-powered dev tools, including code helpers, are not the focus and need no disclosure; what must be disclosed is AI-generated content consumed by players. — [PC Gamer](https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/); [TechPowerUp, 16 Jan 2026](https://www.techpowerup.com/345302/steam-ai-disclosure-gets-clarification-for-ai-in-dev-tools)
- The form now asks two questions: (1) is AI used to generate pre-rendered content for the game, its store page, marketing materials and/or community assets; (2) is AI used to live-generate content or code during gameplay. — [GamingBible, 20 Jan 2026](https://gamingbible.com/news/platform/steam/steam-ai-changes-disclosure-rules-203740-20260120)
- Covered content includes artwork, sound, narrative, localisation and other in-game assets plus store and community-page assets; the developer remains responsible for all AI-generated content. — [TechPowerUp](https://www.techpowerup.com/345302/steam-ai-disclosure-gets-clarification-for-ai-in-dev-tools)
- Pre-generated content is held to the same rules as non-AI content; live-generated content additionally requires a description of the guardrails against illegal output. — [PC Gamer](https://www.pcgamer.com/software/ai/steam-updates-ai-disclosure-form-to-specify-that-its-focused-on-ai-generated-content-that-is-consumed-by-players-not-efficiency-tools-used-behind-the-scenes/)
- The developer's disclosure text is shown publicly in the "About This Game" area and can be edited at any time. — [Notebookcheck, Jan 2026](https://www.notebookcheck.net/Steam-updates-AI-disclosure-form-requiring-developers-to-report-visible-and-in-game-AI-but-not-background-tools.1206103.0.html)
- Players can use a browser extension that highlights games with generative-AI disclosure. — [GamingOnLinux, Jan 2026](https://www.gamingonlinux.com/2026/01/valve-tweak-steam-ai-disclosure-form-for-developers-to-clarify-its-for-content-consumed-by-players/?comment_id=288587)

**How common it is**
- 49.9 % of games launched in October 2026 disclosed AI use, versus 1.7 % in January 2024 (analysis of about 63,600 releases, reported by Dexerto). — [Dexerto, Nov 2026](https://dexerto.com/gaming/publisher-blames-ai-slop-on-steam-as-their-game-only-gets-15-players-at-launch-3424285)
- In a 2025 sample of 9,879 paid Steam games (Jan–Oct 2025), 17.9 % disclosed AI use. — [PC Gamer, 21 Jun 2026](https://www.pcgamer.com/software/ai/data-analyst-finds-ai-stigma-on-steam-can-reduce-the-number-of-reviews-a-game-gets-by-around-53-percent-and-the-reviews-it-does-get-are-more-negative/)

**Measured effect and reactions**
- Game Oracle analysis (Ross Burton): after controlling for publisher, developer experience and game type, games with AI disclosure had about 53 % fewer reviews; raw median rating about 4 % lower among games with 100+ reviews; the penalty was larger for more accomplished developers and absent for low-quality games; not peer reviewed, review counts used as a sales proxy. — [PC Gamer, 21 Jun 2026](https://www.pcgamer.com/software/ai/data-analyst-finds-ai-stigma-on-steam-can-reduce-the-number-of-reviews-a-game-gets-by-around-53-percent-and-the-reviews-it-does-get-are-more-negative/); [TechPowerUp, 23 Jun 2026](https://www.techpowerup.com/350230/games-made-with-gen-ai-suffer-up-to-53-worse-sales-on-steam?cp=2)
- A study comparing 5,970 AI-disclosing games with 5,186 procedurally generated games found that over 60 % of Steam reviews mentioning generative AI are negative; players reject AI aimed at cheaper production rather than player value. — [Dexerto, Dec 2026](https://www.dexerto.com/gaming/steam-players-are-rejecting-lazy-and-soulless-generative-ai-games-study-finds-3439196/)
- Marbles on Stream (Dec 2026): after the developer added a disclosure for seasonal artwork, loading screens and promo imagery, 20 of 21 reviews in about 35 hours were negative and all cited AI; Steam's review graph showed 413 negative reviews in five days (25–29 Dec 2026); streamers boycotted. — [Dexerto, 27 Dec 2026](https://www.dexerto.com/uncategorized/marbles-on-stream-review-bombed-as-streamers-quit-over-ai-disclosure-3439510/); [Gameriv](https://gameriv.com/marbles-on-stream-ai-backlash-twitch-boycott/); [TalkEsport](https://www.talkesport.com/news/marbles-on-stream-ai-art-steam-reviews-streamers-boycott/)
- Big Walk (House House, Nov 2026): the studio said chatbot output was the starting point for roughly 10 lines of code (well under 0.1 %), not disclosed on Steam because Valve does not require it; reviews went from 135 positive/3 negative (9 Nov) to 426 positive/366 negative (10 Nov); context was 19 IGF jurors refusing to vote for games that used generative AI. — [Dexerto, 11 Nov 2026](https://www.dexerto.com/gaming/big-walk-review-bombed-after-house-house-admits-ai-touched-well-under-0-1-of-code-3427480/)
- Vapor World: top-rated review attacked inconsistent AI cutscenes; PC Gamer judged the cutscenes clearly worse than the in-game art. — [PC Gamer, Steam Week in Review](https://www.pcgamer.com/gaming-industry/steam-week-in-review-a-touch-of-ai-is-all-it-takes-to-trigger-backlash-as-a-promising-new-indie-falls-afoul-of-slop-skeptics/)
- Party Animals was review-bombed as "AI slop" in May 2026. — [Notebookcheck, 18 May 2026](https://www.notebookcheck.net/Party-Animals-hit-with-Steam-review-bombing-as-AI-slop.1299780.0.html)
- False accusations also happen: Shrine's Legacy (Oct 2025) received negative reviews alleging AI although the developer says only human artists were used. — [Vice](https://www.vice.com/en/article/steam-reviews-have-a-serious-ai-problem-that-needs-to-be-fixed/)
- Steam Next Fest February 2026 drew complaints about the amount of AI key art, partly without disclosure. — [Kotaku, Feb 2026](https://kotaku.com/steam-next-fest-feb-2026-gen-ai-art-demos-2000673280)
- Counter-examples named by PC Gamer as cutting against the trend: Clair Obscur and Crimson Desert. — [PC Gamer, 21 Jun 2026](https://www.pcgamer.com/software/ai/data-analyst-finds-ai-stigma-on-steam-can-reduce-the-number-of-reviews-a-game-gets-by-around-53-percent-and-the-reviews-it-does-get-are-more-negative/)

**Legal / licence points**
- ElevenLabs: the free plan carries no commercial licence and requires attribution when publishing; all paid plans include a commercial licence (not for Beta services), subject to the user holding the needed IP rights and complying with the terms and prohibited-use policy. — [ElevenLabs Help Center](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform.md)
- ElevenLabs has separate EEA terms of service, last updated 31 March 2026. — [ElevenLabs Terms (EEA)](https://elevenlabs.io/pl/terms-of-use-eu)
- Eleven Music model terms (updated 26 May 2026): self-serve music plans allow online/offline commercial use except film, TV, radio and "Studio Games"; rights depend on the plan active when the output was created. — [Eleven Music Model-Specific Terms](https://elevenlabs.io/fr/eleven-music-model-specific-terms)
- EU AI Act Article 50 transparency obligations apply since 2 August 2026: providers of generative systems must mark synthetic audio/image/video/text in machine-readable form; deployers must disclose deepfakes and certain public-interest text. Commission guidelines were published 20 July 2026, a Code of Practice on 10 June 2026. — [DLA Piper, 10 Aug 2026](https://www.dlapiper.com/en-at/insights/publications/2026/08/the-eus-new-guidelines-on-ai-transparency); [ABA webinar recap](https://www.americanbar.org/groups/intellectual_property_law/resources/newsletters/to-label-or-not-to-label/)
- Austrian coverage: the Article 50 duties hit the AI system providers first and foremost; companies must label AI-created video, images or text from 2 August. — [ORF](https://orf.at/stories/3437506/)

### Inferences
- Applied to Tiefstand: (a) AI-written code: no Valve disclosure duty, but the Big Walk case shows that part of the audience punishes any admitted AI use, so the wording of public statements matters; (b) AI-generated/procedural art by agents and (c) AI voices: both are "pre-generated content consumed by players" and must be declared; (d) AI capsule/key art and trailer assets fall under the same question because store and marketing assets are named explicitly.
- Procedural generation by code (noise, tile rules) is not generative AI in Valve's sense; only model-generated assets are. The line between "AI agent wrote a procedural generator" (code, exempt) and "AI model produced the sprite" (asset, disclose) is worth documenting per asset.
- The Game Oracle result (no penalty for low-quality games, larger penalty for ambitious ones) plus the cutscene/promo-art cases suggest the highest-risk spots are the most visible ones: capsule, trailer, character portraits, voices. A human-made capsule and a consistent, clearly authored art direction reduce the attack surface most per euro spent.
- A voice licence must be on a paid plan at generation time; outputs made on a free plan are not commercially usable.

### Gaps
- No source found on copyright protection of purely AI-generated assets under Austrian/EU law (whether Tiefstand's art would be protectable against copying). Needs a lawyer; not confirmed.
- Whether Article 50(4) deepfake disclosure applies to fictional AI character voices in a game (and how the artistic-work exception works) was not resolved; the ORF article also mentions a transition period into December that could not be read in full.
- No confirmed 2026 source for specific Steam curator lists that flag AI games (only the browser extension was confirmed).
- No study separates the effect of AI voices from AI art.
- Licence terms of Claude Code/Codex output and of the image models used for art were not researched.

---

## 3. Packaging a web/TypeScript game for Steam

### Takeaway
Electron (or NW.js) is the low-risk wrapper for a WebGL/canvas game on Steam because it ships its own Chromium everywhere; Tauri saves size but renders through WebView2 on Windows and WebKitGTK on Linux and has known Steam-overlay and gamepad problems. The Steamworks binding situation is the main technical risk: steamworks.js looks stale, and the newer steamworks-ffi-node covers far more of the SDK but its native overlay for Electron is still marked experimental.

### Cited Findings
**Wrappers**
- Electron and NW.js bundle Chromium and Node.js, so WebGL behaviour is the same for every player; Tauri uses the system webview (WebView2 on Windows, WKWebView on macOS, webkit2gtk on Linux), which means three engines to test and no Node runtime (Steam calls go through Rust). Electron is recommended as the safest start. — [Summer Engine: three.js game on Steam](https://www.summerengine.com/make-great-games/threejs-game-on-steam)
- Size comparison from one real app pair: Tauri installers 12–18 MB versus Electron 201–290 MB (Windows/macOS/Linux .deb). — [HackerNoon: Six months with Tauri](https://hackernoon.com/six-months-with-tauri-the-benefits-and-the-bill)
- Versions as of 16 Dec 2026: Electron 45.7.0 (9 Dec), Tauri 2.13.1 (12 Dec) (secondary source). — [Tech-Insider](https://tech-insider.org/tauri-vs-electron-team-skills-security-updates-verdicts/)
- WebKitGTK on Linux is reported as slower than Chromium and inconsistent in rendering by teams that moved from Tauri to Electron. — [dev.to: Moving OpenCode Desktop to Electron](https://dev.to/brendonovich/moving-opencode-desktop-to-electron-4hip); [dev.to: I was wrong about Electron](https://dev.to/moboudra/i-was-wrong-about-electron-1e9g)
- Electron traps for games: `backgroundThrottling` defaults to true; WebGL on Windows goes through ANGLE to Direct3D; test long sessions for memory on integrated graphics. — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)
- Native-Linux Electron is not trouble-free: an Electron 42 app crashed under Steam Linux Runtime 4.0 with native Wayland on NVIDIA. — [ValveSoftware/steam-runtime issue 830](https://github.com/ValveSoftware/steam-runtime/issues/830)
- Anecdote: an HTML5 game (Mooselutions) shipped only a Windows build and was approved for Steam Deck via Proton without a Linux port. — [itch.io post](https://itch.io/post/14479286)

**Steam overlay**
- The Steam overlay hooks the game's rendering (DirectX/OpenGL/Vulkan/Metal); getting it to show over WebView2 proved very hard for Construct's developer. — [Construct blog](https://construct.net/en/blogs/ashleys-blog-2/trying-show-steam-overlay-1861)
- Tauri uses a WebView2 child window hosted in a separate process, which is the suspected cause of the overlay not appearing. — [WebView2Feedback discussion 4019](https://github.com/MicrosoftEdge/WebView2Feedback/discussions/4019)
- When the in-game overlay is unsupported, Steam falls back to showing the normal Steam window over the game. — [Construct forum](https://www.construct.net/en/forum/construct-3/how-do-i-8/steam-fallback-steam-overlay-186380)
- WebView2 export with overlay enabled broke gamepad input in a reported case. — [Construct forum](https://www.construct.net/en/forum/construct-3/general-discussion-7/steam-overlay-breaks-gamepad-187835)
- steamworks.js offers `electronEnableSteamOverlay()`; open issues report the overlay not appearing on Windows in the stock test app and crashes. — [steamworks.js README](https://github.com/ceifa/steamworks.js); [issue 102](https://www.Github.com/ceifa/steamworks.js/issues/102)
- Babylon.js forum user: Electron works fine, only the overlay on macOS could not be made to work. — [Babylon.js forum](https://forum.babylonjs.com/t/your-experience-with-desktop-runtimes/63031)

**Steamworks bindings**
- steamworks.js (ceifa): MIT, 635 stars, 52 open issues, 14 open PRs (stored copy 24 Oct 2026); last push recorded as 3 May 2024 by an index synced late 2024. Requires `nodeIntegration: true` and `contextIsolation: false` for renderer use. — [GitHub](https://github.com/ceifa/steamworks.js); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2Fceifa%2Fsteamworks.js)
- steamworks.js covers achievements, local player, cloud saves and Workshop; Greenworks is older and only maintained best-effort. — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)
- steamworks-ffi-node (ArtyProf): Koffi-FFI wrapper on Steamworks SDK v1.64 with achievements, stats, leaderboards, friends, rich presence, overlay dialogs, cloud, Workshop, matchmaking/lobbies (30+ functions), Networking Sockets P2P (34 functions), Networking Utils (relay network), Steam Input (35+ functions, tested only with a virtual gamepad); Windows/macOS/Linux; initialise in the Electron main process; ASAR must unpack the SDK binaries; native Electron overlay marked experimental (Metal/OpenGL). — [README, stored copy 27 Nov 2026](https://raw.githubusercontent.com/ArtyProf/steamworks-ffi-node/main/README.md)
- That library's author says he built it because steamworks.js was poorly maintained and its overlay only worked on Windows (author of a competing library, so biased); the repo was created Oct 2025 and had about 40 stars in spring 2026. — [dev.to](https://dev.to/arty_prof/steamworks-ffi-node-a-steamworks-sdk-library-for-javascript-game-frameworks-15h1); [ecosyste.ms](https://awesome.ecosyste.ms/projects/github.com%2FArtyProf%2Fsteamworks-ffi-node)

**Cloud saves**
- Steam Auto-Cloud syncs files on disk matched by root path + pattern (e.g. WinAppDataLocal, LinuxXdgDataHome), needs no code, and supports root overrides so Windows and Linux share saves; quotas are set per game; machine-specific settings should be excluded. The Cloud API gives per-file control. — [Steamworks: Steam Cloud](https://partner.steamgames.com/doc/features/cloud)

**Web-tech games on Steam**
- CrossCode: HTML5 game shipped in NW.js; the studio repeatedly updated NW.js for speed, memory leaks on Windows and crashes on Linux/macOS (2018, 2019). — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)
- Vampire Survivors: launched in Early Access (Dec 2021) and hit 1.0 (Oct 2022) on Phaser; moved to Unity with v1.6 in Aug 2023 for cross-platform support and performance. — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)
- Game Dev Tycoon: Greenworks was created for its Steam integration. — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)

### Inferences
- For Tiefstand the pragmatic stack is Electron + a Steamworks binding in the main process + IPC to the renderer, with saves written as real files (JSON) into a user-data folder that Auto-Cloud syncs. Saves kept in localStorage/IndexedDB live inside Chromium's profile database and are not a clean Auto-Cloud target; a file-based save layer is needed for Steam (and helps the browser/itch version export saves).
- The overlay is not cosmetic: friend invites, Remote Play Together invites and the Deck on-screen keyboard go through it. It must be verified on the first technical spike (Windows and Deck/Proton), before any other Steam feature work.
- Shipping only a Windows build and relying on Proton for Deck/SteamOS avoids the native-Linux Electron issues; Valve tests a native Linux build first if one exists (section 5), so a flaky native build is worse than none.
- Vampire Survivors and CrossCode show web tech is enough to launch and chart; the cost appears later as runtime maintenance and performance work, which matters for a tile-based open world with many entities.

### Gaps
- No verified late-2026 commit date for steamworks.js itself (GitHub page did not show it); "stale" rests on the 2024 last-push record and third-party statements.
- No current, maintained Tauri Steamworks plugin was verified; no source confirmed the overlay working in Tauri in 2026.
- WebGPU behaviour in Electron on Deck/Proton was not found.
- Cookie Clicker's Steam wrapper was not verified in this research.
- No source found on how Chromium's Gamepad API interacts with Steam Input inside Electron (glyph detection, Deck controls); needs a hands-on test.

---

## 4. Multiplayer on Steam for a web-tech game

### Takeaway
Players of 2–4 player co-op expect to join through the Steam friends list with no port forwarding; Steam provides lobbies, invites and relayed P2P through the Steamworks SDK, reachable from JavaScript mainly via steamworks-ffi-node. Remote Play Together is the cheapest route if the game has true local/shared-screen co-op, because only the host needs to own the game.

### Cited Findings
- Remote Play Together is enabled automatically for games listed with Local Multiplayer, Local Co-op or Shared/Split Screen; only the host owns and installs the game; friends are invited from the friends list in the Steam overlay, or in-game through `ISteamRemotePlay::BSendRemotePlayTogetherInvite`. — [Steamworks: Remote Play](https://partner.steamgames.com/doc/features/remoteplay) (stored copy 26 Oct 2026)
- steamworks-ffi-node exposes Steam matchmaking (lobbies), Networking Sockets P2P and Networking Utils for the relay network, plus rich presence with friend-join; multiplayer features need two Steam accounts to test. — [steamworks-ffi-node README](https://raw.githubusercontent.com/ArtyProf/steamworks-ffi-node/main/README.md)
- Genre references: Core Keeper supports up to 8-player co-op and sold 250,000 copies in its first Early Access week; Abiotic Factor is 1–6 player co-op. — [PC Gamer on Core Keeper](https://www.pcgamer.com/steams-latest-hit-is-a-co-op-survival-game-blending-stardew-valley-terraria-and-valheim); [Destructoid on Abiotic Factor](https://vip-develop.destructoid.com/?p=513250)
- Valve's 2027 calendar includes a Couch Co-Op Fest on 8–15 February 2027. — [Notebookcheck: Steam events H1 2027](https://www.notebookcheck.net/Valve-announces-Steam-Sales-and-Festivals-for-first-half-of-2027.1344181.0.html)
- Planned PC/console crossplay helped Abiotic Factor's virality at 1.0, per GameDiscoverCo. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-abiotic-factor-rode-a-hot-steam)

### Inferences
- Tiefstand's existing browser netcode (likely WebSocket or WebRTC) can stay as the transport-independent game protocol; for Steam, the session layer (lobby, invite, join-on-friend, NAT traversal via Steam relay) should be Steam's so that players never see IP addresses or room codes. If the browser version must keep cross-play with Steam, a relay/WebSocket server of one's own remains necessary and Steam is only used for invites and rich presence.
- Remote Play Together only helps if the game supports several players on one machine/screen; an online-only co-op design does not qualify.
- Because invites run through the overlay, an Electron build with a broken overlay degrades the co-op join flow (section 3).

### Gaps
- No official source retrieved on Steam Datagram Relay cost/terms for partners, or on maximum Remote Play Together player counts.
- steamworks.js's own networking/matchmaking coverage was not confirmed (the README lists only examples).
- No 2026 data on dedicated-server or relay hosting costs for a small co-op game; no direct comparison of WebRTC P2P versus Steam relay reliability.
- No survey data on what share of survival-craft buyers play co-op.

---

## 5. Steam Deck / SteamOS / Steam Machine compatibility

### Takeaway
In 2026 the programme is "Steam Hardware Compatibility" covering Deck and Steam Machine with one checklist; Verified needs full controller play with correct glyphs, on-screen keyboard for text input, legible text (minimum 9 px, recommended 12 px at 1280x800), no launcher/compat warnings and 30 fps at 800p in the default configuration. For a mouse-and-keyboard-first browser game this is mostly a UI/input project, not a performance one.

### Cited Findings
- Process: Valve tests against a checklist and returns point-by-point results; ratings are shown for Steam Deck, Steam Machine and other SteamOS devices; a Deck-Verified game is automatically Verified on Steam Machine. — [Steamworks: Compatibility review](https://partner.steamgames.com/doc/steamdeck/compat?l=german)
- Input: default configuration must reach all content with Deck controls / Steam Controller inputs; glyphs must match the active device and no mouse/keyboard glyphs may show during controller use (Steam Input API strongly recommended); required text entry must open the Steam on-screen keyboard or offer controller-only entry. — [Steamworks: Steam Hardware compatibility](https://partner.steamgames.com/doc/steamhardware/compat) (stored copy 27 Oct 2026)
- Display (Deck only): must run at a Deck-supported resolution (1280x800 preferred, 1280x720 acceptable); smallest text at least 9 px high at 1280x800, 12 px recommended. Display tests are not run for Steam Machine. — [Steamworks: Steam Hardware compatibility](https://partner.steamgames.com/doc/steamhardware/compat)
- Seamlessness and system support: no "unsupported OS/GPU" warnings; launchers must be fully controller-navigable; Proton-specific blocking bugs lead to Unsupported; performance floor 30 fps at 800p on Deck and 30 fps at 1080p on Steam Machine in default settings. — [Steamworks: Steam Hardware compatibility](https://partner.steamgames.com/doc/steamhardware/compat)
- Review trigger: automatic heuristics, Valve's own selection, or a manual request link that is not yet available to all partners; a normal build review must pass first; a native Linux build is tested first and Proton only if it fails. — [Steamworks: Steam Hardware compatibility](https://partner.steamgames.com/doc/steamhardware/compat)
- Developer advice (Blendo Games, Feb 2026): fix standard font sizes early, test at 1280x800 by counting pixel height, and plan button glyphs early because retrofitting UI late is painful. — [Blendo Games](https://blendogames.com/news/post/2026-02-19-steamdeckverification/)
- SteamDB snapshot quoted for 31 Aug 2026: about 8,939 Verified and 21,067 Playable titles (secondary source). — [Tech-Insider](https://tech-insider.org/?p=29939)
- Core Keeper announced Deck Verified status within two weeks of its Early Access launch. — [PC Gamer](https://www.pcgamer.com/core-keeper-blasts-past-half-a-million-downloads-on-steam)

### Inferences
- A 2D canvas/WebGL game should clear 30 fps at 800p easily; the real work is (1) complete gamepad control of inventory, crafting and building, (2) glyph switching, (3) UI scale so the smallest inventory/tooltip text is at least 12 px at 1280x800, (4) no text-only inputs without on-screen keyboard (world names, chat).
- Item descriptions and inventory tooltips are the typical place where web UIs fall below 9 px on Deck; this links directly to the item-text work covered by other researchers.
- "Playable" instead of "Verified" is the likely first result if any keyboard glyph or small text remains.

### Gaps
- No quantitative source on how much the Verified badge changes sales or wishlists.
- No systematic data on how Electron/Tauri games fare in Deck review; only one anecdote (section 3).
- Steam Machine launch date/installed base not verified in this research.

---

## 6. Platform features players expect

### Takeaway
The baseline bundle is achievements, cloud saves, controller support, a proper settings menu and localisation; of these, languages have the largest measurable reach effect because Steam shows games preferentially to users whose language is supported. German covers under 3 % of Steam users, English about 39 %, Simplified Chinese about 22 %.

### Cited Findings
- Steam language shares (October 2026 survey): English 39.04 %, Simplified Chinese 21.98 %, Russian 10.14 %, Spanish 4.83 %. — [KitGuru](https://www.kitguru.net/gaming/joao-silva/october-steam-survey-reverses-many-of-septembers-biggest-shifts/); [iXBT, 2 Nov 2026](https://ixbt.games/en/news/2026/11/02/valve-nazvala-samye-populiarnye-videokarty-steam-v-oktiabre-2026-goda-i-podtverdila-vaznost-russkoi-lokalizacii.html)
- Further shares from Valve's survey page (late-2026 snapshot, month not shown in the excerpt): German about 2.8 %, Portuguese-Brazil 4.38 %, Japanese 2.43 %, French about 2.3 %, Polish 1.74 %, Korean 1.45 %, Traditional Chinese 1.33 %, Turkish 1.24 %. — [Steam Hardware & Software Survey](https://store.steampowered.com/hwsurvey/devtools/?l=latam)
- The language split is volatile because the survey is unweighted: Simplified Chinese showed 54.60 % in February 2026 and about 31 % in September 2026 before falling back to about 22 %. — [GamingOnLinux, Mar 2026](https://www.gamingonlinux.com/2026/03/steam-survey-for-february-2026-shows-a-big-swing-to-simplified-chinese); [hwbusters](https://hwbusters.com/?p=121916)
- Valve: Steam is more likely to show a game to players who speak a language the game supports; review score only matters for featuring below 40 % positive; wishlists are not an algorithmic factor except for Popular Upcoming, but wishlisters get emails at launch, when leaving Early Access and at discounts of 20 % or more. — [Steamworks: Visibility](https://partner.steamgames.com/doc/marketing/visibility) (stored copy 26 Oct 2026)
- New & Trending membership is decided per country/language region, which is a reason Valve recommends translation. — [How To Market A Game](https://howtomarketagame.com/?p=3244); [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-does-steams-new-and-trending)
- Trading cards: only for games that have met Valve's player-engagement thresholds; assets needed are 5–15 cards (typically 6–10), 6 badge images (levels 1–5 plus foil, 80x80 px), 5 emoticons and 3 profile backgrounds. — [Steamworks: Trading cards](https://partner.steamgames.com/doc/marketing/tradingcards)
- Valve does not publish the threshold ("confidence metric", introduced May 2017); until a game passes it, its achievements also do not count toward profile showcases (secondary source). — [Steam Page Analyzer](https://www.steampageanalyzer.com/blog/steam-achievements-trading-cards)
- Build review verifies that every feature listed on the store page (achievements, cloud, Workshop, languages) really works. — [Steamworks: Review process](https://partner.steamgames.com/doc/store/review_process)
- Chinese players are a relevant audience for co-op survival-craft: GameDiscoverCo notes a large Chinese player share for Abiotic Factor. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-abiotic-factor-rode-a-hot-steam)
- Workshop support is available through the JavaScript bindings (38 Workshop functions in steamworks-ffi-node). — [steamworks-ffi-node README](https://raw.githubusercontent.com/ArtyProf/steamworks-ffi-node/main/README.md)

### Inferences
- German-only is commercially a niche of under 3 % of Steam; English is mandatory for any chart ambition, and Simplified Chinese is the next-largest lever for a co-op survival-craft game. Because all item names and descriptions must be translated, the text system should be key-based (i18n) from the start; AI translation of in-game text also counts as AI-generated localisation under Valve's disclosure wording (section 2).
- Only list features on the store page that are finished; unfinished achievements or cloud saves can fail build review.
- Trading cards cannot be planned for launch; they arrive only after Valve's undisclosed engagement threshold.

### Gaps
- No authoritative 2026 source retrieved for expected settings-menu standards (key rebinding, ultrawide, accessibility); these remain best-practice assumptions rather than cited requirements.
- No data on how many players use Workshop/mods in 2D survival-craft games.
- The exact survey month of the German/French/Japanese figures is unconfirmed.

---

## 7. Marketing and launch mechanics

### Takeaway
2026 changed two pillars of the old playbook: Valve raised the bar for Popular Upcoming and added a Personal Calendar in June 2026, and Steam Next Fest February 2027 was cancelled, making 14–21 June 2027 the next edition (registration by 25 April 2027). The working benchmark is still about 7,000 wishlists as a minimum before launch, with first-week sales around 0.10–0.15 units per wishlist, and the first 10 reviews as the gate to Discovery Queue traffic.

### Cited Findings
**Wishlists, Popular Upcoming, Personal Calendar**
- Chris Zukowski's benchmark page (updated June 2026) keeps 7,000 wishlists as the mark to aim for before launch (also for Early Access); if about 3,000 after six months of effort, he suggests releasing rather than buying ads. — [How To Market A Game: Benchmarks](https://howtomarketagame.com/?p=2505)
- Personal Calendar (new in June 2026): a pre-launch visibility widget; games become eligible roughly 2 months before release; placement depends on wishlists/followers, competing releases and tags; recalculated daily; 100 games shown by default. Estimated tiers: Bronze (Top 250) 5,000–32,000 wishlists, Silver (default Top 100) 8,000–60,000, Gold (Top 50) 50,000–120,000, Diamond (Top 10) 90,000–360,000. — [How To Market A Game: Benchmarks](https://howtomarketagame.com/?p=2505)
- Early data: Personal Calendar delivered far fewer impressions but about three times the store visits of the old Popular Upcoming for two sample games (e.g. 79,820 impressions at 33.83 % CTR = 27,001 visits versus 1,297,384 impressions at 0.81 % = 10,538 visits). — [How To Market A Game: Benchmarks](https://howtomarketagame.com/?p=2505)
- Popular Upcoming after June 2026: one post by the same author says the requirement went from about 7,000 to somewhere around 100,000 wishlists; his benchmark page reports a one-day survey with median 13,270 wishlists (30th percentile 8,470; 70th 20,000) and says 7,000–10,000 still gets brief placement. A game can appear only once. — [HTMAG, 25 Jun 2026](https://howtomarketagame.com/2026/06/25/); contradicted in part by [HTMAG Benchmarks](https://howtomarketagame.com/?p=2505)
- Wishlist earn rates on these surfaces: about 1,000–3,000 per day close to launch, 400–800 per day more than a month out (early estimates). — [How To Market A Game: Benchmarks](https://howtomarketagame.com/?p=2505)

**Conversion and first week**
- GameDiscoverCo (Sept 2024–Sept 2025, games with over 25,000 launch wishlists): median first-week sales are 0.15x launch wishlists; 0.10x for games priced above USD 10; all first-week buyers counted. — [GameDev Reports summary](https://gamedevreports.substack.com/p/gamediscoverco-the-state-of-steam); [GameDiscoverCo](https://newsletter.gamediscover.co/p/the-state-of-steam-wishlist-conversions)
- Older survey medians were 0.2x (average 0.36x), with a range from 1.5 % to over 100 %. — [Game Developer / GameDiscoverCo](https://www.gamedeveloper.com/game-platforms/steam-survey-do-wishlists-and-sales-line-up-meaningfully-)
- Failure examples: a publisher's game with over 11,000 wishlists drew 15 players at launch (Nov 2026); Generation Exile had 35,000 wishlists and under 300 copies at launch. — [Dexerto](https://dexerto.com/gaming/publisher-blames-ai-slop-on-steam-as-their-game-only-gets-15-players-at-launch-3424285); [GameDiscoverCo](https://newsletter.gamediscover.co/p/why-the-low-profile-necesse-hit-a)

**Launch visibility, reviews, Discovery Queue**
- Guaranteed at full release: New Releases page/list, the New Releases Queue (favours titles with the fewest views), wishlist emails; everything else depends on performance. Update Visibility Rounds are available after launch visibility ends, with no frequency limit. — [Steamworks: Visibility](https://partner.steamgames.com/doc/marketing/visibility)
- The first milestone is 10 customer reviews; once reached, Steam starts feeding the game into the Discovery Queue, the main visibility widget. — [How To Market A Game](https://howtomarketagame.com/?p=1859)
- All games get some Discovery Queue exposure at launch (Early Access and full); the queue is driven by wishlists earned in a short period, not by traffic. — [HTMAG: Post-launch Discovery Queue](https://howtomarketagame.com/?p=4504); [HTMAG](https://howtomarketagame.com/?p=3244)

**Next Fest, demos, playtests**
- Steam Next Fest February 2027 (22 Feb–1 Mar) was cancelled on 30 Nov 2026; February registrations were removed automatically; games releasing before 14 June 2027 can no longer take part in any Next Fest. — [KeenGamer](https://www.keengamer.com/articles/news/valve-cancels-the-february-2027-steam-next-fest/); [Steamworks: Feb 2027 page](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/feb_2027?language=english)
- June 2027 edition: 14 June 10:00 PDT to 21 June; registration deadline 25 April 2027; demo build and store page to review by 17 May (for Press Preview from 3 June) or 31 May at the latest; store page must be public; demo must be publicly playable at start; a game can take part only once; next edition planned for October 2027. — [Steamworks: Next Fest June 2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)
- Next Fest October 2026 had over 7,000 demos (secondary). — [GAMES.GG](https://games.gg/news/steam-next-fest-february-2027-canceled/)
- February 2026 Next Fest survey (HTMAG): median wishlists gained were 322 for games entering with 0–999 wishlists, 1,006 with 1,000–9,999, 5,215 with 10,000–99,999 and 12,882 with 100,000+. — [Rec0ded88 citing HTMAG](https://rec0ded88.com/statistics/steam-wishlists/); original series at [HTMAG](https://howtomarketagame.com/2025/03/26/benchmarks-how-many-wishlists-can-i-get-from-steam-next-fest/)
- Zukowski: do not launch a demo and go straight into Next Fest; test and polish it in smaller festivals first. — [How To Market A Game](https://howtomarketagame.com/?p=4587)
- Demos: optional separate store page; with it, players can review the demo; demos show as a button on the main page; since July 2024 a demo can appear in New & Trending and trigger a notification to wishlisters. — [Steamworks: Demos](https://partner.steamgames.com/doc//store/application/demos); [HTMAG, 31 Jul 2024](https://howtomarketagame.com/2024/07/31/what-steams-big-demo-update-means-for-your-marketing-strategy/)
- Steam Playtest: free, separate child appID, signup on the main store page, no reviews, no effect on wishlists, cannot be monetised. — [Steamworks: Steam Playtest](https://partner.steamgames.com/doc/features/playtest)

**Early Access versus full release; genre fit**
- Valve: Early Access is for playable, in-development games worth their price, not for finished games or pre-purchases; no promises about future features; EA titles do not get full launch visibility until 1.0. — [Steamworks: Early Access](https://partner.steamgames.com/doc/store/earlyaccess)
- Valve's visibility presentation says Early Access games are excluded from New & Trending until 1.0; the EA doc says EA titles may appear there. — [Valve visibility PDF](https://steamcdn-a.akamaihd.net/steamcommunity/public/images/steamworks_docs/polish/SteamVisibility.pdf); contradicted by [Steamworks: Early Access](https://partner.steamgames.com/doc/store/earlyaccess)
- Zukowski: "crafty-buildy-simulation-strategy" games are what Steam players favour and what small teams can afford because systems generate hours of play without bespoke content; this is also where Early Access makes sense. Genre and visual style are the biggest marketing decision. — [HTMAG, Dec 2024](https://howtomarketagame.com/2024/12/27/what-are-crafty-buildy-strategy-simulation-games/); [HTMAG](https://howtomarketagame.com/?p=1551)
- Abiotic Factor's publisher released a limited demo despite worries about giving away too much in an open-world survival-craft game; humour and tone were named as part of its appeal. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-abiotic-factor-sold-600k-copies)

### Inferences
- Rough planning arithmetic: 7,000 wishlists at 0.10–0.15x gives about 700–1,050 first-week units (the GDCo median is measured on games above 25,000 wishlists, so small games may deviate strongly). At an assumed price of EUR 10–15, that is a four- to low-five-figure gross first week before Valve's 30 % and refunds.
- With February 2027 gone, the earliest Next Fest is June 2027; working backwards: store page public well before 25 April 2027, demo in review by 17 May 2027, and a release after 21 June 2027. If that is too early for the game's state, October 2027 is the next slot. Because a game gets exactly one Next Fest, entering with fewer than about 1,000–2,000 wishlists wastes it.
- Sequence that fits the sources: itch.io/browser build for feedback, then Steam page (Coming Soon), then Steam Playtest (no review risk), then public demo, smaller festivals (for example the Couch Co-Op Fest if eligible), Next Fest, launch.
- A 5–10 hour story-driven game is content-finite, which argues for a full release (eligible for New & Trending) or a short Early Access only if systemic replayability (procedural world, co-op) carries well beyond the story; a classic long Early Access suits systemic sandboxes like Necesse (EA Dec 2019 to Oct 2025).
- The "over 100,000" versus "7,000–20,000" conflict about Popular Upcoming most likely reflects the split between the front-page tab and the broader calendar surfaces; either way, a small game should plan around the Personal Calendar Bronze/Silver ranges (5,000–8,000+).

### Gaps
- Valve's own June 2026 announcement text on Popular Upcoming/Personal Calendar was not retrieved; thresholds are third-party estimates.
- No sourced 2026 benchmarks for capsule-art click-through, trailer structure or streamer outreach were retrieved; only the AI-key-art backlash (section 2) is documented.
- Median revenue specifically for survival-craft in 2025/2026 not found (only an older VG Insights figure, section 8).
- Exact eligibility rule for June 2027 regarding release date is internally inconsistent on Valve's page.

---

## 8. What "making the Steam charts" realistically requires

### Takeaway
Top Sellers ranks by total revenue per region and New & Trending is a threshold flag given to a small minority of full releases, so charting means concentrated revenue in a short window. In 2026 about 35,900 games were released, the median paid release grossed roughly USD 1,700, and only about 3 % of 2025 releases reached 1,000 reviews; open-world survival craft has one of the best hit rates (about 21 %) but its charting examples launched with wishlists in the hundreds of thousands or after years of Early Access.

### Cited Findings
**How the lists work**
- Top Sellers: based on total revenue including DLC and in-game transactions, localised per region. New & Trending: regional list; a new release that meets a threshold appears automatically at the top and is pushed down by later entries. Popular Upcoming: most-wishlisted unreleased games sorted by release date. — [Valve visibility presentation (PDF)](https://steamcdn-a.akamaihd.net/steamcommunity/public/images/steamworks_docs/polish/SteamVisibility.pdf); [Game World Observer, Sep 2023](https://gameworldobserver.com/2023/09/04/how-steam-visibility-works-algorithms-curated-featuring)
- GameDiscoverCo's reading: New & Trending is a yes/no flag awarded to roughly 5–10 % of weekly releases, decided shortly after release and separately for each of Steam's 20+ country/language regions; Early Access launches are not eligible. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-does-steams-new-and-trending)
- Valve: a title can be bumped off New & Trending quickly when many popular products release at the same time. — [Steamworks: Visibility](https://partner.steamgames.com/doc/marketing/visibility)

**Market size and odds**
- 2026 releases: 35,874 games as of 29 Dec 2026 (SteamDB), about 69 % more than 2025 (21,134); 2026 releases took only 10 % of playtime (Steam Replay, window to 14 Dec); over 80 % of releases reportedly never exceed 10 concurrent players. — [80.lv, 29 Dec 2026](https://80.lv/articles/nearly-100-new-games-launched-on-steam-every-day-in-2026/)
- 2025 release counts differ by source: 20,282 (VG Insights via HTMAG) versus 21,134 (SteamDB via 80.lv). — [HTMAG](https://howtomarketagame.com/?p=5658); [80.lv](https://80.lv/articles/nearly-100-new-games-launched-on-steam-every-day-in-2026/)
- Median gross revenue of a paid 2026 release was about USD 1,728 as of 1 Sept 2026 (review-based estimate, Totally Human Media/VaporLens); the top 1 % take 84.6 % of revenue; only 14.4 % of all titles exceed USD 100,000; the median has fallen for 12 consecutive yearly cohorts. — [Mezha, 1 Oct 2026](https://mezha.ua/en/news/steam-games-statistics-315726/); [Game World Observer, 1 Sep 2026](https://gameworldobserver.com/2026/09/01/the-median-revenue-of-games-on-steam-has-been-declining-for-12-consecutive-years)
- 47.5 % of 2025 releases sold fewer than 100 copies (Gamalytic); over 5,000 games of 2025 did not earn back the USD 100 fee. — [80.lv](https://80.lv/articles/analysts-report-drop-in-game-revenue-on-steam-despite-growing-number-of-releases); [GamesRadar via Yahoo](https://tech.yahoo.com/gaming/articles/over-5-000-games-released-152604830.html)
- Steam grossed an estimated USD 11.1B in H1 2026, but only 21 % came from 2026 releases (29 % in 2024). — [Alinea Analytics](https://alineaanalytics.substack.com/p/steam-is-having-another-record-year); [PC Gamer](https://www.pcgamer.com/uk/gaming-industry/steam-has-raked-in-an-estimated-usd11-1-billion-gross-revenue-so-far-this-year-says-market-analyst-its-biggest-ever-six-months/)
- 2025: 608 of 20,282 releases (2.99 %) reached 1,000 reviews, which typically corresponds to USD 150,000+ revenue. Open World Survival Craft: 15 of 72 releases reached 1,000 reviews (20.8 %; 24.47 % in 2024). — [How To Market A Game, Jan 2026](https://howtomarketagame.com/?p=5658)
- Older VG Insights figure: about 60 open-world survival-craft games per year with median revenue around USD 30,000 (far above the overall median at the time). — [VG Insights via GameDev.net](https://gamedev.net/blogs/entry/2273885-core-keeper-sold-over-1-million-units-in-less-than-4-months-heres-why)

**Reference titles**
- Core Keeper (2D top-down, up to 8 players): 100,000 copies in 48 hours, 250,000 in the first week, over 500,000 in two weeks of Early Access (March 2022); 1.0 peaked at 45,800 concurrent players. — [PC Gamer](https://www.pcgamer.com/steams-latest-hit-is-a-co-op-survival-game-blending-stardew-valley-terraria-and-valheim); [PC Gamer](https://www.pcgamer.com/core-keeper-blasts-past-half-a-million-downloads-on-steam); [GamesRadar](https://www.gamesradar.com/games/survival/minecraft-meets-stardew-valley-in-the-excellent-survival-game-core-keeper-and-its-huge-10-launch-makes-its-creator-feel-he-must-be-dreaming)
- Abiotic Factor: about 200,000 wishlists at Early Access launch (May 2024), 250,000 sold within about two weeks, 600,000 in three months, over 1.4 million by Aug 2025 after 1.0. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-abiotic-factor-sold-600k-copies); [GameDiscoverCo](https://newsletter.gamediscover.co/p/how-abiotic-factor-rode-a-hot-steam)
- Necesse (2D top-down, started solo in 2012, on Steam since Dec 2019, team of 8 by 2025): USD 10 base price, often USD 5–7 on sale; about 2 million copies by its 1.0 (16 Oct 2025) with a 29,500 concurrent peak and a top-20 Top Sellers position; 86.5 % of its players own Terraria; success attributed to deep systems, low price, a 2024 graphics update and very positive reviews. — [GameDiscoverCo](https://newsletter.gamediscover.co/p/why-the-low-profile-necesse-hit-a); [GamesRadar](https://www.gamesradar.com/games/survival/co-op-survival-game-necesse-is-like-terraria-but-top-down-with-an-infinite-world-it-just-left-early-access-and-flew-up-the-steam-charts-with-palworlds-blessing-absolute-banger)

### Inferences
- "Charting" (front-page Top Sellers or New & Trending in major regions) is a top-few-percent outcome. The reference survival-craft titles got there with either six-figure wishlists and publisher support (Abiotic Factor, Core Keeper) or a multi-year Early Access with constant updates and a very low price (Necesse). A realistic first target for a solo AI-assisted project is the Bronze/Silver band: 5,000–10,000 wishlists, 10+ reviews in the first days, 500–1,000 reviews lifetime.
- New & Trending in the German region is a more reachable intermediate goal than global Top Sellers, because the flag is regional; but German-speaking Steam is under 3 % of users, so revenue from it alone is small.
- Because New & Trending excludes Early Access launches, a full-release launch is the only route to that list at first release.
- Price positioning near Necesse/Terraria territory (about USD 10–15 base) is where 2D survival-craft buyers are anchored; a 5–10 hour game priced higher competes against 100+ hour titles.

### Gaps
- Dave the Diver and Dredge wishlist/launch figures were not researched (lower genre relevance); Aquatico omitted.
- No verified wishlist count for Necesse or Core Keeper at launch.
- Revenue thresholds for entering regional Top Sellers on a given day are not published.
- The AI-disclosure share of the 2026 release surge is only partially quantified (49.9 % of October 2026 releases per one analysis).

---

## 10. Alternatives and stepping stones before Steam; coexistence of browser and Steam versions

### Takeaway
A browser/itch.io build is a legitimate first step and can coexist with a Steam version; Steam's own tools for the pre-launch phase are Steam Playtest (no reviews, no wishlist interference) and a demo (optionally with its own page and reviews). The only hard coexistence rules found concern Early Access: the game must not be available elsewhere earlier or cheaper than on Steam.

### Cited Findings
- Steam Playtest: free for developers and players, runs on a child appID linked to the main game, players request access from the main store page, playtest-only users cannot review the main game, wishlists are unaffected, no monetisation; it is not a replacement for Early Access but can run before or alongside it. — [Steamworks: Steam Playtest](https://partner.steamgames.com/doc/features/playtest); [Worthplaying on Valve's 2020 announcement](https://worthplaying.com/article/2020/11/4/news/122732/)
- Demo: own release checklist; optional separate store page that allows user reviews of the demo; always shown as a button on the base game's page. — [Steamworks: Demos](https://partner.steamgames.com/doc//store/application/demos)
- Early Access rules on other storefronts: the game must be on Steam no later than anywhere else, the price must not be higher on Steam than elsewhere, and Early Access expectations must be communicated wherever keys are sold. — [Steamworks: Early Access](https://partner.steamgames.com/doc/store/earlyaccess)
- Next Fest excludes prologues, "chapter 1" releases or demos of content already available to customers. — [Steamworks: Next Fest June 2027](https://partner.steamgames.com/doc/marketing/upcoming_events/nextfest/june_2027)
- A developer's account of releasing first on itch.io and running a separate pre-launch demo on Steam reported wishlists, bug reports, volunteer translations and positive demo reviews without tainting the main game's reviews, plus an unexpected rise in itch.io sales. — [Game Developer](https://www.gamedeveloper.com/business/why-you-need-a-separate-prelaunch-demo-on-steam)
- Zukowski recommends testing a demo at smaller festivals before Next Fest and tracks such festivals. — [How To Market A Game](https://howtomarketagame.com/?p=4587)
- Vampire Survivors began as a web-technology (Phaser) game before its Steam Early Access in December 2021. — [Summer Engine](https://www.summerengine.com/make-great-games/threejs-game-on-steam)

### Inferences
- Suggested staging for Tiefstand: (1) keep the browser build as a free, clearly limited "web demo" (itch.io or own site) with a wishlist link once the Steam page exists; (2) Steam Coming Soon page as early as the art direction is presentable; (3) Steam Playtest to harden the Electron build, co-op joining and Deck input without review exposure; (4) public Steam demo; (5) Next Fest June or October 2027; (6) release.
- If the full game ever launches in Early Access, the browser version must not offer the full game earlier or cheaper; a free browser demo with capped content avoids that conflict, but the "demo of content already available" clause means the Next Fest demo should not be identical to something already sold elsewhere. A free web demo is not "sold", yet the safest reading is to keep the paid full version Steam-first.
- A shared codebase with two build targets (web and Electron) and a file-based save abstraction keeps the browser version alive as a marketing funnel at low extra cost.

### Gaps
- No Valve rule found that addresses a free browser version existing permanently next to a paid Steam version of a non-Early-Access game; the Steam Distribution Agreement itself is under NDA and was not reviewed.
- No 2026 data on itch.io web-demo-to-Steam-wishlist conversion.
- itch.io's current terms for AI-generated content disclosure were not researched.
