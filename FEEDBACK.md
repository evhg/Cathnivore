# Owner feedback

Owner, write anything here at any time: bugs, likes, dislikes, ideas, priorities. Edit this file on GitHub (the `build` branch) or ask Claude in a chat session to add a note. Each session reads the open notes here, after `GOALS.md`; your notes outrank everything in `ROADMAP.md`.

Sessions: handle every note under "Open". When a note is done (or turned into a ROADMAP item), move it to "Handled" with the date and the commit or ROADMAP item. Keep "Handled" to the last 20 notes; move older ones to `docs/archive/`.

## Open

- **2026-12-16 (owner chat): STOPPED. "Close down lane A and lane B. Completely rethink the way we plan, design, build, improve." Every builder session (lane A and lane B) ends at once, with no lock, no commits and no release, until the owner removes this note. There is no end date.** Since then (same day): the owner deleted lane A's routine, lane B's is switched off, and the new direction and way of working are in `GOALS.md` and `CLAUDE.md`. The notes below are about the frozen games and wait for the owner's verdict; they are not a queue.

- 2026-11-02 (owner chat, Cathnivore): **"when I play for the first time and click on campaign I should be in a tutorial that tells me baby step by baby step what to do and why, teaching the game by example; where to click should be super obvious ... what is clickable should be easily identified as clickable through nice design."** The owner session built:
  - **Spotlight coach:** `src/content/tutorial.ts` plus `TutorialCoach.tsx`, 15 steps. It covers chapter 1's first round end to end and the start of round 2, then hands over to free play.
  - **Gating and voice:** everything but the one target is dimmed and blocked. Cath gives the what and the why, with "Tap here" tags.
  - **Skip, replay, resume:** skip and replay from Settings or the chapter card; a reload resumes where it was.
  - **Clickability pass:** actions are raised keys, readings are flat, and the campaign card says "Start here".
  - **Fix along the way:** chapters with Agenda off now play back their enemy turn.
  - **Chapter 2 since done:** it runs the guided coach too (`guided: true` on Word of Mouth, `src/content/chapters.ts`); chapters 3-6 keep the prompt strip. Keep open for the owner's verdict (checked 2026-12-09 lane B).

