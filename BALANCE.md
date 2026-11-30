# Balance

Keep this under 300 lines (SPEC 16). v1's full balance log (12 iterations, 2026-09-24 to 2026-09-27) is in `docs/archive/BALANCE-v1.md`.

## Where v1 ended
- MCTSBot on Normal, all pairs: about 27% wins (SPEC 9.4's target is 45-60%). Mara+Tomas was the strongest pair; Sol's pairs got the production buff in iteration 12.
- Any new balance work is a ROADMAP item: at most 3 numbers per iteration, sims logged before and after, in this file.

## Hedgerow (2026-10-02, owner's second playtest: "at level 16 it's super easy")
- **Before:** a Scarecrows-only bot kept 100% of its Goodwill on every level up to 43; the levels didn't ask for any strategy.
- **What changed:** twists per level (docs/design/hedgerow-v2.md 2), air/ground targeting, seven lane shapes, Cath spots stealth within 1.3 cells, and enemy health tuned per level.
- **How it's tuned:** `scripts/hedgerow-tune.ts` binary-searches each level's enemy-health multiplier for the largest value at which the competent bot (`games/hedgerow/src/bot.ts`) still keeps its target Goodwill (0.9 for levels 1-3, 0.7 for 4-7, 0.5 from 8). What ships is that times a human margin (0.9 up to level 7, 0.97 after), and `--verify` backs off any level where the shipped value doesn't give the bot a clean win. Table: `games/hedgerow/src/tuning.ts`.
- **Shape of the curve:** most early levels land at 1-2.5x the old health, acts 4-10 at 2-8x, crowd levels highest (the bot handles crowds well with bees). Outcomes fall off a cliff rather than sloping: a few % more health takes the bot from 100% to a loss, so the margin matters more than the target.
- **Result (final 2026-10-02 table, margin 0.9 to level 7, 0.97 for 8-10, none after):** competent bot keeps 82% on average, 50% at worst; the naive bot wins 25 of the 93 levels from 8: all of 8-30 except 19, plus 32, 38, 43. Acts 4-10 now need real counters; acts 1-3 don't yet (ROADMAP 45: needs content, not numbers).

## Hedgerow round 3 (2026-10-02 evening, owner's third playtest: "Scarecrow spam wins the early acts")
- **Changes:** bubble-wrapped vans (single-target shots do 15% until area damage pops the wrap; 60% of vans in levels 5-20, 50% in act 3, 30% after), Scarecrow crowding (-20% fire rate per adjacent Scarecrow), Scarecrow damage 7/11.5/17.5 and upgrades 80/125, new winding routes on bigger fields, Windmill (8+), Seed Cannon (26+), megastructures (12+), ambushes (12+). Scarecrow bans cut from 17 levels to 2 (17, 29).
- **Benchmark:** the tuner and level tests now use `"best"` = the better of `competent` and the new `balanced` bot (a simple plan with a weighted mix of damage dealers); the old competent bot played worse than pure spam, which had tuned the curve too soft. Full run: tune, `--verify`, then the new `--antispam` (from level 8, +6% health steps while spam still wins and the best bot still passes verify).
- **Result:** best bot keeps 75% of its Goodwill on average, 50% at worst; the naive Scarecrows-only bot wins 9 of the 93 levels from 8 (8, 11, 12, 14, 18, 21, 28, 30, 40), down from 25 at the last release. 8, 14 and 30 are air levels and 18 is rain (Beehives halved), where Scarecrows are the right counter. Duels and Cath's sheet are not in the bots' game, so people get extra margin from them.

## Hedgerow counters and scarcity (2026-10-03, owner: "so easy it's not fun"; "look at how much money is collected, it's not scarce")
- **Changes** (docs/design/hedgerow-v2.md 8):
  - Hard counters (`TOWER_VS`): light, heavy and air enemies, with a damage multiplier for each tower against each class.
  - Heavy plant takes half of any slow, and gusts and knockback can't move it. Every boss counts as heavy plant.
  - A 30% slow floor (`SLOW_FLOOR`).
  - Wave pay is 14+3w (was 20+5w), income towers are cut by about a third, the early bonus is 8+2w, and bounties are cut by 20%.
  - Crowd levels pay half bounty. Level 96 had been raining about 2,000 Marks a wave from kills.
  - Endless health compounds ×1.075 a wave, starting at 0.5× the story level's tuned health. The act's boss comes every tenth wave from wave 20. Endless wave pay is 10+2w (capped at w=15), at half income.
- **Bots:**
  - competent: counts heavy plant and builds Silos and Cannons for it;
  - balanced: adds the Silo to its mix.
  - Full re-tune: tune, `--verify`, `--antispam 8 100`.
- **Result:**
  - Health per level is about the same as before (×0.99 on average), with much less money, so winning now takes counters.
  - The best bot wins all 100 levels, keeping 81% of its Goodwill on average.
  - The naive Scarecrows-only bot wins 5 of the 93 levels from 8 (8, 14, 20, 21, 30), down from 9.
- **Endless** (`scripts/hedgerow-endless-measure.ts`, week 39): the best bot dies at wave 30, 15, 40, 29, 26, 11, 25, 30, 19 and 15 (acts 1 to 10). It used to coast past wave 100.

## 2026-10-09 verify pass
`hedgerow-tune --verify` over levels 1-100 (incl. bridges 13/53/72/93): all 100 completed and the generated HP table is unchanged, so shipped values still hold.

## 2026-10-10 Hedgerow 2 M1 retune (Cath on a post, manual abilities)
Cath no longer walks to the lead vehicle: she holds a post (66% down the lane), holds two vehicles and swings (10, was 15) only at anything else in reach, so the towers finish what she holds. Nothing casts unless it is on Auto, so the bots call `castAbilities` themselves twice a second. A first tune with her still whacking held vehicles (damage 6) left a thin human-style level 1 build at 30% Cath kills, so the hold rule changed and the tune was rerun: full `hedgerow-tune.ts` (levels 1-100, about 45 min on 4 cores) then `--verify` (backed off on 58 levels). Median shipped HP scale versus the pre-M1 table, by act: 0.89, 0.82, 0.86, 0.84, 1.01, 1.05, 1.00, 0.90, 0.98, 1.00. `best` bot, Cath's share of kills: level 1 10%, level 3 3%, level 8 4%, level 50 2%; a scripted 3-Scarecrow level 1 run in the browser: 1 of 31 (3%). All Hedgerow level tests pass.

## 2026-10-10 Hedgerow 2 M1 review: level 1 forgives plot choice
The M1 review found level 1 lost by most first builds: 4 Scarecrows on random lane-side plots won 50 of 300 runs, because Cath held vans at a post no tower reached, was knocked down and dropped them. Changes: on levels 1-5 (`learning()`), with nothing else in reach she swings at what she holds at 20% damage (`HELD_SWING`), and held vehicles hurt her at 60% (`LEARNING_HURT`); level 1's human margin is 0.65 (was 0.9). `hedgerow-tune.ts 1 5` then `--verify 1 5`: L1 1.48→1.54 (ships 1.0), L2 1.01→1.23, L3 1.2→1.38, L4 2.41→2.17, L5 1.45→1.55; verify unchanged. Level 1 now: random 4-Scarecrow builds win 180/200 keeping 8.6 Goodwill on average (test: at least 75% of 40); best bot keeps 100% with Cath on 9.7% of kills (test: 5-20%); naive bot keeps 100%. Levels 6+ unchanged.

## 2026-10-10 Hedgerow 2 M2: the Fleet in act 1 (start Marks k, never HP)
Levels 1-10 play the Fleet on Round Book windows (1-12 ... 5-18), Goodwill 120, a Mark a layer, leaks cost FV. Fleet tower numbers (fleet.ts): Scarecrow 200, d1/1/2, pierce 2/4/4, 0.85/0.65/0.55 s; Beehive 300, pierce 6/8/10; Windmill 350; Hedgerow 100 (slow only until M4); upgrades at 1x and 2.5x base, specs 5x. Book: budgets within 1% of 18 r^1.5 (breathers 0.6 at R11/R23, spikes 1.6 at R14/R17/R20/R24/R29); R6-R9 lean on vans and pickups over Same-Day vans so level 1's short lane holds. Cath knocks 2 layers a swing (best bot: 4% of level 1 kills; M6 kits raise it).
`hedgerow-tune.ts 1 10` (fits k in [0.7, 1.0]) then `--verify 1 10`: every level at k = 0.7, the floor; verify unchanged. Best bot kept at k 0.7: L1 1.00, L2 1.00, L3 1.00, L4 1.00, L5 1.00, L6 1.00, L7 1.00, L8 1.00, L9 0.89 (night; competent loses, balanced wins), L10 1.00; naive Scarecrow spam: 0.95, 1.00, 1.00, 0.99, 1.00, 1.00, 1.00, 1.00, 0.68, 1.00. So act 1 on the Fleet is easier than its bot targets and k can't go lower: the lever is M3's property rounds (Wrapped R8, Sealed R15, Reefer R18) and lessons, not health. Level 1 by hand-style builds (30 runs each): 3 Scarecrows never upgraded lose 30/30; 4 random never upgraded lose 30/30; 4 random upgraded win 30/30 keeping 80/120; 6 random upgraded win 28/30 keeping 88; stacking every round loses 30/30; longest round with a simple build 36-42 s. Perf: 350 vehicles + 40 towers step in under 2 ms (test).

## 2026-10-10 Hedgerow 2 M2 review: act 1 stops being free
The review found every act 1 level at the old k floor with the best bot keeping 100% and Scarecrow spam 95-100%. Changes: Book rounds 4-9 spawn 15% tighter and rounds 10-30 30% tighter (same Fleet Value, shorter and denser rounds); round 1 has 3 hatchbacks among 12 couriers; on fleet levels Crowds bring every vehicle a rung smaller at the same FV in 70% of the time, Air drop flies every third vehicle in as quadcopters/drones of about its FV (was: a drone tail of 0.4 x the count, 75 s of spawning), Night is range x0.85 with no speed bonus (was x0.75 and +10%: the best bot lost round 4 with any purse); levels 3, 6 and 8 swap three rounds each for themed ones of equal FV. Start Marks are now k x (500 + the Book's income before the first round), k in [0.4, 1.2] (was 500 + k x income, k in [0.7, 1.0]: level 1 could only ever open on 500); level 1 is pinned at 1.2 (tutorial: random 4-Scarecrow builds must win).
`hedgerow-tune.ts 1 10` then `--verify 1 10`: k = 1.2, 0.83, 0.77, then 0.49 (L4-9, held up by L9's 0.49) and 0.4 (L10); verify unchanged. Shipped start Marks 600, 481, 446, 339, 339, 339, 416, 518, 518, 423. Best bot kept: 1.00, 0.95, 0.93, 1.00, 1.00, 0.86, 1.00, 0.92, 0.54, 0.75. Naive Scarecrow spam: 0.81, 0.82, 0.89, then loses L4, 0.67 on L5, loses L6-L10. Level 1 by hand-style builds: 3 Scarecrows never upgraded lose; 4 upgraded keep 26/120 with rounds of 9-23 s; 6 best plots upgraded keep 120 and one stacked round pays +12 Marks, stacking every round loses. Perf: the fleet step with 350 popping lorries and 40 T3 towers went from about 5.4 ms to 0.95 ms (lane-distance index, per-step lookups; bit-identical results).

## 2026-10-10 Hedgerow 2 M3: properties as locks, acts 2-3 on the Fleet (start Marks k, never HP)
Levels 11-30 moved to fleet rules (windows 6-19 ... 15-32); Book rounds 31-45 written. Locks in play: Wrapped (R8, Blast-immune), Sealed (R15, Sting), Reefer (R18, Chill and all control), Stealth (R22; on the Fleet Cath reveals only the two she holds), Plated (R26, Sharp), Rebrand (R30), plus the Armoured/Fortified twists as every third road vehicle Plated/Reinforced. Act-themed swaps (same FV): L1 R9/R11 lorry jams, L9 R13/16/17 spaced out at night, L10 R13 Reefer and R16 Sealed, L12, L16 (stealth pickups in the fog), L19 (plated), L21-22 (influencers), L28. k back inside [0.7, 1.0] (L1 tutorial alone pinned at 1.2: 4 random upgraded Scarecrows win 31/40 at 600 Marks, 24/40 at 500). Level 17 lost its Scarecrow ban (a bees-only field couldn't hold R14 at any k).
`hedgerow-tune.ts 1 30` then `--verify 1 30`: k = 1.2, 0.82, 0.75, then 0.7 (the floor) on 4-30; verify unchanged. Shipped start Marks 600, 475, 434, 484 (L4-6), 594, 740 (L8-10), 926, 926, 1158, 1439 (L14-16), 1771, 2159 (L18-20), 2607, 2607, 2933, 3508, 2933, 3508, 4151, 4151, 5256, 5256. Best bot kept: L1-10 1.00, .93, .97, 1, 1, .93, 1, 1, .90, 1 (L9 no longer below the boss level: was .54 vs .75); L11-30 1, .91, .80, 1, 1, 1, .93, 1, .91, 1, 1, 1, 1, 1, 1, .63, 1, .72, 1, 1. Naive Scarecrow spam: L1-3 .80/.82/.89, bleeds on L6, L7, L9 (lost); act 2 loses L13 and every level from 15 (no Mast for R22), L19 to Plated on its first round. Balanced bot (no Mast) loses every level from 15 at R22. Lessons (tests/hedgerow-lessons.test.ts): no detection leaks R22 on L15/18/21; a Sharp-only field with Masts leaks only Plated, on R26 (L26-27). k at the floor means the best bot clears acts 2-3 with room at the lowest purse the spec allows: their difficulty is the locks, not the purse.

## 2026-10-10 Hedgerow 2 M3 review: acts 2-3 get traffic and scouts, k comes off the floor
The review found acts 2-3 flat (best bot 100% on 13 of 20 levels, k on the 0.7 floor for 27 of 30) and level 15 falling off a one-round cliff (a modest build kept 120/120 for 14 rounds, then lost all of it to round 22's stealth lorries, the window's last round). Probing showed the start purse only decides the opening rounds (best bot at k 0.4 loses rounds 1-3 or keeps 100%), and spawning the same rounds up to 40% tighter changed nothing, so the lever is how much comes, not how close. Changes (rounds.ts):
- **Traffic:** act 2-3 levels play their Book rounds with more vehicles, spawned that much closer so a round lasts as long, and the cards' counts scale with them ("42 Box Lorries"). Per level (`TRAFFIC`): 11 1.45, 12-13 1.4, 14 1.45, 15 1.6 (Crowds), 16 1.45, 17 1.25 (Fortified), 18 1.5 (rain), 19 1.4, 20 1.15 (boss), 21-24 1.7, 25 1.45 (Fortified), 26 1.05 (fog), 27 1.5, 28 1.2 (night), 29 1.7, 30 1.6. A first pass at a flat 1.4/1.6 left boss L20 and fog L26 unwinnable for the best bot at k 1.0 and night L28 at 0.96.
- **Scouts:** where an act 2-3 window ends on (or two rounds after) a lock round it hasn't shown, 8 delivery vans with that lock ride three or so rounds earlier (24 Goodwill if the field can't answer them): reefer on L11-13 (R16), stealth on L15, 17-19 (R19), plated on L21-25 (R23), rebrand on L27-30 (R27). The leak report names the lock with rounds left to build the key.
`hedgerow-tune.ts 11 30` (twice, then `26 28` after the L26/L28 traffic cut) then `--verify 1 30` (raised L21-26 from 0.9 to 0.95: L26 kept under 0.5 at 0.9). Shipped k: act 1 unchanged (1.2, 0.82, 0.75, 0.7 x7); act 2 0.87, 0.87, 0.84 x5, 0.79, 0.79, 0.7; act 3 0.95 x6, 0.9, 0.9, 0.71, 0.71 (raw fits before the act's non-increasing pass: 0.7-0.87 in act 2, 0.7-0.9 in act 3). Start Marks L11-30: 1151, 1151, 1389, 1727, 1727, 1727, 2125, 2436, 2436, 2159, 3538, 3538, 3981, 4760, 3981, 4760, 5337, 5337, 5331, 5331. Best bot kept: 1, .70, .86, .97, 1, 1, .50, 1, .57, .53, 1, 1, 1, 1, 1, .79, 1, .62, 1, .70 (100% on 9 of 20, was 13). Naive Scarecrow spam loses every act 2-3 level but L12 (.05) and L14 (.21).

## 2026-10-10 Hedgerow 2 M3 review round 2: scouts slip past Cath, level 1 graded
- **Scouts** are now 8 Same-Day vans (40 FV) Cath can't hold, so she can't reveal or stall them; Stealth and Plated are scouted wherever a level's window meets them (stealth R19 on L15, L17-30; plated R23 on L21-30), the rest as before. Before: Cath held and revealed the van scouts, so a no-Mast field lost nothing until R22 (L15 540, L17 442). After (`balanced`, no Mast): first stealth loss in R19 on L15, 17, 18, 19 (L15 cut after R19: 10 Goodwill lost, wins). Thorn hedges still scratch unseen scouts (traps need no sight).
- **Level 1** rounds 10-12 swapped (exempt from the same-weight swap rule; themes kept): R10 10 spaced Box Lorries + 40 sprinters + 38 pickups, R11 a 45-sprinter rush at 0.035 s, R12 100 drones, 45 quads, then 100 sprinters at 0.07 s. Fixed-plot Scarecrow curves: 3xT1 dies R6 as before; 4xT2 120 to R7 then 108, 90, 31, 19, 0; 3xT3 120 to R11 then 48; 4-8xT3 120; four T3s on random lane plots win 92.5% (was over 75%), most dented; naive spam wins 83; best 120.
- `hedgerow-tune.ts 1 30` then `--verify`: shipped START_K unchanged (L26 still needs 0.95, which lifts L21-25).

## 2026-10-11 Hedgerow 2 M4: three paths for Scarecrow, Hedgerow, Beehive, Seed Cannon and Radio Mast
Fleet levels grow those five along paths (`paths.ts`; tier 3 from level 6); the rest keep tiers through the legacy adapter. Path numbers were set against the old tiers per Mark: a Scarecrow at 2-0-2 (650 Marks) throws 2 layers x 4 pierce every 0.4 s at range 2.9 (old tier 3, 700: 2 x 4 every 0.55 s at 3.1). Deviations from the spec's Scarecrow table, so early tiers match the old tier 2's value: Sharp Beaks also +10% range, Quick Crows also +1 pierce and +10% range, Quick Arms x1.3, Two Hands is +1 layer and x1.15 (not x1.5). Thorns and thorn piles don't touch unrevealed Stealth on the Fleet (cheap Blackthorn tiers otherwise answered stealth without detection). Level 1: R8 lighter (40 pickups, 34 vans), learning-level held swing 0.35 (was 0.2). Bots: named builds (`crow-3-0-2`...; naive and balanced use plain builds with no detection, competent reads threats and may take Lantern Eyes), and the competent bot ranks upgrades by value gained per Mark.
`hedgerow-tune.ts 1 30` then `--verify 1 30` (four rounds while the numbers settled; the last is shipped): k = 1.2 (L1, pinned), 0.7 on 2-10, 0.81 on 11-19, 0.7 on 20-30 (was 0.82/0.75, 0.7, 0.79-0.87, 0.7-0.95). The smarter competent bot is most of why k fell. Best bot kept: L1-10 1, 1, 1, 1, 1, .96, 1, 1, .80, 1; L11-30 .83, .78, 1, 1, 1, 1, 1, 1, .66, 1, then 1 on 21-30. Naive Scarecrow spam: .78/.57/.75 on L1-3, bleeds on L6 (.59), L7 (.96), L9 (.14), keeps 1 on 4, 5, 8, 10; loses every act 2-3 level but L11 (.68) and L14 (.97). Level 1 by hand-style builds: 3 untouched Scarecrows lose at R6; four at 1-0-1 bleed 97, 33, 24 then fall; three at 2-0-2 win dented (76); four on random lane plots grown to 2-0-2 win 33/40.

## 2026-10-11 Hedgerow 2 M4 review: the Scythe counts its rate tiers; the spam bar
- **Whirling Scythe:** its spin now divides by the path's rate tiers (base 0.6 s: 0.4 s at 0-2-3 as the sheet says, 0.31 s at 2-0-3 with Quick Crows), by Siren/Pollinator boosts, runs 1.5x under Rally, half speed when jammed, stops when charmed, and its blade takes Pirate Radio's extra layers. Before, all of these did nothing for it. No bot builds the Scythe (competent: crow-3-0-2/2-3-0/3-2-0; naive and balanced: crow-3-0-2), so `hedgerow-tune.ts 1 30` then `--verify 1 30` shipped START_K unchanged (1.2; 0.7 on 2-10; 0.81 on 11-19; 0.7 on 20-30). The lane-index perf work in the same review is exact (same results), so it needs no retune.
- **Scarecrow-spam bar on levels 4-10 is 3 bleeding levels, not 4 (deliberate, M4):** k sits on its 0.7 floor for every act 1 level after L1, so the start purse can't be cut further to make spam bleed on a fourth level, and path builds made spam stronger per Mark. Spam bleeds or loses on L6, L7 and L9 (and on L1-3); L4, L5, L8 and L10 hold 120 for it. Raising the bar again needs act 1 round changes (property rounds a plain Flock build can't answer), planned with M5's Book rounds rather than a k cut below the spec's range.

- 2026-10-11: bots buy Crowns; `hedgerow-tune` + `--verify` rerun, all 100 levels beatable (level tests 100/100).

- 2026-10-13: Hollow +5 rounds probe (best bot, normal Goodwill, no Hollow rules): levels 3, 10, 25 still win at full Goodwill; level 16 wins at 60 Goodwill normally and loses shifted. Untuned; Hollow's 1 Goodwill is the real wall.

- 2026-10-14 H9: tuner --verify on all 100 Fleet levels changed nothing (START_K at the 0.7 floor from level 2; level 1 is 1.2).
- 2026-10-15 12:52 verify after grid swap (ROADMAP 120): no k changed, all levels still win; shots of 11, 12 checked.

## 2026-10-17 CATHODE C6: Guard and Flesh keep time-to-death (sim/fightsim.ts)
- The single pool (regen 6%/s after 5 s) becomes Guard 40% (back in 2 s, 4 s after any hit) + Flesh 60% (bleed floor 25% only). Guard refills in nearly every cover lull, so the same rounds now hit harder: damage taken noir 0.55 -> 0.69, hardboiled 0.85 -> 0.98, Hell Week 1.0 -> 1.10 (`VITALS_TAKEN`, fitted by bisection).
- Seeded 10-minute fight (12-20 seeds, level 5, two Enforcers' 1.4 hits/s while exposed 2-7 s, cover 1.5-10 s): mean seconds per life, pool vs vitals: noir 40.3/41, hardboiled 22.2/22, Hell Week 18.2/18 (all within 2%). `tests/cathode-vitals.test.ts` holds it within 10%.
- Sensitivity: levels 1-10 at 1.4 hits/s stay within 8%; at 1.0 hits/s (long lulls) hardboiled lasts up to 22% longer at level 1, and at 2.0 hits/s noir dies up to 16% sooner at level 10. Takedowns' +15% Flesh is not in the sim (a small extra cushion in play).

## 2026-10-21 CATHODE C16: firefights with intent (scripts/cathode-firefight-sim.ts)
- 50 seeded encounters in the Drowned Market, real Enemy/squad/tactics/cover code headless at 30 Hz: four riflemen and a sergeant (Hardboiled, 3 tokens) 18-24 m from a scripted Cath who strafes, ducks and shoots back (40% hits of 34).
- Time to first damage after the squad's first sight of her: min 1.20 s, median 1.40 s, p90 5.30 s (bar: >= 1.0 s; the 0.9 s reaction + 350 ms windup + two warning rounds).
- Flanks 191 (every encounter >= 1), "Reloading!" 191 (every encounter >= 1, magazine 15), longest stuck 1.57 s (bar < 5 s; a stuck run abandons its point at 1.6 s). Acts: peek 831, lean 1141, blind 524; 169 kills, 1 surrender.
- Morale recovery (+0.1/s in cover) only counts while no round has cracked past him for 1.5 s ("no damage" read strictly); even so the median lowest morale is 0.45, so fall-backs and surrenders are rare against this Cath (CATH_HIT=0.8: median 0.33, surrenders appear). PASS.

## 2026-10-29 Hedgerow N10: `hedgerow-tune.ts --verify`, levels 1-100
- The best bot (`playLevel(..., "best")`) wins every level with at least 50% Goodwill at the shipped `START_K`/`HP_SCALE`; no level needed raising (0 of 100 differ from `tuning.ts`). No values changed.

## Runnel weekday arc (2026-11-01, plan item 6)

Dailies from 2026-11-02 follow `WEEKDAY_ARC` in `games/runnel/src/engine.ts`; earlier dailies are unchanged (they are in saves). 52 weeks per weekday, `npx tsx scripts/runnel-arc.ts`. Time is a model (1.2 s per tap, 10% wasted taps), not measured play. Before, every day was the radius-3 board with a median par of 74-83 (about 1:40-1:50).

| Day | Tiles | Par (median) | Par (min-max) | Est. median time |
| --- | --- | --- | --- | --- |
| Mon | 18 | 35 | 22-46 | 0:46 |
| Tue | 18 | 38 | 27-54 | 0:50 |
| Wed | 35 | 57 | 44-73 | 1:15 |
| Thu | 35 | 63 | 49-75 | 1:23 |
| Fri | 35 | 73 | 54-90 | 1:36 |
| Sat | 35 | 76 | 58-97 | 1:40 |
| Sun | 36 | 78 | 61-100 | 1:43 |

## Cathnivore map layouts (2026-11-02, plan item 15)

HeuristicBot, normal difficulty, the recommended pair, seeds 1-1000 per layout (`npx tsx scripts/layout-sim.ts 1000`, about 25 s). The Coast and the Delta deal their region types by the seed; the ring is the printed board. Acceptance: each within 10 points of the ring.

| Layout | Won | Mean rounds | Crashes |
| --- | --- | --- | --- |
| The Ring (7) | 6.0% | 8.7 | 0 |
| The Long Coast (10) | 0.8% | 6.1 | 0 |
| The Delta (7, river) | 10.8% | 8.9 | 0 |

Both within 10 points, but the Coast's games end about 2.6 rounds sooner. The likely cause (not yet checked) is that ten regions start with ten Outlets, so the Lost Land track runs out faster. Check the loss reasons and run MCTS before the Daily Market uses the Coast.

## 2026-11-02 Hedgerow plan item 43: `hedgerow-tune.ts --verify` with landmarks, levels 1-100
Run at `c832191` (landmarks and `untwin` from `c681984` on every level; level 50 a raised bank only). Every level's shipped `START_K` gives the best bot a clean win (50%+ Goodwill): `tuning.ts` came out unchanged, so no re-fit was needed. The night and crowd dressing added after it is drawing only (lane verges), so it doesn't touch the fight.

## 2026-11-03 Runnel plan item 50: tile luminance spread on a fresh board
Measured in the browser on the 2026-11-03 daily (18 playable tiles, autumn palette, noon): the standard deviation of the tiles' fill luminance went from 0.0067 to 0.034, and its range from 0.018 to 0.102, now that dry tiles are fallow, meadow or field instead of one straw colour. Every dry ground keeps the channels at 3:1 or more in every palette (`tests/runnel-contrast.test.ts`).

## 2026-11-06 Hedgerow plan item 194: the forks carry traffic again
Found while fixing level 34's idle second depot: since Hedgerow 2 M2 the Round Book's waves (levels.ts, the Fleet loop) replaced the forked waves after `addSecondLane` had split them, so on all 17 fork levels (14, 18, 22, 26, 34, 38, 42, 46, 54, 58, 62, 66, 74, 78, 82, 86, 98) only air-twist drones ever took lane 1. The Fleet loop now splits the Book's waves too (`splitLanes`: every second group, or half a lone group of 4+, bosses on lane 0). Best bot at the shipped `START_K`, per level (`playLevel(lv, "best")`, Goodwill kept): 14 0.72, 18 0.96, 22 0.93, every other fork level 1.00; all win, so `tuning.ts` is unchanged and no re-tune was run. The balanced bot without a Mast now falls on level 18 in round 12 (damage), before stealth; the stealth lesson test uses level 20 instead. `tests/hedgerow-forks.test.ts` checks both lanes carry traffic from round 1.

## 2026-11-30 Hedgerow plan item 782: Coming up's threat gauge, calibrated on the bot
`threat.ts` weighs a round's health (fleet layers counted) against each damaging tower's DPS × its lane cover × (crossing time + spawn spread). Raw, against the competent bot's fields (levels 5, 12, 27, 34, 40, measured after each round), clean rounds read 0.6-2.5 and the rounds that cost Goodwill 1.9-2.6: the towers-only figure misses Cath, slows, abilities and retargeting. `FIELD_REACH = 2` doubles the field's side, so l27's clean rounds read 0.27-0.88 (ok/tight), and an empty field or an under-built one reads over. A gauge for the player, not a balance input: nothing in the rules reads it.
