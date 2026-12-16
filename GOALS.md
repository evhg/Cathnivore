# Goals for cathnivore.com

Set with the owner in chat on 2026-12-16, when the hourly builders were closed down ("Completely rethink the way we plan, design, build, improve ... create 10x or even 100x bigger goals"). **Read this file first.** It outranks `VISION.md`, `SPEC.md`, `ROADMAP.md` and the two-week plan wherever they disagree. Only the owner changes the high-level goals; sessions keep **Status** and **Order of work** current.

## What cathnivore.com is

In the owner's words: a portfolio of all the AI-incubated projects we have worked on, each with its own subdomain (which can also be used for email, always forwarded to the owner); an incredibly well designed, award-winning website and web app; and the home of incredibly fun browser games that test what is possible today and push the technology to its limits. **The reason for a new game is a new tech breakthrough.**

In one line: a studio that proves what one person and AI can make now. Every project on it should be something that wasn't possible a year ago, and the site itself should be the best example.

## The six high-level goals (agreed)

1. **An award-winning 3D site.** The portfolio becomes a piece people share for its own sake, not a list of cards. It pushes what is possible with 3D modelling, Blender and Three.js (the owner's addition). Target: a Site of the Day on Awwwards, FWA or CSS Design Awards within 6 months.
2. **Every game marks a breakthrough.** No new game without a new capability behind it; each game is the public demonstration of that capability. The first: AI-generated 3D models, rigged and animated in Blender by Claude, running in the browser. Later candidates: characters you talk to, with their own voices; worlds generated as you walk through them; multiplayer with AI teammates; a game that builds new levels from what you say you want.
3. **One flagship game that looks impossible for a browser.** A 3D game with Cath as a real modelled character. Target: people ask "this runs in a browser tab?", and it reaches a front page such as Hacker News or r/webgames.
4. **Real players, not just releases.** The measure becomes people, not commits and passing tests. Target: 10,000 players in a month, a third of them coming back, and games the owner would choose to play.
5. **The incubator as a product.** Every project gets the same kit in a day: its own subdomain, email that forwards to the owner, sign-in, analytics, a landing page and a portfolio entry. Kicksmash, Kinetiq, Sleep Lab, Daily Ritual and Jarvis move onto it. Target: from idea to a live, branded subdomain with working email in under a day.
6. **Show how it's made.** Each breakthrough ships with a short public "how we built it": the tools, the prompts, what failed. That is what gets shared, and it makes the site a reference for AI-built software.

## How the work changes (agreed)

The method that ended on 2026-12-16 (two unattended hourly lanes) optimised small fixes with nobody judging them: in its last month, about 4,860 commits, some 60% of them bookkeeping, and no player numbers. The new method:

- **Few, large bets.** One breakthrough at a time, each with a demo the owner can judge in 5 minutes.
- **The owner decides at the gates.** Claude proposes, builds a prototype and shows a before and after. The owner says go, change or stop. No builders run unattended.
- **Real assets and real feedback.** Generated or modelled 3D instead of code shapes where it looks better; player numbers and the owner's playtests instead of screenshot critiques by Claude.
- **Stop polishing what nobody plays.** Cathnivore, Runnel, Hedgerow and NIGHT SHIFT freeze as they are, apart from bug fixes, until one has players or the owner reopens it.
- **Free tools first.** The owner doesn't pay for what we can do ourselves; a paid service needs a yes each time.

## Lower-level goals (proposed 2026-12-16; the owner has not signed these off line by line)

Costs are rough, at API prices.

**1. The 3D site**
- Concept: Cath's studio as one continuous 3D scene. Each project is an object in the room that you fly to: a padel court for Kicksmash, an arcade cabinet for each game, a bedside lamp for Sleep Lab.
- Cath as host: a modelled, rigged Cath who walks you around and reacts to where you look.
- Craft bar: 60 frames a second on a recent phone, loads in under 3 seconds, and a fast plain version for old devices and screen readers.
- Award entry: submit to Awwwards, FWA and CSS Design Awards, with a case study.
- First milestone: one room with Cath and three project objects, shown as a video and a link. About 2 weeks, about $300-500.

**2. Breakthrough rule**
- A new game starts only from a named breakthrough, with a one-page brief the owner approves.
- A short watch list of capabilities worth a game, starting with the four under goal 2.
- First milestone: the brief for goal 3's game. A day, about $20.

**3. The flagship game**
- Pipeline: 3D models generated or modelled, rigged and animated in Blender, exported to Three.js.
- Step 1, the Cath pilot: done, see Status.
- Step 2, a vertical slice: 5 minutes of real play in one small, finished area. About 3-4 weeks, about $800-1,500.
- Step 3, the full game: only after the owner approves the slice.
- Open choice: which game. Claude's suggestion is a third-person market town, because it shows off characters and Cath fits it.

**4. Real players**
- Measure first: privacy-friendly numbers on every game (visits, plays, finishes, returning players). Session length is not measured: the free plan counts page views only.
- A reason to share: a daily challenge with a shareable result, starting with Runnel, which already has one.
- Launch moments: each breakthrough gets one public launch, with goal 6's post.
- First milestone: measurement live and a first week of real numbers. About 2 days, about $50.

**5. The incubator kit**
- Subdomain and email: each project gets `name.cathnivore.com` and forwarding to the owner. Kicksmash's mail goes through Resend today; the kit replaces that with one shared setup.
- Shared parts: sign-in, analytics, a landing page template and an automatic portfolio entry.
- Migration: one project at a time.
- First milestone: one project fully on the kit, with working email. About 1 week, about $200. It needs the owner's DNS and email-provider access.

**6. The Lab**
- A "Lab" section on the site, one post per breakthrough: tools, prompts, failures, costs.
- First milestone: the Cath pilot's write-up (the material is in `docs/pilots/cath-3d/README.md`).

## Order of work

1. ~~Cath pilot~~ (done 2026-12-16).
2. **Measurement** (goal 4), so every later step is judged against real numbers. Built on `build` (2026-12-16); it starts counting with the next release.
3. **A third pass on Cath.** The site and the flagship game both stand on a Cath that looks good, and the pilot's does not yet. Try the generated route once more with drawings made for 3D (front, side, back; longer limbs) and a multi-view generator; fall back to a Cath built part by part in Blender by script if she still reads as a doll.
4. **The 3D site's first room** (goal 1), once step 3 gives a Cath worth putting in it.
5. **The game's vertical slice** (goal 3), then **the incubator kit** (goal 5).

## Open decisions (the owner's)

- ~~Measurement against the "no tracking" promise.~~ **Decided 2026-12-16: "add anonymous counts".** Built as `shared/count/count.ts`: visits and plays counted through Vercel Web Analytics (free plan, no cookies, nothing that identifies a player), with the privacy page, the title footer and their tests rewritten in the same change. Anything beyond that (sign-in, identifying a player, a paid plan) is a new decision.
- **The unreleased lane work.** `build` is 161 code commits ahead of the live site (everything since the 2026-12-10 release, including two slices of the unfinished item 1009). E2E is red on its last code commit, so a release ships the newest commit that passed or needs a fix first. Release it once through the gates, or leave the live site as it is.
- **Which game** the flagship is (goal 3).
- **Sign-off on the lower-level goals** above.

## Status

- **2026-12-16:** lanes A and B closed (lane A's routine deleted by the owner, lane B's switched off, the weekly budget checker off). Goals set. **Cath pilot finished** (`docs/pilots/cath-3d/`): a rigged, animated 3D Cath from our own drawing with free tools (a Hugging Face generator, Blender by script, Three.js), 0.8 MB, two animations. Verdict: the method works end to end, but she reads as a vinyl doll and does not beat the code-built Cath in NIGHT SHIFT, so nothing is wired in.
- **2026-12-16, later:** anonymous counts built (`shared/count/count.ts`, `/privacy` rewritten); the red E2E on `build` fixed (a Hedgerow contrast miss). Not live until a release.
- **Next:** the owner's go for a release (it carries the lanes' unreleased work too), a first week of numbers, then the third pass on Cath.
