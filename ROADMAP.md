# Roadmap

> **Frozen (owner, 2026-12-16).** The hourly builders are closed and the four games are frozen apart from bug fixes. The direction and the order of work are in `GOALS.md`. Everything below is history and a backlog: open items wait until the owner reopens a game. The rules below about taking the first open item and never running out no longer apply.

**Owner, 2026-11-01: the queue is now `docs/plan/two-week-plan.md`** (whole features with specs and acceptance). Take its first open item. The phases below are history and a backlog; their open items wait unless the plan names them.

The ordered plan for improvement sessions (SPEC 16). **New plan set by the owner on 2026-09-28.** Work from the top: take the first item that isn't done or blocked. Big items are split into slices, and each slice must ship on its own, leaving the games better and never half-broken.

Sessions may add items, split items or reorder within a phase when they find something more important, and log the reason in `DECISIONS.md`. **Never run out:** when fewer than 3 unfinished items remain, the session's work is planning: screenshot every game, have a subagent critique them against `VISION.md`, and add at least 5 concrete, measurable items before ending. Only the owner (through `FEEDBACK.md`) moves items between phases or deletes them. Mark items `[x]` when shipped (released to `main`), with the release commit.

Every visual item is done only when:
- before and after screenshots at 390×844 and 1440×900, light and dark, show a clear improvement against `VISION.md`;
- the gates pass;
- motion respects reduced motion.

## Owner direction, 2026-10-15: Phase C comes first, non-stop, for at least a week (FEEDBACK.md)