- 2026-11-02 (owner chat, NIGHT SHIFT live on Chrome, MacBook M3 Max): **"took 10 seconds to show anything ... then an unresponsive error popup from Chrome ... the startup screen animation is very stuttery ... the UI for new/resume is slow ... the background hiss is very unpleasant, remove that ... after I hold Enter with the Ghost it says paused ... approaching the Widowmaker it starts shaking ... love the guard-death slow-mo, but only once per fight ... the big area announcements are obstructive, the areas are very small."** The owner session fixed (commit in the session log):
  - **Load:** about 80 shaders compiled synchronously on the first frames (a 26 s main-thread block under SwiftShader; the 10 s freeze on the Mac). `render/warm.ts` now compiles the exact variants each pass draws (mirror, HDR scene pass, bloom levels, the reflection probe) in the background before the first frame (in parallel where KHR_parallel_shader_compile exists, which includes Chrome on macOS), and skips shader info-log reads in production. Under SwiftShader no shader compiles mid-frame any more; what's left on the first frame is texture upload (fast on a real GPU) and one shadow shader. Pre-uploading textures was tried and dropped: combined with the frame warm-up it left the title street unrendered.
  - **Boot:** "Night Shift" and a compositor-driven loading line paint from the HTML before any script, and stay until the street draws.
  - **Stutter:** the title has dynamic resolution (the game's AutoScale), so the 60 fps cap holds evenly.
  - **Hiss:** the rain-noise beds are gone, on the title and in game.
  - **"Paused" after a keyboard start:** a desktop job now starts on a quiet "Click to play" line, not the pause menu (a key can't capture the mouse).
  - **Widowmaker shaking:** the take prompt no longer flickers as the head bob grazes the case rim, it eases instead of jittering, and gun LODs have hysteresis.
  - **Slow-mo:** the last-enemy slow motion and the kill-cams share one 45 s cooldown, about one a fight.
  - **Area banners:** crossing the market's quarters shows no full-screen title; a newly opened wing gets one subtitle line, once a visit.

  Keep open until the owner confirms it's fluid on the Mac. **Next:** profile frame pacing on real hardware with the perf overlay. The title runs a full-resolution mirror pass, 2048 soft shadows every frame and 14k rain particles; if it's still not smooth, halve the title mirror's resolution and refresh shadows every second frame on the title. *(Done 2026-11-03, lane B: the title, gate and class pick run the world in a calm mode, a half-resolution mirror and shadows every second frame; a job restores full rates. Title draw calls 279 -> 205 at D on high, and about 1.5x the frames under SwiftShader (`scripts/cathode-title-perf.mjs`). Still open for the owner's verdict on the Mac.)*

- 2026-11-08 (owner chat, NIGHT SHIFT on iPhone, the flyover fight): **"it's very hard to see the enemy? looks blurry? Would be good to have a really simple tutorial."** The owner session: (1) the 3D renders at 2x on phones (was 1.5x, which on a 3x screen drew the street at 40%, 24% under dynamic resolution; dynamic resolution and thermal rescue still pull it down when needed); (2) the enemy rim on phones is brighter (phoneGain 2.8 -> 4); (3) the touch buttons keep their word (FIRE, AIM, SWAP: plan item 44's wordless rings left her guessing); (4) the first job's touch lessons are plain one-step lines and the button each names glows until pressed (`Input.coach`); in the flyover fight the marker rides the nearest Enforcer. **Next (open):** check on the phone that the street reads and the frame rate holds at 2x; if the enemies still get lost, give the first job's men a stronger silhouette. *(2026-11-08 05:30 lane B: on a phone the enemy rim now runs hot toward white (`LOOK.rim.phoneWhite` 0.38 of the way from the faction orange), because the orange rim matched the street's sodium lamps behind the men and they sank into the glow; staged phone firefight at 844x390 3x before/after: the far men stand clear of the lamp bokeh, the near ones keep a warm edge. Desktop unchanged. Still open for the owner's check on the phone.)* *(2026-11-11 11:16 lane A, a likely root cause: the game's dynamic resolution was fed the frame interval but judged it against slow > 15.5 ms, so on a 60 Hz screen (iPhone Safari's rate) every on-time 16.7 ms frame read as slow: the street fell to 0.6 and into the 0.4 'thermal rescue' (shadows cut too) within seconds even on a phone holding 60 fps. Now slow means missed vsyncs (over 18 ms) and on-time frames bring it back to full (`gameDynOptions`); the title and class pick had the same fault against their 30 fps cap (item 317). Still open for the owner's check on the phone.)*

- 2026-11-04 (owner chat, NIGHT SHIFT live): **"waited for 10 seconds, clicked, pressed enter, clicked everywhere, but screen seems to be frozen. New case, entered as ghost."** It was stuck on "Click to play" because the click that takes the mouse only listened on the 3D canvas, and the game's screen layer covers the canvas. Fixed by the owner session: any click or key (except Esc) outside the pause card now takes the mouse; if the browser refuses the lock, the pause menu opens instead. Desktop also no longer shows the touch "Tap to reload" label. Done, released as an urgent live fix.

- 2026-10-15 (owner chat, after playing CATHODE on a 5K desktop): **"Focus on combat mechanics, look and feel, the weapons and enemy design, and make the visuals when getting hit, being wounded and dying very high quality. Spend at least a week on this. Work on it non-stop."** The owner's points:
  - **Name:** doesn't like the name "CATHODE"; a new name is coming.
  - **Front door:** still feels budget, especially the loading screen, the menus and the start screen. Take inspiration from real AAA game designs.
  - **Takedown:** the first enemy is easy to take down but very unsatisfying.
  - **First weapon:** easily missed; the owner didn't know there was an indicator. On a 5K screen the UI and indicators are too small.
  - **Hits:** no feedback when shooting.
  - **Cover:** "Can the enemy be hit if I can see it behind something?" Bullets do stop at cover (`rays.cast` against colliders), but nothing tells the player.
  - **Enemies:** look very basic.
  - **Pistol:** the design and the shooting animation are far from AAA.

  This became ROADMAP Phase C, top priority for every session until it is done (at least a week). Spec: `docs/design/cathode-combat.md`. Keep this note open until Phase C is done.

- 2026-10-20 (owner chat, with screenshots of the live CATHODE title, death screen and phone rotate prompt): **"evaluate the style typescript and fonts… these look like a 5 year old made them. How are these aaa game design?"** This became milestone C13T in `docs/design/cathode-combat.md`. It replaces CATHODE's type system and UI language: two families at most, one accent colour, no boxed or web-page idioms, and an independent critique against AAA references. It runs right after C13. (C13T shipped live 2026-10-21 at 767b904. Keep open for the owner's verdict.)

- 2026-10-11 (owner chat): **"I noticed fonts and css is especially rudimentary in your designs. Take it to the next level of AAA games."** This became ROADMAP Phase U (`docs/design/aaa-ui.md`): its own type and material identity per game, a shared foundation and 14 milestones. (Keep open until Phase U is done.)

- 2026-10-09 (owner chat, answers to five questions): **New direction. It overrides older priorities and the screenshot-critique planning loop.**
  1. **Game split:** about 70% of sessions on CATHODE; the other 30% go to Hedgerow depth. Cathnivore and Runnel get bug fixes only.
  2. **CATHODE next: real districts.** The clinic (act 2, Vane), Hollowell Plaza (act 3, Pell), the Board Tower (act 4) and the Hollow Vault (act 5) become separate walkable places, each with its own look, lighting, music variant, enemy type and boss arena. Their story jobs move into them. Today they are just strips of the one street. ROADMAP Phase D.
  3. **Small polish is batched:** at most one polish session a day, fixing a batch of small items together. Every other ROADMAP item must be something a player would notice: a feature, a place, a mechanic or a big visual upgrade. Don't plan micro-items like "centre a card" or "thicker bar" as separate items.
  4. **Hedgerow depth** in the 30%: answer the open round 2–3 notes. Levels look and play the same, and the strategy is shallow. ROADMAP Phase H.
  5. **Releases at milestones only:** release when a whole milestone is finished and the gates pass, for example a complete district or a complete Hedgerow feature. No releases of half-built work. Bug fixes to live games may still be released.

  (Standing until the owner changes it.)

- 2026-09-28: Keep improving and beautifying the games indefinitely, especially Cathnivore, so the vision and scope become world-class. (Standing instruction; don't move this to "Handled".)
- 2026-09-28: Postpone the iPhone App Store launch until the games are truly impressive. (Standing; the owner reopens it here.)
- 2026-09-28: Cath should look like a hot mom: classy and cute. (Interpreted tastefully in VISION.md's character bible: stylish, elegant, warm, never suggestive. ROADMAP 1.)
- 2026-09-28: Cath must be a prime figure in each game. (ROADMAP 1-5. Standing for future games.)
- 2026-10-02: **Hedgerow is pretty boring. Make it less boring. Really put effort in and bring it to the level where people would pay 50 USD for it.** (Top priority over ROADMAP until done. The owner's chat session shipped the first big pass on 2026-10-02, live at `aadfc2c`: Cath as a hero unit, 22 tower specialisations, targeting, early calls, an aimed pie, boss signature moves, painted acts, sprites, particles, a new build UI, the journey map, graphic-novel scenes, the Seed Bank and music. Sessions continue with ROADMAP 35-39 and judge every change against "would someone pay 50 USD for this?": Kingdom Rush is the bar.)

- 2026-10-02 (round 2, after playing): **Hedgerow:** at level 16 it's super easy. The winning strategy is simplistic and the same every level. Every level looks almost exactly the same. Upgrades are unclear: show stats for each specialisation. Speed resets every level (keep it). On iPhone, a fully upgraded unit suddenly squeezes the game area. Moving Cath on iPhone isn't user friendly. The story dialog reads as gibberish and AI slop: rewrite it properly. Can't click Send wave right away. The graphics feel cheap: aim for StarCraft 2 type visuals. Micro-managing towers is interesting, but it should stay an auto-chess type game where the player mostly watches. (Answered by the owner's chat session 2026-10-02 09:28-12:30 UTC: ROADMAP 40-43, 36, 39. Keep this open until the owner's next playtest; follow-ups are ROADMAP 44-46.)

- 2026-10-02 (round 3, after playing): **Hedgerow:** fix the early acts so Scarecrow spam doesn't win. Level 31 is very boring again; levels look the same: the same 5 structures, limited upgrades, the route is always simple and similar. The 3D graphics are very simplistic. No deeper strategy: maybe RPG-style progression with attributes and skill points. iPhone runs smooth but sometimes you have to scroll to reach a button. Ideas: combine towers into megastructures; ambushes; explain Pie/Auto/Neighbours when you hover (or press) them; background music is boring, make it synthier (like Diamond Veins, French 79); upgrade Cath, and 1-on-1 boss battles. "What else should we build?" (Answered by the owner's chat session 2026-10-02 15:22-19:30 UTC: ROADMAP 47, design doc section 6; suggestions for what to build next are ROADMAP 48-54. Keep open until the owner's next playtest.)

- 2026-10-03 (owner chat): **Build CATHODE, the fourth game:**
  - a noir cyberpunk first-person shooter-RPG, R-rated and violent, for Cyberpunk 2077 players;
  - Diablo II skill trees, attributes, classes and dual classes;
  - DOOM/Unreal weapon classes with upgrades that synergise with the class and skills;
  - long-range stealth kills;
  - the iPhone 17 Pro Max is the minimum spec, and the graphics go as close to Unreal Engine 5 as a browser allows.

  "I'm okay with month long, start building. Push the limits." Design: `docs/design/cathode.md`; plan: ROADMAP Phase 6 (63–80), which comes before every other ROADMAP item until done. Keep this note open.

## Handled

- 2026-10-29 (owner chat): **"Turn cathnivore.com into a portfolio of apps"** (Kinetiq, SwitchBot/Sleep Lab, the Cathnivore games, Kicksmash; more will follow). Keep Kinetiq behind a password gate (at `/kinetiq`), move the games landing page to `/games`, and the family office website may link here as our AI incubator portfolio. Done the same day: `/` is the portfolio (`portfolio/`, cards in `portfolio/src/apps.ts`), the games page is at `/games/`, and `/kinetiq` is a server-side password gate (`api/kinetiq.ts`). Also: NIGHT SHIFT shipped 2026-10-28; no trademark search needed (personal use, owner).
- 2026-10-28 (owner chat): **CATHODE's new name is NIGHT SHIFT.** The owner turned down MOTHER'S RUIN, STRIKETHROUGH, HOLLOWELL, LAST ORDERS, MAIDEN NAME, RAIN CHECK, WIDOW'S PEAK and HUSH. Do ROADMAP C12 (`docs/design/cathode-combat.md` C12) with this name now: logotype, favicon, page copy, landing card, the 18+ gate, a redirect from `/cathode/` to the new path, and the trademark-search note in `DECISIONS.md`. If the search finds a clash, log it in `DECISIONS.md` and still ship NIGHT SHIFT unless the clash is a video game. Done 2026-10-28 (ROADMAP C12, 0ec6ccb).