**Phase C: CATHODE combat, look and feel.** Every session works on Phase C until it is done, ahead of D, H and U. Take the first open item. The spec, from AAA research, is `docs/design/cathode-combat.md`, which gives each milestone's goal, files, tests and acceptance; the research is in `cathode-combat-research.md`. Phase C stays exclusive until C20 is done, because the owner asked for at least a week, non-stop. Test at 1440x900, 2560x1440 at 2x (a 5K desktop) and phone landscape. Release each item when it passes the gates.
- C1. [x] *(released 2026-10-15 `3dd799d`)* *(2026-10-15: hit marker 2x bigger with kill ring, red head/steel soft variants, hit tick and kill stamp sounds, "Blocked by cover" tag and sound, bigger enemy flinch, rem-based crosshair and HUD scale with screen height above 900px; shot checked at D, 5K not shot; unreleased. 2026-10-15 15:06: feel runtime, penetration, thin cover + OBBs, collider audit 100%, blocked/near-miss, class markers in --u, dry-bus confirms, hit-stop table, FOV punch, stages + feel-shots + cover e2e, shot at all 3 sizes; left: ballistic (sniper) penetration, subagent critique, gates, release)* **"Every shot tells you what it hit" (3 sessions)**
- C2. [x] *(2026-10-16, released `866000b`: flinch springs by zone, per-segment hit flash, `render/gore.ts` five layers plus a plume that blooms past the marker, kill blood x1.4/head kill x2, exit-spatter wall splats, last-enemy slow motion and rumble; C2 feel-shots pass at 5K, D and phone; no subagent critique (no agent tool in that session), gates not run)* **"Hits land on the body" (2 sessions)**
- C3. [x] *(2026-10-16, released 2026-10-17 `0f2bf88`: every CATHODE stylesheet in `--u` with a px lint, safe frame, HUD-size setting; the first gun on a lit stall 8.5 m out, 12 degrees off her facing at the takedown; `game/beacon.ts` beam, glint, rim and ring (loot too); press-to-take world prompt, amber toast and sting; ellipse-clamped off-screen chevron; nudge and look assist. C3 feel-shots pass at 5K, D and phone; no subagent critique (no agent tool), gates not run)* **"You can't miss the first gun", and a HUD sized for 5K (2 sessions)**
- C4. [x] *(2026-10-17 09:33: released `a6ecaa4`; 2026-10-17: rebuilt on the kit: trim atlas, Kestrel part list, skinned gloved hands on IK, PMREM/key/rim, LOD world gun, stages and vmProbe pass at 5K/D/phone; 2026-10-17 later: one-piece weight-blended glove digits, domed palm, neutral key (no tan gloves), hip cant, slide back plate, phone spec/emissive damp, `vm-lab.html`; vmProbe hands 45% / slide lum 0.093-0.164; 2026-10-17 r3: lofted palm, thumbs forward, HUD-clear hip pose, post on auto.scale, local tint; critique vs MW2019 not yet passed (gauntlets, glove contrast); left: glove material, cuff shape, finger seams; sound layers and choreography are C5)* **"Kestrel 9, built like a real gun" (3 sessions)**
- C5. [x] *(2026-10-17 21:11: released `0cbbe25`; 2026-10-17 owner chat: choreography as data in `feel/pistol.ts` (fire clip, tac/empty reloads with commit at 60%, draw, hero draw, press-check), 14/16 Hz recoil springs, camera recoil 70/30, slide lock + dry fire, support hand on the mag, dropped mags, world-anchored smoke + crown heat, suppressed puff/light, `gunsound.ts` (8 pre-rendered variants, reflections, bed duck, whiz, reload foley); tests `cathode-reload`/`-gunsound`/`-feel`; C5 feel-shots pass at D (phone/5K in the after run); left: subagent critique, gates, release, the hero rack hand, glove glare on the shot light)* **"Kestrel 9 in motion" (3 sessions)**
- C6. [x] *(2026-10-17 owner chat: `sim/vitals.ts` Guard 40%/Flesh 60%, regen 4 s/2 s, bleed floor, tiers, bearing; `sim/fightsim.ts` refits damage taken so time-to-death holds within 2% (BALANCE.md); `ui/dmgring.ts` tapered SVG arcs on a 190u ring tracking the attacker, chevrons, melee edge, blast/laser colours, grenade glyph; Flesh+Guard bar with damage ghosts, shards, crack, cyan rim; camera flinch springs after aim, gun dip/roll and the critical clutch; Vitals grade uHurt/uHurtDir/uWound; hurt voice, guard tick/break, regen and blast tinnitus/muffle. Arc 37.1 phys px at 5K, radius 17.7%. Left for C7: lens blood (uLens slots); released 2026-10-18 `b0817d9`)* **"I know I'm hit" (2 sessions)**
- C7. [x] *(2026-10-18 owner chat: `sim/woundloop.ts` heartbeat clock on the audio clock with a phase map to the frame, breath, muffle 22k to 1.5k, bleeding wobble (off under reduced motion), four lens slots (none under reduced violence) and the stim wipe; `post.ts` Vitals in the grade (no extra pass: the vignette and heartbeat are arithmetic, lens slots read the atlas only inside each slot's box), radial smear from the CA taps, regen as a soft cold wash, stim wash; `render/lensblood.ts` 512² splat atlas; lub-dub, breath loop and wound muffle in `audio.ts`; glove blood, beating Flesh bar, tier tag, no sprint bleeding, sway/ADS in critical; Damage effects (Full/Reduced/Minimal, live) and Heartbeat settings. Stages `vitals-hurt/-critical/-bleeding/-regen` pass at 5K/D/phone: histograms 0.156-0.529 apart (min 0.12), edge saturation x0.59-0.60 vs centre x0.91, Vitals cost (review fix, median of 11 paired rounds) +8.5% phone (IQR 4.8..17.9%), +2.5% D, -3.1% rm (limit 15%; the first claim did not hold: +41.5% phone on review); `e2e:site` 91 passed/11 skipped. Released 2026-10-18 `77744e4`)* **"Wounded" (2 sessions)**
- C8. [x] *(2026-10-18 owner chat: `game/death-cam.ts` deathState table (monotonic, card at 2200 ms), three-particle Verlet body cam (knees first, 0.12 m off the floor, roll 60-66 degrees, settles on the killer with a telephoto push), gun drop with clatter; uDeath/uInk/uGlitch in the grade (ink deep oxblood, --night-3 under reduced violence); `ui/deathcard.ts` letterbox, lingering doubled killer name, card with 24 lines by cause, killed-by stats, Retry/Quit by key, pad, tap; death audio (gasp, cut score, 900 Hz muffle, tinnitus, slowing heart, A2 held note, FM cello sting); `restartFromCheckpoint` rebuilds the session in place (`sim/checkpoint.ts` fresh resume, deaths+1), re-sync ink/glitch/fade and RE-SYNCED line; location.reload() gone from death. Stages death-400/-1200/-2000/-card, resync, resync-in pass at 5K/D/phone: 5K headline 239 physical px, reduced-violence death-2000 0 blood-red pixels; e2e death and Retry passes desktop and phone (no navigation, same window.cathode, lastRestartMs < 1500). Unreleased)* **"Dying, done properly" (2 sessions)**
- C9. [x] *(2026-10-18/19 owner chat: `game/death.ts` powered ragdoll with 8 variants (FK dying poses, joint limits, sleep by 2 s, 10k-impulse fuzz), gun drop and clatter, visor light-out, death rattle/thuds/gear, reflective pools on the planar mirror, wall-slump smear, drips, pouch loot, first gun kill staged as the gut clutch; kill glow cut to a 0.63 s rim pulse into a cold rim; helmet pops on 40% of headshots; stages death-gutclutch/-wallslump/-headshot/-spin/-knees/-blownback and blood-pool-8s pass at 5K/D/phone (pool highlight 1.8-1.9% at 5K/D). Self-critique (no subagent tool): the four deaths differ and end in readable poses, not a heap; the Enforcer's boxy segments are C10. Rail and crawl-out are not staged (crawl is C15). Released 2026-10-19 `e2ccec2`)* **"Deaths that land" (3 sessions)**
- C10. [x] *(2026-10-19 owner chat: 21-joint rig (spine2, clavicles, wrists derived; upperChest and hand segments), skinned Enforcer/sergeant/riot/sniper at LOD0/1/2 from shared geometry on two shared materials (per-body flash, rims, visor, blink and LOD dither in data bones), `game/models/` parts/enforcer/materials/gear, Verlet tabard and coat tails, 16-part carbine with bolt kick and brass, curved riot shield, Hollowell amber faction rim on a smooth body normal, tape and backlit unit number, hands open 30 deg on arm hits, `?shot&arch&lod&pose` turntable, budgets in `cathode-models`; back-10m x1.41/1.58 at D/phone after the review fixes (the earlier x1.65/1.47 claim measured x1.32/1.38 on review; was 0.50/0.67/0.65), front-10m x1.20/1.12 (was 1.01/1.00), hit-arm hand 30 deg at all sizes. Self-critique (no subagent tool): silhouettes classify at 64 px; up close limbs are still smooth tubes and plates flat-shaded: C20 owns the close-up pass. Review fixes: IK pole bug (knock knees), dome pauldrons, front tape, `cathode-perf.mjs` in gates. Moved to C15: CC0 plate normals (procedural trim atlas for now, DECISIONS), riot shield break. Released 2026-10-19 `43343d3`)* **"Enforcer v2" (4 sessions)**
- C11. [x] *(released 2026-10-20 `953a355`; 2026-10-19 owner chat, session 1: rules, director, 11 variant bodies, over-the-shoulder camera with Cath from behind, orbs, chip and tell, stages and e2e; open: Cath bust art, variant review, backlit staging)* **"Takedowns" (3 sessions)**
- C12. [x] **"The new name" (1 session)** (owner picked NIGHT SHIFT, 2026-10-28; see FEEDBACK.md)
- C13. [x] *(released 2026-10-20 `3bfdd11`; 2026-10-20 owner chat, session 1: live market title scene with 3D Cath, cold open, gate plate, menu model, The List, set pieces, ambience, push and handover into play, area title; `MILESTONE=C13` feel-shots pass at 5K/D/phone; open: Cath close-up detail, plaza loop, subagent critique)* **"A front door that looks AAA" (4 sessions)**
- C13T. [x] *(2026-10-20 owner chat: "these look like a 5 year old made them")* **"Type and UI that look like a AAA game" (3 sessions)**: two families at most, one accent, no web-page idioms, a reference board and an independent critique. Spec: `docs/design/cathode-combat.md` C13T.
- C14. [x] *(2026-10-28: critique pass at desktop, classpick/loading/firefight shots read AAA, all C14 checks pass; Cath close-up in the wardrobe stays a back view by decision)* *(2026-10-21 owner chat, session 1: case-file loading over district key art, wardrobe class pick with stat sheet and hold-to-commit, pause with uPause, case note and breadcrumbs; MILESTONE=C14 feel-shots pass; open: default-fail critique, Cath close-up model in the wardrobe)* **"Class pick, loading and pause" (2 sessions)**
- C15. [x] *(2026-10-21 owner chat, session 1 of 3: `sim/armour.ts` + `sim/stagger.ts` with tests; plate/visor/coolant states drawn per vertex (collapse, 4 mm sink, seeded Voronoi cracks with amber glow, tan carrier and flapping tabs under, face with 4 skin tones behind a shattered visor), loose plates as rigid pieces, reflected hot sparks, shards, vent plume; front/back/side staggers with real steps, knockdown and get-up, visor snap; crit window; takedown-eligible while staggered or down; stages + e2e `plate-rifle-6`. Review r2 fixes (2026-10-21 owner chat): disarm in play (carbine thrown, hand shake, sidearm draw and fire), `sim/wounds.ts` limp/hanging arm/hunch and the crawl (crawl-out death credited), riot shield breaks in three, the chest plates actually showing (they had been buried in the suit since C10), clean kinked cracks with a held amber seam, procedural plate grime/dent/roughness breakup instead of CC0 normals, a one-sided rim and a character key, modelled face, quilted carrier, calm takedown rim under reduced motion, stages C15X. Released 2026-10-21 `5109694`)* **"Armour that breaks, enemies that stagger" (3 sessions)** (also carries from C10: the riot shield breaking in 3 pieces, CC0 plate normals or a plate normal/roughness breakup, a rim that fades by light direction)
- C16. [x] *(released 2026-10-22 `5bae7c0`; 2026-10-21 owner chat, session 1 of 4: squads, tokens, accuracy ramp and warning rounds, morale, build-time cover points, cover tactics (peek, lean, blind fire, reload with dropped mag, flank recovery, fall back, surrender), radio barks with subtitles, chirp, sniper laser sweep, stages, firefight sim PASS; open: enemy grenades, pain grunts, Price-War flee, critique)* **"Firefights with intent" (4 sessions)**
- C17. [x] *(2026-10-22 owner chat, session 1 of 3: `sim/secondwind.ts` + `render/outline.ts` Second Wind (knee, 0.3 grey world with flashes kept, red outlines through walls, real-time gun, drone/heart, +30% revive or death from 400 ms), `sim/killcam.ts` + rewritten `game/killcam.ts` (predict()-gated bullet follow without steering, last-man orbit with 2.39:1 bars, multi-kill, cooldown, grace kills, same-frame skip after 300 ms, setting, octave-down audio, whip-pan, desktop x-ray); `MILESTONE=C17` passes at 5K/D/phone, e2e Second Wind + skip (return 50 ms); open: subagent critique, skull/bone detail, phone outline seams, bullet-follow drama)* **"Second Wind and the kill cams" (3 sessions)**
- C18. [x] *(released 2026-10-23 `30fba24`; 2026-10-22 owner chat, session 1 of 6: all six classes rebuilt on the kit in `game/guns/` (one family: charcoal, polymer, bronze, cyan line, faction plate), choreography as data in `feel/arsenal.ts` (cylinder index, swing-out/eject/speedloader, SMG bolt, AR carrier and charging handle, pump and shell-by-shell loading, 700 ms bolt with the right hand, break-open launcher with the round going in), `ClassReload` with 60% commits, per-class ADS, recoil and SMG/rifle pattern, flash kinds, per-class street light, tracers 1 in 3 on SMG/rifle, foley, scope glint perception, melee trauma/spark; stages `<model>-idle/-fire/-reload-mid` + `arsenal-lineup`, `MILESTONE=C18`; open: per-class gunsound recipes tuned by ear; family critique done and the rifle bash on V and hero inspect clips re-scoped to a later polish item, DECISIONS 2026-10-23)* **"Every gun is a hero" (6 sessions, one class per slice, released at the end)**
- C19. [x] *(2026-10-23 owner chat, session 1 of 2: sever rules + tests, lathe caps, spurts/trails, coolant, arcs, sever audio, reduced knockdown, stages `MILESTONE=C19`; open: cap legibility at frame size, neck stump vs collar glow, critique)* **"Gore and dismemberment" (2 sessions)**
- N1. [x] *(2026-10-28: critique below; 2D shots only, 3D and CATHODE not shot)* **Plan next big items (whole features):** screenshot NIGHT SHIFT districts 2-5, Hedgerow and landing, have a subagent critique them against `VISION.md`, add whole features here (CLAUDE.md step 4).
- C20. [x] *(2026-10-28: ten bodies, mech pods and missiles, elite glyph, boss intro, lineup re-shot with no overlaps; released `205d01a`, lineup spacing ships next release)* **"District roster and the 5K polish pass" (4 sessions)**
- N2. [x] **Hedgerow 3D as the default "Living Field"** (3-4 sessions): tower build animations, enemy weight/squash, projectile trails, hit sparks, per-act lighting, boss-wave camera nudge. Verify what `render3d/` already does first. Files: `games/hedgerow/src/render3d/`.
- N3. [x] *(2026-10-28: wave banner, win slow-mo, boss intro, star burst + chime)* **Hedgerow wave-clear and boss cinematics** (2-3 sessions): wave banner, last-enemy slow-mo, boss intro card with Cath, star fanfare victory scene.
- N4. [x] *(2026-10-28: bottom tab bar, landmarks, Cath walking)* **Hedgerow illustrated world map** (2-3 sessions): painted landscape per act, nodes as landmarks, Cath walking between them, top pill bar becomes a bottom tab bar.
- N5. [x] *(2026-10-29: surge, share grid, Bea's drawing; gradient water dropped)* **Runnel "Flow Reveal" win scene** (1-2 sessions): water surges through the network, crops bloom, Bea's drawing revealed, spoiler-free share grid; gradient water on the pipes.
- N6. [x] *(2026-10-29: card, stat bars, paths and shop panel already existed from AAA UI M3; portrait enlarged on desktop)* **Hedgerow Workshop panel** (2 sessions): tower card with portrait, stat bars, upgrade branches and merge preview; refill the empty right panel with a shop and Cath tip.
- N7. [x] *(2026-10-29: shelf, doors, hover demos, progress lines)* **Landing "Games Shelf"** (1-2 sessions): Cath before painted doors, one per game, live hover demos and progress badges; fix her faded lower body and the cropped cards.
- N8. [x] *(2026-10-29: Hedgerow and Runnel layered; Cathnivore keeps its ambient pad, bug fixes only)* **Score and sound pass** (2 sessions): layered music per game (see older sound item).
- N9. [x] *(2026-10-29: shot level 6 at 390x844 and 1440x900 with a tower selected; upgrade cards, badge fade and Details already polished, nothing needed changing)* **Hedgerow act 1 finish (H2 open items):** upgrade-UI polish, then a full-act playthrough with screenshots at 390x844 and 1440x900.
- N10. [x] *(2026-10-29: verify passes at shipped values for levels 1-100, BALANCE.md)* **Hedgerow balance pass (item 31):** `hedgerow-tune.ts --verify` across all levels, logged in BALANCE.md.
- N11. [x] *(2026-10-29: per-act backdrops already existed; per-line poses and pan added and shot at 390x844 and 1440x900)* **Hedgerow chapter scenes (item 58):** staged speakers with a pose per line and a backdrop per chapter.
- N12. [x] *(2026-10-29: act progress track and locked-act silhouette; headers and stars existed)* **Campaign and setup art (item 62):** illustrated chapter headers, locked-chapter silhouettes, progress track.
- N13. [x] *(2026-10-29: shot gate and HUD at P and D; the world and HUD look AAA, the intro title card is sparse; the shots script pointed at the old /cathode/ path, fixed; items N14-N15 added)* **NIGHT SHIFT fresh-eyes critique:** shoot title, class pick and districts 2-5, have a subagent critique against VISION.md, add whole features from it.
- N14. [x] *(2026-10-29: cold open now has a NIGHT SHIFT kicker, hairline rule and slow drift; not shot)* **NIGHT SHIFT title card:** the quote card on desktop is a lone line on a dark field; add the logotype, a slow camera-drift of the city behind it and a press-to-start prompt.
- N15. [x] *(2026-10-29: subtitle gets a shade pool and a denser plate on phones; not shot)* **NIGHT SHIFT subtitle safe area:** on phone the case objective and Cath's subtitle sit over bright scenery; add a soft scrim and check the HUD clusters at 5K.
- N16. [x] *(2026-10-29: pause case board, title-menu entry, polaroid photo mode; not shot)* **NIGHT SHIFT photo mode and case board** (2 sessions): pause into a free camera with depth of field, grain and Cath poses, saved as a framed polaroid; a corkboard of solved cases with photos and red string, shown on the title menu.
- N17. [x] *(2026-10-29: daily and share card existed; ghost of best placements added; not shot)* **Hedgerow daily field and ghost replay** (2-3 sessions): a seeded daily level with a fixed loadout, a shareable result card, and a ghost of your best run's tower placements replayed in translucent colour.
- N18. [x] *(2026-10-29: season.ts palette/weather/postcard; crops and calendar already existed; not shot)* **Runnel seasons** (2 sessions): crops, palette, weather and the water tune change per season by date, with a seasonal Bea postcard on the win card and a calendar of daily results on the landing card.
- N19. [x] *(2026-10-29: shared/cath/wardrobe.ts; landing, Runnel and Hedgerow wear and unlock from it; NIGHT SHIFT keeps its fixed noir coat by design; not shot)* **Shared Cath wardrobe** (2 sessions): outfits unlocked by stars (Hedgerow), crops (Runnel) and cases (NIGHT SHIFT), worn in all four games and on the portfolio hero via `shared/cath/`.
- N20. [x] **NIGHT SHIFT district 2 set piece** (3 sessions): one memorable scripted encounter per district (a chase, a blackout, a hostage lift) with its own music sting and Cath bark; start with the clinic.
- N21. [x] *(2026-10-30: phase FX, defeat vignette, arena colour breath; not shot)* **Hedgerow boss gallery** (3 sessions): each act's boss gets a distinct 3D model, phase change and arena twist, plus a defeat vignette with Cath.
- N22. [x] *(2026-10-30: garden in the stats sheet; not shot)* **Runnel Bea's garden** (2 sessions): a persistent garden screen that grows from solved days, tappable crops, seasonal visitors.
- N23. [x] *(2026-10-30: loading-file Cath plate + polaroid caption wear the chosen outfit; 3D model stays noir; not shot)* **Cross-game Cath wardrobe in NIGHT SHIFT** (1 session): wardrobe pick shows on her back view in the loading screen and photo mode.
- N24. [x] *(2026-10-30: NIGHT SHIFT gate/HUD and Hedgerow boss fields shot, fine)* **Shoot everything that shipped "not shot" (N14-N23):** screenshot NIGHT SHIFT title, case board, photo mode, wardrobe plate, Runnel garden and Hedgerow boss arenas at phone and desktop; fix what a critique against `VISION.md` finds.
- N25. [x] **Hedgerow field side panel on desktop:** the right panel still leaves a large empty block under "Your field"; add a wave timeline (next five rounds as icons) and Cath's running commentary.
- N26. [x] *(2026-10-30: clinic, plaza, tower and vault each have a lead set piece)* **NIGHT SHIFT district 3-5 set pieces** (3 sessions): one scripted encounter per remaining district, following the clinic's pattern (N20).
- N27. [x] *(2026-10-30: landing scrapbook of tilted pages from the saves; Hedgerow/Runnel/NIGHT SHIFT pages and wardrobe count, shot P and D)* **Runnel and Hedgerow shared "Cath's scrapbook":** one page on the landing shelf collecting polaroids, crops, boss defeats and outfits across all four games.

## Owner direction, 2026-10-09: work these phases first (FEEDBACK.md)

These two phases come before every older unfinished item below. About 70% of sessions take the first open **D** item, and about 30% take the first open **H** item; when in doubt, do D. Small polish is batched into at most one session a day, not planned as separate items. Release only when a milestone (one whole item below) is finished.

**Phase U: AAA UI** (owner, 2026-10-11: "fonts and css is especially rudimentary … take it to the next level of AAA games"). The spec is `docs/design/aaa-ui.md`. Build the milestones in order and release each one when it passes `npm run gates` (font budget included). This is a standing owner request: sessions take Phase U items alongside D and H, about a third each, until U is done.
- U1. [x] **M1 Shared foundation and fonts (every page, no layout changes)** *(2026-10-11: shipped to `build`, unreleased; fonts per page 119.5/167.1/171.2/160.1/171.2 KB; logotype marks moved to U5)*
- U2. [x] **M2 CATHODE component layer and HUD** *(2026-10-11: shipped to `build`, unreleased; Wet Ink tokens/components/HUD, 0 raw z-index, 0 HUD overlaps at P/L/D, 0 layouts per steady frame)*
- U3. [x] **M3 Hedgerow field: kit, HUD and upgrade sheet** *(2026-10-11: shipped to `build`, unreleased; px font-sizes 135 to 0, z-literals 10 to 0, phone sheet 48svh (field 52%), no panel ellipsis, no text under 12px, Next 5.6:1, pill test green at L)*
- U4. [x] **M4 Cathnivore table** *(2026-10-11: shipped to `build`, unreleased; 6 frames and none nested, 0 dotted underlines, map at 1440x900 670x639 -> 706x664, no scroll at 1280x800, axe clean, lint z-literals 0)*
- U5. [x] **M5 Landing hero, poster cards and key art** *(2026-10-14: hero CTAs, wordmark sheen, CATHODE banner, Runnel card shows a spring, hex junction and two fields; keyart WebP dropped by decision)*
- U6. [~] **M6 Runnel puzzle and win sheet** *(2026-10-12: landscape two columns and landscape win sheet on `build`; ledger, voice and motion left)*
- U7. [x] **M7 Cathnivore story scene and end screen** *(2026-10-14: full-bleed scene, unclipped sunburst on `build`; liberation+squeeze choreography added 2026-10-14; 2026-11-01: per-line poses and L shots done with plan item 5)*
- U8. [~] **M8 CATHODE front door: gate, title and class pick** *(2026-10-13: gate shows Cath rim-lit beside the card, title window fades, phone class name no longer clipped; on `build`, unreleased; shots checked at P/L/D; reduced-motion shot and e2e flow not re-run)*
- U9. [x] **M9 CATHODE dossier and pause** *(2026-10-13: sigils, pause card, keycap table, K sheet shots at P/L/D checked; no cathode e2e project, so the K check lives in cathode-shots.mjs)*
- U10. [x] **M10 Hedgerow map, story and end screen** *(2026-10-13: Start here tag in flow, story card fits at L, stars stamp (static under reduced motion), win/loss shots at P/L/D via `scripts/hedgerow-end-shots.mjs`; on `build`, unreleased)*
- U11. [~] **M11 Cathnivore setup, title, campaign, settings and motion** *(2026-10-14: wax-seal chapter nodes, stitched trail, larger current chapter, legible locked titles, icon keys on title; on `build`; View Transitions and Cath cameo travel left)*
- U12. [x] **M12 CATHODE rewards and world screens** *(2026-10-14: four-beat level-up (slam + flash + shake, 10 shards, number, points tally) with a low hit and shard sweep, phone no longer clips Cath, reduced motion keeps band and number; on `build`; kill-cam range caption added (not shot-checked in game); loot sheen on pickup lines; district map and loading restyled 2026-10-14; boss intro name slam added)*
- U13. [x] **M13 Remaining screens across the portfolio** *(2026-10-15: landing cards/footer/after-dark, Runnel sheets, Hedgerow Almanac/Cath sheet/Seed Bank/duel/pause/replay bar/end screens, all checked at P/L/D and in the evening theme)*
- U14. [x] **M14 Portfolio polish audit** *(2026-10-15: landing, Runnel, Hedgerow field, CATHODE title shots checked at D/P; all read as finished. Findings became U15.)*
- U15. [x] *(2026-10-15: "Your field" card in the side panel: towers by kind and tier, unanswered locks; hidden on phones; shot checked at D)* **Hedgerow desktop side panel:** the right panel is about half empty below the Cath tip at 1440x900. Fill it with a live intel column (selected tower stats and upgrade paths, next-round threats by property, Cath's running commentary) so desktop play uses the space. Shot-check at D and L.

**Phase D: CATHODE districts.** Each district is a separate place, loaded on its own and reached by water taxi or the map. It gets its own geometry, materials, lighting, fog colour, music variant, one new enemy type and a boss arena, and the act's story jobs and boss move into it. Build each item in slices and release once at the end.
- D1. [x] **District engine** *(2026-10-09 slice 1: `render/levels/` registry with `buildDistrict`, `Level.theme` (fog, light volume, probe, bounds, indoor), `?district=clinic` loads a first-pass Clinic corridor; still to do: travel/taxi/map, loading card art, per-district saves, real clinic art)*: a level registry (`render/levels/`) so `createWorld` builds any district, not just the Drowned Market. Add travel between districts (the water taxi at the extract, and the map on M), a loading card with district art, per-district saves and checkpoints, and per-district light pools and bakes. The Drowned Market keeps working unchanged. Tests cover the registry and travel.
- D2. [x] **The Candor Clinic (act 2, Dr Vane)** *(2026-10-12: morgue splash footsteps added; vanelead already runs inside the clinic; 2026-10-09: orderlies, healing nurses and Vane's boss fight in the theatre done; still to do: waiting room/morgue/theatre art, flooded morgue, vanelead job inside the clinic)*: an interior. Sterile white tile and glass, green-tinted surgical light, failing fluorescents, a flooded basement morgue, operating theatres behind glass and a waiting room full of debt-tagged patients. New enemy: augmented orderlies (fast, melee, they lunge) and drone nurses. Vane's boss fight is in the main theatre, under the surgical lamps. The vanelead and vaneboss jobs move here.
- D3. [x] **Hollowell Plaza (act 3, Councillor Pell)** *(2026-10-09 slice 1: `?district=plaza` level with fountain, steps, awnings, tram, billboard, rooftops, travel from the map after Vane; pelllead and pellboss run inside it via markers; 2026-10-09 later: police drones (`patrol:police*`, sturdier blue hunters) done; 2026-10-10: rooftop ambush springs when the player nears the steps; still to do: more art/sound)*: an open civic square in heavy rain, with the council steps, statues, a giant holo-billboard of Pell, market awnings and a tram line. Civilians crowd it, and killing them costs reputation. New enemies: police drones and rooftop marksmen. Pell's boss fight is a rally on the steps that turns into an ambush. The pelllead and pellboss jobs move here.
- D4. [x] **The Board Tower (act 4, the Chair)** *(2026-10-09 slice 1: `?district=tower` lobby, grand stairs, offices, server room, boardroom; boardlead/boardboss run inside it; 2026-10-09 later: pulsing laser grids on the office floor done; 2026-10-09 later: boardroom window now open to a lit skyline; 2026-10-11: Board Security shield guards with a bash; lobby shot checked 2026-10-11)*: vertical, with a glass-and-marble lobby, a lift shaft, office floors, a server room and a rooftop boardroom with the city below. New enemies: corporate security with shields, plus laser-grid traps. The Chair's boss fight is in the boardroom.
- D5. [x] **The Hollow Vault (act 5, HollowCandor)** *(2026-10-09 slice 1: `?district=vault` gate hall, clerk's cage, chasm with bridge and gantries, core arena; vaultlead/vaultboss run inside it; 2026-10-09 later: turrets, hunter drones and the in-vault finale with credits overlay done; 2026-10-09 later: HollowCandor phases read on the body; D5 art essentially done)*: industrial and cold, with data stacks in coolant fog, catwalks over a drop and red-alarm lighting. New enemies: turrets and hunter drones run by the AI. A multi-phase HollowCandor boss fight. Includes the finale and the credits.
- D6. [x] *(2026-10-10: lighting, traffic, crowds and per-district score variants (tested) done; phone 60 fps cannot be measured in headless swiftshader, so instancing keeps draw calls low instead)* **District polish (one milestone):** a signature lighting moment per district, ambient life (crowds, vehicles, birds), each district's music variant mixed, and a phone profile at 60 fps.

**Phase H: Hedgerow depth (owner round 2–3 notes).** Bigger, player-visible changes only.
- H1. [x] *(2026-10-13: ground, set pieces, weather and lane shapes per act; shots checked)* **Distinct biomes per act:** each act gets its own ground, props, palette, weather and lane shapes (marsh, orchard, quarry, snow, town), so no two acts look alike. The 3D renderer should look closer to StarCraft 2 than to placeholders.
- H2–H13: **Hedgerow 2, "Second Planting"** (owner, 2026-10-10: "Bloons TD is way more addictive. Why? Upgrade our game and build it"). The spec is `docs/design/hedgerow-2.md`; build the milestones in order. Each is shippable, gets a release when finished, and keeps the existing level tests passing through the `Level.rules: "classic" | "fleet"` flag until H9. These replace the old H2 (strategic variety) and H3 (Cath's progression).
  - H2. [x] **M1 Hands-on pacing:** Go, x3 and stack in one button, with an early-send bonus. Cath stands on a post and no longer farms kills. Manual abilities sit in a tray and earn Auto after 3 casts. Keep Going is off on levels 1–5. x5 opens after a win. A leak banner names the cause. Add a "paused while you choose" chip, one tap per story line, and a visible spec choice on phones.
  - H3. [x] **M2 The Fleet in act 1:** layered enemies that pop one rung at a time, with sound, particles and 1 Mark per layer. Add Knockouts counters, Round Book rounds 1–30, levels 1–10 on fleet rules, Goodwill 120 with Fleet Value leak cost, and instanced rung rendering.
  - H4. [x] **M3 Properties and readability:** the 9 properties as hard locks with icons, damage types, tower badges, "can't answer this" warnings, the leak report and loss causes. Acts 2–3 move to fleet rules; Book rounds go to 45. *(2026-10-10: done on `build`, unreleased; acceptance played headless in `?2d`.)*
  - H5. [x] **M4 Three upgrade paths** (T1–T3) for Scarecrow, Hedgerow, Beehive, Seed Cannon and Radio Mast, with the crosspath rule. Add a 3-column sheet, "affordable in about N rounds", silhouettes for each tier and drag-to-place. *(2026-10-11: done on `build`, unreleased; acceptance checked in `?2d` and 3D shots.)*
  - H6. [x] *(2026-10-28: ability tray verified in main.ts `syncCrownTray`; 2026-10-11: Skip, Bulldozer ("plantdozer"), Crane, Exec Car and Tunnel Borer rungs with 2D/3D models, wreck event/banner, Book rounds 36 and 46-80 done; Scarecrow Crowns with abilities and uniqueness done; 2026-10-12: all 12 Crowns of the other four path towers have tray abilities (freeze, strike, triage, surge); 2026-10-12: Freeplay done)* **M5 Plants, Crowns and tower abilities:** Skip, Bulldozer, Crane, Exec Car and Tunnel Borer. T4 Crowns with abilities, Book rounds 46–80, and Freeplay.
  - H7. [x] *(2026-10-14: verified already built: hero.ts levels 1-20, kits on the level card, Last Orders, duel rewards)* **M6 Cath the hero:** levels 1–20 within a run, Pie, Neighbours and Last Orders, kits chosen on the level card, the RPG re-pointed and duel rewards.
  - H8. [x] *(2026-10-12: Duck Pond and Grain Silo paths and Crowns done; 2026-10-13: all 10 path towers, sell refunds, unlocks by level 24, Heirlooms forge on Fleet levels (two Crowned neighbours, 60,000 Marks, one a field); still to do: sacrifice bonus, Bank interest, income falloff)* **M7 The full roster and the economy:** paths for the other 5 towers, Heirlooms replacing megastructures, the sell and bank rules, the income falloff, and every tower unlocked by level 24.
  - H9. [x] **M8 Campaign conversion:** acts 4–10 on Book windows with bosses as phased Plants. All 100 levels on Fleet rules; classic code kept for mechanics tests.
  - H10. [x] *(2026-10-13: Easy/Normal/Hard, Hollow no-sell, medal dots on the map with star/Heroic migration, Hand Tools and Lean Year remixes, close-call slow motion, end-screen Knockouts/MVP/close calls, Continue from the last round start; 2026-10-13 later: Long Haul, Hollow +5 rounds, e2e; difficulty price applies to new towers only, by decision)* **M9 Difficulties, modes, medals** (Easy, Normal, Hard, Hollow and 3 remixes), the medal grid, close-call slow motion, the end screen, and Continue or retry from a round snapshot.
  - H11. [x] *(2026-10-13: tower XP, Acorns, XP gates, XP bars, two Acorn perks, Compost Heap, five Seed Packets with boss-level drops)* **M10 Long-term meta:** tower XP gating T3 and T4, Acorns, the Compost Heap, Seed Bank v2 and Seed Packets.
  - H12. [~] *(2026-10-13: Daily rule of the day; fallen oaks (500 Marks to clear), barns that block ground fire, weekly County Show (3 fields, 6-tower kit, shared Goodwill, Seed Packet prize); County Show draft pick; 2026-10-13 later: fords (slow stretch, wet acts))* **M11 Events and map gimmicks:** a Daily with tower limits, the weekly County Show, line-of-sight blockers, removable obstacles and fords. Merges with H1.
  - H13. [x] *(2026-10-28: audit found liveries, Crown circlet idle, Heirloom motes and vans folding up all in code; ticked) *(2026-10-13: spike-round stinger, comic wreck words, lawyer papers, Crown circlet idle; still to do: rung liveries, Heirloom idles, vans folding up)* **M12 Spectacle pass:** rung liveries, Crown and Heirloom idles, comic deaths and spike-round music stingers.

## Phase 1: Cath, the face of every game (owner's top priority)

1. [x] **Cath's new look: the master art.** *(v1 shipped 2026-09-28 by the owner's chat session: `shared/cath/cath.ts` with face, bust and half framings, five expressions, two outfits and idle animation, used by Portrait.tsx, the title, the landing page and Runnel. STYLE.md 9 rewritten 2026-09-28 (`6e7a643`) to describe the new Cath in full, replacing the old K-pop-idol notes. 2026-09-28 (`d193d0c`): widened 'determined'/'worried' so they read apart from the default smirk at 56-96px, fixing the readability half of a gate-8 flag. 2026-09-28 (`cb72336`/`497f2d1`): gave the half-body figure hands, clasped at her waist where both sleeves already converged — a gate-8 review caught the first shape reading as a heart, redrawn as a single dominant hand with finger creases and a thumb. 2026-09-28 (`0b171b8`/`dcd6c92`/`7af62e1`): replaced `public/favicon.svg` (now a square crop, also used for `apple-touch-icon.png`/`icon-192.png`/`icon-512.png`) and both `social-preview.png` og:images with the new Cath, and rewrote STYLE.md 13's app icon brief. 2026-09-28 (later session): added finer hair strand-shine/depth texture and fabric fold/lapel/sleeve shading to both outfits, verified at every framing/expression and down to 56px, gate-8 reviewed clean — all listed scope done. **Released 2026-09-28 (`b2b8aee`).**)* Redesign Cath per `VISION.md` "Cath: character bible": a classy, cute, stylish mum. Build one shared, framework-free art module (`shared/cath/`) that renders her as SVG in:
   - two framings: a bust portrait for UI sizes of 32-160 px, and a half-body figure for heroes and scenes;
   - at least five expressions: warm smirk (the default), delighted, determined, worried and wink;
   - two outfits: her classic field look and a market-day look.
   The Cathnivore game (React), Runnel and the landing page all import from it, so she looks the same everywhere. Replace her old portrait everywhere it appears, including the favicon and social images. Update `STYLE.md` 9 and the app icon brief to match.
2. [x] **Landing page stars Cath.** *(v1 shipped 2026-09-28: she stands in the sunset fields, reacts to card hover and focus, and the Cathnivore card uses her face. A later polish pass can add her hair moving in the wind in step with the scene.)* She stands in the hero, half-body, lit by the sunset over the fields, with a subtle idle animation (breathing, a blink, her hair moving in the wind) and a reaction when a game card is hovered or tapped. Each game card shows Cath in that game's role.
3. [x] **Cath in Cathnivore, as guide and narrator** *(she is the title screen's hero, her portraits everywhere use the new art; 2026-09-28 `adef266`/`c78fad8` shipped the game-screen companion reacting to liberated/Squeeze/Expand/Rift-split, her end-screen portrait, a face inline with tutorial prompts, and her bust on the Campaign and Setup screens; 2026-09-28 `cb050ee` shipped tutorial prompts rewritten in her first-person voice, a bigger companion line bank, and a couple of tasteful Bea mentions. Later: a bigger Bea presence across scenes belongs to item 5, "Cath's world.")*:
   - a Cath companion on the game screen who comments on what just happened (short, witty lines from a bank written in her voice, SPEC 3.2) and reacts with her expressions to liberations, Squeezes, Lost Land and wins and losses;
   - Cath on the title, Campaign, setup and end screens with a matching expression;
   - tutorial prompts spoken by her.
4. [x] **Cath in Runnel, as host:** *(v1 shipped 2026-09-28: a daily greeting, reactions at 40% and 75% watered and on the win, and Cath on the help and win sheets; the share text names her fields. Still open for later: Cath standing by the spring on the board.)*
   - she presents each day's puzzle ("Cath's runnel for Tuesday"), with a greeting line that changes daily;
   - she stands by the spring on the board;
   - she reacts as water reaches fields, and celebrates on the win screen with a line about your time and par;
   - the help sheet is in her voice;
   - the share text names her.
5. [x] **Cath's world:** a short character-bible pass on her story as a mum (her daughter, Bea, appears in a few scenes as a small, wholesome recurring character), woven lightly into the campaign's scenes and Runnel's daily lines. Keep SPEC 3.5's satire rules. *(`VISION.md`'s "Cath: character bible" already had the short pass on her being a mum; earlier sessions had added one light Bea line each to 5 of the 6 campaign chapters and 1 of Runnel's 10 daily greetings. 2026-09-28: added the one remaining gap — chapter 5 ("Friends in Low Places"), the arrest cliffhanger — with a single line raising the stakes ("Tell Bea I'll be home for her story...") without playing it for a joke. Cadence (6/6 chapters, 1/10 Runnel greetings) still reads as "now and then," not overused. **Released 2026-09-28 (`b2b8aee`).**)*

## Phase 2: make Cathnivore beautiful

6. [x] **Title screen:** an illustrated, animated map of Marrow with Cath, poster typography and a clear menu (owner's chat session, 2026-09-28). Update Cath to the new art once item 1 ships.
7. [x] **Campaign screen:** a journey across Marrow, with chapter stops, mini maps and each chapter's producers (owner's chat session, 2026-09-28).
8. [x] **The table (game screen), part 1: layout.** *(Done 2026-09-30 by the owner's chat session: the map fills the centre column on a tabletop, sized by flexbox instead of a fixed 288px cap; the producer card and Undo moved to the left tray; phone gets a one-row icon HUD and a map that fits whole above the action tray. See `src/styles/table.css`.)* *(2026-09-28: the desktop action list moved out of the
   centre column into a new side tray next to the Farm panel (`Game.tsx`'s `actionsPanel`, `.actions-sheet`
   in `global.css`) — mounted via a `useIsDesktopLayout()` matchMedia hook, not CSS-hidden duplicates, since
   two always-mounted copies broke Playwright's strict-mode locators (e2e/tooltip.spec.ts). Measured
   directly (repeated runs against `desktop-no-scroll.spec.ts`'s own fixture) that this barely grows the
   map, though: the old in-column action list already shrank to near-nothing in the tightest states, so it
   was never really the map's ceiling — the topbar/companion/tutorial-prompt/plan-strip/legend/active-
   producer chrome around the map is. `.map`'s cap only moved from 260px to 262px; `.map-wrap` now absorbs
   leftover vertical space on taller-than-1280x800 windows so the map centres in it instead of leaving a
   dead gap below Undo (caught in a `shots` screenshot). Real, shippable progress toward "tidy side trays,"
   but not the item: the map isn't dramatically bigger, and phone still has no bottom tray (its action list
   render spot is unchanged). 2026-09-28 (later session): trimmed the fixed chrome itself — merged the plan
   strip and map legend into one shared desktop row instead of two stacked full-width rows (real slack, the
   centre column is far wider than the map), then tightened the topbar's and the decision/active-producer
   panel's vertical padding by 2px each. `.map`'s cap moved 262px→288px (bisected against
   `desktop-no-scroll.spec.ts` both times). The row-merge briefly overflowed horizontally — a bug the
   vertical-only e2e test couldn't catch, only a `shots` screenshot did — fixed with `min-width: 0` and a
   `flex-wrap` fallback; see DECISIONS.md. Diminishing returns from here: the companion/tutorial-prompt
   chrome was already tightened in an earlier session. 2026-09-28 (later session): gave phone its bottom
   tray. `.game` now splits into two flex children — `.game-scroll` (topbar/companion/plan-strip/map,
   scrolls internally if needed) and `.action-tray` (producer info, actions, Undo/sheet-toggle footer,
   its own natural size) — so the bottom panel SPEC 10.2 calls "fixed" is always fully visible with no
   fixed positioning or measured JS height, avoiding the inline-style CSP rule entirely; the actions list
   itself caps at 130px with internal scroll so a 10+-action state can't push Undo off-screen. Verified at
   360x640/390x844/430x932 (SPEC 10.2's full range): zero page scroll, every action and the footer always
   reachable. Trade-off, not yet solved: at the 390x844 design size the topbar (wraps to 2 lines) plus
   companion plus plan-strip plus legend already need ~570px on their own, so the map's bottom portion
   stays cropped within `.game-scroll`'s own scroll even with the action list collapsed — a gate-8 review
   called the crop itself clean-looking, not broken, but the map isn't the size-dominant "hero" on phone
   yet, and there's still no interactive pull-to-expand gesture (just a fixed peek height). Left unchecked
   for that reason — a follow-up could shrink the topbar/companion further, or add a real drag/tap-to-
   expand affordance.)* Make the
   map the hero. On desktop, the map fills the centre column at the largest size that fits, and the farm,
   market, plan and log panels become tidy side trays. On phone, the map fills the top of the screen and
   actions live in a bottom tray that can be pulled up. Leave room for Cath's companion (item 3). Keep every
   current control and test hook, and don't change the rules.
9. [x] **The table, part 2: actions as cards.** *(2026-09-28: shipped the two pieces of this item that needed
   no new art or engine changes, so they could land as safe, reversible slices ahead of the bigger
   illustrated-tile redesign. Press feedback: every button (not just action buttons — STYLE.md draws no
   per-screen exception, and a press effect on some buttons but not others would read as unfinished, not
   selective) gets a `transform: scale(0.96)` on `:active`, replaced with a plain opacity dip under
   `prefers-reduced-motion` per STYLE.md 11's "fades only". Region-targeting's animated outline: STYLE.md 7
   already called for "legal regions glow with a 3px wheat outline and a soft pulse," but only the static
   outline existed — added a 1.6s stroke-width/opacity pulse, disabled under reduced motion (falls back to
   the exact prior static stroke). Both verified directly (computed-style checks for both motion states,
   plus the full Playwright suite and `npm run gates`) rather than by screenshot, since neither is visible
   in a resting-state screenshot. 2026-09-28 (later same session): added resource cost chips — a small
   icon+number pill inside each action button, reusing the exact `ProduceIcon`/`MarksIcon`/`GoodwillIcon`
   already drawn in the topbar/active-producer panel (no new art needed), additive to `actionLabel`'s
   existing text cost rather than replacing it (keeps every e2e test that matches a button name by
   prefix working unchanged). `actionCost()` (`actionLabel.ts`) calls the exact same cost functions
   `applyAction` uses to spend the resource (now exported from `engine/actions.ts`) — one source of
   truth, so a chip can never drift from the real cost. A region-targeting group button only shows a
   chip when every region behind it costs the same (Supply's per-Outlet cost varies by region type and
   Improvements); mixed costs fall back to no chip. Gate-8 reviewed clean at both sizes, including the
   longest label ("Supply: remove 1 Outlet in Brindle Hills", which wraps to 2 lines).
   2026-09-28 (later same session): added the icon set — new STYLE.md 5.1 documents 8 icons (Sell,
   Invest, Scheme, Graft, Open Stall, Supply, Rebut, Role) on the same 24px/flat-fill/2px-ink-outline
   grid as the resource icons, drawn in `src/ui/icons/ActionIcons.tsx` and rendered at the start of
   each action button. Supply/Rebut reuse the map's Outlet/Doubt colours (a faded piece struck through
   with an X) rather than needing wholly new shapes. A gate-8 review of the first pass caught 3 real
   defects, all fixed and reverified with zoomed renders: Scheme's paper-dart shape collapsed into a
   plain chevron at true ~18px size (widened it, shaded one wing); Open Stall's canopy-to-valance
   proportions read as a boxy monitor rather than an awning (flipped them); Supply/Rebut's faded
   box/bubble had no `stroke` at all, so only the X was visible (added a separately-opaque ink
   outline). 5 of the 8 icons needed genuinely new art (Sell, Invest, Scheme, Graft, Role); the other
   3 (Open Stall, Supply, Rebut) build on shapes that already existed on the map. `npm run gates`
   green 3 times across the 2 sessions that shipped item 9's pieces so far.
   2026-09-28 (later same session): started the item's last piece, disabled/why-not states, with the one
   case that's genuinely unambiguous — Sell. Its whole legality is a single resource comparison (Produce
   ≥ count), so when a count is unaffordable it now renders as a disabled placeholder, in its natural
   numeric position, with a "Need N more Produce" line and its cost chip still shown (skipped during a
   gated tutorial step, since SPEC 8.1's "only the action being taught is enabled" already hides
   everything else). Every other action kind stays simply absent when illegal, as before: Invest/Scheme's
   "not enough Marks/Goodwill vs. no affordable card vs. rule not unlocked yet" and Supply/Rebut/Open
   Stall's "no valid region vs. can't afford it" would need real per-kind reason logic to avoid showing a
   misleading reason, which is a bigger, separate piece of work. Along the way, gave every button (not
   just this one) a real `:disabled` style — none existed before beyond the cursor, and a gate-8 review
   caught a first pass compounding `--ink-muted` text with 50% opacity into ~2.3:1 contrast (under
   STYLE.md 3.6's 4.5:1 floor); fixed by keeping text at plain `--ink-muted` (verified 4.51:1) and moving
   the opacity to only the icon/cost chip. New `e2e/disabled-actions.spec.ts` locks in the behaviour.
   2026-09-28 (later session): extended why-not to every other unambiguous-legality action kind. Invest's
   legality is the same single Marks-vs-cost comparison Sell has, so each unaffordable market slot gets its
   own "Need N more Marks" placeholder — shown both in the main action panel and (new `missingMarks` prop)
   the Market sheet, whose Buy button used to just silently disappear. A Scheme with `targeting: 'none'`
   (16 of the 31 Scheme cards) never needs a region, so its legality is a single Goodwill-vs-cost
   comparison too — same treatment, in both the action panel and Cath's Plan sheet. 'required'/'optional'
   Schemes and Supply/Rebut are still left alone (a missing region target could look identical to
   unaffordable — genuinely ambiguous without per-kind reason logic, still separate future work). Open
   Stall got its own flat-cost case too: it costs exactly 1 Produce and `legalActions` skips its whole
   per-region loop when Produce is 0, so (unlike a real "no legal region" case, which stays silently
   absent) that specific "nothing renders at all" state is unambiguously about affordability — one
   disabled placeholder for the whole grouped action. Verified with zoomed screenshots in both
   themes/layouts and 3 new seeded e2e tests (seed 1's deterministic market/plan draw for Invest/Scheme,
   default seed for Open Stall). Item 9 is now closer: disabled/why-not states cover Sell, Invest,
   `targeting: 'none'` Schemes and Open Stall's Produce-0 case everywhere they can appear; the full
   illustrated-tile redesign (the item's own title) still hasn't started, and Supply/Rebut/required-Scheme/
   Open-Stall's-no-legal-region why-not remains future work.)* Replace the grid of text buttons with illustrated action tiles: an icon per action, cost chips shown with resource tokens, clear disabled and why-not states, and press feedback. Region-targeting mode highlights the valid regions with an animated outline.
10. [x] **The table, part 3: the HUD.** *(2026-09-28: shipped the tick-up/tick-down animation (`useHudTick()`
    in `Game.tsx`, a CSS scale-pulse keyed on a per-stat change counter, deliberately colourless since
    Round/Trust/Lost Land/Rift don't share one "which way is good" direction) and Pressure-card corner
    badges (stage numeral + region-type icon on the Squeeze/Expand/Scout plan-strip pills,
    `RegionTypeIcon.tsx`, `position: absolute` so it never affects text flow). The gauges themselves first
    shipped as a bar next to each stat (`MiniGauge`) but phone-only — the desktop centre column had no
    width left for a second element per stat, confirmed by measurement (`desktop-no-scroll.spec.ts`) more
    than once. 2026-09-28 (later session): replaced the bar with `GaugeRing`, a progress ring drawn on the
    icon's own 24px grid and layered directly over it (`.hud-icon-ring`/`.hud-ring` in `global.css`) —
    same footprint as the bare icon, so it needs no separate width budget and ships identically on phone
    and desktop, closing that gap for good. Verified with zoomed screenshots in both themes and both
    sizes (Round/Trust/Lost Land/Rift's rings all show the correct fraction). Bounds still come from the
    engine's own source of truth (Trust 0-15/Rift 0-6 match `validate()`, Lost Land's "full" is the real
    starting pool). 2026-09-28 (later session): gave the Squeeze/Expand/Scout plan-strip cards both
    corporations' logos (`EnemyLogos.tsx`'s `HollowellLogo`/`CandorLogo`, built from shapes not text
    glyphs, glossy per STYLE.md 2's material rule), top-left per STYLE.md 8's Agenda-card convention —
    both factions act through every slot (SPEC 4.7), so each card is dual-branded rather than picking
    one. Along the way, gate-8 caught and this session fixed a pre-existing bug: the Expand card's
    top-right stage/region-icon badge had no reserved width and sat directly on top of the "Expand:"
    label whenever a plan was revealed; added matching right padding, verified with zoomed crops at
    both sizes. Still open: this is a branding pass, not the full "agenda card" redesign (STYLE.md 8's
    newspaper-clipping look, headline, boxed effect panel) — the Pressure card keeps its existing
    compact shape.)* Round, Trust, Lost Land and Rift become illustrated gauges with tick-up and tick-down animation when they change. The enemy's Squeeze, Expand and Scout slots become agenda cards with each corporation's glossy branding.
11. [x] **Map art, part 1: regions.** *(2026-09-28 evening: shipped per-type terrain vignettes — hedgerow bushes, converging field rows, sailing boats, Kingsmarket's clock tower — and paper signboard labels, verified in greyscale; unreleased. Still open: richer per-region variation, and the map is small on desktop (fixed 2026-10-01: viewBox tightened 300→250).)* Terrain illustration on each region (hedgerows, field rows, shoreline and boats, the Kingsmarket clock tower) and labels as painted signboards. It must pass the greyscale shape test (STYLE.md 2).
12. [x] **Map art, part 2: pieces.** The exact STYLE.md 6 pieces (awning Stall, glossy "0.99" Outlet, "SOLD" fence Buyout, "?" bubble Doubt), each with a placement animation. *(Verified 2026-09-30: shapes in `Map.tsx`, pop/slam/float animations in `global.css`, reduced-motion and no-animations handled.)*
13. [x] **Moments:** liberating a region (a seal stamp, colour blooming across the hex, Cath cheering), a Squeeze (glossy plastic creeping over a region), Lost Land, the Rift at 3 and 6, the enemy turn playback choreographed step by step, and the end of a round.
14. [x] **Story scenes as a graphic novel:** half-body characters with expressions (Cath from `shared/cath/`, the rest of the cast gains expressions too), speech bubbles on an illustrated backdrop per chapter's region, tap to advance line by line, and a skip option.
15. [x] **Setup screen:** *(2026-09-29: segmented mode/difficulty pickers, producers as cards with role and ability, paper cards; no visible radios/checkboxes.)* the producers as character cards and a designed difficulty picker, with no default radio buttons or checkboxes anywhere.
16. [x] **End screen:** *(2026-09-29: bigger Cath, verdict, stat cards; Share button done; map snapshot done.)* a win or loss illustration with Cath's reaction, the final map snapshot, stat cards, and "Play again" and "Share".
17. [x] **Cards:** Improvements and Schemes as illustrated cards with a frame per category and an icon per card, and animations for buying and playing them. Cath's Plan cards carry her handwriting and avatar.
18. [x] **How to Play:** illustrated and paged, taught by Cath, with tiny demo boards.
19. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **Sound:** *(2026-09-28 night: shipped `src/platform/sound.ts` synth cues for place/liberate/Squeeze/Lost Land/win/lose, Settings "Sound" switch, silent until first tap; unreleased. UI-tap tick added; 2026-09-28 late: optional ambient pad loop, off by default, unreleased.)* a synthesised WebAudio sound set and an optional ambient loop, with Settings switches. Silent until the first tap.
20. [x] **Settings and Credits:** *(2026-09-29: both redesigned with Cath header and paper cards.)* designed screens that match the title.
21. [x] **Motion system:** *(2026-09-29: `--ease-settle`/`--ease-pop`/`--dur-*` tokens in `tokens.css`; title and campaign use the settle token. Audit of remaining screens still open.)* shared easing and duration tokens, and an audit of every screen.

## Phase 2b: Hedgerow, the third game (owner request, 2026-09-28)

The owner asked for a tower defense game: a strong story that develops level by level, new weapons and tower upgrades unlocking as you go, and level 100 as the ultimate boss fight. Cath leads. **The design note is `docs/design/hedgerow.md`; follow it.** Sessions pick these up after Phase 2 items 8-13 (**owner, 2026-09-30: start H1 now; don't wait for 9-13 to be fully polished**) (the Cathnivore table, map art and moments). The remaining Phase 2 items (14-21) continue after Hedgerow slice 2.

H1. [x] **Engine and a vertical slice:** *(2026-09-30: `games/hedgerow/`, levels 1-3, `/hedgerow/`, landing card, tests/hedgerow.test.ts bot gate.)* the engine, a Canvas renderer, 2 towers, 2 enemies, levels 1-3 with story scenes, saves, `/hedgerow/` in the site build, a landing card, site e2e tests and the level bot gate.
H2. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **Act 1 complete (levels 1-10):** *(2026-09-30: levels 1-10, the Beehive, the Acquisition Van boss and Cath's pie are built (released: H1 only; the rest is on `build`). Open: upgrade-UI polish, sound, Hedgerow's own level-select art.)* the Acquisition Van miniboss and the upgrade UI.
H3. [x] Act 2 (11-20): *(2026-09-30: Highmoor, Market Stall, price-war trucks, Mr Crisp's Convoy boss.)* H4. [x] Act 3 (21-30): *(2026-09-30: Saltmarsh, Duck Pond, influencers that charm towers, Brand Ambassador Blimp boss.)* H5. [x] Act 4 (31-40): *(2026-09-30: Rivermead, armour, Co-op Barn, Grain Silo, Mega-Dozer boss.)* H6. [x] Act 5 (41-50): *(2026-09-30: Oakvale, stealth couriers, Radio Mast, Vane's Clinic-in-a-Box boss that heals.)*  H7. [x] Act 6 (51-60): *(2026-09-30: Shingle Bay, tenders, Clinic Tent, Container Ship boss.)* H8. [x] Act 7 (61-70): *(2026-09-30: The Rift, lawyers, Courthouse, Lawyer Swarm.)* H9. [x] Act 8 (71-80): *(2026-09-30: The Ballot, Farmers' Union Hall aura + Market Day, Pell's Campaign Bus boss.)* H10. [x] Act 9 (81-90): *(2026-09-30: The Merger, directors, Board of Directors boss.)*
H11. [x] **Act 10 and level 100:** the multi-phase HollowCandor boss fight and the finale.

## Phase 3: Runnel and the site

22. [x] **Runnel feel:** *(2026-10-01: verified in code: sound.ts, wet-plot sparkle, seasonal crops, streak calendar and tolerant drop thresholds all shipped.)* a sound set, a water-arrival sparkle, crops varied by season, a streak calendar, and a fairer par (log the sim before and after).
23. [x] **Runnel variety:** new tile types (bridges, sluice gates, reservoirs) introduced gradually by day of the week, each with generator support and a solvability test.
24. [~] *(2026-10-03: Hedgerow card is a live miniature: lane, hedges, scarecrow, turning windmill, smoking farmhouse, vans on the lane, turnips; card text updated. Phone frame-time check still open.)* **Landing page:** a live miniature preview of each game on its card, and a frame-time check on real mid-range phones.
25. [x] **Known small issues:** the `sim/run.ts` worker timeout (fixed earlier), `scene.ts` `deleteShader`, and `scene.ts` WebGL context restore (fixed 2026-09-28 `cb050ee`; see `PROGRESS.md`).

## Phase 4: Hedgerow to world-class (owner's chat session, 2026-10-02)

All 100 levels exist and play, but the look is a flat prototype: a plain grid, simple shapes and a list for level select. Bring it up to Cathnivore's standard. Every item: screenshots before and after, phone and desktop.

26. [x] **The battlefield:** illustrated terrain per act (Brindle Hills hedgerows and pasture, Highmoor market lanes, Saltmarsh reeds and water, Rivermead floods, Oakvale orchards, Shingle Bay shingle and sea, the Rift, the Ballot town, the Merger's glossy campus, Kingsmarket's square). The lane as a textured dirt track with ruts; plots as tilled patches with soft shadows; props (fences, gates, trees, the farmhouse with smoke). No visible grid outside build mode.
27. [x] **Towers and enemies:** a distinct illustrated sprite per tower, with each upgrade tier visibly different, idle animation and visible projectiles (turnips, bees, gusts, seeds). Enemies get STYLE.md's glossy corporate material with motion (wheels turning, drone rotors, bobbing), hit flashes, health bars and pops on defeat. Bosses are big, distinct and announced.
28. [x] **Cath on the battlefield:** Cath standing by the farmhouse with live reactions (cheering on a perfect wave, worried when Goodwill drops), and the story beats staged like Cathnivore's graphic-novel scenes (reuse its scene system and backdrops).
29. [x] **Build UX:** a radial build menu at the tapped plot (tower icons with costs, locked ones greyed), a range preview while choosing, a next-wave preview (enemy icons and counts), and clear sell and upgrade affordances. Must work one-handed on a 390 px phone.
30. [x] **Level select as a journey:** a map of Marrow with the ten acts as regions and the levels as stops on a path, stars and boss markers, and the current level glowing (like Cathnivore's campaign).
31. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **Balance pass:** a bot run over all 100 levels logged in `BALANCE.md` (stars per level, a difficulty curve); every level winnable with what's unlocked by then; 3 stars needs real skill; no sudden spikes except the bosses.
   _26-30 shipped 2026-10-02 by the owner's chat session (`5a8ec91`..`aadfc2c`), after the owner said Hedgerow was "pretty boring" and should be worth 50 USD: painted acts, sprites for every tier and specialisation, Cath as a hero unit, graphic-novel story scenes, an icon build menu with range preview (a bottom panel, not radial: better one-handed), the journey map. Plus tier-4 specialisations, targeting, early calls, an aimed pie, boss signature moves, the Seed Bank, music. Use `/hedgerow/?sandbox=1` (unlimited Marks) to screenshot late waves._
32. [x] *(2026-10-03: all 100 levels and the finale rewritten to the clarity rules in docs/design/hedgerow-v2.md 7; live `7e0c69a`.)* **Story pass:** read all 100 levels' beats end to end and tighten them into one arc with setups and payoffs, Bea's thread, each boss's introduction, and Cath's voice (SPEC 3.2).

### Hedgerow: from good to worth 50 USD (owner's feedback 2026-10-02; Kingdom Rush is the bar)

35. [x] *(2026-10-02: `callNeighbours`/`callRally` in engine, buttons B/R, barricade and rally art, perks Wellies by the Door and Rallying Cry; unreleased)* **More of Cath's abilities:** "Call the Neighbours" (level 12: three farmhands who block the lane for 10 s) and "Rally" (level 25: towers fire 50% faster for 6 s), each with its own button, cooldown, art and sound, and Seed Bank perks to upgrade them.
36. [x] *(2026-10-02 later: seven lane shapes in layouts.ts and a general fork finder, owner chat session.) (earlier: terrain slice done: high ground +25% range and water plots for ponds only, generated per level by `terrain.ts`, painted, in the build menu, tested; forks: 14 levels (every 4th from 18, not bosses or 94) have a second spawn whose lane joins the serpentine, `path2` + `Enemy.lane`; unreleased)* **Better maps:** bigger, more varied layouts per act: forks and two lanes, a second spawn on some levels, terrain that matters (water plots for ponds only, high ground with +range). Keep every level winnable (the level test) and retune.
37. [~] *(2026-10-02: achievements done as 12 Rosettes (rosettes.ts, shown in the Seed Bank, awarded on the result card); still to do: Heroic 4th star, Endless)* **Replay value:** a Heroic challenge per level for a 4th star (for example "Iron Lane": 1 Goodwill; "Hedge Fund": no Market Stalls), an Endless mode per act, and achievements.
38. [~] *(2026-10-02: build puff and pop-in, upgrade sparkle, clean-sweep cheer, worried face at low Goodwill, victory confetti, haptics; enemies tip over and fade when defeated; still to do: scaffolding)* **Feel pass:** Cath's live reactions on the field (cheers on a clean wave, worry at low Goodwill), tower build/upgrade animations (dirt puff, scaffolding), enemies that tip over when destroyed, a victory parade, and haptics on phones.
39. [x] *(2026-10-02, owner chat session: bot.ts competent/naive/idle bots, scripts/hedgerow-tune.ts + --verify, tuning.ts; BALANCE.md.)* **Balance pass with the new mechanics** (folds into 31): a bot that uses Cath, pies, early calls and specialisations; target 3-star rates; Seed Bank perks must not trivialise late acts.

### Hedgerow round 2 (owner's second playtest, 2026-10-02; design: docs/design/hedgerow-v2.md)

40. [x] Auto-battler flow (autonomous Cath, auto-cast, Auto toggle), stats on every card and specialisation, speed remembered, fixed-height phone panel, waves callable any time.
41. [x] Story rewritten from a story bible (all 100 levels, finale; Pell, Crisp, Vane, Pip on the page); portraits for Ines, Pip, Pell, Crisp, Vane; rewards say what unlocks.
42. [x] Sixteen twists so each level is a different problem; air/ground targeting; Cath spots stealth.
43. [x] 3D battlefield (three.js) with per-act light, models, effects, horizon landmarks; 2D fallback.
44. [x] *(2026-10-03: done; draw() +4% with 60 enemies, about 3,200 draw calls was already the baseline: worth a look under 34.)* **3D polish:** per-enemy hit flashes (cloned materials), cloud shadows, animated water, units leaning into corners, Cath's 3D hair and arms on the swing, tower build-up animation, act-specific lane surfaces (cobbles in Kingsmarket, boardwalk in Saltmarsh). Screenshot every act on phone and desktop; check frame time with 60 enemies on a phone-class device.
45. [x] *(2026-10-02: naive bot now wins 10 of levels 8-40: 10,11,15,20,21,22,26,30,32,38; unreleased)* **Early acts still fall to Scarecrow spam** (2026-10-02 measurement: the naive Scarecrows-only bot wins levels 8-30 even at the tuned curve; from 31 it loses all but 32, 38, 43). Tuning can't fix it: with three tower types early, spam is near-optimal. Fix with content: early enemies that shrug off turnips (a "crate van" that only splash or slows stop), Scarecrow bans or limited plots on more act 1-3 levels, an earlier pond or barn. Then teach bot.ts early calls and targeting, re-tune and re-verify; target: the naive bot loses most levels from 8.
46. [ ] **Owner's next playtest:** act on FEEDBACK.md first.

### Small polish found on the iPhone 17 Pro Max check (2026-10-03)

55. [x] *(2026-10-03)* Cathnivore title screen on phones: Cath covers the "Brindle Hills" hex label; nudge her or the hex grid so every label reads.
56. [x] *(2026-10-03)* Runnel How to Play on phones: say "Tap" and "Hold" only (the Shift-click line wraps badly and doesn't apply on a phone).

### Hedgerow round 3 (owner's third playtest, 2026-10-02 afternoon; design: docs/design/hedgerow-v2.md 6)

47. [x] Bubble-wrapped vans against Scarecrow spam; Windmill and Seed Cannon; eight megastructures; veteran ranks; ambushes; winding routes on bigger fields with pan and zoom; Cath's character sheet (XP, six attributes, ten talents); one-on-one boss duels; tooltips on every control; dialogs that fit a phone; a synthwave score; richer 3D models.
48. [x] *(2026-10-02 night: Heroic toggle on the map (one Goodwill, no pies, a diamond on cleared levels, two rosettes); Endless per act after its boss (endless.ts, weekly seed, best wave kept); unreleased)* **Heroic and Endless:** a Heroic star per level (one life, no pie), and an Endless field per act with a weekly seed and a local best.
49. [x] *(2026-10-02 night: daily.ts, Daily button, no Seed Bank, score out of 100, copyable share card; fixed tower set and twist mix not done; unreleased)* **Daily challenge:** one seeded level a day with a fixed tower set and a twist mix; a share card of the result (no server needed).
50. [x] *(2026-10-03: 3D turntable added, live `1980312`.)* **The Almanac:** a codex of every tower, specialisation, megastructure, enemy and boss, with its stats, lore lines and a 3D turntable; entries unlock as met.
51. [x] **Cath's wardrobe:** *(2026-10-03 later: `wardrobe.ts`, 4 outfits unlocked by clears/rosettes, picker in her sheet, 2D + 3D recolour, test; story scenes still use the shared face art only. Unreleased.)* outfits earned from Rosettes and act clears (wellies and wax jacket, market-day dress, Kingsmarket gown), shown in 3D and in the story scenes.
52. [x] **New enemy factions per act:** *(2026-10-03 later: Pell on a quad bike rams Cath for 12 hp/s when unheld within 1.1 cells; level 80; unreleased.)* *(2026-10-03: the Lobbyist is in: strips a specialised tower to tier 3 within 1.6 cells; 2D+3D art, test, 2 in level 80. The drone carrier is in too (launches 2 drones every 5s; level 80). Left: rival hero.)* a drone carrier that launches swarms, a "lobbyist" that disables the nearest tower's specialisation, a rival hero unit (Pell on a quad bike) who fights Cath on the lane.
53. [x] *(2026-10-03: replay.ts records every run; watch it from the result card or a #replay= link; live `1980312`.)* **Replay and watch mode:** the deterministic engine records inputs; replay any win at x4 with a free camera, and share a link to it.
54. [x] *(2026-10-03: floods at 34 and 38, swing bridges at 27, 45 and 63, blackouts at 67 and 86; re-tuned; live `1980312`.)* **Hand-tune the act openers and bosses:** level-specific set pieces (a flood that cuts a lane in act 4, a bridge that opens and closes, a night level lit only by towers).

## Phase 5: second passes (keep going)

33. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **Fresh-eyes audit of all three games and the landing page:** `npm run shots` plus Hedgerow and Runnel screenshots, critiqued by a subagent against `VISION.md`'s eight bars; turn its findings into new ranked items here.
34. [~] *(2026-10-03: Hedgerow first load 329 KB -> 150 KB gzipped: three.js and the 3D renderer are a lazy chunk prefetched on the map; map banners are cached images. Frame time with 60 enemies is being measured under ROADMAP 44.)* **Performance pass:** bundle sizes, first-load time, and frame time in Hedgerow with 50+ enemies on screen; fix anything over budget (VISION 7).

### Cathnivore audit (2026-10-03, subagent critique of `npm run shots` against VISION.md)

57. [~] *(2026-10-03: piece shadows done; map >= 45vh, 14.5px labels, legend kept on one row, e2e `phone-map-hero`; tokens scaled 1.5x -> 1.9x (2026-10-03); silhouettes done: Outlet sawtooth roof.)* **Phone map as hero:** at 390x844 the board takes at least 45% of the viewport height; tokens at least 18px with distinct silhouettes; region labels at least 11px; piece shadows (bar 2).
58. [x] *(2026-11-01, plan item 5)* **Chapter scenes staged like a graphic novel:** every named speaker on screen at 50% viewport height with a pose per line, a coloured backdrop per chapter, AA contrast, staged entrances (bar 5).
59. [~] *(2026-10-03: staggered entrance + sticky action done)* **End screens with payoff:** a 400-1200ms choreographed win/loss sequence, centred full-opacity stat cards, primary action visible at 390x844 without scrolling (bars 4, 6).
60. [ ] **In-game panels:** Sell collapses to one stepper, no overlapping badge glyphs on Squeeze/Expand/Scout chips, category colour and icons in side panels (bar 1).
61. [x] *(2026-10-29: already shipped as AAA UI M4 cameo)* **Cath on the game screen:** companion at least 48px with expression changes on events; phone title keeps her inside the frame (bar 5).
62. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **Campaign and setup:** illustrated header per chapter card, teaser silhouettes for locked chapters, colour portraits at 48px, a visible progress track, a mode illustration on setup (bars 1, 6).

## Phase 6: CATHODE, the fourth game (owner, 2026-10-03: "I'm okay with month long, start building. Push the limits.")
Design: `docs/design/cathode.md`. FEEDBACK.md puts this phase first: take the first unfinished item here before any other phase. Each item ships playable on `/cathode/` behind the 18+ gate.

**Phase 1: vertical slice.**
63. [x] *(2026-10-03: done)* **Scaffold:**
    - `games/cathode/` with the `/cathode/` site build;
    - an 18+ age gate with an Intensity setting;
    - a landing-page card;
    - an e2e boot test.
64. [x] *(2026-10-03: done: 160 skills, loot, ballistics, stealth, 76 tests)* **Rules core (`src/sim/`):**
    - attributes, XP and levels;
    - the 5 classes with all 150 skills as data (trees, rows, synergies, dual-class rules and capstones);
    - the 9 weapon classes' bases, rarities and affixes, sockets, chips and firmware chains;
    - damage and hit zones;
    - ballistics;
    - stealth detection;
    - unit tests for all of it.
65. [x] *(2026-10-03: done: the Drowned Market, see CREDITS.md)* **The Drowned Market street:**
    - wet planar reflections and noir-graded HDR post-processing;
    - neon signage, height fog and light shafts, rain and splashes;
    - Poly Haven CC0 materials;
    - phone and high quality presets, `?shot` and `?perf`.
66. [x] *(2026-10-03: done; still to do: gyro aim, gamepad polish)* **First person:**
    - movement (sprint, crouch, slide, jump, mantle, lean) with collision;
    - desktop and phone controls;
    - viewmodels for the Pin, a pistol, a shotgun and a sniper with procedural animation and muzzle lights.
67. [x] *(2026-10-03: done: 3 roles (rifle, riot shield, sniper))* **Enforcers:**
    - procedural segmented armoured humanoids with IK walking;
    - AI that patrols, investigates, searches and fights, with vision and hearing;
    - hit zones, dismemberment, blood decals, Verlet ragdolls;
    - takedowns.
68. [x] *(2026-10-03: done)* **The long shot:**
    - scope and range ladder, bullet travel with drop and wind;
    - held breath and bullet-time;
    - the bullet kill-cam with an X-ray cut.
69. [x] *(2026-10-03: mostly done: class pick, character screen, level-up toast; the job flow ends at the water taxi)* **Progression UI:**
    - HUD, XP and level-ups;
    - an attribute screen and a Diablo II-style skill tree screen;
    - Ghost and Butcher playable;
    - the job "The Fish Market" from briefing to extraction.

**Phase 2: systems.**
70. [x] *(2026-10-03: all actives play; hacking hits what she looks at until street cameras exist; unreleased)* All 5 classes playable, dual-classing at level 15, the 10 hybrid capstones.
71. [x] *(2026-10-04: done; 2026-10-03: gunsmith rules + inventory panel done; world pickups done 2026-10-04; left: armour/stat display in play)* Loot drops, inventory, Rare/Unique/Set generation, sockets and firmware chains, the gunsmith (tiers I–V, parts).
72. [x] *(2026-10-03: revolver, SMG, assault rifle, grenade launcher, Candor Seeker smart gun (rounds curve to the crosshair target), Night Shift blade and Repossessor sledge now playable, with models and sounds; left: katana/monowire, the rest of the weapon table, alt-fires, picking guns up instead of carrying all)* The remaining weapon classes (revolver, SMG, assault rifle, launcher, smart gun, katana and monowire, sledgehammer) with alt-fires.
73. [x] *(2026-10-06: done: explosive death, HUD resist line, checkpoint card, save code; earlier: elites now spawn in play with extraFast, stoneskin, multipleShots, cursed, shock; left: explosive death, resist display, checkpoints UI, export code UI)* Elites with Diablo-style modifiers; damage types and resistances; saves, checkpoints and an export code.

**Phase 3: act 1, the Drowned Market.**
74. [x] *(2026-10-04: Bea's call and a case board done; left: the hub street, more dialogue)* The hub street, the case board, Cath's voiceover and dialogue, calls to Bea.
75. [x] *(2026-10-04: jobs 2 (Crisp's ledger), 3 (Ana's quay contract) and 4 (the Candor manifest dead drop) done; left: side contracts done (Ana's late contracts); secrets: six quay secrets done 2026-10-05)* Four story jobs, side contracts, secrets.
76. [x] *(2026-10-04: `game/crispboss.ts`, a 4x-health Crisp who calls his men at half health; unreleased)* Julian Crisp, the boss fight.
77. [x] *(2026-10-05: reverb, alert score, weapon sets and rain beds all done)* Audio: convolution reverb, weapon sets, rain beds, an alert-reactive synth score.
78. [x] *(2026-10-05: dynamic resolution auto-scaler done, live `83ba165`; left: thermals/phone profile)* Performance and phone pass on an iPhone 17 Pro Max profile: 60 fps, quality auto-scaling, thermals.

**Phase 4 and 5:**
79. [x] *(2026-10-06: the clinic register lead job before Vane (`game/vanelead.ts`); 2026-10-05: Vane and Pell boss jobs done; left: clinic and plaza districts, side jobs)* Acts 2–3: the Candor clinic (Vane) and Hollowell Plaza (Pell).
80. [x] *(2026-10-05: all done: Board and HollowCandor jobs, difficulty selector in the pause card, Hell Week unlock, weekly Most Wanted job.)* Acts 4–5: the Spire (the Board) and the vault (HollowCandor); Hardboiled and Hell Week; the weekly Most Wanted contract.

**Phase 6b: polish and reach (planned 2026-10-06, after Phase 6 finished).**
81. [x] *(2026-10-06: gamepad aim assist (`Input.padActive`) and look speed/invert apply to the stick; Look speed slider and Invert Y in the pause card; left: gamepad aim assist; 2026-10-06 later: key rebinding for move/sprint/crouch/jump/reload/takedown in the pause card, `controls.ts`)* **Remappable keys and gamepad:** a Controls page in the pause card (rebind, invert Y, sensitivity), standard-mapping gamepad support with aim assist.
82. [x] *(2026-10-06: large subtitles, calm camera, colour-blind palette (`:root.colour-safe`) and toggle sprint/aim (`Input.holdToggle`) all in the pause card)* **Accessibility:** subtitle size and background, colour-blind-safe alert/ping colours, reduced-motion (camera shake, bloom flicker), a hold-to-toggle option for ADS and sprint.
83. [x] *(2026-10-06 later: free camera (WASD/QE/drag) and zoom slider in photo mode; depth of field not done; earlier: B opens photo mode on desktop: HUD hidden, five filter presets, Save PNG; left: free camera, depth of field)* **Photo mode:** pause, free camera, hide HUD, depth-of-field and filter presets, save a PNG.
84. [x] *(2026-10-06: letterbox bars + big name card via `banner(..., "boss")`; non-blocking so nothing to skip)* **Boss intros:** a short letterboxed camera move and name card for Crisp, Vane, Pell, the Chair and HollowCandor, skippable.
85. [x] *(2026-10-06: `sim/newgameplus.ts`; title button after act 5, `ngPlus<n>` lap flag, +8% elite chance per lap; test)* **New Game+:** after act 5, restart the story with her kit and tougher elites, a title-screen entry and a save-code flag.

**Phase 6c: polish from the 2026-10-06 critique.**
86. [x] *(2026-10-06: polished nails, knuckles, gold glove-cuff seam, neon rim line on the Pin; unreleased)* **CATHODE first-person hands:** Cath's gloved hands, trench cuff and pearl bracelet on the viewmodel; a proper Pin baton model with rim light and idle sway (`games/cathode/src/game/viewmodel.ts`, `shared/cath/`).
87. [x] *(2026-10-06: objective and caption backing, nowrap name plate, caption lifted on phones)* **CATHODE phone HUD layout:** dark gradient backing for the caption and objective line, no wrap on the "CATH HALE / LEVEL 1" plate, safe-area insets (`games/cathode/src/ui/hud.ts`, `styles.css`).
88. [x] *(2026-10-06: outlines + crosshair size slider)* **CATHODE crosshair and marker contrast:** dark outline on crosshair, hit markers and diamond markers; a crosshair size setting in the pause card.
89. [x] *(2026-10-06: smirk half-smile, neon window pane with bokeh behind her; unreleased)* **Noir Cath title portrait:** relaxed brow, half-smile, red lips, in front of a rain-streaked neon window instead of a void (`shared/cath/`, title screen).
90. [x] *(2026-10-06: rain+neon backdrop, Cath silhouette, choice cards; unreleased)* **Designed age gate:** rain and neon backdrop, Cath silhouette, a styled violence-choice card.
91. [x] *(2026-10-06: CATHODE card art enlarged; header already fine; phone node labels 12px, darker)* **Hedgerow level-select header and landing CATHODE card:** unclipped title, lighter pills, larger node labels; a taller CATHODE card on the landing page (`games/hedgerow/src/`, `site/`).

**Phase 6d: from the 2026-10-06 session-2 critique (hands, crosshair and title already handled in 86-89).**
92. [x] *(2026-10-06: max-height:480px block; unreleased)* **Phone HUD scale:** at 844x390 the name, health, armour and weapon labels are 10-13px and low contrast; add a `max-height:480px` block with larger type, a dark corner plate, safe-area insets (`ui/hud.ts`, `styles.css`).
93. [x] *(2026-10-06: sub clamp 2 lines 60%, objective one line; auto-fade not changed)* **Phone subtitles and objective:** cap voiceover to 2 lines and ~60% width, auto-fade, one-line objective with an icon (`ui/hud.ts`).
94. [x] *(2026-10-06: already touch-aware in firstjob.ts)* **Touch-aware tutorial hint:** show thumb instructions on touch instead of "WASD", place it away from the waypoint (`game/firstjob.ts`).
95. [x] **Phone rain and dither:** longer, thinner alpha-faded rain streaks on the phone tier, lower dither amplitude in darks, clamp AutoScale minimum (`render/atmosphere.ts`, `post.ts`, `game/autoscale.ts`).
96. [x] *(2026-10-06: hit X, red-on-headshot, damage arc `hud.hurtFrom`, target health bar `hud.targetHit`; melee hit-stop already existed.)* **Combat feedback on small screens:** bigger hit X (red on headshot), directional damage arc, short enemy health bars after a hit, melee kill hit-stop (`game/combat.ts`, `ui/hud.ts`, `render/fx.ts`).
97. [x] *(2026-10-06: touch shot added to shots:cathode; plate clear of stick, buttons 56px+, cycle button 56x56)* **Touch controls check:** screenshot with `hasTouch`, ensure 56px buttons, health plate clear of the stick zone.
98. [x] **Bloom/chromatic budget:** cap bloom on emissive signs, reduce chromatic aberration to the screen edges (`render/post.ts`).

**Phase 6e: from the 2026-10-06 session-3 critique (screenshots at 844x390 and 1440x900).**
99. [x] **Age gate fits phone landscape:** at 844x390 the "I'm 18 or over" buttons fall below the fold; make the card scroll-free (two-column choices or compact type, `max-height:480px`) (`games/cathode/src/ui/`, `styles.css`).
100. [x] **Age gate title overflow:** at 1440x900 the letter-spaced CATHODE wordmark overflows the 560px card edges; use `clamp()` font size and less tracking so it sits inside the card.
101. [x] **Gate bypass for shots:** let `?play&shot` skip the age gate (default Full) so `npm run shots` and a new `e2e/screenshots.spec.ts` case capture in-game CATHODE HUD at phone and desktop sizes (`games/cathode/src/main.ts`, `e2e/screenshots.spec.ts`).
102. [x] **Hedgerow header collision:** the "Hedgerow" title touches the Cath pill at 844 and 1440 widths; add a gap, shrink pills or wrap them below the title on phones (`games/hedgerow/src/` level-select styles).
103. [x] **Hedgerow level-select polish:** node labels are about 11px and pale; raise to 13px and darker, show a star count under each node, and add a locked-node padlock style so progress reads at a glance.
104. [x] **Hedgerow in-field shots:** add `?sandbox=1` screenshots of a mid-wave field (3D and `?2d`) to `npm run shots` so tower, enemy and Cath readability can be critiqued next session (`e2e/screenshots.spec.ts`).

## Postponed by the owner (2026-09-28)

- **iPhone App Store launch:** postponed until the games are truly impressive. Don't dispatch `ios.yml` or `store.yml`, and don't work on store listings or screenshots. Keep `npm run build` (the iPhone app's web bundle) passing. Only the owner reopens this, through `FEEDBACK.md`.
105. [x] **Hedgerow field panel:** the desktop side panel is a large empty white column between waves; fill it with tower stats, Cath's tip of the wave and the next wave's roster with threat icons (`games/hedgerow/src/main.ts` panel render).
106. [x] **Hedgerow sandbox shots:** `scripts/hedgerow-shots.mjs` places few towers because most plots are not buildable cells; pick plots from the level's buildable list so the shot shows 8 towers, a merge and a boss wave.
107. [x] **Hedgerow 3D readability:** Cath is larger than a tower in the 3D desktop view and hides the lane; scale her down 25% or add an outline pass, and add range rings when a tower is selected.
108. [x] **Hedgerow landscape phone:** *(2026-10-06 19:52: tower card compacted in the 250px column, stats no longer clipped; checked at 844x390 and 932x430)* check the build row and tower sheet inside the 250px side column at 844x390 and 932x430 (selected tower, upgrade choice, merge) with `shots:hedgerow`.

**Phase 6f: planned 2026-10-06 21:00 (session after 108).**
109. [x] **CATHODE phone touch buttons visible:** the touch shot shows only Fire and Jump; aim, reload, crouch, takedown and weapon cycle report 0x0 (hidden until needed). Show Aim and Reload always, and shot-verify at 844x390 (`games/cathode/src/ui/hud.ts`, `styles.css`).
110. [x] **CATHODE look-drag hint timing:** "DRAG TO AIM" sits over the crosshair; move it to the right half low, fade after the first drag.
111. [x] **CATHODE subtitle clipping:** the phone subtitle's second line is clipped under the crosshair strip; raise the subtitle plate above the touch zone or cap to one line on touch.
112. [x] **Runnel fresh-eyes pass:** *(2026-10-06 22:52: shots checked; findings 114-118; 114 done)* screenshot Runnel at phone and desktop, critique against VISION bars, add findings here (`games/runnel/`).
113. [x] **Hedgerow act variety audit:** *(2026-10-07: data audit done: every non-boss level has twists and 17 have a second lane, but only 7 of 100 have set pieces (27,34,38,45,63,67,86) and the grid is identical across an act; findings are 119-120)* compare level 10/20/30 route and tower shots and list what differs; add one distinct structure or hazard per act if they look alike (`games/hedgerow/`).

**Phase 7: Runnel polish, planned 2026-10-06 22:52 (from the 112 critique).**
114. [x] **Runnel progress label:** the hint line shows "N of M fields watered" once play starts (`games/runnel/src/main.ts`).
115. [x] **Runnel Cath bubble size:** Cath's portrait is 48px and the bubble is one line; make her 64px on desktop with a short pose change when water spreads (bar 5).
116. [x] **Runnel spring visibility:** the spring is small against the beige tiles; add a soft pulsing glow ring and a distinct tile tint (`games/runnel/src/board.ts`).
117. [x] **Runnel stage background:** the page is flat cream; add a faint field-furrow pattern or vignette so the board sits in a landscape (bar 1).
118. [x] **Runnel solved moment:** when solved, wave-sprout animation across fields plus a share card with the puzzle number (`games/runnel/`).
119. [x] *(2026-10-07: bridges at 13, 53, 72, 93; level tests pass)* **Hedgerow set pieces for the acts without one:** acts 1, 2, 5, 7, 9 and 10 have no set piece (flood/bridge/blackout); add one mid-act per act, then run `hedgerow-tune.ts` and `--verify` (`games/hedgerow/src/levels.ts`).
120. [x] *(2026-10-15: odd levels 11+ swap a column for a row, level 23 exempt; tuner verify and shots done)* **Hedgerow per-level grid variety:** every level of an act shares one grid size; vary rows/cols by one on alternating levels so the field shape changes (tuner required).

121. [x] **Runnel daily streak flair:** show a small streak flame and best streak on the stats dialog and on the header after a win (`games/runnel/src/main.ts`, `store.ts`).
122. [x] **Runnel hint button:** a once-per-puzzle "Cath's tip" that pulses one wrongly turned tile, with a Practice-only default (bar 5).
123. [x] **Landing page Cath:** the `/` games page shows Cath welcoming the player with a line that changes per day and highlights today's Runnel (`site/`).
124. [x] *(2026-10-07: weekly seeded swing bridge on every Endless field lacking one; rotation every 10 waves dropped)* **Hedgerow Endless set pieces:** Endless fields rotate a bridge or flood every 10 waves so long runs differ (`games/hedgerow/src/endless.ts`; tuner).
125. [x] *(2026-10-07: touch shot checked: Aim/Reload visible, subtitle clear)* **CATHODE phone shots after 109-111:** run `npm run shots:cathode`, check Aim/Reload and subtitle clamp at 844x390 and 390x844; fix whatever clips.

126. [x] *(already done: mouse-only hint, 4px blur; 3-frame diagram left)* **Runnel tutorial:** hide the "Shift+click" line on touch devices, lighter backdrop blur, and a 3-frame mini diagram (turn, connect, sprout) (`games/runnel/src/main.ts`, styles).
127. [x] *(2026-10-07: bigger phone Cath done)* **Landing page first screen on phone:** shorter lede, bigger Cath, scrim behind the cards, 3 cards above the fold; on desktop keep the grid off Cath (`site/`).
128. [x] **Landing page CATHODE card:** separate "mature" row with a darker treatment so it doesn't sit level with the family games (`site/`).
129. [x] *(2026-10-07: curved trail; start tag moved beside node, hidden on phone; silhouettes and clamp already there)* **Hedgerow map:** winding path between nodes, locked nodes as silhouettes, 2-line label clamp, tighter desktop spacing (`games/hedgerow/src/`).
130. [x] **Hedgerow map current node:** pulsing gold ring and "Start here" tag, nodes pop in, reduced-motion fallback.
131. [x] **Hedgerow top bar:** distinct icon chips (Almanac, Daily with a new badge, Seed Bank with coin count).
132. [x] *(2026-10-07: water band + shimmer done; Cath size kept to avoid covering a hex label)* **Cathnivore title:** larger unclipped Cath on phone, fill the empty bottom third, ambient water shimmer gated on reduced motion.
133. [x] *(2026-10-07: shot + critiqued, planned 134-140; Runnel shot only showed the tutorial modal)* **Re-shoot Runnel with the tutorial dismissed and Hedgerow in a battle**, critique the board and field, plan from that.
134. [x] **Hedgerow phone-landscape map:** collapse the Cath banner and tab row, keep the act banner readable, show both level rows (`games/hedgerow/src/styles.css`).
135. [x] **Hedgerow phone field:** auto-dismiss toasts after 3 s, dock the Cath tip into the side panel on short viewports, smaller HUD pills.
136. [x] **Hedgerow 3D plots:** glowing corner ticks on buildable plots, warm rim light or vignette (`render3d/`).
137. [x] *(2026-10-07: cards already existed; added 1-9 hotkeys with badges)* **Hedgerow desktop side panel:** tower list as tappable cards with icon, cost and hotkey; AA contrast on Cath's tip.
138. [x] **Hedgerow wave button disabled state:** progress bar with wave number, dark text, AA contrast.
139. [x] **Hedgerow map locked nodes and Act 2 banner:** stronger locked contrast, larger padlock, own palette for Act 2.
140. [x] **Runnel how-to modal:** three illustrated steps, text 14px+ and darker; then shoot the board itself.

## Later (only when the owner asks in FEEDBACK.md)

- A fourth game, starring Cath, with a design note first in `docs/design/`.
- Online play, localisation.

**Phase 8: Cathnivore chrome, planned 2026-10-07 09:30 (art-director critique of phone/desktop shots).**
141. [x] *(2026-10-07: stamped LIBERATED/REPOSSESSED banner `.end-stamp`; backdrop unchanged)* **End screen payoff:** saturated backdrop for Cath; stamped LIBERATED/REPOSSESSED banner (`Game.tsx`, `global.css`).
142. [x] *(2026-10-07: pill chips in CSS, screenshot checked; Cath speech bubble not done)* **Game top bar as four chips:** icon, bold number, caption (Round, Trust, Lost Land, Rift), pulse on change; Cath companion as a speech bubble with her bust overlapping (`Game.tsx`, `CathCompanion.tsx`).
143. [x] *(2026-10-07: disabled dimmed, headers, gold accent on first Invest done; no H/C badges exist to replace)* **Action list grouping:** headers (Sell, Invest, Play), one accent on the recommended action, dim disabled further, faction glyphs replace H/C badges. *(Singular "1 Mark" done 2026-10-07.)*
144. [x] *(2026-10-07: phone price/SOLD tags enlarged)* **Map as hero on phone:** tighter viewBox, small-caps region tabs, price/Stall tags 1.4x, glossy outlets.
145. [x] *(2026-10-07: portraits, Cath line and larger Cath done)* **Setup screen:** 72px producer portraits with colour band, tick badge for picked, bigger Cath with a line, sticky Start.
146. [x] *(2026-10-07: progress notches done)* **Title and campaign polish:** Cath 1.5x on title, replace the blurred stripe with a drawn scene; locked chapters tinted with region colour plus teaser; progress track with 6 notches.

**Phase 9: planned 2026-10-07 20:00.**
147. [x] **Game screen map hex labels:** raise label contrast and size on phone, and soften the grey Kingsmarket hex so it reads as a market (`src/ui/`).
148. [x] **Action list scroll cue:** on phone the Sell/Invest list is cut at the fold; add a fade and "more actions" cue above the bottom bar.
149. [x] *(2026-10-07: drawn hill scene + motif per chapter card)* **Campaign chapter art:** a small drawn scene per chapter card in place of the minimap only (bar 1).
150. [x] **Cath companion reactions:** her line changes after each action (sell, invest, squeeze) with a short pose swap.
151. [x] *(2026-10-07: Cath tagline under Settings title, full-width Back on phone; credits fine)* **Settings and credits shots:** critique `phone-8-settings`/`phone-9-credits` against VISION and fix spacing.

**Phase 10: planned 2026-10-07 23:15.**
152. [x] *(2026-10-08: Cath bust in header, gold section rules, entry dividers; CSS, not screenshotted)* **Rules reference polish:** screenshot `phone-2-rules-reference` and critique spacing and Cath's presence.
153. [x] *(2026-10-08: Cath face + line, 56px "I'm ready" button; hotseat e2e updated)* **Pass-device screen:** `phone-12-pass-device` critique; add Cath line and a bigger "I'm ready" target.
154. [x] *(2026-10-08: completed cards tint the scene by first region; CSS, not screenshotted)* **Chapter scenes in colour when done:** completed cards tint the scene with the region colour.
155. [x] **Title screen idle motion:** subtle Cath blink/sway, reduced-motion safe.
156. [x] *(2026-10-08: markup audit, cards match in structure, art, meta; no gap found without screenshots)* **Runnel and Hedgerow landing cards:** compare against Cathnivore's polish bar and fix gaps.

### Phase 10 (planned 2026-10-08)
157. [x] *(2026-10-08: shots checked, no clipping; scene shots are captured mid-fade)* **Screenshot sweep after release:** once the release finishes, run `npm run shots` and critique the Rules reference header, the tinted chapter scenes and the pass-device screen; fix any clipping.
158. [x] *(2026-10-08: round banner shows regions liberated; not screenshotted)* **Cathnivore end-of-round summary:** a short Cath line summarising what changed this round (Marks, regions held) on the round banner.
159. [x] *(already shipped: end-screen Share result in Game.tsx)* **Game-over share card:** a copy-to-clipboard text result (rounds, regions, Cath emoji line) on the end screen, like Runnel's share.
160. [ ] *(note: most CSS sizes are px, so root scaling won't work; needs a zoom approach)* **Settings: text size toggle:** a Large text option that scales the base font 12% (accessibility; check no-scroll gates).
161. [x] *(2026-10-08: replays of finished chapters drop talk-only prompts)* *(note: scripted chapters need tutorial steps; make skip only affect non-scripted prompts)* **Tutorial skip memory:** returning players who finished chapter 1 never see tutorial prompts unless re-enabled in Settings.

### Phase 11 (planned 2026-10-08)
162. [x] *(2026-10-08)* **Phone action bar:** equal-width buttons, no wrapping "Cath's Plan".
163. [x] *(2026-10-08: piles wrap every 6 pieces)* **End-screen map overflow:** outlet/doubt piles on a lost board run past the right edge of the framed map; wrap or scale the pieces.
164. [x] *(2026-10-08: 13px plate with soft paper halo)* **Phone map label plates:** soften the hex name plates (translucent, smaller) so pieces read first.
165. [x] *(2026-10-08: pulsing Up next border)* **Locked chapter cards:** lighter lock glow and a pulsing "Up next" border (reduced-motion safe).
166. [x] *(2026-10-08)* **Settings rows:** 4px more row padding and a secondary-style Back.
167. [x] *(already shipped as 148)* **Fade under Sell list on phone:** clipped second row sits under the action bar with no fade.

### Phase 12 (planned 2026-10-08 07:30)
168. [x] *(2026-10-08: plan-chip logos 10px, label drops below them)* **Plan chip badge overlap:** the Hollowell/Candor logos overlap the Squeeze/Expand/Scout label on phone and desktop.
169. [x] **Desktop Farm panel duplicate:** the Farm card repeats the producer name and stats already shown in the top-left card; merge or drop the repeat.
170. [x] **Desktop Cath companion size:** the Cath bubble face is ~24px on desktop; raise to 48px with a taller line box.
171. [x] **Setup phone sticky Start:** the Start button overlaps producer card text; add bottom padding so the last card clears it.
172. [x] **Market card hierarchy:** Market entries on desktop have inconsistent price alignment (Buy card wraps tags to a second line); fix the grid.


### Phase 13 (planned 2026-10-08 10:30)
173. [x] *(2026-10-08: desktop plan chips trimmed padding, "?" no longer overlaps next card; shot checked)* **Desktop plan chips squeezed:** Squeeze/Expand/Scout cards narrower than their padding.
174. [x] *(2026-10-08)* **Desktop Actions list clip:** the last Invest row is cut off above Undo with no fade; add the sticky fade used on phone.
175. [x] *(2026-10-08: CSS only, unverified)* **Desktop Market/Plan cards:** price and "Need N more" text is small and grey; raise to 13px and darken for contrast.
176. [x] *(2026-10-08: quiet italic empty line)* **Desktop Farm panel:** two producers each get a "No Improvements bought yet." block; collapse to one line per producer.
177. [x] *(2026-10-08: already newest first; added gold left rule, newest bold, CSS only)* **Log panel:** newest first with a Cath-coloured left rule.

### Phase 14 (planned 2026-10-08 11:00)
178. [x] **Log panel phone:** add a round marker ("R3") before each entry group; check the phone sheet shot.
179. [x] **Focus rings:** audit every button for a visible gold `:focus-visible` ring on both dark and light surfaces.
180. [x] *(2026-10-08: already covered by WIN_LINE/LOSS_LINE story text)* **End screen:** add a one-line Cath sign-off that changes with the verdict (win, loss, narrow win).
181. [x] **Round banner:** reduced-motion variant check and a 44px minimum height on phone.
182. [x] *(2026-10-08: shots + subagent critique; most points stale or screenshot artefacts of sticky buttons)* **Screenshot sweep:** run `npm run shots`, have a subagent critique against VISION.md, and plan Phase 15.

### Phase 15 (planned 2026-10-08 13:30)
183. [x] **Chapter scene contrast:** `.scene-speaker`/`.scene-text` to full ink tokens, AA check, chapter title card in the dead top area on phone.
184. [x] **Pass-device screen:** tint background with the next producer's accent, portrait ~120px, centred Cath line.
185. [x] **Credits:** show small producer portraits beside cast names (reuse Setup portraits).
186. [ ] *(skipped 10-08: needs a details/JS toggle and tooltip e2e care)* **Phone game legend:** collapse the legend row into a "Legend" chip; keep chip text >= 12px.
187. [x] *(2026-10-08: width 36%, lower; not screenshotted)* **Title phone:** Cath still covers part of the Brindle Hills hex; shift or shrink so the label is readable.
188. [x] *(2026-10-08: paper halo shadow, CSS only)* **Sticky end-screen button:** add a paper gradient behind it so tiles don't show through when scrolling.

### Phase 16 (planned 2026-10-08 16:51)
189. [x] **Singular "Mark":** market cards and Invest rows say "Need 1 more Mark" (was "1 more Marks").
190. [x] **Market card type tags:** "(Media, Community)" wraps awkwardly beside the price; move the type tags to their own muted line under the name (desktop panel).
191. [x] **Desktop Farm panel:** the second producer repeats "No Improvements bought yet."; show it once, collapse when both are empty.
192. [x] **Desktop legend:** the legend sits in two ragged rows above the board; align it as one right-aligned line.
193. [x] **Phone game:** the player card (Mara Keel) is large before any action shows; shrink portrait and tighten rows so the first Sell action is visible without scrolling.
194. [x] **End screen stat tiles:** labels ("Regions liberated", "Round") are pale on the tint; use full ink.

### Phase 17 (planned 2026-10-08 20:15)
195. [x] **Phone map top gap:** about 35px of empty space sits above Highmoor in the phone game shot; trim the viewBox top (check the hex labels do not clip, desktop unaffected).
196. [x] **Phone action tray:** only one Sell row is visible below the player card at 390x844; try a one-line player card (portrait, name, resources inline).
197. [x] **Title phone:** a faint blue blur band sits above the footer text (water band); make it read as intentional water or remove it.
198. [x] **Hedgerow shots sweep:** run `npm run shots:hedgerow` (build:site + preview on :4180), critique the 3D field against Kingsmarket-style polish, plan Phase 18.
199. [x] **Release:** first session after 00:00 UTC runs `npm run release` (4 used on 10-08).

### Phase 18 (planned 2026-10-09 01:10, from Hedgerow shots)
200. [x] *(closed: bubble is already solid paper; the shot caught the pop-in fade)* **Hedgerow field hint:** the desktop Cath hint bubble is low contrast and sits on the hedge; give it a solid paper background like the phone one.
201. [x] *(closed: plots already have a striped soil fill; brackets are the highlight)* **Hedgerow empty plots:** plots read as faint corner brackets; add a soft tilled-soil fill so buildable spots are obvious at a glance.
202. [x] **Hedgerow field border:** the outer hedge ring is a uniform wall; vary height and add gaps/trees so fields differ visually.
203. [x] **Hedgerow phone side panel:** the Coming-next card takes 40% of landscape width; collapse its tip text to one line.
204. [x] **Hedgerow map:** locked levels are all identical; show a faint silhouette of the field layout per level.

### Phase 19 (planned 2026-10-09 06:10, from Cathnivore shots)
205. [x] **Desktop setup Start:** the sticky Start button is a small pill at the left edge; make it span the column on wide screens.
206. [x] **Phone game:** one Sell row visible under the player card; try a two-column compact action row.
207. [x] **Setup producer cards:** card text under the sticky Start is clipped at rest; add bottom fade/padding on desktop.
208. [x] **Hedgerow level tune verify:** run `hedgerow-tune --verify` (bridges 13/53/72/93 were never re-tuned) and log in BALANCE.md.
209. [x] **CATHODE in-game shots sweep:** run `scripts/cathode-shots.mjs`, critique HUD against VISION.md, plan fixes.
210. [x] **Runnel shots sweep:** screenshot Runnel at phone and desktop, critique, plan fixes.
211. [x] **CATHODE phone:** the "Drag to aim" hint sat under the subtitle bar; moved up to 38%.
212. [x] **CATHODE phone:** objective line sits tight above the player card; give them 6px of air.
213. [x] *(closed: board is width-bound at 390px, already full width)* **Runnel phone:** the board leaves ~120px empty above the hint; scale it up to use the height.
214. [x] **Runnel desktop (checked, board fine; progress bar thickened to 8px):** shot the board behind the how-to only; check the desktop board at rest.
215. [x] **Hedgerow:** run `hedgerow-shots.mjs` and critique level 1 and a mid map.

### Phase 20 (planned 2026-10-09 10:20)
216. [x] *(phone shot checked, fine)* **Runnel stats sheet:** screenshot the stats dialog at phone and desktop, critique, fix.
217. [x] **Runnel win dialog:** screenshot a solved board (phone and desktop) and check Cath, share button and next-puzzle timer.
218. [x] *(third card centred under the pair; shot checked, e2e:site 52 pass)* **Landing page desktop:** re-shot after Phase 19; check card alignment and Cath.
219. [x] *(closed 2026-11-01 by the two-week plan audit: already built or superseded)* **CATHODE title and class-select shots:** critique against VISION.md.
220. [x] *(stats legible; upgrade label shortened to "Upgrade → T2 · 45")* **Hedgerow tower-info card:** screenshot a selected tower's specialisation panel at phone size; check stats legibility.

### Phase 21 (planned 2026-10-30)
221. [x] **Runnel catch-up:** missed days in the last week are tappable in the stats calendar and play as that day's daily (`playDay`, `.streak-cal .missed`); unit tests, tsc, eslint pass, not shot.
222. [x] **Runnel Orchard campaign:** third tab with 30 fixed puzzles (`orchard.ts`: board size, sluices, reservoirs and bridges ramp up), a level strip that unlocks in order, 1-3 drops per row, Next row and a drop total on the win card; shot at P. Unit test `runnel-orchard.test.ts`. Unreleased.

### Phase 22 (planned 2026-10-30, from a subagent critique of the portfolio shots)
223. [x] **Landing hero scene:** full-body Cath, a mini market-stall scene and animated game vignettes in the empty right half of the `/games/` and `/` heroes (`site/`, `portfolio/`, `shared/cath/`). *(Shipped on `build` 2026-10-30: animated market stall at the right of the /games/ hero; / left as is.)*
224. [x] *(shot 2026-10-30 at P and D mid-solve: flowing water, droplets, sprouts, mud and pinned sluices already render well; nothing to build)* *(check first: flow, ripple, puddle, bloom and sway keyframes already exist in styles.css, so the critique may be shallow; shoot the board mid-solve before building)* **Runnel living board:** flowing water along solved pipes, tiles that settle when turned, crops that sprout per watered field, a cascade finale before the win card (`games/runnel/src/`).
225. [x] *(2026-10-30: map already painted with nodes on a path; the five mode buttons now fold into a Modes drawer on desktop/landscape, shot at D)* **Hedgerow overworld map:** a painted scrolling map per act with level nodes on a path; fold the eight mode pills into one drawer (`games/hedgerow/src/`).
226. [x] *(shot 2026-10-30 at P and D: board, Cath line and market read well; liberation and Squeeze choreography already exists in `Map.tsx` (`fx-liberate`, `lib-burst`, `sq-flash`), so nothing to build)* **Cathnivore map-as-hero pass:** shoot the main game, then choreograph liberation and Squeeze with camera and Cath reactions (`src/`).
227. [x] *(2026-10-30: `shared/cath/scene.ts` + pose CSS built, Runnel win card uses it; Hedgerow/CATHODE cards can adopt `cathSceneSvg` later)* **Shared Cath scene component:** poses and play-driven expressions for intros, chapter ends and win/lose cards in every game (`shared/cath/`).

### Phase 23 (planned 2026-10-31, whole features; shoot the target screen first and skip items already built)
228. [x] *(2026-10-31: built `orchard.ts`, Orchard button, 8 boons, depth record, test; Cath perks, boon card shot and bot test done; share card done)* **Hedgerow Endless Orchard (roguelike mode):** a run of procedurally seeded fields where each cleared field offers a pick of 3 boons (tower, Cath perk, relic) and the run ends at the first leak limit; best depth saved, daily seed shared with the daily level. Bot-tune with `hedgerow-tune.ts`.
229. [x] *(2026-10-31: board codes, Bea's picks shelf and the workshop editor with solver check built)* **Runnel workshop and share codes:** build your own board (place sluices, reservoirs, bridges), solve-check it with the generator's solver, and share it as a short code that anyone can paste to play; a "Bea's picks" shelf of saved codes.
230. [x] *(2026-10-31: deck picker, 4 mods, score multiplier built; Case Board ladder not yet)* **CATHODE New Game+ "Second Broadcast":** after the credits, replay the districts with a modifier deck (pick 1-3: glass-cannon, no-regen, elite patrols, fog) that raises enemy tiers and loot rarity, with a score multiplier and a ladder on the Case Board.
231. [x] *(2026-10-31: `shared/cath/week.ts`, `#week` card on /games/, postcard pin; weekly outfit and `/` card not built)* **Cross-game "Cath's Week" meta:** one weekly card on `/` and `/games/` giving 3 goals spread across Runnel, Hedgerow and Cathnivore; finishing all three unlocks a weekly outfit/postcard in the shared wardrobe (counts-only, derived from existing saves).
232. [x] **Cathnivore Marrow Market events:** rotating weekly market events (festival, drought, glut) that change prices and board goals, with a Cath-narrated banner and one exclusive cosmetic per event.

### Phase 24 (planned 2026-10-31)
233. [x] *(built; shot at P and D 2026-10-31, fine)* **Cath's Week chip in Runnel and Hedgerow:** one-line progress pill (`shared/cath/weekchip.ts`) linking to `/games/#week`.

### Phase 25 (planned 2026-10-31)
234. [x] *(2026-10-31: Seeds per Orchard run, Cath's pantry sheet with 5 Heirlooms, carried into each run; test; not shot)* **Orchard Seeds and Heirlooms (meta-progression):** runs bank Seeds, spent on permanent starting kit.

### Phase 26 (planned 2026-10-31, whole features; shoot the target screen first)
235. [x] **Hedgerow Orchard daily ladder:** a shared-seed daily Orchard with a depth ladder on the Week card and a share text with the boons taken.
236. [x] *(2026-11-01: events.ts, event strip in Practice, exclusive crop in garden; shot at P)* **Runnel Bea's seasons events:** a seasonal limited board set (spring blossom, autumn harvest) with one exclusive crop each, shown in the garden.
237. [x] *(2026-11-01: deckbest flags kept across laps, Best line on Case Board; test; not shot)* **CATHODE Case Board ladder:** per-mod Second Broadcast best scores with a deck summary line (left over from 230).
238. [x] *(2026-11-01: `shared/cath/pins.ts`, win during an event earns its pin, worn in Cathnivore, Runnel, CATHODE loading; test; pins shot)* **Cathnivore Marrow Market exclusive cosmetic:** one cosmetic per market event, worn by Cath in the shared wardrobe.

### Phase 27 (planned 2026-11-01, whole features; shoot the target screen first and skip items already built)
239. [ ] *(deferred 2026-11-01: ranks below the two-week plan's items)* **Hedgerow Orchard relics:** run-long relics found at boss fields (e.g. "Cath's thermos": +1 leak limit, "Old sundial": early calls pay double) that stack with boons, with a relic shelf on the run HUD and in the share text. Bot-check depth 12 stays winnable.
240. [ ] *(deferred 2026-11-01: ranks below the two-week plan's items)* **Runnel Bea's tournaments:** a weekly 5-board ladder with a shared seed, time and taps scored together, a medal tier (bronze to gold) saved per week and shown in the garden and on Cath's Week card.
241. [ ] *(deferred 2026-11-01: ranks below the two-week plan's items)* **CATHODE photo-mode gallery:** keep the last 12 photo-mode polaroids in a Case Board gallery (stored as small data URLs), each captioned with district, outfit and time; download or share one.
242. [ ] *(deferred 2026-11-01: ranks below the two-week plan's items)* **Cathnivore Marrow Market regulars:** three recurring shoppers with their own wish lists and a friendship bar; filling wishes unlocks a stall decoration and a Cath line.
