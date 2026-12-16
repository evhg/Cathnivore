import { fieldFace } from "./cathface";
import { fieldAt, plotLooks } from "./plotlook";
import { LANDMARKS, landmarkKinds } from "./landmarks";
import "../../../shared/ui/base.css";
import "../../../shared/ui/palette.css";
import { mountWeekChip } from "../../../shared/cath/weekchip";
import { countFinish, countPlay, initCounts } from "../../../shared/count/count";
import "./fonts.css";
import "./tokens.css";
import "./styles.css";
import "./ui/components.css";
import "../../../shared/cath/cath.css";
import { cathSvg, type CathExpression } from "../../../shared/cath/cath";
import { LINE_POSE } from "../../../shared/cath/screenposes";
import { cathSceneSvg, momentForResult } from "../../../shared/cath/scene";
import { growthPlots, harvestAt, occupiedPlots, HARVEST_SECONDS } from "./growth";
import { burst, reducedMotion } from "../../../shared/ui/motion";
import { lastMargin } from "./margins";
import {
  ABILITIES,
  AUTO_AFTER_CASTS,
  betweenRounds,
  heroCovered,
  towerActive,
  type Ability,
  ENEMIES,
  MEGAS,
  NEIGHBOURS_SECS,
  PIE_DAMAGE,
  PIE_STUN,
  RALLY_SECS,
  RANKS,
  megaFor,
  megasUnlocked,
  heirloomsUnlocked,
  HEIRLOOM_FEE,
  merge,
  mergeOptions,
  pieCooldown,
  rankOf,
  PIE_FIRST_LEVEL,
  SPECIALISATIONS,
  SPEC_FIRST_LEVEL,
  STEP,
  TARGET_MODES,
  TOWERS,
  TOWER_VS,
  TWISTS,
  twistRule,
  MEGA_FIRST_LEVEL,
  type TwistId,
  bookRound,
  inherentProps,
  canCallEarly,
  drainEvents,
  growHero,
  earlyBonus,
  isBig,
  crownBlock,
  xpBlock,
  XP_T3,
  XP_CROWN,
  makeEnemy,
  isHeavy,
  enemyClass,
  isPlot,
  landmarkAt,
  sceneryCells,
  laneCellsOf,
  hasTwist,
  flooded,
  setPiece,
  pieRadius,
  pieUnlocked,
  place,
  sellValue,
  sendWave,
  maxHpOf,
  waveSpawns,
  specCost,
  specsUnlocked,
  stars as starsOf,
  stepGame,
  neighboursUnlocked,
  rallyUnlocked,
  lastOrdersUnlocked,
  LAST_ORDERS_LEVEL,
  LAST_ORDERS_COOLDOWN,
  NEIGHBOURS_COOLDOWN,
  RALLY_COOLDOWN,
  NEIGHBOURS_FIRST_LEVEL,
  RALLY_FIRST_LEVEL,
  towerAt,
  towerCost,
  towerStats,
  previewStats,
  previewPath,
  pathUpgradeCost,
  towerAllowed,
  plotKind,
  oakAt,
  barnAt,
  OAK_COST,
  upgrade,
  upgradeCost,
  type EnemyClass,
  type TowerKind,
  type EnemyKind,
  type Difficulty,
  type Remix,
  type Game,
  type GameEvent,
  type Level,
  type StoryLine,
  type TargetMode,
  type Tower,
  NO_PERKS,
  isFleet,
  enemyPoint,
  isRevealed,
} from "./engine";
import { livery, roundBanner, roundLead, roundMix } from "./roundchips";
import { roundThreat } from "./threat";
import { LIVE_CAP, P, PROPERTIES, RUNGS, fvOf, propsOf, type Property } from "./fleet";
import { cardBody, damageLabel, leakReport as fleetLeakReport, lockLine, lossCauses, roundProps, towerBadges, unanswered, vehicleName, type Lock } from "./counters";
import { roundFor } from "./rounds";
import { fieldCards, initUnlocks, isOpen, markFieldCardSeen, markUnlockSeen, pendingUnlock, type UnlockId } from "./unlocks";
import { LEVELS } from "./levels";
import { fieldReach, Renderer } from "./render";
import type { Renderer3D } from "./render3d";
import { coverage } from "./fieldfit";

/** The 3D renderer and three.js load as their own chunk: the map screen doesn't need them, so the first
 * load is a third the size. They're prefetched while the map is up, and awaited before the first level. */
type R3D = typeof import("./render3d");
let r3d: R3D | null = null;
let r3dLoading: Promise<R3D | null> | null = null;
/** Resolves with the module, or null if it couldn't load (offline): the game then falls back to 2D. */
function loadR3D(): Promise<R3D | null> {
  r3dLoading ??= import("./render3d").then(
    (m) => (r3d = m),
    () => null,
  );
  return r3dLoading;
}
/** True once the 3D chunk has loaded or failed: either way, levels stop waiting for it. */
let r3dSettled = false;
const is3D = (r: unknown): r is Renderer3D => !!r3d && r instanceof r3d.Renderer3D;
function webglSupported(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
import { enemyIcon, enemyIconTrim, img, towerIcon, propIcon } from "./icons";
import { driverFace, driverSlogan } from "./fleetfaces";
import { floodAdvice, gapAdvice, roundAdvice, suggestBuy } from "./advice";
import { suggestedPlot } from "./bot";
import { barkSpot, type BarkSpot } from "./cathsay";
import { BARK_SHOW, BarkGate, barkCorner, type BarkKind } from "./bark";
import { bossCard } from "./bossCard";
import { bossPhase, sharePrice } from "./bossTicker";
import { countersFor, needsUpgrade, newThisRound, rosetteSpot, traitsOf, TRAIT_TEXT, type Box, type Trait } from "./intro";
import { enemySilhouette, enemySprite, propIconGrey, towerSilhouette, towerTier } from "./sprites";
import { countAt, foldLeaks, tallyTimeline, type LeakRecord, type TallyCounter } from "./tally";
import { PATHS, PATH_TIERS, buildName, hasPaths, legacyPath, pathBlock, topPath, type Path, type PathIndex, type PathKind } from "./paths";
import * as sfx from "./sound";
import { haptic, setHaptics } from "./haptics";
import {
  KEEP_GOING_FROM,
  autoEarned,
  autoOn,
  fastestSpeed,
  keepGoingFor,
  recordCast,
  setAuto,
  setKeepGoing,
  PERKS,
  buyPerk,
  freeStars,
  freeAcorns,
  isUnlocked,
  load,
  nextCost,
  perksOf,
  recordStars,
  recordHeroic,
  recordMedal,
  saveRun,
  loadRun,
  clearRun,
  type MedalMode,
  recordEndless,
  recordOrchard,
  recordOrchardDay,
  addSeeds,
  buyHeirloom,
  carryHeirloom,
  recordDaily,
  recordBuild,
  refundAll,
  save,
} from "./store";
import { awardRun, buyPacket, feedCompost, packetCount, spendPacket, COMPOST_FEED, COMPOST_RATE, PACKETS } from "./meta";
import { SHOW_EXTRAS, showFields, showKit, showPacket } from "./show";
import { dailyLevel, dailyRule, dailyScore, dayOf, shareCard } from "./daily";
import { endlessLevel, weekOf } from "./endless";
import { BOONS, orchardLevel, orchardOffers, orchardSeeds, heirloomBoons, HEIRLOOMS, ORCHARD_MAX_DEPTH, type Boon } from "./orchard";
import { Player, Recorder, applyAction, decodeReplay, encodeReplay, restoreRun, rewindToWave, startGame, HOLLOW_SHIFT, type Action, type Replay, type Setup } from "./replay";
import { ROSETTES, newRosettes } from "./rosettes";
import { setupAlmanac } from "./almanac";
import { towerRole, type TowerRole } from "./roles";
import { ROLE_BASE, towerRole as fieldRole } from "./towerRole";
import { leakDebrief } from "./debrief";
import { cheer, panic } from "./farmfolk";
import { ringLayout } from "./buildring";
import { depotSvg, jettySvg, lecternSvg, pellPropsSvg, repMood, repSvg, type RepMood } from "./depot";
import { fieldSpeaker, moodCue, pellLine, type CorpSpeaker, type PellCue } from "./pellLines";
/** Plan item 955: the Hollowell speaker's name, for the screen reader's line. */
const SPEAKER_NAME: Record<CorpSpeaker, string> = { pell: "Pell", crisp: "Crisp", vane: "Vane" };
import { holdsKnockout, KNOCKOUT_MS, renderStep } from "./knockout";
import { doorstepCleared, doorstepLeak, doorstepRound, doorstepShown, doorstepSwept, newDoorstep, saleBoard, type Doorstep } from "./doorstep";
import { dayLamps, dayPhase } from "./sunlight";
import { ROAD_VAN } from "./roadvan";
import { boardDock, boxesMeet, depotSpots, lastCrayon, lastDecor, mouthDepot, pellSize, pellSpot, PHONE_DEPOT, setWonLevels, slotBoxes, type Box2 } from "./theme";
import { KITS, xpFor } from "./hero";
import { OUTFITS, dressForWeather, isUnlocked as outfitUnlocked, outfitFor, shareOutfit, wear, wornOutfit } from "./wardrobe";
import { actScene, postcardMarks, renderMap } from "./map";
import { castSvg, type CastMember } from "./cast";
import { FINALE } from "./story/acts6to10";
import {
  ATTRS,
  ATTR_CAP,
  TALENTS,
  emptyCath,
  freePoints,
  levelOf,
  pickTalent,
  raise,
  respec,
  talentsWaiting,
  xpOf,
} from "./cath";

// GOALS 4: one anonymous count of this page (live site only; see shared/count/count.ts and /privacy).
initCounts();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ui = {
  select: $<HTMLElement>("screen-select"),
  play: $<HTMLElement>("screen-play"),
  levels: $<HTMLOListElement>("levels"),
  hostFace: $<HTMLElement>("host-face"),
  hostLine: $<HTMLElement>("host-line"),
  canvas: $<HTMLCanvasElement>("canvas"),
  stage: $<HTMLElement>("stage"),
  panel: $<HTMLElement>("panel"),
  hudTitle: $<HTMLElement>("hud-title"),
  hudPlace: $<HTMLElement>("hud-place"),
  hudGoodwill: $<HTMLElement>("hud-goodwill"),
  hudMarks: $<HTMLElement>("hud-marks"),
  hudWave: $<HTMLElement>("hud-wave"),
  btnLevels: $<HTMLButtonElement>("btn-levels"),
  btnSend: $<HTMLButtonElement>("btn-send"),
  btnPie: $<HTMLButtonElement>("btn-pie"),
  btnNeighbours: $<HTMLButtonElement>("btn-neighbours"),
  neighboursRing: $<HTMLElement>("neighbours-ring"),
  neighboursLabel: $<HTMLElement>("neighbours-label"),
  btnRally: $<HTMLButtonElement>("btn-rally"),
  rallyRing: $<HTMLElement>("rally-ring"),
  rallyLabel: $<HTMLElement>("rally-label"),
  pieRing: $<HTMLElement>("pie-ring"),
  buildRing: $<HTMLElement>("build-ring"),
  pieLabel: $<HTMLElement>("pie-label"),
  btnHero: $<HTMLButtonElement>("btn-hero"),
  btnAuto: $<HTMLButtonElement>("btn-auto"),
  heroFace: $<HTMLElement>("hero-face"),
  heroHp: $<HTMLElement>("hero-hp"),
  btnSpeed: $<HTMLButtonElement>("btn-speed"),
  btnPause: $<HTMLButtonElement>("btn-pause"),
  btnSound: $<HTMLButtonElement>("btn-sound"),
  btnMenu: $<HTMLButtonElement>("btn-menu"),
  dlgPause: $<HTMLDialogElement>("dlg-pause"),
  pauseResume: $<HTMLButtonElement>("pause-resume"),
  pauseSound: $<HTMLButtonElement>("pause-sound"),
  pauseLevels: $<HTMLButtonElement>("pause-levels"),
  banner: $<HTMLElement>("banner"),
  toast: $<HTMLElement>("toast"),
  bubble: $<HTMLElement>("bubble"),
  bubbleFace: $<HTMLElement>("bubble-face"),
  bubbleText: $<HTMLElement>("bubble-text"),
  cathSay: $<HTMLElement>("cath-say"),
  cathBark: $<HTMLElement>("cath-bark"),
  cathDock: $<HTMLElement>("cath-dock"),
  cathDockBust: $<HTMLButtonElement>("cath-dock-bust"),
  cathDockLine: $<HTMLElement>("cath-dock-line"),
  intro: $<HTMLElement>("intro"),
  pausedNote: $<HTMLElement>("paused-note"),
  chooseChip: $<HTMLElement>("choose-chip"),
  autoBadge: {
    pie: $<HTMLElement>("pie-auto"),
    neighbours: $<HTMLElement>("neighbours-auto"),
    rally: $<HTMLElement>("rally-auto"),
  } as Record<Ability, HTMLElement>,
  announce: $<HTMLElement>("announce"),
  dlgStory: $<HTMLDialogElement>("dlg-story"),
  storyBg: $<HTMLElement>("story-bg"),
  storyLeft: $<HTMLElement>("story-left"),
  storyRight: $<HTMLElement>("story-right"),
  storySpeech: $<HTMLElement>("story-speech"),
  storyFull: $<HTMLElement>("story-full"),
  storyTyped: $<HTMLElement>("story-typed"),
  storySkip: $<HTMLButtonElement>("story-skip"),
  storyPlace: $<HTMLElement>("story-place"),
  storyWho: $<HTMLElement>("story-who"),
  storyText: $<HTMLElement>("story-text"),
  storyNext: $<HTMLButtonElement>("story-next"),
  dlgResult: $<HTMLDialogElement>("dlg-result"),
  resultCath: $<HTMLElement>("result-cath"),
  resultEyebrow: $<HTMLElement>("result-eyebrow"),
  dlgUnlock: $<HTMLDialogElement>("dlg-unlock"),
  resultTitle: $<HTMLElement>("result-title"),
  resultStars: $<HTMLElement>("result-stars"),
  resultStats: $<HTMLElement>("result-stats"),
  resultNote: $<HTMLElement>("result-note"),
  resultPrimary: $<HTMLButtonElement>("result-primary"),
  resultSecondary: $<HTMLButtonElement>("result-secondary"),
  btnBank: $<HTMLButtonElement>("btn-bank"),
  btnDaily: $<HTMLButtonElement>("btn-daily"),
  btnShow: $<HTMLButtonElement>("btn-show"),
  resultWatch: $<HTMLButtonElement>("result-watch"),
  resultShare: $<HTMLButtonElement>("result-share"),
  replayBar: $<HTMLElement>("replay-bar"),
  fieldFit: $<HTMLButtonElement>("btn-field-fit"),
  replayFill: $<HTMLElement>("replay-fill"),
  replayExit: $<HTMLButtonElement>("replay-exit"),
  btnHeroic: $<HTMLButtonElement>("btn-heroic"),
  bankStars: $<HTMLElement>("bank-stars"),
  dlgBank: $<HTMLDialogElement>("dlg-bank"),
  bankFree: $<HTMLElement>("bank-free"),
  compost: $<HTMLElement>("compost"),
  packets: $<HTMLElement>("packets"),
  compostHead: $<HTMLElement>("compost-head"),
  perks: $<HTMLUListElement>("perks"),
  rosettes: $<HTMLUListElement>("rosettes"),
  rosetteCount: $<HTMLElement>("rosette-count"),
  bankClose: $<HTMLButtonElement>("bank-close"),
  bankRefund: $<HTMLButtonElement>("bank-refund"),
  btnCath: $<HTMLButtonElement>("btn-cath"),
  cathBtnFace: $<HTMLElement>("cath-btn-face"),
  cathLevel: $<HTMLElement>("cath-level"),
  cathDot: $<HTMLElement>("cath-dot"),
  dlgCath: $<HTMLDialogElement>("dlg-cath"),
  cathPortrait: $<HTMLElement>("cath-portrait"),
  cathTitle: $<HTMLElement>("cath-title"),
  cathXp: $<HTMLElement>("cath-xp"),
  cathXpFill: $<HTMLElement>("cath-xp-fill"),
  cathAttrs: $<HTMLUListElement>("cath-attrs"),
  cathTalents: $<HTMLElement>("cath-talents"),
  cathClose: $<HTMLButtonElement>("cath-close"),
  cathRespec: $<HTMLButtonElement>("cath-respec"),
  tooltip: $<HTMLElement>("tooltip"),
  duel: $<HTMLElement>("duel"),
  duelTitle: $<HTMLElement>("duel-title"),
  duelRounds: $<HTMLElement>("duel-rounds"),
  duelMark: $<HTMLElement>("duel-mark"),
  duelStrike: $<HTMLButtonElement>("duel-strike"),
};

const NAMES: Record<StoryLine["who"], string> = {
  cath: "Cath",
  mara: "Mara",
  bea: "Bea",
  tomas: "Tomas",
  sol: "Sol",
  ines: "Ines",
  pip: "Pip Talbot",
  pell: "Graham Pell",
  crisp: "Julian Crisp",
  vane: "Dr Vane",
  narrator: "Marrow",
};
/** Cath's illustrated outfit, from her wardrobe (wardrobe.ts). */
const art = () => wornOutfit().art;
const cath = (expression: CathExpression) => cathSvg({ framing: "face", expression, animate: true, outfit: art() });

const data = load();
// Plan item 224: a won level's field shows Bea's crayon on one of Hollowell's adverts.
setWonLevels((id) => (data.stars[String(id)] ?? 0) > 0);
// Tower XP arrives with Hedgerow 2 M10: a save that already has progress opens every tier 3 (1,500 XP a kind).
if (!data.xp && Object.keys(data.stars).length) {
  data.xp = {};
  for (const k of Object.keys(TOWERS)) data.xp[k as TowerKind] = XP_T3;
}
wear(outfitFor(data));
ui.hostFace.innerHTML = cath("smirk");
/** Item 761: the HUD portrait wears the field's face (cathface.ts); the smirk until a round says otherwise. */
function syncHeroFace(face: CathExpression, outfit = art()): void {
  // Plan item 761: the small-scale face (a 52 px chip), and a change of mood crossfades over the old face (CSS
  // .face-out) rather than cutting; an outfit change or the first face just swaps.
  const svg = cathSvg({ framing: "face", expression: face, outfit, small: true });
  const old = ui.heroFace.querySelector<SVGElement>("svg.cath:not(.face-out)");
  const fade = !!old && ui.heroFace.dataset.outfit === outfit && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  ui.heroFace.querySelectorAll("svg.face-out").forEach((n) => n.remove());
  if (fade && old) {
    old.classList.add("face-out");
    old.addEventListener("animationend", () => old.remove(), { once: true });
    window.setTimeout(() => old.remove(), 400);
    ui.heroFace.insertAdjacentHTML("afterbegin", svg);
  } else ui.heroFace.innerHTML = svg;
  ui.heroFace.dataset.expression = face;
  ui.heroFace.dataset.outfit = outfit;
}
syncHeroFace("smirk");

// Plan item 116: `?keyart` is the site poster's frame (scripts/keyart.mjs): the field alone, no HUD, panel,
// controls or Cath's lines (styles.css "key art").
const KEYART = new URLSearchParams(location.search).has("keyart");
if (KEYART) document.documentElement.dataset.keyart = "";
const keyartBorn = performance.now();

let game: Game | null = null;
/** 3D when WebGL is there (and `?2d` isn't asked for); the 2D canvas renderer otherwise. */
let renderer: Renderer | Renderer3D | null = null;
const USE_3D = !new URLSearchParams(location.search).has("2d") && webglSupported();
if (USE_3D) {
  const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (idle) idle(() => void loadR3D());
  else window.setTimeout(() => void loadR3D(), 1500);
}
setHaptics(!sfx.isMuted());
let selected: { col: number; row: number } | null = null;
/**
 * Keep Going (Hedgerow 2 M1): the next round starts by itself 2 s after a clear. Off on levels 1-5 while
 * new players learn the Go-and-stack rhythm; after that on by default, and the choice is remembered.
 */
const AUTO_SECS = 2;
let autoNext = false;
let autoLeft = AUTO_SECS;
// The old Auto switch's "off" carries over as Keep Going off.
try {
  if (localStorage.getItem("hedgerow:auto") === "off" && data.settings?.keepGoing === undefined) {
    setKeepGoing(data, false);
    save(data);
  }
} catch {
  /* storage blocked */
}

/** x1 and x3; x5 opens on a level once it has been won. */
let speed = (() => {
  try {
    const v = Number(localStorage.getItem("hedgerow:speed"));
    return v === 3 || v === 5 ? v : v === 2 ? 3 : 1;
  } catch {
    return 1;
  }
})();
let maxSpeed: 3 | 5 = 3;
/** Cath is waiting to be given a new post (between rounds: tap her, then tap the field). */
let posting = false;
/** The tip Cath's bubble is showing ("" when hidden). */
let bubbleTip = "";
let bubbleFace: CathExpression = "smirk";
/** A tip that waits for the new-unit card to go, so the two never cover the lane together. */
let pendingTip: { id: string; text: string; expression: CathExpression } | null = null;
let introTimer = 0;
/** The last wave that was stacked on early (0 = none this level): a leak soon after names the stacking. */
let stackedWave = 0;
/** The causes a round's leak banners have already named (Fleet: one banner per cause per round), and when the leak slow-motion ends. */
const leakCauses = { wave: -1, seen: new Set<string>() };
let slowUntil = 0;
/** Plan item 479: the win's last knockout is held: the render clock runs at KNOCKOUT_RATE for KNOCKOUT_MS (the engine
 *  has already finished, so replays and the tuner never see it), a 1.15x stage zoom in 2D, then the rising chime into
 *  the harvest. Not under reduced motion, nor under webdriver without `?showdown` (specs keep their old timing).
 *  `knockoutLog` keeps the frame timestamps for the spec. */
let knockoutUntil = 0;
let knockoutLog: { start: number; end: number; frames: number[]; harvest: number } | null = null;
/** Plan item 479: the level's last round is under way. */
let showdown = false;
/** Plan item 485: how far through the day the field is (`data-day-phase`, 0 morning to 1 dusk, by the round under
 *  way or next up) and whether the lamps are lit (`data-lamps`). Cosmetic: the renderers read it, the rules never do. */
function syncDay(g: Game): void {
  const p = dayPhase(Math.max(1, g.phase === "build" ? g.wave + 1 : g.wave), g.level.waves.length);
  const v = p.toFixed(2);
  if (ui.stage.dataset.dayPhase !== v) ui.stage.dataset.dayPhase = v;
  const lamps = dayLamps(p) ? "on" : "off";
  if (ui.stage.dataset.lamps !== lamps) ui.stage.dataset.lamps = lamps;
}
/** Plan item 480: Hollowell's parcels on the farmhouse step, one per leak (`doorstep.ts`). */
let doorstep: Doorstep = newDoorstep();
/** Mirrors the step onto the stage: `data-doorstep` is the parcels on it, `data-saleboard` while the board is up. */
function syncDoorstep(g: Game): void {
  const n = String(doorstep.parcels);
  if (ui.stage.dataset.doorstep !== n) ui.stage.dataset.doorstep = n;
  const sale = saleBoard(g.goodwill, g.maxGoodwill);
  if (renderer && "doorstep" in renderer) (renderer as { doorstep: unknown }).doorstep = { ...doorstepShown(doorstep), card: doorstep.card, sale, returned: doorstep.returned, won: g.phase === "won" };
  if (sale !== ("saleboard" in ui.stage.dataset)) {
    if (sale) ui.stage.dataset.saleboard = "";
    else delete ui.stage.dataset.saleboard;
  }
}
/** The round last saved for Continue, so each round start saves once. */
let runSavedWave = -1;
/** Which abilities were ready last frame (a tick under the thumb when one comes back). */
const wasReady: Record<Ability, boolean> = { pie: false, neighbours: false, rally: false };
let paused = false;
/** Sandbox only (item 553): the sim held for a key-art frame, without the pause note or the paused dim. */
let frozen = false;
let aiming = false;
let last = 0;
let acc = 0;
let raf = 0;
let finished = false;
let panelKey = "";
/** Plan item 31: the tower Cath's notebook keeps a page on (the last one looked at). */
let notebookTower: number | null = null;
let earlyCalls = 0;
/** Every leak of this run, in order, for the end tally's replay strip. */
const runLeaks: LeakRecord[] = [];
let startPerkRanks = 0;
let bubbleTimer = 0;
let bannerTimer = 0;

function say(text: string): void {
  ui.announce.textContent = text;
}

/** Crown abilities on the field, in the thumb-reach strip beside Cath's own (one button per crowned tower). */
let lastOrdersBtn: HTMLButtonElement | null = null;
/** Cath's level-10 ability: a tray button that appears once she reaches the level. */
function syncLastOrders(g: Game): void {
  if (!lastOrdersUnlocked(g)) {
    lastOrdersBtn?.remove();
    lastOrdersBtn = null;
    return;
  }
  let b = lastOrdersBtn;
  if (!b) {
    b = document.createElement("button");
    b.type = "button";
    b.className = "ability crown-ability last-orders";
    b.innerHTML = `<span class="ability-ring" aria-hidden="true"></span><span class="crown-glyph" aria-hidden="true">\u{1F37A}</span><span class="ability-label"></span>`;
    b.title = `Last Orders: every Plant on the field takes a hit. Unlocked at Cath's level ${LAST_ORDERS_LEVEL}.`;
    b.onclick = () => {
      if (doAct({ t: "lastOrders" })) {
        sfx.playBoss();
        haptic.boss();
      } else toast("Last Orders isn't ready.");
    };
    ui.btnRally.after(b);
    lastOrdersBtn = b;
  }
  const cd = g.lastOrdersCd;
  b.disabled = g.phase !== "wave" || cd > 0;
  b.classList.toggle("ready", !b.disabled);
  (b.querySelector(".ability-label") as HTMLElement).textContent = cd > 0 ? `${Math.ceil(cd)}s` : "Orders";
  (b.querySelector(".ability-ring") as HTMLElement).style.setProperty("--cd", String(Math.min(1, cd / LAST_ORDERS_COOLDOWN)));
}

const crownTray = new Map<number, HTMLButtonElement>();
function syncCrownTray(g: Game): void {
  syncLastOrders(g);
  const seen = new Set<number>();
  for (const t of g.towers) {
    if (t.crown === undefined || !hasPaths(t.kind)) continue;
    const crown = PATHS[t.kind].paths[t.crown].crown;
    const ab = crown?.ability;
    if (!ab) continue;
    seen.add(t.id);
    let b = crownTray.get(t.id);
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "ability crown-ability";
      b.innerHTML = `<span class="ability-ring" aria-hidden="true"></span><span class="crown-glyph" aria-hidden="true">\u265B</span><span class="ability-label"></span>`;
      b.title = `${ab.name}: ${ab.blurb}`;
      const id = t.id;
      b.onclick = () => {
        if (doAct({ t: "crownUse", id })) {
          sfx.playBoss();
          haptic.boss();
          banner(ab.name, crown!.name, false, "small");
        } else toast(`${ab.name} isn't ready.`);
      };
      ui.btnRally.after(b);
      crownTray.set(t.id, b);
    }
    const cd = t.crownCd ?? 0;
    b.disabled = g.phase !== "wave" || cd > 0;
    b.classList.toggle("ready", !b.disabled);
    (b.querySelector(".ability-label") as HTMLElement).textContent = cd > 0 ? `${Math.ceil(cd)}s` : ab.name;
    (b.querySelector(".ability-ring") as HTMLElement).style.setProperty("--cd", String(Math.min(1, cd / ab.cooldown)));
  }
  for (const [id, b] of crownTray)
    if (!seen.has(id)) {
      b.remove();
      crownTray.delete(id);
    }
}

// ---- level select ----

/** The Continue button: the run saved at its last round start, if there is one for a level that exists. */
function renderContinue(): void {
  const btn = document.getElementById("btn-continue") as HTMLButtonElement | null;
  if (!btn) return;
  const run = loadRun();
  const lv = run ? LEVELS.find((l) => l.id === run.levelId) : undefined;
  btn.hidden = !run || !lv;
  if (!run || !lv) return;
  const word = document.getElementById("continue-word");
  if (word) word.textContent = `Continue: ${lv.name}, round ${run.wave}`;
  btn.onclick = () => {
    const lvl = LEVELS.find((l) => l.id === run.levelId)!;
    toast("Restoring your run…");
    window.setTimeout(() => {
      const back = restoreRun(lvl, run.replay as unknown as Replay);
      startLevel(lvl, back.game.heroic, back);
    }, 50);
  };
}

/** Plan item 3: hide systems a new player hasn't reached yet, and introduce the next one with a card. */
function applyUnlocks(): void {
  const sandbox = new URLSearchParams(location.search).has("sandbox");
  if (initUnlocks(data, LEVELS, MEGA_FIRST_LEVEL)) save(data);
  const show = (id: string, open: boolean): void => {
    const el = document.getElementById(id);
    if (el) el.hidden = !open;
  };
  const o = (id: UnlockId): boolean => isOpen(data, id, sandbox);
  show("btn-almanac", o("almanac"));
  show("select-kits", o("kit"));
  show("btn-daily", o("daily"));
  show("btn-orchard", o("orchard"));
  show("btn-show", o("show"));
  for (const id of ["btn-diff", "btn-remix", "btn-heroic"]) show(id, o("modes"));
  show("btn-modes", o("almanac") || o("modes") || o("orchard") || o("show"));
  const next = pendingUnlock(data, sandbox);
  const dlg = document.getElementById("dlg-unlock") as HTMLDialogElement | null;
  if (!next || !dlg || dlg.open || document.querySelector("dialog[open]")) return;
  $<HTMLElement>("unlock-face").innerHTML = cath("delighted");
  $<HTMLElement>("unlock-eyebrow").textContent = "New on the map";
  $<HTMLElement>("unlock-icon").textContent = next.icon;
  $<HTMLElement>("unlock-title").textContent = next.title;
  $<HTMLElement>("unlock-body").textContent = next.body;
  dlg.dataset.unlock = next.id;
  $<HTMLButtonElement>("unlock-ok").onclick = () => {
    markUnlockSeen(data, next.id);
    save(data);
    dlg.close();
    sfx.playUpgrade();
    applyUnlocks();
  };
  dlg.showModal();
}

function renderLevels(): void {
  ui.bankStars.textContent = String(freeStars(data));
  $<HTMLElement>("daily-new").hidden = data.daily?.[String(dayOf(Date.now()))] !== undefined;
  renderCathButton();
  renderSelectKits();
  renderContinue();
  renderMap(ui.levels, LEVELS, data, (lv) => openLevel(lv), (act) => { dailyDay = null; showRun = null; const week = weekOf(Date.now()); endlessArgs = { act, week }; startLevel(endlessLevel(act, week), false); }, new URLSearchParams(location.search).has("sandbox"));
  applyUnlocks();
  // Plan item 18: the map is the screen. Cath's line and the kit ride at the top of the scrolling world
  // (renderMap replaces the list, so the row goes back in each time), and the glass header floats over it.
  hudRow ??= Object.assign(document.createElement("li"), { className: "map-hud-row" });
  hudRow.append($<HTMLElement>("map-hud"));
  ui.levels.prepend(hudRow);
  const top = document.querySelector<HTMLElement>("#screen-select > .top");
  if (top) ui.levels.style.setProperty("--top-h", `${top.offsetHeight}px`);
}
let hudRow: HTMLLIElement | null = null;

let typing = 0;
const REDUCED = (() => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
})();

/** A story beat as a graphic-novel panel: the act's backdrop, Cath on the left, whoever she's talking to on the right. */
function showStory(lines: StoryLine[], place: string, done: () => void, act = 1): void {
  if (lines.length === 0) {
    done();
    return;
  }
  let i = 0;
  // The right-hand actor is whoever Cath is talking to at the moment (scenes can have two or three people).
  let other = lines.find((l) => l.who !== "cath" && l.who !== "narrator")?.who as CastMember | undefined;
  ui.storyBg.innerHTML = actScene(act);
  // Plan item 27: each figure wipes in from its own side when it first steps on stage (a fade under reduced motion).
  const enter = (el: HTMLElement) => {
    el.classList.remove("enter");
    void el.offsetWidth;
    el.classList.add("enter");
  };
  const showOther = () => {
    ui.storyRight.innerHTML = other ? castSvg(other, "half") : "";
    ui.storyRight.hidden = !other;
    ui.storyRight.dataset.who = other ?? "";
    if (other) enter(ui.storyRight);
  };
  showOther();
  enter(ui.storyLeft);
  const finishTyping = () => {
    clearInterval(typing);
    typing = 0;
    ui.storyTyped.textContent = ui.storyFull.textContent;
  };
  const show = () => {
    const line = lines[i]!;
    if (line.who !== "cath" && line.who !== "narrator" && line.who !== other) {
      other = line.who as CastMember;
      showOther();
    }
    ui.storyPlace.textContent = place;
    ui.storyWho.textContent = NAMES[line.who];
    ui.storyFull.textContent = line.text;
    ui.storyLeft.innerHTML = cathSvg({ framing: "half", expression: line.who === "cath" ? (line.expression ?? "smirk") : "smirk", pose: line.who === "cath" ? LINE_POSE[line.expression ?? "smirk"] : "clasped", animate: true, outfit: art() });
    ui.storyLeft.classList.toggle("speaking", line.who === "cath");
    ui.storyRight.classList.toggle("speaking", line.who === other);
    // A pose per line: the speaker's body language follows what they say, and the backdrop drifts a little each line.
    const pose = line.who === "cath" ? ({ determined: "lean", worried: "shrink", delighted: "hop", wink: "tilt", smirk: "ease" } as const)[line.expression ?? "smirk"] : /!/.test(line.text) ? "hop" : /\?/.test(line.text) ? "tilt" : "lean";
    const speaker = line.who === "cath" ? ui.storyLeft : ui.storyRight;
    for (const el of [ui.storyLeft, ui.storyRight]) delete el.dataset.pose;
    if (line.who !== "narrator") {
      void speaker.offsetWidth;
      speaker.dataset.pose = pose;
    }
    ui.storyBg.style.setProperty("--pan", `${(i % 3) * -1.5}%`);
    ui.storySpeech.dataset.who = line.who;
    ui.storySpeech.classList.toggle("from-right", line.who !== "cath" && line.who !== "narrator");
    ui.storySpeech.classList.toggle("caption", line.who === "narrator");
    // The line wipes in like the next panel, from the speaker's side.
    ui.storySpeech.classList.remove("wipe");
    void ui.storySpeech.offsetWidth;
    ui.storySpeech.classList.add("wipe");
    ui.storyNext.textContent = i === lines.length - 1 ? "Let's go" : "Next";
    clearInterval(typing);
    if (REDUCED) {
      ui.storyTyped.textContent = line.text;
      return;
    }
    let n = 0;
    ui.storyTyped.textContent = "";
    typing = window.setInterval(() => {
      n += 2;
      ui.storyTyped.textContent = line.text.slice(0, n);
      if (n >= line.text.length) finishTyping();
    }, 22);
  };
  // One tap per line (Hedgerow 2 M1): Next always moves on, even mid-typing.
  ui.storyNext.onclick = () => {
    finishTyping();
    i += 1;
    if (i >= lines.length) {
      ui.dlgStory.close();
      done();
    } else show();
  };
  const skip = () => {
    finishTyping();
    ui.dlgStory.close();
    done();
  };
  ui.storySkip.onclick = skip;
  // Keyboard: Escape skips the scene (it used to close the dialog without starting the level); the arrow keys
  // and Space step on like Next (Enter on the focused Next button already does).
  ui.dlgStory.oncancel = (e) => {
    e.preventDefault();
    skip();
  };
  ui.dlgStory.onkeydown = (e) => {
    if (e.key === "ArrowRight" || (e.key === " " && !(document.activeElement instanceof HTMLButtonElement))) {
      e.preventDefault();
      ui.storyNext.click();
    }
  };
  show();
  if (!ui.dlgStory.open) {
    ui.dlgStory.showModal();
    ui.storyNext.focus();
  }
}

const actOf = (lv: Level) => Math.floor((lv.id - 1) / 10) + 1;

function openLevel(lv: Level): void {
  dailyDay = null;
  showRun = null;
  const start = () => startLevel(lv);
  if (!data.seenBefore[String(lv.id)]) {
    showStory(
      lv.before,
      lv.place,
      () => {
        data.seenBefore[String(lv.id)] = true;
        save(data);
        start();
      },
      actOf(lv),
    );
  } else start();
}

/** `?sandbox=1`: unlimited Marks, for screenshots and testing late waves (sessions use it with `npm run shots`). */
const SANDBOX = new URLSearchParams(location.search).has("sandbox");
// Sandbox only: a handle for screenshot scripts to set up a field (towers, merges) without clicking.
if (SANDBOX)
  (window as unknown as { hedgerow: object }).hedgerow = {
    game: () => game,
    place,
    // Plan item 782: Coming up's threat for round `w` (0-based) on the field as it stands
    threat: (w: number) => (game ? roundThreat(game, w) : null),
    upgrade,
    merge,
    sendWave: (g: Game, forced?: boolean) => {
      const r = sendWave(g, forced);
      if (r.ok) markShowdown(g);
      return r;
    },
    // Plan item 789: record a win on the save and redraw the map, as coming back from a won level does (the opening stop's moment).
    mapWin: (id: number, stars = 3) => {
      data.stars[String(id)] = Math.max(stars, data.stars[String(id)] ?? 0);
      save(data);
      renderLevels();
    },
    // Plan item 27: open a level's opening scene straight from the hook (each act's opener for shots and e2e).
    story: (id: number) => {
      const lv = LEVELS.find((l) => l.id === id);
      if (lv) showStory(lv.before, lv.place, () => {}, actOf(lv));
    },
    // Item 553: stop the sim for a key-art frame the script laid out (no pause note: the controls aren't synced).
    freeze: () => {
      frozen = true;
    },
    spawn: (kind: EnemyKind, dist: number) => game && game.enemies.push(makeEnemy(game, kind, dist, undefined, game.wave || 1)),
    cellCenter: (c: number, r: number) => renderer?.cellCenter(c, r) ?? null,
    // Plan item 703: the renderer itself, for scripts that probe the 3D scene (shadow casters, materials).
    renderer: () => renderer,
    // Plan item 844: the playable bounds as drawn, the canvas, and how much of it they fill along the limiting axis.
    fit: () => {
      if (!game || !renderer) return null;
      const box = renderer.fieldBox(game);
      const cv = ui.canvas.getBoundingClientRect();
      return { mode: is3D(renderer) ? "3d" : "2d", box, canvas: { x: cv.left, y: cv.top, w: cv.width, h: cv.height }, cover: coverage(box, cv.width, cv.height) };
    },
    // Plan item 841: each cell's field id (-1 off a field), for the patchwork's measure
    fields: () => {
      const lv = game?.level;
      return lv ? Array.from({ length: lv.rows }, (_, r) => Array.from({ length: lv.cols }, (_, c) => fieldAt(lv, c, r)?.id ?? -1)) : null;
    },
    // Plan item 468: the towers (damage or slow) with a live vehicle in reach now, for the attack spec.
    inReach: () =>
      game
        ? game.towers
            .filter((t) => {
              const st = towerStats(t);
              if (st.damage <= 0 && st.slow >= 1) return false;
              return game!.enemies.some((e) => {
                if (e.hp <= 0 || (ENEMIES[e.kind].flying && !st.air) || !isRevealed(game!, e)) return false;
                const p = enemyPoint(game!.level, e);
                return Math.hypot(t.col + 0.5 - p.x, t.row + 0.5 - p.y) <= st.range * 0.9;
              });
            })
            .map((t) => t.id)
        : [],
    // Plan item 676: arm a staged field as a player would for the round: each path tower climbs the path that first
    // reaches Airborne (a drone round can't be shot otherwise), the rest buy two tiers. Returns the towers that hit air.
    arm: (g: Game) => {
      for (const t of g.towers) {
        if (!t.path || !hasPaths(t.kind)) continue;
        const paths = PATHS[t.kind].paths;
        let i = paths.findIndex((p) => p.tiers.some((tier) => tier.mod.air));
        const n = i >= 0 ? paths[i]!.tiers.findIndex((tier) => tier.mod.air) + 1 : 2;
        if (i < 0) i = 0;
        for (let k = 0; k < n; k++) if (!upgrade(g, t.id, i).ok) break;
      }
      return g.towers.filter((t) => towerStats(t).air).length;
    },
    // Plan item 676: run the sim `secs` ahead without drawing it (its events dropped), so a staged 3D field (a few
    // frames a second headless, the sim capped at 0.1 s a frame) reaches the fight before the shot.
    warp: (g: Game, secs: number) => {
      for (let i = 0; i < Math.round(secs / STEP) && g.phase === "wave"; i++) {
        stepGame(g);
        drainEvents(g);
      }
      return g.enemies.filter((e) => e.hp > 0).length;
    },
    // Plan item 676: what the battle shows now, for the staged shots and their spec: towers that attacked in the last
    // second, coins in the air to the purse, vehicles on the lane, and shots in the air, puffs and particles, and towers still showing a muzzle puff (2D and 3D).
    fx: () => {
      const now = performance.now();
      const r = renderer ? (renderer as { fxCounts?: () => { shots: number; parts: number; cues: number; trails: number } }).fxCounts?.() : undefined;
      return {
        attackers: [...lastAttack.values()].filter((t) => now - t < 1000).length,
        coinsInAir,
        coinsLanded,
        vehicles: game ? game.enemies.filter((e) => e.hp > 0).length : 0,
        shots: r?.shots ?? 0,
        parts: r?.parts ?? 0,
        cues: r?.cues ?? 0,
        trails: r?.trails ?? 0,
      };
    },
    // Plan item 399: the plain plots (keys "c,r") and the look each is sown with, in the act's field kit.
    plotLooks: () => (game ? [...plotLooks(game.level)] : []),
    // Plan item 202: what the 2D field painted in its margins (the act's set and its pieces).
    margin2d: () => lastMargin,
    decor2d: () => lastDecor,
    // Plan item 224: the advert Bea crayoned on this field (2D canvas px), or null.
    crayon: () => lastCrayon,
    // Plan item 66: the share of the 3D frame's height that is painted sky (null in 2D).
    skyBand: () => (renderer && is3D(renderer) ? renderer.skyBand() : null),
    fieldShare: () => (renderer && is3D(renderer) ? renderer.fieldShare() : null),
    // Plan item 890: the lane's projected box and the depots' frames (canvas px), the canvas's page rect and the HUD's foot.
    frame3d: () => {
      if (!renderer || !is3D(renderer) || !game) return null;
      const c = (renderer as unknown as { canvas?: HTMLCanvasElement }).canvas?.getBoundingClientRect();
      const hud = document.querySelector(".hud")?.getBoundingClientRect();
      return { ...renderer.laneFrame(laneCellsOf(game.level)), top: c ? Math.round(c.top) : null, hudFoot: hud ? Math.round(hud.bottom) : null };
    },
    depotFrames: () => (renderer && is3D(renderer) ? renderer.depotFrames() : null),
    farmhouseFrame: () => (renderer && is3D(renderer) ? renderer.farmhouseFrame() : null),
    fogFrame: () => (renderer && is3D(renderer) ? renderer.fogFrame() : null),
    fieldVerge: () => (renderer && is3D(renderer) ? renderer.fieldVerge() : null),
    // Plan item 419: the land past the 3D hedge (share still plain field grass) and its props (null in 2D).
    margin3d: () => (renderer && is3D(renderer) ? renderer.margin3d() : null),
    // Plan item 102: Cath's face on screen (CSS px), null in 2D.
    faceBox: () => (renderer && is3D(renderer) ? renderer.faceBox() : null),
    faceProbe: () => (renderer && is3D(renderer) ? renderer.faceProbe() : null),
    // Plan item 459: her whole 3D figure's box on the page (CSS px), for the size checks.
    figureBox: () => (renderer && is3D(renderer) ? renderer.cathScreenBox() : null),
    // Plan item 832: her body's lean from the screen's vertical (degrees), null in 2D.
    cathTilt: () => (renderer && is3D(renderer) ? renderer.cathTilt() : null),
    towerHeights: () => (renderer && is3D(renderer) ? renderer.towerHeights() : null),
    towerMasks: (n?: number) => (renderer && is3D(renderer) ? renderer.towerMasks(n) : null),
    vehicleBoxes: () => (renderer && game && is3D(renderer) ? renderer.vehicleBoxes(game) : []),
    // Plan item 114: Cath's drawn size in 2D (null in 3D).
    heroPx: () => (renderer as { heroPx?: () => { h: number; w: number } } | null)?.heroPx?.() ?? null,
    heroMood: () => (renderer as { heroMood?: string } | null)?.heroMood ?? null,
    heroHop: () => (renderer as { heroHop?: number } | null)?.heroHop ?? null,
    /** Plan item 897: her reach ring as drawn last frame (cells, px), null when none. */
    heroReach: () => (renderer as { shownReach?: { range: number; px: number } | null } | null)?.shownReach ?? null,
    // Plan item 162: her face's and hair's brightness in 3D (null in 2D).
    faceTone: () => (renderer && is3D(renderer) ? renderer.faceTone() : null),
    // Plan item 98: the 3D gate signs' letter height on screen (null in 2D).
    gateSigns: () => (renderer && is3D(renderer) ? renderer.gateSigns() : null),
    // Plan item 691: the 3D callouts' and towers' screen boxes, and a callout raised from a tower (null in 2D).
    callouts: () => (renderer && is3D(renderer) ? renderer.calloutCheck() : null),
    testCallout: (text: string, i?: number) => (renderer && is3D(renderer) ? renderer.testCallout(text, i) : null),
    // Plan item 691: the 3D canvas's backing pixels per CSS px (the device's ratio, capped at 2).
    canvasRatio: () => { const c = document.querySelector<HTMLCanvasElement>("#canvas"); return c && c.clientWidth ? c.width / c.clientWidth : null; },
    // Plan item 45: the 2D renderer's convoy (null in 3D).
    convoy: () => (renderer as { convoyStats?: (g?: Game) => unknown } | null)?.convoyStats?.(game ?? undefined) ?? null,
    // Plan item 706: the 2D field's pooled gain numbers, swarm badges, vehicles and towers as drawn (CSS px).
    field2d: () => {
      const r = renderer as { gainRects?: () => unknown; badgeBoxes?: unknown; vehicleBoxes?: unknown; towerBoxes?: unknown; depotBoxes?: unknown; chipBoxes?: unknown; sayBox?: unknown; roadBoxes?: unknown; ringsLive?: () => unknown; barBoxes?: unknown } | null
      // Plan item 707: and the depots' plates, for the convoy to keep clear of.
      return r?.gainRects ? { gains: r.gainRects(), badges: r.badgeBoxes, vehicles: r.vehicleBoxes, towers: r.towerBoxes, depots: r.depotBoxes, chips: r.chipBoxes, say: r.sayBox, roads: r.roadBoxes ?? [], rings: r.ringsLive?.() ?? [], bars: r.barBoxes ?? [] } : null
    },
    // Plan item 410: the 3D fleet's and depot's main roughness against the farm's (null in 2D).
    materialLook: () => (renderer && is3D(renderer) ? renderer.materialLook() : null),
    // Plan item 539: the lane vehicles' wheels and materials, and the crop shapes on the field (null in 2D).
    lookStats: () => (renderer && is3D(renderer) ? renderer.lookStats() : null),
    // Plan item 857: each vehicle's wear stage as the 3D renderer last drew it (null in 2D).
    wearStages: () => (renderer && is3D(renderer) ? renderer.wearStages() : null),
    // Plan item 72: the gate queue the field drew last frame (leads and count plates, CSS px), null when none.
    gateQueue: () => (renderer as { shownQueue?: unknown } | null)?.shownQueue ?? null,
    // Plan item 160: true once the 3D camera has let go of the gate (a boss queue's look) and stands still; true in 2D.
    camSettled: () => (renderer && is3D(renderer) ? renderer.camSettled() : true),
    // Plan item 480: lay n parcels on the farmhouse step at once (shots and tests), as n leaks would.
    leakDoorstep: (n: number) => {
      for (let k = 0; k < n; k++) doorstepLeak(doorstep);
      return doorstep.parcels;
    },
    // Plan item 479: the win's held knockout (frame timestamps, its end and when the harvest started), null when none.
    knockout: () => knockoutLog,
    // Plan item 479: the 3D camera's lean into the held knockout (null in 2D).
    knockoutView: () => (renderer && is3D(renderer) ? renderer.knockoutView() : null),
    // Plan item 480: the 2D doorstep's animations running now (null in 3D).
    doorstepAnims: () => (renderer as { stepAnims?: () => unknown } | null)?.stepAnims?.() ?? null,
    // Plan item 480: a clean round's return (the neighbours cart one parcel up the lane), as a cleared round would.
    cartDoorstep: () => {
      doorstep.leakedThisRound = false;
      doorstepCleared(doorstep);
      return doorstep.parcels;
    },
    // Plan item 132: the 3D gate signs' boards (canvas px, like gateQueue); empty in 2D.
    // Plan item 157: the 3D depots (canvas px and world footprint); empty in 2D.
    depots3d: () => (renderer && is3D(renderer) ? renderer.depotRects() : []),
    // Plan item 486: a cell's centre on the 3D canvas (CSS px), to sample the lane and the plots in shots.
    cellPx3d: (col: number, row: number) => (renderer && is3D(renderer) ? renderer.cellToCanvas(col, row) : null),
    // Plan item 492: the 3D rosette at her feet (null in 2D).
    rosette3d: () => (renderer && is3D(renderer) ? renderer.rosette3d() : null),
    // Plan item 497: vehicles that kicked up dust pulling out of the gate (2D; null in 3D).
    rolloutDust: () => (renderer as { rolloutDust?: number } | null)?.rolloutDust ?? null,
    // Plan item 492: her footprints on the field now (2D or 3D).
    footprints: () => (renderer && is3D(renderer) ? renderer.footprints3d() : ((renderer as { printCount?: number } | null)?.printCount ?? null)),
    // Plan item 492: Cath one level up, as the layers popped would raise her (her level-up beat runs for real).
    heroUp: () => {
      const g = game;
      if (!g) return null;
      g.popped = Math.max(g.popped, xpFor(g.hero.level + 1));
      growHero(g);
      return g.hero.level;
    },
    // Plan item 486: the drifting cloud shadows off, so a sampled 3D frame is the same each run.
    noCloudShadows3d: () => (renderer && is3D(renderer) ? (renderer.noCloudShadows(), true) : false),
    dressing3d: () => (renderer && is3D(renderer) ? renderer.dressing() : null),
    // Plan item 360: the 3D sun's cast shadows off or on (false in 2D).
    shadows3d: (on: boolean) => (renderer && is3D(renderer) ? (renderer.setShadows(on), true) : false),
    cam3d: () => (renderer && is3D(renderer) ? renderer.camState() : null),
    towerFades3d: () => (renderer && is3D(renderer) ? renderer.towerFades() : []),
    occluderFade3d: (on: boolean) => (renderer && is3D(renderer) ? ((renderer.occluderFade = on), true) : false),
    biome3d: () => (renderer && is3D(renderer) ? renderer.biome : null),
    // Plan item 201: the far houses' boxes (canvas px); empty in 2D.
    farHouses3d: () => (renderer && is3D(renderer) ? renderer.farRects() : []),
    moored3d: () => (renderer && is3D(renderer) ? renderer.mooredRects() : []),
    // Plan item 224: the 3D advert boards shown (canvas px at the fitted view).
    adverts3d: () => (renderer && is3D(renderer) ? renderer.advertRects() : []),
    // Plan item 255: the 3D people's ink and toon shading.
    people3d: () => (renderer && is3D(renderer) ? renderer.people3d() : null),
    faceToCamera: () => (renderer && is3D(renderer) ? renderer.faceToCamera() : null),
    depotShutter3d: () => (renderer && is3D(renderer) ? renderer.depotShutter() : null),
    // Plan item 968: the lane chevrons' glow (0 resting, 1 at a round's call) and how many stand.
    chevrons3d: () => (renderer && is3D(renderer) ? renderer.chevronState() : null),
    // Plan item 391: the depots' doors in either view: 'open' while a round's convoy leaves, else 'shut'.
    depotDoors: () =>
      renderer && is3D(renderer) ? (renderer.depotShutter() > 0.5 ? "open" : "shut") : document.querySelector(".depot[data-door-open]") ? "open" : "shut",
    gateSignBoxes: () => (renderer as { gateSignRects?: () => unknown[] } | null)?.gateSignRects?.() ?? [],
    // Plan item 31: the range ring the 2D field drew last frame (tests compare it with the tower's range).
    ring: () => (renderer && "shownRing" in renderer ? renderer.shownRing : null),
    // Plan item 345: the free plots the 2D field outlined last frame (only while an empty plot is picked); [] in 3D.
    outlines: () => (renderer && "shownOutlines" in renderer ? renderer.shownOutlines : []),
    // Plan item 156: a tower's tier-1 range (cells) on the selected plot's ground, to check the build ring's preview.
    towerRange: (kind: TowerKind) =>
      towerStats({ kind, tier: 1, spec: null, high: !!game && !!selected && plotKind(game.level, selected.col, selected.row) === "high" }).range,
    // Plan item 52: a tower's tier-1 silhouette mask at a cell size (tests keep them apart at 24 px).
    silhouette: towerSilhouette,
    // Plan item 105: a vehicle's 2D silhouette and drawn length at a cell size.
    enemySilhouette,
    // Plan item 802: a property's roof stamp in greyscale, for the tell-apart check.
    propIconGrey,
    // Plan item 749: a vehicle drawn alone (data URL), side view or as a Fleet level draws it.
    enemySprite,
    // Plan item 285: every vehicle's icon, for the greyscale contact sheet.
    enemyIcon,
    // Plan item 64: pin a round-end rosette now (e2e checks it covers no plot), and the plot cells' boxes.
    rosette: (round: number, reward: number, clean: boolean) => game && roundRosette(game, round, reward, clean),
    plotBoxes: () => (game ? plotBoxes(game) : []),
    // Plan item 135: Cath's debrief as if a vehicle of this kind had just got through.
    debrief: (kind: EnemyKind) => {
      if (!game) return;
      // Plan item 143: a leak sends the farmfolk running, as a real one would.
      if (renderer?.farm.world) panic(renderer.farm.world);
      debriefLeaks(game, kind);
    },
    // Plan item 143: set the farmfolk cheering or running, as a cleared round or a leak would.
    folkDo: (what: "cheer" | "panic") => {
      const w = renderer?.farm.world;
      if (w) (what === "cheer" ? cheer : panic)(w);
    },
    // Plan item 143: the farmfolk (cell units, mode), as the renderer last drew them.
    folk: () => {
      if (!renderer || !game) return [];
      const lanes = laneCellsOf(game.level);
      return renderer.shownFolk.map((f) => ({ kind: f.kind, x: f.x, y: f.y, mode: f.mode, moving: f.moving, tending: f.tending, onLane: lanes.has(`${Math.floor(f.x)},${Math.floor(f.y)}`) }));
    },
    // Plan item 114: Cath's box on screen (client px, like plotBoxes).
    cathBox: () => {
      const f = ui.stage.getBoundingClientRect();
      const b = game && renderer ? cathBox(game, f) : null;
      return b && { ...b, x: b.x + f.left, y: b.y + f.top };
    },
    // Plan item 713: her round line (client px) and the lane cells', and a way to make her speak now.
    // (item 837: and the landmarks' cells, which her line keeps off before open grass)
    bark: () => {
      if (!barkShown || ui.cathBark.hidden) return null;
      const scenery = sceneryCells(game!.level);
      // (item 866: and the placed towers' boxes as her line weighs them, and whether it docked off the field)
      return { ...barkShown, lanes: laneBoxes(game!), scenery: cellBoxes(game!, (c, r) => scenery.has(`${c},${r}`)), towers: builtPlotBoxes(game!), docked: ui.cathBark.dataset.dock !== undefined };
    },
    // Plan item 845: every in-world label as drawn (viewport px): Cath's line, the depots' TO GO boards and their reps,
    // the gate plates, and the 2D field's count badges, chips and '+N' gains (the 3D badges are `.swarm-badge`).
    labels: () => {
      const out: Array<Box & { kind: string }> = [];
      const dom = (sel: string, kind: string) => {
        for (const e of document.querySelectorAll<HTMLElement>(sel)) {
          const r = e.getBoundingClientRect();
          if (r.width && r.height) out.push({ kind, x: r.left, y: r.top, w: r.width, h: r.height });
        }
      };
      if (!ui.cathBark.hidden && !ui.cathBark.classList.contains("leaving")) dom("#cath-bark", "say");
      dom(".depot-board", "board");
      dom(".depot-rep", "rep");
      dom(".gate-plate", "plate");
      dom(".swarm-badge", "badge");
      dom(".round-rosette.show", "rosette");
      const c = ui.canvas.getBoundingClientRect();
      const r = renderer as { gainRects?: () => Box[]; badgeBoxes?: Box[]; chipBoxes?: Box[] } | null;
      const add = (bs: Box[] | undefined, kind: string) => {
        for (const b of bs ?? []) out.push({ kind, x: b.x + c.left, y: b.y + c.top, w: b.w, h: b.h });
      };
      if (r && !is3D(r)) {
        add(r.badgeBoxes, "badge");
        add(r.chipBoxes, "chip");
        add(r.gainRects?.(), "gain");
      }
      return out;
    },
    // Plan item 845: the 2D field's plot beds as its badges weigh them (viewport px, inset a tenth of a cell).
    beds: () => {
      const c = ui.canvas.getBoundingClientRect();
      const r = renderer as { plotBoxes?: Box[] } | null;
      return r && !is3D(r) ? (r.plotBoxes ?? []).map((b) => ({ x: b.x + c.left, y: b.y + c.top, w: b.w, h: b.h })) : [];
    },
    // (item 866: `dock` makes her line dock off the field as if no field spot were clear of the towers)
    testBark: (kind: BarkKind, dock = false) => {
      if (!game) return false;
      barkGate.reset();
      forceBarkDock = dock;
      bark(game, kind);
      forceBarkDock = false;
      return !ui.cathBark.hidden;
    },
    // Plan item 95: Cath's advice bubble on the field (field px), her figure, and the lane cells' boxes.
    cathSay: () => {
      if (!sayShown || !game) return null;
      const f = ui.stage.getBoundingClientRect();
      // Plan item 120: the empty plots in the bubble's own field px.
      const empty = emptyPlotBoxes(game).map((p) => ({ ...p, x: p.x - f.left, y: p.y - f.top }));
      return { ...sayShown, lanes: laneBoxes(game), empty };
    },
    // After setting a field up through the hook: redraw the panel and controls as a tap would have.
    refresh: () => {
      renderPanel(true);
      syncControls();
    },
  };
// Sandbox only: `?sandbox=1&level=N` jumps straight into level N (screenshots of each act's biome).
if (SANDBOX) {
  const jump = Number(new URLSearchParams(location.search).get("level"));
  const target = LEVELS.find((l) => l.id === jump);
  if (target) setTimeout(() => startLevel(target, false), 300);
}

$<HTMLButtonElement>("btn-orchard").addEventListener("click", startOrchard);

/** The Heroic toggle on the level map: the next level starts with one Goodwill and no pies. */
let heroicMode = false;
ui.btnHeroic.addEventListener("click", () => {
  heroicMode = !heroicMode;
  ui.btnHeroic.setAttribute("aria-pressed", String(heroicMode));
  ui.btnHeroic.classList.toggle("on", heroicMode);
});

/** The difficulty button on the level map: Easy, Normal or Hard for the next Fleet level (Hollow is Heroic). */
const DIFFS: Difficulty[] = ["easy", "normal", "hard"];
let difficultyMode: Difficulty = "normal";
{
  const btn = document.getElementById("btn-diff") as HTMLButtonElement | null;
  const word = document.getElementById("diff-word");
  btn?.addEventListener("click", () => {
    difficultyMode = DIFFS[(DIFFS.indexOf(difficultyMode) + 1) % DIFFS.length]!;
    const name = difficultyMode[0]!.toUpperCase() + difficultyMode.slice(1);
    if (word) word.textContent = name;
    btn.setAttribute("aria-label", `Difficulty: ${name}`);
    btn.classList.toggle("on", difficultyMode !== "normal");
  });
}

/** The remix button: no remix, Hand Tools or Lean Year (Fleet levels). */
const REMIXES: (Remix | null)[] = [null, "hand", "lean", "long"];
const REMIX_NAMES = { hand: "Hand Tools", lean: "Lean Year", long: "Long Haul" } as const;
let remixMode: Remix | null = null;
{
  const btn = document.getElementById("btn-remix") as HTMLButtonElement | null;
  const word = document.getElementById("remix-word");
  btn?.addEventListener("click", () => {
    remixMode = REMIXES[(REMIXES.indexOf(remixMode) + 1) % REMIXES.length] ?? null;
    const name = remixMode ? REMIX_NAMES[remixMode] : "No remix";
    if (word) word.textContent = name;
    btn.setAttribute("aria-label", `Remix: ${name}`);
    btn.classList.toggle("on", remixMode !== null);
  });
}

/** Set while a daily challenge is on: the day number. Perks are off so scores compare. */
let dailyDay: number | null = null;
ui.btnDaily.addEventListener("click", () => {
  const day = dayOf(Date.now());
  dailyDay = day;
  startLevel(dailyLevel(day), false);
});

/** The weekly County Show in progress: three fields and a Goodwill purse that carries over. No replay, no Seed Bank. */
type ShowRun = { week: number; field: number; carry: number | null; picks: TowerKind[] };
let showRun: ShowRun | null = null;
let lastPicks: TowerKind[] = [];
/** The draft: the Show's kit is the core four plus two towers picked here. */
ui.btnShow.addEventListener("click", () => {
  dailyDay = null;
  const week = weekOf(Date.now());
  const chosen = new Set<TowerKind>(lastPicks);
  ui.resultCath.innerHTML = cath("smirk");
  ui.resultEyebrow.textContent = "County Show";
  ui.resultTitle.textContent = "Pack your stall.";
  ui.resultStats.textContent = "Three fields, one Goodwill purse. You bring the Scarecrow, Hedgerow, Beehive and Seed Cannon; pick two more.";
  ui.resultNote.textContent = "Win all three for a Seed Packet.";
  ui.resultStars.setAttribute("aria-label", "");
  ui.resultWatch.hidden = ui.resultShare.hidden = true;
  const chips = SHOW_EXTRAS.map((k) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "show-pick";
    b.dataset.kind = k;
    b.textContent = TOWERS[k].name;
    b.setAttribute("aria-pressed", String(chosen.has(k)));
    b.onclick = () => {
      if (chosen.has(k)) chosen.delete(k);
      else if (chosen.size < 2) chosen.add(k);
      for (const c of chips) c.setAttribute("aria-pressed", String(chosen.has(c.dataset.kind as TowerKind)));
      ui.resultPrimary.disabled = chosen.size !== 2;
    };
    return b;
  });
  ui.resultStars.replaceChildren(...chips);
  ui.resultPrimary.textContent = "Enter the Show";
  ui.resultPrimary.disabled = chosen.size !== 2;
  ui.resultPrimary.onclick = () => {
    ui.resultPrimary.disabled = false;
    ui.dlgResult.close();
    lastPicks = [...chosen];
    showRun = { week, field: 0, carry: null, picks: lastPicks };
    startLevel(showFields(week, lastPicks)[0]!, false);
  };
  ui.resultSecondary.onclick = () => {
    ui.resultPrimary.disabled = false;
    ui.dlgResult.close();
  };
  ui.dlgResult.classList.remove("lost");
  ui.dlgResult.showModal();
});

/** Endless runs: which act and week, so a replay can rebuild the field. */
let endlessArgs: { act: number; week: number } | null = null;
/** The live run's recorder (null in the sandbox), or the replay being watched. */
let recorder: Recorder | null = null;
let player: Player | null = null;
let lastReplay: Replay | null = null;

function levelFor(setup: Setup): Level | undefined {
  if (setup.mode === "daily") return dailyLevel(setup.id);
  if (setup.mode === "endless") return endlessLevel(setup.id, setup.week ?? 0);
  return LEVELS.find((l) => l.id === setup.id);
}

/** The daily ghost: your best run's tower placements as translucent icons on cells that are still empty. */
const ghostEls = new Map<string, HTMLImageElement>();
function drawGhost(g: Game): void {
  const spots = dailyDay !== null && !player ? data.ghosts?.[String(dailyDay)] : undefined;
  const live = new Set<string>();
  if (spots && g.phase !== "won" && g.phase !== "lost") {
    for (const [kind, col, row] of spots) {
      const key = `${col},${row}`;
      if (g.towers.some((t) => t.col === col && t.row === row)) continue;
      const at = renderer?.cellCenter(col, row);
      if (!at) continue;
      live.add(key);
      let el = ghostEls.get(key);
      if (!el) {
        el = img(towerIcon(kind as TowerKind), "daily-ghost");
        document.body.append(el);
        ghostEls.set(key, el);
      }
      el.style.setProperty("left", `${at.x}px`);
      el.style.setProperty("top", `${at.y}px`);
    }
  }
  for (const [key, el] of ghostEls) if (!live.has(key)) { el.remove(); ghostEls.delete(key); }
}

/** Every input goes through here: applied, and recorded for the replay. Nothing is accepted while watching. */
function doAct(a: Action): boolean {
  if (!game || player) return false;
  const g = game;
  const ok = act(() => (recorder ? recorder.act(g, a) : applyAction(g, a)));
  if (ok && a.t === "wave") markShowdown(g);
  if (ok && a.t === "wave" && g.wave === 1) countPlay("hedgerow"); // GOALS 4: a run's first wave (never a replay: `player`)
  return ok;
}

/** Plan item 479: the stage takes the showdown in the same task as the last round's call, not on the next drawn
 *  frame (a slow frame held it 230 ms on CI); the round's event still brings the ribbon, her line and the music. */
function markShowdown(g: Game): void {
  if (player || g !== game || g.phase !== "wave" || g.wave !== g.level.waves.length) return;
  showdown = true;
  ui.stage.dataset.showdown = "";
}

/**
 * Starts a level. With `resume`, play picks up from a rewound run instead (Retry from round N): the field, the
 * purse and the recorder exactly as they stood before the lost round was sent.
 */
function startLevel(lv: Level, heroic = heroicMode, resume?: { game: Game; recorder: Recorder }): void {
  for (const b of crownTray.values()) b.remove();
  crownTray.clear();
  document.querySelector(".harvest")?.remove();
  if (renderer) renderer.harvesting = false;
  // First level of the visit: wait for the 3D chunk (usually already prefetched), then start.
  if (USE_3D && !r3d && !r3dSettled) {
    void loadR3D().then(() => {
      r3dSettled = true;
      startLevel(lv, heroic, resume);
    });
    return;
  }
  const setup: Setup = {
    mode: dailyDay !== null ? "daily" : lv.endless ? "endless" : "level",
    id: dailyDay ?? (lv.endless ? (endlessArgs?.act ?? 0) : lv.id),
    ...(lv.endless ? { week: endlessArgs?.week ?? 0 } : {}),
    heroic: heroic && !lv.endless,
    ...(heroic && !lv.endless && lv.rules === "fleet" ? { shift: HOLLOW_SHIFT } : {}),
    difficulty: resume ? resume.game.difficulty : lv.endless ? "normal" : dailyDay !== null ? dailyRule(dailyDay).difficulty : difficultyMode,
    ...(!resume && !lv.endless && dailyDay === null && remixMode ? { remix: remixMode } : !resume && dailyDay !== null && dailyRule(dailyDay).remix ? { remix: dailyRule(dailyDay).remix! } : resume?.game.remix ? { remix: resume.game.remix } : {}),
    perks: dailyDay !== null || showRun ? NO_PERKS : perksOf(data),
  };
  // One-on-one boss duels are a player's moment (on in startGame); the tuner and sims never see them.
  game = resume?.game ?? startGame(lv, setup);
  // Plan item 947: she dresses for the weather (her trench in rain).
  dressForWeather(game.level);
  if (showRun?.carry != null) game.goodwill = Math.min(game.maxGoodwill, Math.max(1, showRun.carry));
  if (!SANDBOX && dailyDay === null && !showRun) game.xpGate = data.xp ??= {};
  recorder = resume?.recorder ?? (SANDBOX || showRun ? null : new Recorder(setup));
  player = null;
  ui.replayBar.hidden = true;
  document.documentElement.classList.remove("watching");
  if (SANDBOX) {
    game.marks = 99999;
    game.goodwill = game.maxGoodwill = 999;
  }
  selected = null;
  finished = false;
  paused = false;
  aiming = false;
  posting = false;
  leakCauses.wave = -1;
  leakCauses.seen.clear();
  runLeaks.length = 0;
  slowUntil = 0;
  knockoutUntil = 0;
  delete ui.stage.dataset.knockout;
  showdown = false;
  delete ui.stage.dataset.showdown;
  doorstep = newDoorstep();
  delete ui.stage.dataset.saleboard;
  ui.stage.dataset.doorstep = "0";
  runSavedWave = -1;
  panelKey = "";
  earlyCalls = 0;
  stackedWave = 0;
  const story = !lv.endless && dailyDay === null;
  autoNext = game.remix === "long" || keepGoingFor(data, story ? lv.id : KEEP_GOING_FROM);
  autoLeft = AUTO_SECS;
  ui.btnAuto.hidden = story && lv.id < KEEP_GOING_FROM;
  maxSpeed = story ? fastestSpeed(data, lv.id) : 3;
  if (speed > maxSpeed) speed = maxSpeed;
  // Abilities the player has put on Auto (earned by casting each by hand three times).
  // (A resumed run already has them in its log.)
  if (!SANDBOX && !resume) for (const a of ABILITIES) if (autoOn(data, a)) doAct({ t: "auto", ability: a, on: true });
  for (const a of ABILITIES) wasReady[a] = false;
  startPerkRanks = Object.values(data.bank).reduce((a, b) => a + b, 0);
  ui.select.hidden = true;
  ui.play.hidden = false;
  ui.hudTitle.textContent = `${game.heroic ? "◆ " : ""}${lv.endless ? "∞" : `${lv.id}.`} ${lv.name}`;
  ui.hudPlace.textContent = dailyDay !== null && game.level.rules === "fleet" && dailyRule(dailyDay).name !== "Plain day" ? `${lv.place} · ${dailyRule(dailyDay).name}` : lv.place;
  renderer ??= USE_3D && r3d ? new r3d.Renderer3D(ui.canvas, $<HTMLElement>("fx-layer")) : new Renderer(ui.canvas);
  document.documentElement.classList.toggle("hedgerow-3d", is3D(renderer));
  renderer.reset();
  renderer.selected = null;
  renderer.heroSelected = false;
  renderer.aim = null;
  // Plan item 688: no keyboard cursor until a key moves it (an empty dashed box sat on the top-left plot of every
  // level, on phones too); the first arrow press shows it at the top-left.
  renderer.cursor = null;
  hideBubble();
  ui.intro.hidden = true;
  clearTimeout(introTimer);
  introHold = false;
  introQueue = null;
  pendingTip = null;
  syncControls();
  renderer.resize(game);
  updateHud();
  renderPanel(true);
  cancelAnimationFrame(raf);
  last = performance.now();
  acc = 0;
  raf = requestAnimationFrame(frame);
  sfx.startMusic(Math.floor((lv.id - 1) / 10));
  sfx.setIntensity(0);
  // Plan item 128: a level's first visit traces its lanes first, then Cath's tips follow.
  // (Decided on the next tick: a replay link sets its player just after startLevel returns, and plays no fly-in.)
  if (!resume && wantsFlyIn(lv))
    window.setTimeout(() => {
      if (game?.level.id === lv.id && !player) laneFlyIn(lv, () => levelTips(lv));
      else levelTips(lv);
    }, 0);
  else levelTips(lv);
}

/** Plan item 128: the fly-in plays once a level, on a story level; `?flyin` forces it (tests and shots), and
 *  `?flyin=once` keeps the once-a-level rule even in the sandbox (the reload test). */
const FLYIN_PARAM = new URLSearchParams(location.search).get("flyin");
function wantsFlyIn(lv: Level): boolean {
  if (FLYIN_PARAM === "once") return !data.seen[`flyin:${lv.id}`];
  if (FLYIN_PARAM !== null) return true;
  if (SANDBOX || lv.endless || dailyDay !== null || showRun || player) return false;
  return !data.seen[`flyin:${lv.id}`];
}

/**
 * Plan item 128: where the vehicles come from. The field dims, and from each Hollowell gate a runner carrying the
 * level's lead vehicle travels the lane to the farmhouse, drawing it as it goes (about 2.5 s); Cath then names the
 * threat. A tap or a key skips it. Drawn over the field from the renderer's own cell centres, so 2D and 3D share it.
 */
function laneFlyIn(lv: Level, done: () => void): void {
  const g = game;
  if (!g || !renderer) return done();
  const field = ui.stage.getBoundingClientRect();
  const lanes = [lv.path, lv.path2].filter((p): p is Level["path"] => !!p && p.length > 1);
  const pts = lanes.map((path) => path.map(([c, r]) => renderer!.cellCenter(c, r)).filter((q): q is { x: number; y: number } => !!q).map((q) => ({ x: q.x - field.left, y: q.y - field.top })));
  if (!field.width || pts.some((p) => p.length < 2)) return done();
  data.seen[`flyin:${lv.id}`] = true;
  save(data);
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "flyin");
  svg.setAttribute("viewBox", `0 0 ${field.width} ${field.height}`);
  svg.setAttribute("aria-hidden", "true");
  const runners: Array<{ line: SVGPolylineElement; dot: SVGGElement; pts: { x: number; y: number }[]; len: number; seg: number[] }> = [];
  pts.forEach((p, i) => {
    const line = document.createElementNS(NS, "polyline");
    line.setAttribute("class", "flyin-trail");
    line.setAttribute("points", p.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" "));
    const seg = p.slice(1).map((q, k) => Math.hypot(q.x - p[k]!.x, q.y - p[k]!.y));
    const len = seg.reduce((a, b) => a + b, 0);
    line.setAttribute("stroke-dasharray", `${len}`);
    line.setAttribute("stroke-dashoffset", `${len}`);
    const dot = document.createElementNS(NS, "g");
    dot.setAttribute("class", "flyin-runner");
    const lead = lv.waves[0]?.find((w) => (w.lane === 1) === (i === 1))?.enemy ?? lv.waves[0]?.[0]?.enemy;
    dot.innerHTML = `<circle r="17"/>${lead ? `<image href="${enemyIcon(lead)}" x="-14" y="-14" width="28" height="28"/>` : ""}`;
    svg.append(line, dot);
    runners.push({ line, dot, pts: p, len, seg });
  });
  ui.stage.append(svg);
  ui.stage.dataset.flyin = "on";
  const dur = REDUCED ? 600 : 2500;
  const t0 = performance.now();
  let raf = 0;
  let over = false;
  const place = (f: number) => {
    for (const r of runners) {
      let d = f * r.len;
      let k = 0;
      while (k < r.seg.length - 1 && d > r.seg[k]!) d -= r.seg[k++]!;
      const a = r.pts[k]!, b = r.pts[k + 1]!;
      const u = r.seg[k] ? Math.min(1, d / r.seg[k]!) : 1;
      r.dot.setAttribute("transform", `translate(${(a.x + (b.x - a.x) * u).toFixed(1)} ${(a.y + (b.y - a.y) * u).toFixed(1)})`);
      r.line.setAttribute("stroke-dashoffset", (r.len * (1 - f)).toFixed(1));
    }
  };
  const finish = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    removeEventListener("keydown", skip, true);
    svg.remove();
    delete ui.stage.dataset.flyin;
    if (game === g) {
      const gate = lv.id >= 81 ? "Hollowcandor" : lv.id >= 41 ? "Candor" : "Hollowell";
      // Spoken from where she stands on the field (placed clear of the empty plots), not the corner card.
      const line = lanes.length > 1 ? `Two gates today: ${gate} comes in at both and they meet at the farm. Cover where the lanes join.` : `${gate} comes in at the gate and follows the lane to the farm. Build where it bends.`;
      sayOverride = { text: line, until: performance.now() + Math.max(5000, line.length * 70) };
      say(`Cath: ${line}`);
    }
    done();
  };
  const skip = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key === "Tab") return;
    e.preventDefault();
    finish();
  };
  svg.addEventListener("pointerdown", skip);
  addEventListener("keydown", skip, true);
  const step = (now: number) => {
    const f = Math.min(1, (now - t0) / dur);
    place(1 - (1 - f) ** 2);
    if (f < 1) raf = requestAnimationFrame(step);
    else window.setTimeout(finish, 250);
  };
  place(0);
  raf = requestAnimationFrame(step);
}

function leaveLevel(): void {
  dressForWeather(null);
  dailyDay = null;
  orchardRun = null;
  for (const el of ghostEls.values()) el.remove();
  ghostEls.clear();
  showRun = null;
  player = null;
  ui.replayBar.hidden = true;
  document.documentElement.classList.remove("watching");
  cancelAnimationFrame(raf);
  sfx.stopMusic();
  game = null;
  ui.play.hidden = true;
  ui.select.hidden = false;
  hideBubble();
  renderLevels();
}

// ---- Cath's tips ----

function tip(id: string, text: string, expression: CathExpression = "smirk", force = false): void {
  if (!force && data.tips[id]) return;
  data.tips[id] = true;
  save(data);
  if (!ui.intro.hidden) {
    pendingTip = { id, text, expression };
    return;
  }
  // Plan item 392: at D in a build her tip goes on the panel's plate, like her coaching, not in a bubble on the field,
  // as long as the column still keeps Coming up (or the notebook) with it; a long tip that would push that out keeps
  // the bubble. Mid-round, with no plate, the bubble stays.
  if (game && game.phase === "build" && !player && cathPlate.isConnected && !cathPlate.hidden && deskPlate() && !hasTwist(game.level, "nocath")) {
    const before = sayOverride;
    const kept = () => !ui.panel.querySelector(":scope > .round-group > :is(.field-tabs, .field-notebook).fit-dropped");
    const keptBefore = kept();
    sayOverride = { text, until: performance.now() + Math.max(5000, text.length * 70) };
    fillCathPlate(game, text);
    refit();
    if (kept() || !keptBefore) {
      say(`Cath: ${text}`);
      return;
    }
    sayOverride = before;
    fillCathPlate(game, before?.text ?? adviceLine(game));
    refit();
  }
  bubbleTip = id;
  bubbleFace = expression;
  ui.bubbleFace.innerHTML = cath(expression);
  ui.bubbleText.textContent = text;
  ui.bubble.hidden = false;
  clearOfDepots(ui.bubble, "along");
  ui.bubble.classList.remove("pop");
  void ui.bubble.offsetWidth;
  ui.bubble.classList.add("pop");
  say(`Cath: ${text}`);
  clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(hideBubble, Math.max(4000, text.length * 70));
}

function hideBubble(): void {
  ui.bubble.hidden = true;
  bubbleTip = "";
}

/** Plan item 3: the first field with a twist (or with Heirloom forging) stops for one card from Cath. */
const TWIST_ICON: Record<TwistId, string> = { night: "🌙", rain: "🌧", wind: "🌬", fog: "🌫", drought: "☀", air: "🪂", market: "🧺", tight: "🪙", crowd: "👥", rush: "⏩", fast: "💨", armoured: "🛡", fortified: "🏰", protected: "🌼", nocath: "🧺", noscarecrow: "🚫" };

function fieldCardText(lv: Level, id: string): { icon: string; title: string; body: string } {
  if (id === "heirloom")
    return {
      icon: "👑",
      title: "Heirlooms",
      body: "Two crowned towers standing side by side can be forged into one Heirloom, the strongest thing on a field. Only one stands per field. Tap a crowned tower to see what it would become.",
    };
  const t = id.slice("twist:".length) as TwistId;
  return { icon: TWIST_ICON[t] ?? "⚑", title: TWISTS[t].name, body: `${twistRule(lv, t)} It's written under the field's name on the map, so you'll see it coming next time.` };
}

function showFieldCards(lv: Level, ids: string[]): void {
  const dlg = document.getElementById("dlg-unlock") as HTMLDialogElement | null;
  if (!dlg || !ids.length || game?.level.id !== lv.id) return;
  // Wait for the story or another sheet to close first.
  if (dlg.open || document.querySelector("dialog[open]")) {
    window.setTimeout(() => showFieldCards(lv, ids), 500);
    return;
  }
  const [id, ...rest] = ids as [string, ...string[]];
  const c = fieldCardText(lv, id);
  $<HTMLElement>("unlock-face").innerHTML = cath(id === "heirloom" ? "delighted" : "determined");
  $<HTMLElement>("unlock-eyebrow").textContent = "New on this field";
  $<HTMLElement>("unlock-icon").textContent = c.icon;
  $<HTMLElement>("unlock-title").textContent = c.title;
  $<HTMLElement>("unlock-body").textContent = c.body;
  dlg.dataset.unlock = id;
  $<HTMLButtonElement>("unlock-ok").onclick = () => {
    markFieldCardSeen(data, id);
    save(data);
    dlg.close();
    if (rest.length) window.setTimeout(() => showFieldCards(lv, rest), 250);
  };
  dlg.showModal();
}

function levelTips(lv: Level): void {
  // A twist or system met for the first time gets a card; after that, the twist banner up front, because
  // it's what makes this level a different problem.
  const story = !lv.endless && dailyDay === null && showRun === null;
  const cards = story && !player ? fieldCards(data, lv, MEGA_FIRST_LEVEL, SANDBOX) : [];
  if (cards.length) window.setTimeout(() => showFieldCards(lv, cards), 400);
  else if (lv.twists?.length)
    window.setTimeout(() => {
      if (game?.level.id !== lv.id) return;
      banner(lv.twists!.map((t) => TWISTS[t].name).join(" · "), lv.twists!.map((t) => twistRule(lv, t)).join(" "), false, "rule");
    }, 400);
  if (lv.id === 1)
    tip("build", "Tap a plot beside the lane to build. Hedges slow them down; scarecrows throw turnips.", "wink");
  else if (lv.id === 2)
    tip("hero", "I hold my post in the lane: two at a time, so your towers get a clean shot. Between waves, tap me, then tap where I should stand.", "determined");
  else if (lv.id === PIE_FIRST_LEVEL)
    tip("pie", "Pies are out of the oven. Tap the pie, then tap where it should land.", "delighted");
  else if (lv.id === NEIGHBOURS_FIRST_LEVEL)
    tip("neighbours-intro", "The neighbours are on side. In a wave, tap Neighbours (or press B) and three farmhands block the lane for ten seconds.", "delighted");
  else if (lv.id === RALLY_FIRST_LEVEL)
    tip("rally-intro", "Rally! Tap it (or press R) and every tower fires half as fast again for six seconds.", "determined");
  else if (lv.id === SPEC_FIRST_LEVEL)
    tip("spec", "Grow a tower to tier three and it can specialise. Two choices each, and they change everything.", "smirk");
}

// ---- HUD and controls ----

function syncControls(): void {
  ui.btnSpeed.textContent = `x${speed}`;
  ui.btnSpeed.classList.toggle("fast", speed > 1);
  ui.btnSpeed.setAttribute("aria-pressed", String(speed > 1));
  ui.btnSpeed.setAttribute("aria-label", `Game speed x${speed}`);
  ui.btnSound.setAttribute("aria-pressed", String(!sfx.isMuted()));
  ui.btnSound.classList.toggle("muted", sfx.isMuted());
  ui.btnSound.setAttribute("aria-label", sfx.isMuted() ? "Sound off" : "Sound on");
  ui.pauseSound.setAttribute("aria-pressed", String(!sfx.isMuted()));
  ui.pauseSound.textContent = sfx.isMuted() ? "Sound off" : "Sound on";
  ui.btnPause.setAttribute("aria-pressed", String(paused));
  ui.btnPause.setAttribute("aria-label", paused ? "Resume" : "Pause");
  ui.pausedNote.hidden = !paused;
  if (!game) return;
  const g = game;
  // Picking Cath up only lasts between rounds: once a round starts, the next tap is for the field again.
  if (posting && !betweenRounds(g)) {
    posting = false;
    if (renderer) renderer.heroSelected = false;
  }
  ui.btnPie.hidden = !pieUnlocked(g.level);
  ui.btnPie.disabled = g.phase !== "wave" || g.pieCd > 0 || g.enemies.length === 0;
  ui.btnPie.setAttribute("aria-pressed", String(aiming));
  ui.btnPie.classList.toggle("ready", !ui.btnPie.disabled);
  ui.pieLabel.textContent = g.pieCd > 0 ? `Pie ${Math.ceil(g.pieCd)}s` : aiming ? "Aim" : "Pie";
  const cdFrac = g.pieCd > 0 ? g.pieCd / 30 : 0;
  ui.pieRing.style.setProperty("--p", String(1 - Math.min(1, cdFrac)));
  ui.btnNeighbours.hidden = !neighboursUnlocked(g.level);
  ui.btnNeighbours.disabled = g.phase !== "wave" || g.neighboursCd > 0 || g.enemies.length === 0;
  ui.btnNeighbours.classList.toggle("ready", !ui.btnNeighbours.disabled);
  ui.neighboursLabel.textContent = g.neighboursCd > 0 ? `${Math.ceil(g.neighboursCd)}s` : "Neighbours";
  ui.neighboursRing.style.setProperty("--p", String(1 - Math.min(1, g.neighboursCd / NEIGHBOURS_COOLDOWN)));
  ui.btnRally.hidden = !rallyUnlocked(g.level);
  ui.btnRally.disabled = g.phase !== "wave" || g.rallyCd > 0 || g.towers.length === 0;
  ui.btnRally.classList.toggle("ready", !ui.btnRally.disabled);
  ui.rallyLabel.textContent = g.rallyLeft > 0 ? "Go!" : g.rallyCd > 0 ? `${Math.ceil(g.rallyCd)}s` : "Rally";
  ui.rallyRing.style.setProperty("--p", String(1 - Math.min(1, g.rallyCd / RALLY_COOLDOWN)));
  const buttons: Record<Ability, HTMLButtonElement> = { pie: ui.btnPie, neighbours: ui.btnNeighbours, rally: ui.btnRally };
  for (const a of ABILITIES) {
    const b = buttons[a];
    ui.autoBadge[a].hidden = !g.auto[a];
    b.classList.toggle("on-auto", g.auto[a]);
    const ready = !b.hidden && b.classList.contains("ready");
    if (ready && !wasReady[a] && g.phase === "wave" && !g.auto[a]) haptic.ready();
    wasReady[a] = ready;
  }
  syncCrownTray(g);
  const h = g.hero;
  ui.btnHero.classList.toggle("down", h.down > 0);
  const heroName = ui.btnHero.querySelector<HTMLElement>(".ability-label");
  if (heroName) {
    const text = isFleet(g.level) && h.level > 1 ? `Cath Lv ${h.level}` : "Cath";
    if (heroName.textContent !== text) heroName.textContent = text;
  }
  if (ui.btnHero.dataset.level !== String(h.level)) ui.btnHero.dataset.level = String(h.level);
  const hpFrac = h.down > 0 ? 0 : h.hp / h.maxHp;
  ui.heroHp.style.setProperty("--p", hpFrac.toFixed(3));
  ui.heroHp.classList.toggle("low", hpFrac < 0.35);
  ui.btnHero.setAttribute(
    "aria-label",
    h.down > 0
      ? `Cath is catching her breath, back in ${Math.ceil(h.down)} seconds`
      : `Cath, level ${h.level}, ${Math.round(h.hp)} of ${h.maxHp} health, ${h.kills} knockouts. She holds her post; move her between waves.`,
  );
  const more = g.wave < g.level.waves.length;
  const early = canCallEarly(g);
  ui.btnSend.disabled = !(g.phase === "build" && more) && !early;
  ui.btnSend.classList.toggle("early", early);
  ui.btnAuto.setAttribute("aria-pressed", String(autoNext));
  // Go, then (during a round) Next stacks the following round on top for the early bonus.
  const counting = g.phase === "build" && more && autoNext && g.wave > 0 && autoLeft > 0;
  ui.btnSend.textContent =
    g.phase === "build" && more
      ? counting
        ? `${Word(g)} ${waveNo(g, g.wave + 1)} in ${Math.ceil(autoLeft)}`
        : g.wave === 0
          ? "Go"
          : `Go: ${waveWord(g)} ${waveNo(g, g.wave + 1)}`
      : early
        ? `Next +${earlyBonus(g)}`
        : g.phase === "wave"
          ? `${Word(g)} ${waveNo(g, g.wave)}/${lastNo(g)}`
          : g.phase === "won" || g.phase === "lost"
            ? "Level over"
            : `Last ${waveWord(g)}`;
  // A long status ("Round 18 in 2") sets smaller on a narrow phone's pill rather than running off it.
  ui.btnSend.classList.toggle("long", (ui.btnSend.textContent ?? "").length > 9);
  ui.btnSend.setAttribute(
    "aria-label",
    early ? `Stack ${waveWord(g)} ${waveNo(g, g.wave + 1)} on now for ${earlyBonus(g)} bonus Marks` : (ui.btnSend.textContent ?? "").replace("/", " of "),
  );
  // Choosing something (a plot, Cath's new post, a pie's aim) holds the Keep Going countdown: say so.
  ui.chooseChip.hidden = !(counting && (selected || posting || aiming) && !player);
}

/** The selected fleet tower's Knockouts and Marks earned, ticking live in its panel. */
function syncKnockouts(): void {
  syncHits();
  const el = document.querySelector<HTMLElement>(".ko-line");
  if (!el || !game) return;
  const t = game.towers.find((x) => String(x.id) === el.dataset.tower);
  if (!t) return;
  const n = Math.floor(t.ko ?? 0);
  const big = el.querySelector(".ko-n")!;
  const text = n.toLocaleString("en-GB");
  if (big.textContent !== text) {
    big.textContent = text;
    el.querySelector(".ko-m")!.textContent = `· ${text} Marks earned`;
  }
}

/** Plan item 468: the open tower card's 'hits this round', kept live while the card is up. */
function syncHits(): void {
  const el = document.querySelector<HTMLElement>(".hits-line");
  if (!el || !game) return;
  const n = roundHits.wave === game.wave ? (roundHits.by.get(Number(el.dataset.tower)) ?? 0) : 0;
  if (el.dataset.hits === String(n)) return;
  el.dataset.hits = String(n);
  // 'this round' is its own span: an upright phone's sheet shows just 'N hits' on its Target and Sell row.
  el.textContent = n === 1 ? "1 hit" : `${n.toLocaleString("en-GB")} hits`;
  const when = document.createElement("span");
  when.className = "hits-when";
  when.textContent = " this round";
  el.append(when);
}

/**
 * One word for one count (M2 review): fleet levels number the Round Book's rounds ("Round 6 of 13"), classic
 * levels their own waves. `w` is the level's wave (1-based); the result is what the player sees.
 */
function waveWord(g: Game): string {
  return isFleet(g.level) ? "round" : "wave";
}
function Word(g: Game): string {
  return isFleet(g.level) ? "Round" : "Wave";
}
function waveNo(g: Game, w: number): number {
  return isFleet(g.level) ? bookRound(g.level, w) : w;
}
function lastNo(g: Game): number {
  return isFleet(g.level) && g.level.book ? g.level.book.to : g.level.waves.length;
}

const shown = { goodwill: -1, marks: -1, wave: "", bumped: 0, goodBumped: 0 };
/** The next value a rolling counter shows on its way up: about 350 ms to arrive at 60 fps, never a jump. */
const rollTowards = (from: number, to: number): number => from + Math.max(1, Math.ceil((to - from) * 0.3));
function updateHud(): void {
  if (!game) return;
  const g = game;
  syncKnockouts();
  if (g.goodwill !== shown.goodwill) {
    const now = performance.now();
    // A leak shakes the heart and snaps down; mending rolls up like the purse (reduced motion: straight there).
    if (shown.goodwill > g.goodwill) bump(ui.hudGoodwill.parentElement!, "hurt");
    else if (shown.goodwill >= 0 && now - shown.goodBumped > 90) {
      bump(ui.hudGoodwill.parentElement!, "gain");
      shown.goodBumped = now;
    }
    const rolling = shown.goodwill >= 0 && g.goodwill > shown.goodwill && !player && !reducedMotion();
    shown.goodwill = rolling ? rollTowards(shown.goodwill, g.goodwill) : g.goodwill;
    ui.hudGoodwill.textContent = String(shown.goodwill);
  }
  if (g.marks !== shown.marks) {
    const now = performance.now();
    if (shown.marks >= 0 && g.marks > shown.marks && now - shown.bumped > 600) {
      bump(ui.hudMarks.parentElement!, "gain");
      shown.bumped = now;
    }
    // Spending ticks the coin in brass (not the clay of a hurt).
    if (shown.marks >= 0 && g.marks < shown.marks) bump(ui.hudMarks.parentElement!, "spend");
    // Fleet pops pay a Mark a layer: the counter rolls up towards the purse rather than jumping (spending
    // snaps straight down).
    const rolling = isFleet(g.level) && shown.marks >= 0 && g.marks > shown.marks && !player && !reducedMotion();
    shown.marks = rolling ? rollTowards(shown.marks, g.marks) : g.marks;
    ui.hudMarks.textContent = String(shown.marks);
    refreshAffordability();
  }
  // Fleet levels count the Book's rounds: level 2 runs from round 2 to 13 (shown 1/13 before it starts).
  const w = `${isFleet(g.level) ? waveNo(g, g.wave) : g.wave}/${lastNo(g)}`;
  if (w !== shown.wave) {
    // Plan item 942: the round pill ticks over with a wooden spring (not on the level's first draw)
    const ticked = !!shown.wave && !player;
    ui.hudWave.textContent = w;
    shown.wave = w;
    if (ticked) {
      ui.hudWave.classList.remove("tick");
      void ui.hudWave.offsetWidth;
      ui.hudWave.classList.add("tick");
    }
  }
  syncControls();
  renderPanel();
}

function bump(el: HTMLElement, cls: string): void {
  el.classList.remove("gain", "hurt", "spend");
  void el.offsetWidth;
  el.classList.add(cls);
}

// ---- the panel: build menu, tower card or wave preview ----

/** Plan item 788: a shelf packet's `data-affordable` follows the purse; coming into reach it hops once (300 ms). */
function syncAffordable(b: HTMLElement, ok: boolean): void {
  const was = b.hasAttribute("data-affordable");
  b.toggleAttribute("data-affordable", ok);
  if (!ok || was || !b.hasAttribute("data-shelved")) return;
  b.classList.remove("afford-pop");
  void b.offsetWidth;
  b.classList.add("afford-pop");
  b.addEventListener("animationend", () => b.classList.remove("afford-pop"), { once: true });
}

/** Plan item 817: "Cath suggests": one affordable packet on the shelf marked, from the next round's threat, with her
 *  one-line why on hover (and read out). Re-picked only when the pick changes. */
let suggestKey = "";
function syncSuggested(g: Game, root: ParentNode): void {
  const groups = g.level.waves[g.wave];
  const kit = g.level.towers.filter((k) => towerAllowed(g.level, k));
  const tip = groups ? suggestBuy(waveSpawns(g, groups, g.wave + 1), kit, g.towers.map((x) => x.kind), (k) => towerCost(g, k), g.marks) : null;
  const key = `${g.level.id}:${g.wave}:${tip?.tower ?? ""}:${tip?.why ?? ""}`;
  if (key === suggestKey && root.querySelector(".tray-tower")) return;
  suggestKey = key;
  for (const b of root.querySelectorAll<HTMLElement>(".tray-tower")) {
    const on = !!tip && b.dataset.kind === tip.tower;
    b.toggleAttribute("data-suggested", on);
    b.querySelector(".tray-suggest")?.remove();
    if (!on) continue;
    const tag = document.createElement("span");
    tag.className = "tray-suggest";
    // a sash across the packet's top (the price tag hangs under it)
    tag.textContent = "Cath's pick";
    tag.title = tip.why;
    tag.dataset.why = tip.why;
    b.append(tag);
    b.title = `${b.title.split(" — ")[0]} — Cath's pick: ${tip.why}`;
    const al = b.getAttribute("aria-label") ?? "";
    if (!al.includes("Cath's pick")) b.setAttribute("aria-label", `${al} Cath's pick: ${tip.why}`);
  }
}

function refreshAffordability(): void {
  if (!game) return;
  for (const b of ui.panel.querySelectorAll<HTMLButtonElement>("button[data-cost]")) {
    const cost = Number(b.dataset.cost);
    const locked = b.dataset.locked === "1";
    b.disabled = locked || game.marks < cost;
    if (b.classList.contains("tray-tower")) syncAffordable(b, !b.disabled);
  }
  syncSuggested(game, ui.panel);
  refreshPaths();
}

/**
 * The goal gradient on the path sheet (Hedgerow 2 section 4): each next tier's fill bar, an "affordable" glow,
 * and "in about N rounds" from the last three rounds' income.
 */
function refreshPaths(): void {
  if (!game) return;
  const g = game;
  for (const b of ui.panel.querySelectorAll<HTMLButtonElement>("button.crown-use")) {
    const t = g.towers.find((x) => x.id === Number(b.dataset.tower));
    const eta = b.querySelector<HTMLElement>(".path-eta");
    const wait = t?.crownCd ? Math.ceil(t.crownCd) : 0;
    b.disabled = !t || wait > 0 || g.phase !== "wave";
    b.classList.toggle("afford", !b.disabled);
    if (eta) eta.textContent = wait > 0 ? `Ready in ${wait} s` : g.phase === "wave" ? "Ready" : "Ready in a round";
  }
  for (const b of ui.panel.querySelectorAll<HTMLButtonElement>("button.path-buy[data-cost]")) {
    const cost = Number(b.dataset.cost);
    const locked = b.dataset.locked === "1";
    const afford = !locked && g.marks >= cost;
    b.classList.toggle("afford", afford);
    b.style.setProperty("--fill", String(Math.min(1, g.marks / Math.max(1, cost))));
    const eta = b.querySelector<HTMLElement>(".path-eta");
    if (eta && !locked) {
      // "In about 4 rounds": a narrow packet drops the "In about" (styled away, still read out) to keep one line.
      const text = afford ? "Ready" : etaText(g, cost);
      const m = /^(In about )(.*)$/.exec(text);
      if (!m) eta.textContent = text;
      else {
        const pre = document.createElement("span");
        pre.className = "eta-pre";
        pre.textContent = m[1]!;
        eta.replaceChildren(pre, m[2]!);
      }
    }
  }
}

/** "In about 3 rounds": what's still needed over the average of the last three rounds' income. */
function etaText(g: Game, cost: number): string {
  const need = cost - g.marks;
  const inc = g.roundIncome.length ? g.roundIncome.reduce((a, b) => a + b, 0) / g.roundIncome.length : 0;
  if (inc <= 0) return `${need} more Marks`;
  const n = Math.max(1, Math.ceil(need / inc));
  return n === 1 ? "In about 1 round" : `In about ${n} rounds`;
}

function waveSummary(groups: Level["waves"][number]): Array<{ kind: EnemyKind; count: number }> {
  const m = new Map<EnemyKind, number>();
  for (const g of groups) m.set(g.enemy, (m.get(g.enemy) ?? 0) + g.count);
  return [...m].map(([kind, count]) => ({ kind, count }));
}

function renderPanel(force = false): void {
  renderPanelInner(force);
  syncRing();
}

function renderPanelInner(force = false): void {
  if (!game) return;
  const g = game;
  const sel = selected;
  const t = sel ? towerAt(g, sel.col, sel.row) : undefined;
  const key = [sel?.col, sel?.row, t?.id, t?.tier, t?.spec, t?.path?.join(""), t?.crown, t?.target, t?.mega, rankOf(t?.kills ?? 0), g.wave, g.phase, renderer?.heroSelected, aiming, g.towers.length, g.towers.reduce((a, x) => a + x.tier, 0)].join("|");
  if (!force && key === panelKey) return;
  panelKey = key;
  const p = ui.panel;
  p.innerHTML = "";
  // A new card starts at its top (a phone's sheet kept the last card's scroll otherwise).
  p.scrollTop = 0;
  p.className = "panel";
  // (plan item 935: the next-round strip's room goes with the preview; drawerHandle sets it again)
  gripRoom(p, false);
  if (renderer) renderer.preview = null;

  if (aiming) {
    p.classList.add("panel-aim");
    p.append(line(`Tap where the pie should land. It freezes everything it hits for 3 seconds. Tap the pie again to aim at the front of the queue.`));
    return;
  }
  // Plan item 156: on an upright phone the build ring builds at the plot, so the panel stays the round preview and
  // its tray (the fallback: a tap on a tray packet plants it on the ringed plot) rather than a sheet over the field.
  if (!sel || (ringWanted() && uprightPhone())) {
    wavePreview(p, g);
    drawerHandle(p);
    fitPreview(p);
    return;
  }
  // Portrait phones: anything chosen on the field opens as a sheet over the bottom of it (plan item 10).
  p.classList.add("panel-sheet");
  if (t) {
    notebookTower = t.id;
    towerCard(p, g, t);
    return;
  }
  const mark = landmarkAt(g.level, sel.col, sel.row);
  if (mark && mark.type !== "bank") {
    p.append(line(`${LANDMARKS[mark.type].name}. ${LANDMARKS[mark.type].note}`));
    return;
  }
  if (!isPlot(g.level, sel.col, sel.row)) {
    p.append(line("That's the lane: towers go on the grass beside it. To move Cath, tap her between waves, then tap her new post."));
    return;
  }
  if (barnAt(g.level, sel.col, sel.row)) {
    p.append(line("A barn. Nothing grows here, and towers on the ground can't shoot through it: build on the far side to see round it."));
    return;
  }
  if (oakAt(g, sel.col, sel.row)) {
    p.append(line(`A fallen oak lies across this plot. Haul it off for ${OAK_COST} Marks and you can build here.`));
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-build btn-oak";
    b.textContent = `Clear the oak (${OAK_COST})`;
    b.disabled = g.marks < OAK_COST;
    b.onclick = () => {
      if (doAct({ t: "clear", col: sel.col, row: sel.row })) {
        sfx.playBuild();
        hostFeel("smirk");
        haptic.build();
        renderPanel(true);
      }
    };
    p.append(b);
    return;
  }
  buildMenu(p, g, sel);
}

/**
 * Plan item 40: the desktop side column never scrolls with no cue, so Cath's notebook keeps its foot. When the round
 * card runs past the column, the lines that repeat something already on screen go first: the round after (Coming up
 * shows it), then the twist's rule (its tag on the ticket carries it), then the "can't answer" keys (the names stay;
 * the keys are the warning's hover text), then the round's card line (kept as the ticket's
 * hover text), then Cath's advice, and last the Coming up / notebook card: the column ends on a whole card, never a cut one.
 * Phones hide these lines anyway.
 */
const PREVIEW_SPARE = [
  // Plan item 782: Cath's forecast line under Coming up goes first (the ticket keeps her line for this round)
  ".forecast-say",
  // then the rounds' threat gauges (each card keeps its data-threat and label), before any of this round's ticket
  // lines go or the seed packets go tight (level 40's packet names cut at 1440x900 with them in)
  ".field-tabs .round-threat",
  ".preview-then",
  ".twist-line",
  ".field-warn .warn-key",
  ".ticket-note:not(.wave-advice)",
  ".wave-advice",
  // Plan item 392: with Cath's plate in the column, the round's name goes before Coming up does (kept as the
  // ticket's hover text); the number, the vehicles and her line stay. (Before the "still unanswered" line, item
  // 348's lock words, which say what the round needs.)
  ".round-group:has(> .cath-plate:not([hidden])) .ticket-title",
  // then the vehicles' names (each chip keeps its icon and count, its name as hover text; Coming up names them too)
  ".round-group:has(> .cath-plate:not([hidden])) .ticket-chips .chip-name",
  // Plan item 361: on a short desktop the rounds ahead keep their cards before the "still unanswered" line (the
  // round cards carry each round's trait).
  ".field-tabs .intel-locks",
  // Plan item 87: Coming up and the notebook share one tabbed card; when even that runs past the foot it goes.
  ":scope > .round-group > :is(.field-tabs, .field-notebook)",
] as const;
function fitPreview(p: HTMLElement): void {
  fitColumn(p);
  benchCath(p);
  // Plan item 803: the paper fade at the column's foot shows only when the column really runs past it. Drawn on a
  // column that fits, the sticky fade's own 22 px reached past the foot and gave the D panel 12 px of empty scroll.
  p.removeAttribute("data-overflows");
  if (p.scrollHeight > p.clientHeight + 1) p.setAttribute("data-overflows", "");
}
function fitColumn(p: HTMLElement): void {
  for (const el of p.querySelectorAll<HTMLElement>(".fit-dropped")) el.classList.remove("fit-dropped");
  // Only the desktop side column (plan item 87): a phone's peeking drawer is shorter than its tray, and dropping
  // there took Cath's notebook out of the drawer.
  if (!matchMedia("(min-width: 900px) and (min-height: 520.02px)").matches) return;
  // The last card's foot against the column's content box (scrollHeight also counts the sticky paper fade).
  const over = () => {
    // (Plan item 220: the round group is the last child; its last card is what reaches the foot.)
    const kids = [...p.children].flatMap((c) => (c.classList.contains("round-group") ? [...c.children] : [c]));
    const last = kids.reverse().find((c) => c.getClientRects().length > 0);
    if (!last || !p.clientHeight) return false;
    // Plan item 361: Coming up's rounds cut inside their own card count as running past the foot too.
    // (Its last line's foot against the card's, not scrollHeight, which counts the card's own bottom padding.)
    const intel = p.querySelector<HTMLElement>(".field-intel");
    const foot = intel && intel.getClientRects().length ? [...intel.children].filter((c) => c.getClientRects().length).pop() : undefined;
    if (intel && foot && foot.getBoundingClientRect().bottom > intel.getBoundingClientRect().bottom + 1) return true;
    return last.getBoundingClientRect().bottom > p.getBoundingClientRect().bottom - parseFloat(getComputedStyle(p).paddingBottom) + 1;
  };
  const drop = (sel: string, on: boolean) => {
    for (const el of p.querySelectorAll<HTMLElement>(sel)) {
      el.classList.toggle("fit-dropped", on);
      const ticket = p.querySelector<HTMLElement>(".round-ticket");
      if (on && el.matches(".ticket-note, .ticket-title") && ticket && !ticket.title) ticket.title = el.textContent ?? "";
    }
  };
  p.classList.remove("shop-tight", "convoy-wrap", "bench-tight", "bench-slim");
  const gone: string[] = [];
  for (const sel of PREVIEW_SPARE) {
    if (!over()) break;
    // Plan item 599: before the tabbed card goes, Cath's tall bench column gives way to the compact row
    if (sel === PREVIEW_SPARE[PREVIEW_SPARE.length - 1] && p.querySelector(".cath-plate:not([hidden])")) {
      // Plan item 599 slice 5: first her column slims (a smaller half figure, the ticket wider), and only if that
      // still runs past the foot does she fold to the compact row's 72 px portrait (level 30's stamped ticket).
      p.classList.add("bench-slim");
      if (!over()) break;
      p.classList.remove("bench-slim");
      p.classList.add("bench-tight");
      if (!over()) break;
    }
    drop(sel, true);
    gone.push(sel);
    // Plan item 87: a long round (five vehicle groups on a ten-tower level) still runs past the foot with only the
    // tabbed card left, so the seed packets go shorter first, and the card goes only if the ticket still won't fit.
    if (sel === ".wave-advice" && over()) p.classList.add("shop-tight");
  }
  // With the last card gone, give back whatever fits again, latest first.
  if (!gone.includes(PREVIEW_SPARE[PREVIEW_SPARE.length - 1]!)) return;
  for (const sel of gone.slice(0, -1).reverse()) {
    drop(sel, false);
    if (over()) drop(sel, true);
  }
  // Plan item 511's convoy keeps one row so the card above has room; with the card gone a round of more types than
  // the row holds (level 25's five) wraps instead of scrolling its last segment off the ticket, if the column has room.
  const convoy = p.querySelector<HTMLElement>(".ticket-chips.convoy");
  if (convoy && convoy.scrollWidth > convoy.clientWidth + 1) {
    p.classList.add("convoy-wrap");
    if (over()) p.classList.remove("convoy-wrap");
  }
  // Plan item 803: with everything above gone, an act 5 round (six locks on a 13-seed rack, level 99) still ran 84 px
  // past the foot at 1440x900: the threat strip folds to its icons, as a phone's does (each icon keeps its name and
  // rule as its title, the "Can't answer" group its label).
  if (over()) drop(".threat-traits .trait-name", true);
}
/** Plan item 599: at D Cath stands in her own column from the round ticket's top to her bubble's foot. */
function benchCath(p: HTMLElement): void {
  const plate = p.querySelector<HTMLElement>(":scope > .round-group > .cath-plate:not([hidden])");
  const ticket = p.querySelector<HTMLElement>(":scope > .round-group > .round-ticket");
  if (!plate || !ticket) return;
  const h = plate.getBoundingClientRect().bottom - ticket.getBoundingClientRect().top + 2;
  if (h > 0) plate.style.setProperty("--bench-cath-h", `${Math.round(h)}px`);
}
const refit = () => {
  if (ui.panel.classList.contains("panel-preview")) fitPreview(ui.panel);
};
addEventListener("resize", refit);
void document.fonts?.ready.then(refit);

/** Plan item 935: the 2D play grid gives the next-round strip its room (the field above gives up 24 px); when that
 *  changes the field refits at once, as on a window resize (nothing else resizes the canvas). */
function gripRoom(p: HTMLElement, on: boolean): void {
  // (2D only: the 3D view chooses its opening frame from the stage's shape, and 24 px less tipped level 27's into a
  // close one; there the strip stands over the field's foot as the round tab did, the off-screen depots' plates at
  // the sides)
  // (and only where the strip shows, an upright phone: elsewhere each panel redraw toggled the room and resized the
  // field for nothing, and the desktop's 2D day light read flat, hedgerow-dayphase)
  on &&= !!renderer && !is3D(renderer) && matchMedia("(max-width: 520px) and (orientation: portrait)").matches;
  const play = p.closest<HTMLElement>(".play");
  if (!play || play.hasAttribute("data-grip-convoy") === on) return;
  play.toggleAttribute("data-grip-convoy", on);
  requestAnimationFrame(() => {
    if (game && renderer) renderer.resize(game);
  });
}

/** Portrait phones keep the round preview in a drawer under the tower tray: open or shut, it stays as left. */
let drawerOpen = false;

/**
 * The drawer's grip (plan item 10): on a portrait phone the panel peeks just the tower tray, so the field gets the
 * screen; the grip pulls the round ticket up over the field's foot. Hidden by CSS everywhere else.
 */
function drawerHandle(p: HTMLElement): void {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "drawer-handle";
  const sync = () => {
    p.classList.toggle("open", drawerOpen);
    b.setAttribute("aria-expanded", String(drawerOpen));
    // Plan item 47: the grip pulls up the next round's ticket, so it says "Next" (it read "Round 7" beside a bar
    // that said Round 6 while the sixth was on the lane).
    const next = game ? game.wave + 1 : 0;
    const label = document.createElement("span");
    label.className = "grip-label";
    label.textContent = drawerOpen
      ? "Hide round"
      : !game
        ? "Round"
        : next <= game.level.waves.length
          ? `Next: Round ${waveNo(game, next)}`
          : `Round ${waveNo(game, game.level.waves.length)}`;
    // Plan item 935: shut, the grip is a strip over the tray carrying the next round's vehicles.
    const convoy = !drawerOpen && game ? gripConvoy(game) : null;
    b.toggleAttribute("data-convoy", !!convoy);
    // (the panel makes room for it, so the field above refits rather than losing its foot under the strip; opened, the
    // round's ticket rides over the field and the room stays, so the field keeps its size: plan item 10)
    gripRoom(p, !!convoy || (drawerOpen && !!game && !!game.level.waves[game.wave]));
    b.replaceChildren(...(convoy ? [convoy] : []), label);
    if (convoy) b.setAttribute("aria-label", `${label.textContent}: ${[...convoy.children].map((c) => `${(c as HTMLElement).dataset.count} ${ENEMIES[(c as HTMLElement).dataset.kind as EnemyKind].name}`).join(", ")}. Show the round.`);
    else b.removeAttribute("aria-label");
    // Item 944: on the strip the label is 'Round n' (the strip is the next round), so a third vehicle's count has room
    // (l34's 'x113' read 'x:' beside 'NEXT: ROUND 18'); a chip that still doesn't fit goes whole, and '+n' says so.
    if (convoy) {
      label.textContent = label.textContent!.replace(/^Next: /, "");
      requestAnimationFrame(() => fitGripConvoy(convoy));
    }
  };
  b.onclick = () => {
    drawerOpen = !drawerOpen;
    sync();
  };
  sync();
  p.prepend(b);
}

function line(text: string, cls = ""): HTMLParagraphElement {
  const el = document.createElement("p");
  el.textContent = text;
  if (cls) el.className = cls;
  return el;
}

/** "Answered by a Scarecrow or a Beehive." for the notebook's advice page (the kit's counters to a vehicle). */
function answersLine(kind: EnemyKind, g: Game): string {
  const names = countersFor(kind, g.level.towers).slice(0, 3).map((t) => TOWERS[t].name);
  if (!names.length) return "Nothing in this kit answers it outright: slow it and keep Goodwill in hand.";
  return `Answered by ${names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0]}.`;
}

/** Whether the round ticket's (i) is open (kept across rounds and redraws). */
let notesOpen = false;

/**
 * Plan item 95: this round's traits (air, plates, wrap, stealth...) as big icons with their names, those the field
 * can't answer gathered under one red "Can't answer" stamp, so the threat reads at a glance without a paragraph.
 * (A lock only the round after brings stays in the (i)'s warning and in Coming up.)
 */
function traitStrip(pm: number, miss: readonly Property[]): HTMLElement {
  const strip = document.createElement("div");
  strip.className = "threat-traits";
  const gaps = new Set<Property>(miss);
  const props = propsOf(pm);
  const item = (prop: Property) => {
    const t = document.createElement("span");
    t.className = "threat-trait";
    t.dataset.prop = prop;
    t.title = `${PROPERTIES[prop].name}: ${PROPERTIES[prop].lock}`;
    t.append(img(propIcon(prop), "trait-icon"));
    const n = document.createElement("span");
    n.className = "trait-name";
    n.textContent = PROPERTIES[prop].name;
    t.append(n);
    return t;
  };
  const answered = props.filter((x) => !gaps.has(x));
  const missing = props.filter((x) => gaps.has(x));
  if (missing.length) {
    const gap = document.createElement("span");
    gap.className = "trait-gap";
    gap.setAttribute("role", "group");
    gap.setAttribute("aria-label", `Your field can't answer: ${missing.map((x) => PROPERTIES[x].name).join(", ")}`);
    const stamp = document.createElement("span");
    stamp.className = "trait-stamp";
    stamp.textContent = "Can't answer";
    gap.append(stamp, ...missing.map(item));
    strip.append(gap);
  }
  strip.append(...answered.map(item));
  if (!props.length) strip.hidden = true;
  return strip;
}

/** A round's vehicles merged by kind (and, on Round Book levels, by their properties): the ticket's convoy and the
 *  phone's next-round strip (plan item 935) read the same list. */
function roundConvoy(g: Game, round: Game["level"]["waves"][number]): Map<string, { kind: EnemyKind; pm: number; count: number }> {
  const fleet = isFleet(g.level);
  const seen = new Map<string, { kind: EnemyKind; pm: number; count: number }>();
  for (const gr of round) {
    const pm = fleet ? (gr.pm ?? 0) : 0;
    const key = `${gr.enemy}:${pm}`;
    const e = seen.get(key) ?? { kind: gr.enemy, pm, count: 0 };
    e.count += gr.count;
    seen.set(key, e);
  }
  return seen;
}

/** Plan item 935: the phone's next-round strip on the drawer's grip: each vehicle's picture, its count and its tags
 *  (Air or Heavy, or a Round Book vehicle's lock icons), always in view, so the round ahead reads without a tap. */
function gripConvoy(g: Game, w = g.wave): HTMLElement | null {
  const round = g.level.waves[w];
  if (!round) return null;
  const fleet = isFleet(g.level);
  const ul = document.createElement("span");
  ul.className = "grip-convoy";
  for (const { kind, pm, count } of roundConvoy(g, round).values()) {
    const li = document.createElement("span");
    li.className = "grip-chip" + (isBig(kind) ? " boss" : "");
    li.dataset.kind = kind;
    li.dataset.count = String(count);
    li.append(img(enemyIcon(kind), "grip-icon"));
    const n = document.createElement("span");
    n.className = "grip-n";
    n.textContent = `×${count}`;
    li.append(n);
    if (fleet) {
      const own = pm | inherentProps(kind);
      if (own) li.append(propRow(own, "grip-props"));
    } else {
      const cls = enemyClass(kind);
      if (cls !== "light") {
        const t = document.createElement("span");
        t.className = `grip-tag ${cls}`;
        t.textContent = cls === "air" ? "Air" : "Heavy";
        li.append(t);
      }
    }
    ul.append(li);
  }
  return ul;
}

/** Item 944: the strip's chips that run past its width go whole, and a '+n' chip counts them (never a cut count). */
function fitGripConvoy(ul: HTMLElement): void {
  const chips = [...ul.querySelectorAll<HTMLElement>(".grip-chip")];
  let hidden = 0;
  for (let i = chips.length - 1; i > 0 && ul.scrollWidth > ul.clientWidth + 1; i--) {
    chips[i]!.hidden = true;
    hidden++;
    let more = ul.querySelector<HTMLElement>(".grip-more");
    if (!more) {
      more = document.createElement("span");
      more.className = "grip-more grip-n";
      ul.append(more);
    }
    more.textContent = `+${hidden}`;
  }
}

/**
 * The round preview (AAA UI M3, spec 4.10): the tower tray, then a perforated ticket for the next round. Its stub
 * carries the round's number; the ticket its name, the level's twist and any lock the field can't answer as
 * luggage tags, and the vehicles as roundels with their counts. A phone shows just that; the side panel adds the
 * round's card, the twist's rule, the warning in full, the round after, and Cath's advice.
 */
function wavePreview(p: HTMLElement, g: Game): void {
  p.classList.add("panel-preview");
  if (!player && g.phase !== "won" && g.phase !== "lost") towerTray(p, g);
  const next = g.level.waves[g.wave];
  const fleet = isFleet(g.level);
  // Plan item 220: the round's ticket, its notes and Coming up / the notebook are one group in the column (the
  // shop above, the controls below); a phone lays them out as before (the group is display: contents there).
  const group = document.createElement("div");
  group.className = "round-group";
  p.append(group);
  const ticket = document.createElement("section");
  ticket.className = "round-ticket";
  const stub = document.createElement("div");
  stub.className = "ticket-stub";
  stub.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.className = "ticket-label";
  const no = document.createElement("span");
  no.className = "ticket-no";
  const of = document.createElement("span");
  of.className = "ticket-of";
  stub.append(label, no, of);
  const body = document.createElement("div");
  body.className = "ticket-body";
  const head = document.createElement("div");
  head.className = "ticket-head";
  const title = document.createElement("p");
  title.className = "ticket-title preview-title";
  head.append(title);
  body.append(head);
  ticket.append(stub, body);
  if (!next) {
    if (g.phase !== "wave") return;
    label.textContent = "Last";
    no.textContent = String(lastNo(g));
    of.textContent = Word(g);
    title.textContent = `Last ${waveWord(g)} on the lane. Hold them.`;
    group.append(ticket);
    return;
  }
  const n = waveNo(g, g.wave + 1);
  label.textContent = g.phase === "wave" ? "Next" : Word(g);
  no.textContent = String(n);
  of.textContent = `of ${lastNo(g)}`;
  const r = fleet ? bookRound(g.level, g.wave + 1) : 0;
  const page = fleet ? roundFor(g.level.id, r) : undefined;
  // The vehicles, merged by kind (and, on Round Book levels, by their properties).
  const seen = roundConvoy(g, next);
  const total = [...seen.values()].reduce((a, e) => a + e.count, 0);
  title.textContent = page?.theme ?? `${total} on the lane`;
  const boss = [...seen.values()].some((e) => isBig(e.kind));
  if (boss) ticket.classList.add("boss");
  // The stub is drawn for the eye; a screen reader (and the page's text) gets it as words.
  const said = document.createElement("span");
  said.className = "sr-only";
  said.textContent = g.phase === "wave" ? `Coming next: ${waveWord(g)} ${n} of ${lastNo(g)}. ` : `${Word(g)} ${n} of ${lastNo(g)}. `;
  ticket.prepend(said);
  // The level's twists and set pieces, as tags; their rules in full in the side panel.
  const notes: HTMLElement[] = [];
  for (const tw of g.level.twists ?? []) {
    const rule = `${TWISTS[tw].name}: ${twistRule(g.level, tw)}`;
    head.append(tag(TWISTS[tw].name, "twist", rule));
    notes.push(line(rule, "twist-line"));
  }
  for (const sp of g.level.setPieces ?? []) {
    if (sp.kind === "landmark") continue;
    const [name, rule] =
      sp.kind === "flood"
        ? ["Flood", `Flood: from wave ${sp.wave} the river covers the plots by the ford; only Duck Ponds stand there, and vehicles wade.`]
        : sp.kind === "bridge"
          ? ["Swing bridge", `Swing bridge: it opens for ${sp.open}s every ${sp.period}s, and nothing crosses while it's up.`]
          : ["Blackout", "Blackout: no lamps tonight. Towers and Cath light the lane around them; nothing in the dark can be targeted."];
    head.append(tag(name, "twist", rule));
    notes.push(line(rule, "twist-line"));
  }
  const row = document.createElement("ul");
  // Plan item 511: the round as a convoy at D: a strip with one segment a vehicle type, as wide as its share of the
  // round, its sprite over its count on a band in its livery; the name in its accessible name and on hover or focus.
  row.className = "preview-row ticket-chips convoy";
  // It can scroll sideways on a phone: keyboard users can reach it too.
  row.tabIndex = 0;
  row.setAttribute("aria-label", fleet ? "Vehicles in this round" : "Vehicles in this wave");
  const convoyTotal = [...seen.values()].reduce((a, v) => a + v.count, 0) || 1;
  for (const { kind, pm, count } of seen.values()) {
    const li = document.createElement("li");
    li.className = "preview-chip" + (isBig(kind) ? " boss" : "");
    const name = fleet ? vehicleName(kind, pm) : ENEMIES[kind].name;
    li.title = `${count} × ${name}`;
    li.tabIndex = 0;
    li.setAttribute("aria-label", `${count} ${name}`);
    li.style.setProperty("--share", (count / convoyTotal).toFixed(3));
    li.style.setProperty("--seg", livery(kind));
    li.append(img(enemyIcon(kind), "chip-icon"));
    const c = document.createElement("span");
    c.className = "chip-n";
    // the '×' its own span: the D convoy drops it to fit a 3D column, the phone's badges keep it
    const x = document.createElement("span");
    x.className = "chip-x";
    x.textContent = "×";
    c.append(x, String(count));
    const nm = document.createElement("span");
    nm.className = "chip-name";
    nm.textContent = ` ${name}`;
    li.append(c, nm);
    if (fleet) {
      const own = pm | inherentProps(kind);
      if (own) li.append(propRow(own, "chip-props"));
    } else {
      const cls = enemyClass(kind);
      if (cls !== "light") {
        const t = document.createElement("span");
        t.className = `chip-tag ${cls}`;
        t.textContent = cls === "air" ? "Air" : "Heavy";
        li.append(t);
      }
    }
    row.append(li);
  }
  body.append(row);
  // What the field can't answer in the next two rounds: a red tag on the ticket, the keys in the side panel.
  let warn: HTMLElement | null = null;
  let then: HTMLElement | null = null;
  if (fleet) {
    let pm = roundProps(g.level, next);
    const after = g.level.waves[g.wave + 1];
    if (after) {
      const r2 = bookRound(g.level, g.wave + 2);
      const page2 = roundFor(g.level.id, r2);
      const props = roundProps(g.level, after);
      pm |= props;
      if (page2) {
        then = line(`Then round ${r2}: ${page2.theme}`, "preview-then");
        if (props) then.append(" ", propRow(props, "chip-props"));
      }
    }
    const miss = unanswered(g, pm);
    // Plan item 95: the round's traits as a poster strip of big icons; what the field can't answer is stamped.
    const own = roundProps(g.level, next);
    body.append(traitStrip(own, unanswered(g, own)));
    if (miss.length) {
      warn = line(`Your field can't answer this:`, "field-warn");
      // Each lock's key in its own span, so a crowded column can keep just the names (fitPreview).
      for (const m of miss) {
        const k = document.createElement("span");
        k.className = "warn-key";
        k.textContent = ` ${PROPERTIES[m].key}`;
        warn.append(` ${PROPERTIES[m].name}.`, k);
      }
      warn.title = warn.textContent ?? "";
      warn.setAttribute("role", "status");
    }
  }
  group.append(ticket);
  // Plan item 95: the longer read waits behind the ticket's (i): the locks' keys, the round's card, the twists'
  // rules, the round after, and Cath's advice in full (she says it short on the field, beside her).
  const more: HTMLElement[] = [];
  if (warn) more.push(warn);
  if (page) more.push(line(page.card, "ticket-note"));
  more.push(...notes);
  if (then) more.push(then);
  const facts = cathAdvice(next);
  const spoken = g.phase === "build" ? adviceLine(g) : "";
  const advice = [spoken && `Cath: “${spoken}”`, facts].filter(Boolean).join(" ");
  if (advice) more.push(line(advice, "ticket-note wave-advice"));
  if (more.length) {
    const box = document.createElement("div");
    box.className = "round-notes";
    box.id = "round-notes";
    box.append(...more);
    const info = document.createElement("button");
    info.type = "button";
    info.className = "ticket-info";
    info.textContent = "i";
    info.setAttribute("aria-label", "The round in full");
    info.setAttribute("aria-controls", box.id);
    const sync = () => {
      box.hidden = !notesOpen;
      info.setAttribute("aria-expanded", String(notesOpen));
    };
    info.onclick = () => {
      notesOpen = !notesOpen;
      sync();
      fitPreview(p);
    };
    sync();
    head.append(info);
    group.append(box);
  }
  // How to build is on the notebook's empty page (plan item 31); the hint keeps how to move Cath, on the first
  // fields only (by level 3 she's been moved, and the line pushed the notebook off a 900 px column).
  if (g.phase === "build" && g.wave === 0 && g.level.id <= 2) group.append(line("Between waves, tap Cath, then tap the field to give her a new post.", "hint"));
  // Plan item 87: at D the seed packets take more of the column, so Coming up and Cath's notebook share one card
  // with two tabs (Coming up first). Levels without Coming up keep the notebook alone.
  // Plan item 392: at D her coaching sits on one plate between the round card and Coming up, never on the field.
  if (deskPlate() && g.phase === "build" && !player && !hasTwist(g.level, "nocath")) {
    fillCathPlate(g, sayOverride?.text ?? adviceLine(g));
    if (!cathPlate.hidden) group.append(cathPlate);
  }
  group.append(fleet ? fieldTabs(p, g) : fieldNotebook(g));
}

/** Which tab of the desktop's Coming up / notebook card is open, and the notebook advice last read there. */
let fieldTab: "intel" | "notebook" = "intel";
let notebookSeen = "";

/**
 * Plan item 87: Coming up and Cath's notebook as one card with two tabs at D. A dot on the Notebook tab says her
 * advice has changed since it was last open. Phones hide the tabs (and Coming up) and show the notebook in the
 * drawer, as before.
 */
function fieldTabs(p: HTMLElement, g: Game): HTMLElement {
  const box = document.createElement("section");
  box.className = "field-tabs";
  const intel = fieldIntel(g);
  const nb = fieldNotebook(g);
  intel.id = "field-tab-intel";
  nb.id = "field-tab-notebook";
  const bar = document.createElement("div");
  bar.className = "field-tabbar";
  bar.setAttribute("role", "tablist");
  bar.setAttribute("aria-label", "Coming up and Cath's notebook");
  const adviceKey = nb.querySelector(".nb-advice")?.textContent ?? "";
  const tabs = (["intel", "notebook"] as const).map((which) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "field-tab";
    b.id = `field-tab-${which}-btn`;
    b.dataset.tab = which;
    b.setAttribute("role", "tab");
    b.setAttribute("aria-controls", which === "intel" ? intel.id : nb.id);
    b.textContent = which === "intel" ? "Coming up" : "Notebook";
    return b;
  });
  intel.setAttribute("role", "tabpanel");
  intel.setAttribute("aria-labelledby", tabs[0]!.id);
  nb.setAttribute("role", "tabpanel");
  nb.setAttribute("aria-labelledby", tabs[1]!.id);
  const sync = () => {
    box.dataset.tab = fieldTab;
    if (fieldTab === "notebook") notebookSeen = adviceKey;
    for (const b of tabs) {
      const on = b.dataset.tab === fieldTab;
      b.setAttribute("aria-selected", String(on));
      b.tabIndex = on ? 0 : -1;
    }
    tabs[1]!.classList.toggle("has-news", fieldTab !== "notebook" && !!adviceKey && adviceKey !== notebookSeen);
  };
  for (const b of tabs) {
    b.onclick = () => {
      fieldTab = b.dataset.tab as typeof fieldTab;
      sync();
      fitPreview(p);
    };
    b.onkeydown = (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const other = tabs.find((x) => x !== b)!;
      other.click();
      other.focus();
    };
  }
  bar.append(...tabs);
  box.append(bar, intel, nb);
  sync();
  return box;
}

/** What a tower stands on at each visible tier (plan item 19's plinths). */
const STANDS = ["Bed", "Plank deck", "Stone drum"] as const;

/**
 * The next vehicle this lane hasn't shown yet (not in an earlier round, never met): its kind and round. `skip` is
 * the one Cath's advice card already sketches (plan item 72), so the lane page looks past it.
 */
function nextNew(g: Game, skip?: EnemyKind): { kind: EnemyKind; wave: number } | null {
  const met = new Set<EnemyKind>(skip ? [skip] : []);
  for (const w of g.level.waves.slice(0, g.wave)) for (const gr of w) met.add(gr.enemy);
  for (let i = g.wave; i < g.level.waves.length; i++)
    for (const gr of g.level.waves[i]!) if (!met.has(gr.enemy) && !data.seen[gr.enemy]) return { kind: gr.enemy, wave: i + 1 };
  return null;
}

/** A tower's growth for picking the notebook's page when none was looked at: tiers bought. */
function grown(t: Tower): number {
  return t.path ? t.path[0] + t.path[1] + t.path[2] : t.tier;
}

/**
 * Plan item 31: Cath's field notebook, the side column's foot on a desktop (and the open drawer on a phone). A page
 * on the last tower looked at (its stand from bed to stone drum, its build along each path, what it sells for) and a
 * pencil sketch of the next new vehicle on the lane with the round it arrives.
 */
function fieldNotebook(g: Game): HTMLElement {
  const nb = document.createElement("section");
  nb.className = "field-notebook";
  nb.setAttribute("aria-label", "Cath's field notebook");
  const h = document.createElement("h3");
  h.textContent = "Cath's notebook";
  nb.append(h);
  // Plan item 72: her advice for the round first: the round's threat sketched, and what in this kit answers it
  // (the next round between rounds, the one on the lane during it).
  const ri = betweenRounds(g) ? g.wave : Math.max(0, g.wave - 1);
  const groups = g.level.waves[ri];
  const advice = groups ? roundAdvice(waveSpawns(g, groups, ri + 1), g.level.towers, g.towers.map((x) => x.kind)) : null;
  if (advice) {
    const card = document.createElement("div");
    card.className = "nb-page nb-advice";
    card.dataset.kind = advice.kind;
    card.append(img(enemyIcon(advice.kind), "nb-sketch"));
    const txt = document.createElement("div");
    txt.className = "nb-text";
    const total = advice.total > advice.count ? ` of ${advice.total}` : "";
    txt.append(
      line(`${Word(g)} ${waveNo(g, ri + 1)} · ${betweenRounds(g) ? "next" : "on the lane"}`, "nb-eyebrow"),
      line(`${ENEMIES[advice.kind].name} ×${advice.count}${total}`, "nb-name"),
      // Plan item 103: while she says her line beside her on the field, the page lists what answers the threat
      // instead of repeating it word for word.
      line(betweenRounds(g) && g.phase === "build" && !player && !hasTwist(g.level, "nocath") ? answersLine(advice.kind, g) : advice.line, "nb-advice-line"),
    );
    card.append(txt);
    nb.append(card);
  }
  const t = g.towers.find((x) => x.id === notebookTower) ?? [...g.towers].sort((a, b) => grown(b) - grown(a))[0];
  const page = document.createElement("div");
  page.className = "nb-page nb-tower";
  if (t) {
    page.dataset.tower = String(t.id);
    page.append(img(towerIcon(t.kind, t.tier, t.spec ?? null, t.path), "nb-sketch"));
    const txt = document.createElement("div");
    txt.className = "nb-text";
    txt.append(line(towerName(t), "nb-name"));
    const tier = towerTier(t);
    const on = STANDS[tier - 1]!;
    // Its stand, bed to stone drum, as three pencil dots and the word for the one it's on.
    const stand = document.createElement("p");
    stand.className = "nb-stand";
    stand.setAttribute("aria-label", `Stands on a ${on.toLowerCase()}, tier ${tier} of 3`);
    const dots = document.createElement("span");
    dots.className = "nb-dots";
    dots.setAttribute("aria-hidden", "true");
    for (let i = 1; i <= 3; i++) {
      const d = document.createElement("i");
      if (i <= tier) d.className = "on";
      dots.append(d);
    }
    stand.append(dots, on);
    txt.append(stand);
    if (t.path && hasPaths(t.kind)) {
      const defs = PATHS[t.kind].paths;
      const bits = ([0, 1, 2] as const).filter((i) => t.path![i] > 0).map((i) => `${defs[i].name} ${t.path![i]}`);
      page.title = `Build ${buildName(t.path)}${bits.length ? `: ${bits.join(", ")}` : ""}`;
    }
    txt.append(line(`Sells ${sellValue(t, g)}`, "nb-sell"));
    page.append(txt);
  } else if (!advice) page.append(line("Nothing planted yet: tap a plot to build.", "nb-empty"));
  // With nothing planted the advice already says how to build, so the lane's page takes the whole row.
  if (t || !advice) nb.append(page);
  const nx = nextNew(g, advice?.kind);
  const lane = document.createElement("div");
  lane.className = t || !advice ? "nb-page nb-enemy" : "nb-page nb-enemy nb-wide";
  if (nx) {
    lane.dataset.kind = nx.kind;
    lane.append(img(enemyIcon(nx.kind), "nb-sketch"));
    const txt = document.createElement("div");
    txt.className = "nb-text";
    txt.append(line(`Next new`, "nb-eyebrow"), line(ENEMIES[nx.kind].name, "nb-name"), line(`${Word(g)} ${waveNo(g, nx.wave)}`, "nb-when"));
    lane.title = describeEnemy(nx.kind);
    lane.append(txt);
  } else lane.append(line("Nothing new to come: you've met it all.", "nb-empty"));
  nb.append(lane);
  return nb;
}

/** Which round ahead has its vehicles open under the strip (kept across redraws). */
let openRound: string | null = null;

/** Desktop side panel: which locks the field answers and the rounds ahead (styles hide it on a phone). */
/** Plan item 396: the soonest lock the coming rounds bring that the field can't yet answer (Coming up's chip). */
function soonestGap(g: Game): Lock | null {
  const gaps = unanswered(g, levelLocks(g.level));
  if (!gaps.length) return null;
  return (
    g.level.waves
      .slice(g.wave + 1)
      .map((w) => propsOf(roundProps(g.level, w)).find((p): p is Lock => (gaps as readonly string[]).includes(p)))
      .find((p) => p) ?? gaps[0]!
  );
}

function fieldIntel(g: Game): HTMLElement {
  // Plan item 19: condensed to what's coming (the field itself shows what stands on it).
  const box = document.createElement("section");
  box.className = "field-intel";
  const h = document.createElement("h3");
  h.textContent = "Coming up";
  box.append(h);
  const locks = levelLocks(g.level);
  const gaps = unanswered(g, locks);
  // Plan item 782: only a gap gets a row. "Every trait covered" was seven unlabelled dots, and each round's card now
  // names its trait, so a covered field says nothing here and the rounds get the room.
  if (locks && gaps.length) {
    const row = document.createElement("div");
    row.className = "intel-locks";
    const lab = document.createElement("span");
    lab.className = "intel-label";
    // Plan item 460: in plainer words ("Unanswered" read as a status, not "your towers don't cover this trait"); no
    // wider than it was, since the chip beside it had 2 px to spare.
    lab.textContent = gaps.length ? "Not covered" : "Every trait covered";
    if (gaps.length) lab.title = "Vehicle traits coming that none of your towers answers yet";
    row.append(lab);
    if (gaps.length) {
      // Plan item 348: the soonest unanswered lock in the coming rounds as a labelled chip naming its answer
      // ('Stealth · Radio Mast'); the rest as one '+4 more' chip that lists each with its answer on hover and to a
      // reader (the column's row has room for one labelled chip).
      const ahead = g.level.waves
        .slice(g.wave + 1)
        .map((w) => propsOf(roundProps(g.level, w)).find((p): p is Lock => (gaps as readonly string[]).includes(p)));
      const at = ahead.findIndex((p) => p);
      const soon = ahead[at] ?? gaps[0]!;
      // Plan item 460: in plain words, when and what: 'Round 12 · Airborne needs a Scarecrow' (it read 'Unanswered
      // Airborne · Scarecrow', a code to learn).
      // Plan item 599 slice 2: the round as a number flag ('18'); the chip below reads as pictures (the trait's icon, an
      // arrow, the answering tower's icon and name), its words kept for the hover and a reader.
      if (at >= 0) {
        lab.textContent = String(waveNo(g, g.wave + 2 + at));
        lab.dataset.flag = "";
        lab.setAttribute("aria-label", `Round ${waveNo(g, g.wave + 2 + at)}`);
      }
      const answerKind = (lock: Lock) => {
        const keys = g.level.towers.filter((k) => towerBadges({ kind: k, tier: 1, spec: null }).find((b) => b.prop === lock)?.ok);
        return [...keys].sort((a, b) => towerCost(g, a) - towerCost(g, b))[0] ?? null;
      };
      const answer = (lock: Lock) => {
        const k = answerKind(lock);
        return k ? TOWERS[k].name : null;
      };
      const say = (lock: Lock) => `${PROPERTIES[lock].name} · ${answer(lock) ?? "no answer in this kit"}`;
      const chip = document.createElement("span");
      chip.className = "lock-chip";
      chip.style.setProperty("--trait", PROPERTIES[soon].colour);
      chip.title = `${say(soon)}: ${PROPERTIES[soon].lock}`;
      // thin spaces round the dot: at 1440 the column's row is two pixels short of the full answer
      const fix = answer(soon);
      const fixKind = answerKind(soon);
      chip.setAttribute("aria-label", fix ? `${PROPERTIES[soon].name} needs ${/^[AEIOU]/.test(fix) ? "an" : "a"} ${fix}` : `${PROPERTIES[soon].name}: no answer here`);
      if (fix && fixKind) {
        const arrow = document.createElement("span");
        arrow.className = "lock-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "→";
        chip.dataset.pictures = "";
        chip.append(img(propIcon(soon), "prop-icon"), arrow, img(towerIcon(fixKind), "lock-tower"), fix);
      } else chip.append(img(propIcon(soon), "prop-icon"), `${PROPERTIES[soon].name}: no answer here`);
      row.append(chip);
      const rest = gaps.filter((x) => x !== soon);
      if (rest.length) {
        const more = document.createElement("span");
        more.className = "lock-more";
        more.textContent = `+${rest.length} more`;
        more.title = rest.map(say).join("\n");
        row.append(more);
      }
      row.setAttribute("aria-label", `Still unanswered: ${gaps.map(say).join("; ")}`);
    }
    box.append(row);
  }
  // Plan item 168: the rounds after this one as chips: the round, its lead vehicle, a stacked bar of its mix in each
  // vehicle's livery and its count; a boss or flood round under a painted banner. A tap opens its vehicles.
  // Plan item 348: three readable cards rather than five micro-chips: 'Round 12', the lead at 32 px, '433 vehicles'
  // and the round's trait as a word ('Stealth'), or the lead's name when it has none.
  const ahead = g.level.waves.slice(g.wave + 1, g.wave + 4);
  if (ahead.length) {
    const tl = document.createElement("ol");
    tl.className = "intel-timeline round-strip";
    tl.setAttribute("aria-label", "Coming rounds");
    const detail = document.createElement("div");
    detail.className = "round-detail";
    detail.hidden = true;
    const chips: HTMLButtonElement[] = [];
    const open = (key: string | null) => {
      openRound = key;
      detail.replaceChildren();
      detail.hidden = true;
      for (const c of chips) c.setAttribute("aria-expanded", String(c.dataset.key === key));
      const c = chips.find((x) => x.dataset.key === key);
      if (!c) return;
      const w = Number(c.dataset.wave);
      const groups = g.level.waves[w] ?? [];
      const head = line(`${Word(g)} ${waveNo(g, w + 1)}`, "round-detail-head");
      const b = roundBanner(g.level, w);
      if (b) head.append(" · ", b.twist === "flood" ? "the river floods the ford" : "a boss on the lane");
      detail.append(head);
      const ul = document.createElement("ul");
      for (const m of roundMix(groups)) {
        const li = document.createElement("li");
        li.style.setProperty("--seg", livery(m.kind));
        li.append(img(enemyIcon(m.kind), "round-detail-icon"));
        const t = document.createElement("span");
        t.textContent = `×${m.count} ${ENEMIES[m.kind].name}`;
        li.append(t);
        ul.append(li);
      }
      detail.append(ul);
      detail.hidden = false;
    };
    ahead.forEach((groups, i) => {
      const w = g.wave + 1 + i;
      const n = waveNo(g, w + 1);
      const lead = roundLead(groups);
      const mix = roundMix(groups);
      const total = mix.reduce((a, m) => a + m.count, 0);
      const banner = roundBanner(g.level, w);
      const li = document.createElement("li");
      li.className = "round-chip" + (isBig(lead) ? " boss" : "");
      if (banner) li.dataset.twist = banner.twist;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "round-chip-btn";
      b.dataset.key = `${g.level.id}:${w}`;
      b.dataset.wave = String(w);
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-controls", "round-detail");
      b.title = `${Word(g)} ${n}: ${mix.map((m) => `${m.count} ${ENEMIES[m.kind].name}`).join(", ")}`;
      b.setAttribute("aria-label", `${Word(g)} ${n}${banner ? `, ${banner.label}` : ""}: ${total} vehicles, led by ${ENEMIES[lead].name}`);
      if (banner) {
        const ban = document.createElement("span");
        ban.className = "round-banner";
        // A painted glyph before its word: the river's ripples, or the boss's crown.
        ban.innerHTML =
          banner.twist === "flood"
            ? '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M1 3.5q2-2 3.5 0t3.5 0 3.5 0 3.5 0M1 7.5q2-2 3.5 0t3.5 0 3.5 0 3.5 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>'
            : '<svg viewBox="0 0 16 10" aria-hidden="true"><path d="M2 9h12l1-7-4 3-3-4-3 4-4-3z" fill="currentColor"/></svg>';
        ban.append(banner.label);
        b.append(ban);
      }
      const no = document.createElement("span");
      no.className = "round-no";
      // Plan item 599 slice 2: the round's number as a flag ('18'), not the words 'Round 18' (the chip's label says it)
      no.textContent = String(n);
      no.dataset.flag = "";
      // Plan item 599: the round as a little convoy, its lead in front at full size and the next kinds behind it
      // (the lead again when the round has fewer kinds), so each round ahead reads as pictures, not a table of figures.
      const convoy = document.createElement("span");
      convoy.className = "round-convoy";
      convoy.setAttribute("aria-hidden", "true");
      const kinds = [...mix].sort((a, c) => c.count - a.count).map((m) => m.kind).filter((k) => k !== lead);
      const cars = [lead, ...kinds].slice(0, 3);
      while (cars.length < 3) cars.push(lead);
      // (trimmed to each vehicle's outline, so the cars paint as tall as their boxes: item 599's 20 px)
      cars.forEach((k, j) => convoy.append(img(enemyIconTrim(k), j === 0 ? "chip-icon convoy-car" : "convoy-car")));
      b.append(no, convoy);
      const bar = document.createElement("span");
      bar.className = "mix-bar";
      for (const m of mix) {
        const seg = document.createElement("i");
        seg.dataset.kind = m.kind;
        seg.style.setProperty("--pct", String(m.pct));
        seg.style.setProperty("--seg", livery(m.kind));
        bar.append(seg);
      }
      const count = document.createElement("span");
      count.className = "round-count";
      const unit = document.createElement("span");
      // Plan item 599: the unit for a reader; the eye reads the count on the convoy's tag
      unit.className = "round-unit sr-only";
      unit.textContent = total === 1 ? " vehicle" : " vehicles";
      count.append(String(total), unit);
      const trait = propsOf(roundProps(g.level, groups))[0];
      const word = document.createElement("span");
      word.className = trait ? "round-trait" : "round-trait round-lead";
      // Plan item 403: a round without a trait names its lead on the same pill, edged in that vehicle's livery
      // (it was bare text beside its neighbours' pills).
      word.style.setProperty("--trait", trait ? PROPERTIES[trait].colour : livery(lead));
      // 2026-11-19 critique (item 518): the lead's short name where it has one, so 'Same-Day van' doesn't wrap to two
      // lines in 3D's 90 px ticket beside one-line neighbours; the full name is its hover text and the round's card.
      const short = !trait ? ENEMIES[lead].short : undefined;
      word.textContent = trait ? PROPERTIES[trait].name : (short ?? ENEMIES[lead].name);
      if (short) word.title = ENEMIES[lead].name;
      // Plan item 511: a trait's pill leads with its icon (the vehicles' own prop artwork), so the ticket reads at a glance
      // Plan item 599: the trait is an icon badge; its word for a reader and on hover
      if (trait) {
        word.title = PROPERTIES[trait].name;
        // Plan item 782: and its name beside the icon (an unexplained ⓣ badge was a code to learn).
        word.replaceChildren(img(propIcon(trait), "trait-icon"), Object.assign(document.createElement("span"), { className: "trait-name", textContent: PROPERTIES[trait].name }));
        word.classList.add("round-badge");
      }
      // Plan item 782: the round's weight against what the field can put into it, as a gauge and a word.
      const th = roundThreat(g, w);
      li.dataset.threat = th.level;
      const gauge = document.createElement("span");
      gauge.className = "round-threat";
      gauge.dataset.threat = th.level;
      const meter = document.createElement("span");
      meter.className = "threat-meter";
      meter.setAttribute("aria-hidden", "true");
      const fill = document.createElement("i");
      fill.style.setProperty("--fill", String(Math.min(1, Number.isFinite(th.ratio) ? th.ratio / 1.5 : 1)));
      meter.append(fill);
      const say = document.createElement("span");
      say.className = "threat-word";
      say.textContent = th.level === "ok" ? "Holds" : th.level === "tight" ? "Tight" : "Leaks";
      gauge.title =
        th.capacity > 0
          ? `This round brings about ${th.hp.toLocaleString("en-GB")} health; your field can deal about ${th.capacity.toLocaleString("en-GB")} as it crosses.`
          : `This round brings about ${th.hp.toLocaleString("en-GB")} health, and nothing on your field deals damage yet.`;
      gauge.append(meter, say);
      b.setAttribute("aria-label", `${b.getAttribute("aria-label")}. ${th.level === "ok" ? "Your field should hold it" : th.level === "tight" ? "Tight for your field" : "Likely to leak past your field"}`);
      b.append(bar, count, word, gauge);
      b.onclick = () => open(openRound === b.dataset.key ? null : b.dataset.key!);
      chips.push(b);
      li.append(b);
      tl.append(li);
    });
    detail.id = "round-detail";
    detail.onclick = () => open(null);
    box.append(tl, detail);
    // Plan item 782: Cath's one line on the hardest round ahead the field can't comfortably take, and what to build
    // for it (the round's own advice). The first thing a short desktop column drops (PREVIEW_SPARE).
    const worst = ahead
      .map((groups, i) => ({ groups, w: g.wave + 1 + i, t: roundThreat(g, g.wave + 1 + i) }))
      .filter((r) => r.t.level !== "ok")
      .sort((a, b) => b.t.ratio - a.t.ratio)[0];
    if (worst) {
      const adv = roundAdvice(waveSpawns(g, worst.groups, worst.w + 1), g.level.towers, g.towers.map((x) => x.kind));
      if (adv) {
        const say = document.createElement("p");
        say.className = "forecast-say";
        say.dataset.threat = worst.t.level;
        const who = document.createElement("b");
        who.textContent = "Cath";
        say.append(who, ` ${Word(g)} ${waveNo(g, worst.w + 1)} ${worst.t.level === "over" ? "would leak" : "is tight"} as things stand. ${adv.line}`);
        box.append(say);
      }
    }
    if (openRound && chips.some((c) => c.dataset.key === openRound)) open(openRound);
  }
  return box;
}

/** A luggage tag (spec 4.7): an eyelet, then a short caps word; `title` carries the full sentence. */
function tag(text: string, cls: string, title: string): HTMLSpanElement {
  const t = document.createElement("span");
  t.className = `tag ${cls}`;
  t.title = title;
  const w = document.createElement("span");
  w.textContent = text;
  t.append(w);
  return t;
}

/** The locks a level's rounds bring (its badges show only these: level 1 asks about wrap and the air, not stealth). */
function levelLocks(level: Level): number {
  return roundProps(level, level.waves.flat());
}

/** A tower's lock badges: green for what it can hit (or reveal), red for what it can't, for the locks this level brings. */
function badgeRow(kind: TowerKind, tier: Tower["tier"], spec: 0 | 1 | null, path?: Path): HTMLElement {
  const row = document.createElement("div");
  row.className = "badge-row";
  const label = lockLine(kind, spec, tier, path).trim();
  if (label) row.title = label;
  // Its damage type, in words, before the badges ("Sharp", "Blast").
  const type = damageLabel({ kind, tier, spec, path });
  if (type) {
    const t = document.createElement("span");
    t.className = "dmg-type";
    t.textContent = type;
    row.append(t);
  }
  const here = game ? levelLocks(game.level) : ~0;
  for (const b of towerBadges({ kind, tier, spec, path })) {
    if (!(here & P[b.prop])) continue;
    const el = document.createElement("span");
    el.className = `lock-badge ${b.ok ? "ok" : "no"}`;
    el.dataset.prop = b.prop;
    el.title = b.text;
    el.setAttribute("aria-label", b.text);
    el.append(img(propIcon(b.prop), "prop-icon"));
    // Its name in words, so a phone reads "Plated ✕" without a tooltip.
    const name = document.createElement("span");
    name.className = "badge-name";
    name.setAttribute("aria-hidden", "true");
    name.textContent = PROPERTIES[b.prop].name;
    const mark = document.createElement("span");
    mark.className = "badge-mark";
    mark.setAttribute("aria-hidden", "true");
    mark.textContent = b.ok ? "✓" : "✕";
    el.append(name, mark);
    row.append(el);
  }
  return row;
}

/** A row of property icons (Hedgerow 2 section 2), each with its name for screen readers and tooltips. */
function propRow(pm: number, cls = "prop-row"): HTMLSpanElement {
  const row = document.createElement("span");
  row.className = cls;
  for (const prop of propsOf(pm)) {
    const i = img(propIcon(prop), "prop-icon");
    i.removeAttribute("aria-hidden");
    i.alt = PROPERTIES[prop].name;
    i.title = `${PROPERTIES[prop].name}: ${PROPERTIES[prop].lock}`;
    row.append(i);
  }
  return row;
}

/** One line about the coming wave, from its enemy classes (empty for plain light traffic). */
function cathAdvice(next: Level["waves"][number]): string {
  const kinds = waveSummary(next).map((w) => w.kind);
  const classes = new Set(kinds.map(enemyClass));
  const bits: string[] = [];
  if (kinds.some(isBig)) bits.push("A big one is coming. Save Marks for upgrades and keep the pie ready.");
  if (classes.has("air")) bits.push("There's air traffic: ground-only towers can't touch it.");
  if (classes.has("heavy")) bits.push("Heavy plant is slow but tough. Slow it and hit it hard.");
  return bits.slice(0, 2).join(" ");
}

/** A tower's tier-1 numbers in one line (the tray's tooltip and tap note): cost, hit, rate and range. */
function towerStatLine(g: Game, kind: TowerKind): string {
  const fleet = isFleet(g.level);
  const st = towerStats({ kind, tier: 1, spec: null, fleet });
  const bits = [`${towerCost(g, kind)} Marks`];
  // Fleet towers hit in layers, and one shot can hit `pierce` vehicles.
  if (st.damage > 0) bits.push(fleet ? `${st.damage} layer${st.damage === 1 ? "" : "s"} × ${st.pierce}` : `${st.damage} dmg`, `${(1 / st.cooldown).toFixed(1)}/s`);
  bits.push(`range ${st.range}`);
  return bits.join(" · ");
}

const CLASS_NAMES: Record<EnemyClass, string> = { light: "light traffic", heavy: "heavy plant", air: "air" };

/** " Strong vs air; weak vs heavy plant." for the build menu, from TOWER_VS. */
function counterLine(kind: TowerKind): string {
  // Fleet levels have no soft counters (Hedgerow 2 cuts TOWER_VS): a damage type and its hard locks instead.
  if (game && isFleet(game.level)) return lockLine(kind);
  const vs = TOWER_VS[kind] ?? {};
  const ks = Object.keys(vs) as EnemyClass[];
  const strong = ks.filter((k) => vs[k]! > 1).map((k) => CLASS_NAMES[k]);
  const weak = ks.filter((k) => vs[k]! < 1).map((k) => CLASS_NAMES[k]);
  const bits = [strong.length ? `Strong vs ${strong.join(", ")}` : "", weak.length ? `weak vs ${weak.join(", ")}` : ""].filter(Boolean);
  if (!bits.length) return "";
  const text = bits.join("; ");
  return ` ${text[0]!.toUpperCase()}${text.slice(1)}.`;
}

/** Build a tower on a plot, from the build menu or the build ring. */
function plant(g: Game, kind: TowerKind, sel: { col: number; row: number }): boolean {
  if (!doAct({ t: "place", kind, col: sel.col, row: sel.row })) return false;
  pickedKind = null;
  sfx.playBuild();
  hostFeel("smirk");
  haptic.build();
  const nt = g.towers[g.towers.length - 1];
  if (nt) renderer?.built_(nt.id, nt.col, nt.row, false);
  renderPanel(true);
  // Cath's post (the ring in the lane) is where she holds vans for the towers: say so while building.
  if (g.level.id <= 5 && !heroCovered(g))
    tip("post-uncovered", "That one can't reach my post, the amber ring in the lane. I hold vans there for the towers: build one in reach and it turns green, or tap me and move me.", "worried");
  else if (g.level.id === 1)
    tip("send", "Lovely: the ring's green, so that tower finishes what I hold at my post. When you're ready, send the wave.", "delighted");
  return true;
}

// ---- the build ring (plan item 156): tap an empty plot and its seed packets ring it ----

const RING_PX = 52;
let ringKey = "";
let ringAt = "";
/** Plan item 1004: on touch a tap on a packet plants it (two taps from an empty plot); a press-and-hold previews its
 * range and name instead (`ringArmed`), and the click that ends that hold plants nothing. */
let ringArmed: TowerKind | null = null;
const RING_HOLD_MS = 380;
let ringHoldTimer = 0;
let ringHeld = false;

/** An upright phone (the panel's peek and sheet styles: max-width 520px, portrait). */
function uprightPhone(): boolean {
  return matchMedia("(max-width: 520px) and (orientation: portrait)").matches;
}

function ringWanted(): boolean {
  const g = game;
  const sel = selected;
  if (!g || !renderer || !sel || player || aiming || posting || g.phase === "won" || g.phase === "lost") return false;
  if (towerAt(g, sel.col, sel.row) || !isPlot(g.level, sel.col, sel.row)) return false;
  if (laneCellsOf(g.level).has(`${sel.col},${sel.row}`)) return false;
  const mark = landmarkAt(g.level, sel.col, sel.row);
  if ((mark && mark.type !== "bank") || barnAt(g.level, sel.col, sel.row) || oakAt(g, sel.col, sel.row)) return false;
  return true;
}

function ringKinds(g: Game): TowerKind[] {
  return (g.level.towers as TowerKind[]).filter((k) => towerAllowed(g.level, k));
}

/** Open, rebuild or close the ring to match the selection. */
function syncRing(): void {
  const el = ui.buildRing;
  if (!ringWanted()) {
    if (!el.hidden) {
      el.hidden = true;
      el.replaceChildren();
    }
    ringKey = "";
    ringAt = "";
    ringArmed = null;
    return;
  }
  const g = game!;
  const sel = selected!;
  const kinds = ringKinds(g);
  // Seed Bank packets the player holds plant free, as in the build menu (an upright phone has no sheet for them).
  const seeds =
    !(g.heroic && isFleet(g.level)) && !SANDBOX && dailyDay === null
      ? PACKETS.filter((pk) => packetCount(data, pk.id) >= 1 && g.level.towers.includes(pk.kind))
      : [];
  // Plan item 1004: the packet that answers the soonest lock nothing on the field answers wears the tray's seed tag.
  const gap = soonestGap(g);
  const key = `${sel.col},${sel.row}|${kinds.join(",")}|${seeds.map((pk) => `${pk.id}:${packetCount(data, pk.id)}`).join(",")}|${g.level.id}|${gap ?? ""}`;
  if (key !== ringKey) {
    ringKey = key;
    ringAt = "";
    ringArmed = null;
    el.replaceChildren();
    const wet = plotKind(g.level, sel.col, sel.row) === "water";
    // Plan item 447: on the plot Cath means, the packet she names glows in the ring as it does in the tray.
    const coach = (renderer as { coach?: { col: number; row: number; kind: TowerKind } | null } | null)?.coach;
    const coached = coach && coach.col === sel.col && coach.row === sel.row ? coach.kind : null;
    for (const kind of kinds) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ring-packet";
      b.dataset.kind = kind;
      b.toggleAttribute("data-coached", kind === coached);
      b.dataset.role = towerRole(kind);
      if (wet && kind !== "pond") b.dataset.wet = "true";
      const price = document.createElement("span");
      price.className = "ring-cost";
      const name = document.createElement("span");
      name.className = "ring-name";
      name.textContent = TOWERS[kind].name;
      b.append(img(towerIcon(kind), "ring-icon"), price, name);
      if (gap && towerBadges({ kind, tier: 1, spec: null }).find((x) => x.prop === gap)?.ok) {
        b.dataset.answers = gap;
        b.append(img(propIcon(gap), "ring-answers"));
      }
      const show = () => {
        ringFor(kind);
        el.dataset.preview = kind;
      };
      const hide = () => {
        if (ringArmed) return;
        ringFor(null);
        delete el.dataset.preview;
      };
      b.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && show());
      b.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && hide());
      b.addEventListener("focus", show);
      b.addEventListener("blur", hide);
      // Press and hold on touch: its reach and name, with nothing planted.
      b.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") return;
        ringHeld = false;
        window.clearTimeout(ringHoldTimer);
        ringHoldTimer = window.setTimeout(() => {
          ringHeld = true;
          ringArmed = kind;
          for (const o of el.querySelectorAll<HTMLElement>(".ring-packet")) o.toggleAttribute("data-armed", o === b);
          show();
          haptic.ready();
        }, RING_HOLD_MS);
      });
      const endHold = () => window.clearTimeout(ringHoldTimer);
      b.addEventListener("pointerup", endHold);
      b.addEventListener("pointercancel", endHold);
      b.addEventListener("pointerleave", endHold);
      b.addEventListener("contextmenu", (e) => e.preventDefault());
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!game || !selected) return;
        if (ringHeld) {
          // The click that ends a hold: the preview stays up, the next tap plants.
          ringHeld = false;
          return;
        }
        if (b.dataset.wet) {
          toast("Wet ground: only a Duck Pond will sit here.");
          return;
        }
        if (b.dataset.affordable === "false") {
          toast(`${TOWERS[kind].name}: ${towerCost(game, kind)} Marks. ${etaText(game, towerCost(game, kind))}`.trim());
          return;
        }
        ringArmed = null;
        plant(game, kind, selected);
      });
      el.append(b);
    }
    for (const pk of seeds) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ring-seed";
      b.dataset.packet = pk.id;
      b.dataset.affordable = "true";
      b.dataset.role = towerRole(pk.kind);
      const n = packetCount(data, pk.id);
      b.setAttribute("aria-label", `Plant a ${pk.name} Seed Packet here, free. You have ${n}.`);
      const price = document.createElement("span");
      price.className = "ring-cost";
      price.textContent = `🌱 ${n}`;
      const name = document.createElement("span");
      name.className = "ring-name";
      name.textContent = pk.name;
      b.append(img(towerIcon(pk.kind), "ring-icon"), price, name);
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!game || !selected) return;
        if (doAct({ t: "packet", kind: pk.kind, path: pk.path, col: selected.col, row: selected.row })) {
          spendPacket(data, pk.id);
          save(data);
          sfx.playBuild();
          hostFeel("smirk");
          haptic.build();
          const nt = game.towers[game.towers.length - 1];
          if (nt) renderer?.built_(nt.id, nt.col, nt.row, false);
          renderPanel(true);
        } else toast("This Packet's top tier is not open on this field yet.");
      });
      el.append(b);
    }
    el.hidden = false;
  }
  placeRing();
}

/** Keep the ring on its plot (the 3D camera moves) and its prices and affordability current. Called every frame. */
function placeRing(): void {
  const el = ui.buildRing;
  if (el.hidden || !game || !renderer || !selected) return;
  const g = game;
  const sel = selected;
  for (const b of el.querySelectorAll<HTMLButtonElement>(".ring-packet")) {
    const kind = b.dataset.kind as TowerKind;
    const cost = towerCost(g, kind);
    const ok = g.marks >= cost && !b.dataset.wet;
    const price = b.querySelector(".ring-cost")!;
    if (price.textContent !== String(cost)) price.textContent = String(cost);
    if (b.dataset.affordable !== String(ok)) {
      b.dataset.affordable = String(ok);
      b.setAttribute(
        "aria-label",
        `Plant a ${TOWERS[kind].name} here, ${cost} Marks.${b.dataset.wet ? " Too wet here." : ok ? "" : " Not enough Marks yet."} ${TOWERS[kind].blurb}${b.dataset.answers ? ` Answers ${PROPERTIES[b.dataset.answers as Property].name}, which nothing on your field can yet.` : ""}`,
      );
    }
  }
  const c = renderer.cellCenter(sel.col, sel.row);
  const r = renderer.cellCenter(sel.col + 1, sel.row);
  const d = renderer.cellCenter(sel.col, sel.row + 1);
  if (!c || !r || !d) return;
  const stage = ui.stage.getBoundingClientRect();
  // Keep off a panel that lies over the field (a phone's peek or sheet).
  const pr = ui.panel.getBoundingClientRect();
  const bottom = pr.height && pr.top < stage.bottom && pr.top > stage.top + stage.height / 2 ? pr.top : stage.bottom;
  const at = { x: c.x - stage.left, y: c.y - stage.top };
  const half = Math.max(Math.hypot(r.x - c.x, r.y - c.y), Math.hypot(d.x - c.x, d.y - c.y)) / 2;
  const w = el.clientWidth || stage.width;
  const key = `${Math.round(at.x)},${Math.round(at.y)},${Math.round(half)},${Math.round(stage.width)}x${Math.round(bottom - stage.top)}`;
  if (key === ringAt) return;
  ringAt = key;
  const packets = [...el.querySelectorAll<HTMLElement>(".ring-packet, .ring-seed")];
  const lay = ringLayout(at, half, packets.length, RING_PX, { x: 0, y: 0, w, h: bottom - stage.top });
  el.style.setProperty("--plot-x", `${Math.round(at.x)}px`);
  el.style.setProperty("--plot-y", `${Math.round(at.y)}px`);
  el.style.setProperty("--plot-r", `${Math.round(half)}px`);
  packets.forEach((b, i) => {
    const p = lay.spots[i]!;
    b.style.setProperty("--x", `${Math.round(p.x - RING_PX / 2)}px`);
    b.style.setProperty("--y", `${Math.round(p.y - RING_PX / 2)}px`);
    // The name tag hangs on the side away from the plot.
    b.dataset.side = p.y < at.y - half ? "up" : "down";
  });
}

function buildMenu(p: HTMLElement, g: Game, sel: { col: number; row: number }): void {
  p.classList.add("panel-build");
  const row = document.createElement("div");
  row.className = "build-row";
  const info = line("", "build-info");
  const ground = plotKind(g.level, sel.col, sel.row);
  for (const kind of g.level.towers) {
    const spec = TOWERS[kind];
    const cost = towerCost(g, kind);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn-build";
    b.dataset.kind = kind;
    b.dataset.cost = String(cost);
    const wet = ground === "water" && kind !== "pond";
    b.disabled = g.marks < cost || wet;
    b.setAttribute("aria-label", `${spec.name}, ${cost} Marks. ${spec.blurb}${counterLine(kind)}${wet ? " Too wet here." : ""}`);
    b.append(img(towerIcon(kind), "build-icon"));
    const name = document.createElement("span");
    name.className = "build-name";
    name.textContent = spec.name;
    const price = document.createElement("span");
    price.className = "build-cost";
    price.textContent = String(cost);
    const hot = document.createElement("span");
    hot.className = "build-key";
    hot.setAttribute("aria-hidden", "true");
    hot.textContent = String(row.children.length + 1);
    b.append(hot, name, price);
    const show = () => {
      info.textContent = `${spec.name}: ${spec.blurb}${counterLine(kind)}`;
      if (isFleet(g.level)) info.append(badgeRow(kind, 1, null));
      if (renderer) renderer.preview = kind;
    };
    b.addEventListener("pointerenter", show);
    b.addEventListener("focus", show);
    // Drag it from here onto any plot instead (Hedgerow 2 M4: drag-to-place on touch).
    b.addEventListener("pointerdown", (e) => startDrag(e, kind));
    b.onclick = () => {
      if (dragEnded()) return;
      plant(g, kind, sel);
    };
    row.append(b);
  }
  if (!(g.heroic && isFleet(g.level)) && !SANDBOX && dailyDay === null) {
    for (const pk of PACKETS) {
      const n = packetCount(data, pk.id);
      if (n < 1 || !g.level.towers.includes(pk.kind)) continue;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn-build btn-packet";
      b.dataset.packet = pk.id;
      b.setAttribute("aria-label", `Plant a ${pk.name} Seed Packet, free. You have ${n}.`);
      b.append(img(towerIcon(pk.kind), "build-icon"));
      const name = document.createElement("span");
      name.className = "build-name";
      name.textContent = pk.name;
      const price = document.createElement("span");
      price.className = "build-cost";
      price.textContent = `🌱 ${n}`;
      b.append(name, price);
      b.onclick = () => {
        if (doAct({ t: "packet", kind: pk.kind, path: pk.path, col: sel.col, row: sel.row })) {
          spendPacket(data, pk.id);
          save(data);
          sfx.playBuild();
          hostFeel("smirk");
          haptic.build();
          const nt = g.towers[g.towers.length - 1];
          if (nt) renderer?.built_(nt.id, nt.col, nt.row, false);
          renderPanel(true);
        } else info.textContent = "This Packet's top tier is not open on this field yet.";
      };
      row.append(b);
    }
  }
  info.textContent =
    ground === "water"
      ? "Wet ground: only a Duck Pond will sit here."
      : ground === "high"
        ? "High ground: towers here see 25% further."
        : "Pick something to plant here.";
  p.append(row, info);
}

// ---- drag-to-place (Hedgerow 2 M4): drag a tower from the tray or the build menu onto a plot ----

let drag: {
  kind: TowerKind;
  id: number;
  x0: number;
  y0: number;
  moved: boolean;
  ghost: HTMLImageElement | null;
  cell: { col: number; row: number } | null;
  ok: boolean;
} | null = null;
let dragEndedAt = 0;

/** A click that ends a drag isn't also a tap. */
function dragEnded(): boolean {
  return performance.now() - dragEndedAt < 350;
}

/**
 * The tower tray over the round preview: drag one onto a plot to build it there. A long roster scrolls sideways
 * under a brass "more" tab at the far end (it pages the row along, and hides at the end). Hover a packet, or tap
 * it, for its numbers.
 */
function towerTray(p: HTMLElement, g: Game): void {
  const wrap = document.createElement("div");
  wrap.className = "tray-wrap";
  const tray = document.createElement("div");
  tray.className = "tray";
  tray.setAttribute("role", "group");
  tray.setAttribute("aria-label", "Towers: drag one onto a plot");
  const gap = soonestGap(g);
  // Plan item 527: the rack is grouped by what each tower does (slows, shoots, splash, earns, boosts), cheapest first
  // within a group, so the bands' colours run together like a seed rack's rows.
  const roster = [...g.level.towers].sort(
    (a, b) => ROLE_ORDER.indexOf(towerRole(a)) - ROLE_ORDER.indexOf(towerRole(b)) || towerCost(g, a) - towerCost(g, b),
  );
  for (const kind of roster) {
    if (!towerAllowed(g.level, kind)) continue;
    const cost = towerCost(g, kind);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tray-tower";
    b.dataset.kind = kind;
    // Plan item 119: the packet's printed band takes the role's colour.
    b.dataset.role = towerRole(kind);
    b.dataset.cost = String(cost);
    b.disabled = g.marks < cost;
    b.toggleAttribute("data-affordable", !b.disabled);
    // (set once it's on the shelf, so a redraw of the panel never hops every packet in reach)
    requestAnimationFrame(() => b.setAttribute("data-shelved", ""));
    const stats = towerStatLine(g, kind);
    b.setAttribute("aria-label", `${TOWERS[kind].name}, ${cost} Marks. ${TOWERS[kind].blurb} ${stats}. Drag onto a plot, or pick a plot first.`);
    // Plan item 69: a compact desktop tray drops the names from the cards; the pointer still reads them here.
    b.title = `${TOWERS[kind].name} · ${cost} Marks`;
    const price = document.createElement("span");
    price.className = "build-cost";
    price.textContent = String(cost);
    // Plan item 31: an almanac card: the name, a role glyph, and range and damage as pips against the roster.
    const name = document.createElement("span");
    name.className = "tray-name";
    // Plan item 119: a soft hyphen lets a long one-word name break onto the band's second line (Chromium on Linux
    // has no hyphenation dictionary for `hyphens: auto`).
    name.textContent = TOWERS[kind].name.replace("Courthouse", "Court\u00ADhouse");
    // Plan item 682: a name too long for a tight four-a-row band's one line (Seed Cannon, Market Stall, Courthouse)
    if (TOWERS[kind].name.length > 10 || TOWERS[kind].name === "Courthouse") b.dataset.longName = "";
    // Plan item 817: a name past one line at 14 px on the tall desktop's band (Farmers' Union Hall) takes two
    if (TOWERS[kind].name.length > 14) b.dataset.twoLine = "";
    const role = towerRole(kind);
    const glyph = document.createElement("span");
    glyph.className = `tray-role role-${role}`;
    glyph.title = ROLE_NAMES[role];
    glyph.innerHTML = ROLE_GLYPHS[role];
    // Plan item 396: the role in words under the name ('Shoots', 'Slows'), so the rack says what each tower does.
    const roleWord = document.createElement("span");
    roleWord.className = "tray-role-word";
    roleWord.dataset.role = role;
    roleWord.textContent = ROLE_NAMES[role];
    // Plan item 935: on a phone the word is a chip in its field base's colour (item 926), so the shop and the field
    // say the same thing; the desktop keeps its band.
    roleWord.style.setProperty("--role-rim", ROLE_BASE[fieldRole(kind)].rim);
    const pips = trayPips(g, kind);
    // Plan item 628: the packet's back, printed with its numbers: it slides up over the picture when the packet is
    // picked (a tap or a click with no plot chosen) or focused.
    const back = document.createElement("span");
    back.className = "tray-stats";
    back.setAttribute("aria-hidden", "true");
    // Its numbers on two lines: what a hit does and how often, then the reach.
    const nums = stats.split(" · ").slice(1);
    back.textContent = [nums.slice(0, -1).join(" · "), nums.at(-1)].filter(Boolean).join("\n");
    b.append(img(towerIcon(kind), "tray-icon"), glyph, name, roleWord, pips, price, back);
    if (pickedKind === kind) b.dataset.picked = "";
    // Plan item 396: a tower that answers the soonest unanswered lock wears a seed-tag ribbon saying so.
    if (gap && towerBadges({ kind, tier: 1, spec: null }).find((x) => x.prop === gap)?.ok) {
      b.dataset.answers = gap;
      const tag = document.createElement("span");
      tag.className = "tray-answers";
      tag.title = `Answers ${PROPERTIES[gap].name}, which nothing on your field can yet`;
      // Plan item 628: a worded seed tag, 'For (icon) Airborne' (the lock's own icon, as Coming up's chip shows it),
      // where it was the icon and a bare tick; a phone's narrow packet keeps 'For' and the icon.
      const forWord = document.createElement("span");
      forWord.className = "ans-for";
      forWord.textContent = "For";
      const propName = document.createElement("span");
      propName.className = "ans-name";
      propName.textContent = PROPERTIES[gap].name;
      tag.append(forWord, img(propIcon(gap), "prop-icon"), propName);
      b.append(tag);
      b.setAttribute("aria-label", `${b.getAttribute("aria-label")} Answers ${PROPERTIES[gap].name}, which nothing on your field can yet.`);
    }
    b.addEventListener("pointerdown", (e) => startDrag(e, kind));
    b.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse" || !HOVER) return;
      ringFor(kind);
      clearTimeout(tipTimer);
      tipTimer = window.setTimeout(() => showTipText(b, `${TOWERS[kind].name}: ${stats}. ${TOWERS[kind].blurb}`), 380);
    });
    b.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      hideTip();
      ringFor(null);
    });
    // Plan item 87: keyboard focus shows the tower's range on the field too.
    b.addEventListener("focus", () => ringFor(kind));
    b.addEventListener("blur", () => ringFor(null));
    // On touch a long press shows the ring too (a drag that moves takes over from it).
    b.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      clearTimeout(ringTimer);
      ringTimer = window.setTimeout(() => ringFor(kind), 420);
    });
    for (const ev of ["pointerup", "pointercancel"] as const)
      b.addEventListener(ev, (e) => {
        if (e.pointerType === "mouse") return;
        clearTimeout(ringTimer);
        if (!drag?.moved) ringFor(null);
      });
    b.onclick = () => {
      if (dragEnded()) return;
      hideTip();
      if (selected && ringWanted() && canDrop(g, kind, selected)) {
        const now = towerCost(g, kind);
        if (g.marks >= now) plant(g, kind, selected);
        else toast(`${TOWERS[kind].name}: ${now} Marks. ${etaText(g, now)}`.trim());
        return;
      }
      // Plan item 628: the picked packet lifts out of the rack and turns its numbers up (a second pick puts it back).
      pickedKind = pickedKind === kind ? null : kind;
      for (const o of tray.querySelectorAll<HTMLElement>(".tray-tower")) o.toggleAttribute("data-picked", o.dataset.kind === pickedKind);
      if (pickedKind) toast(`Drag the ${TOWERS[kind].name} onto a plot beside the lane, or tap a plot first. ${stats}.`);
    };
    tray.append(b);
  }
  // Plan item 408: a short last row's spare cells (at D) say what's coming, not empty clay pots: the next field that
  // brings a tower this one hasn't, or nothing at all when every tower is here.
  const shown = tray.childElementCount;
  // Plan item 788: a long roster (four to a row at D) stands on the stall's shelf.
  tray.classList.toggle("tray-long", shown >= 10);
  const cols = shown >= 10 ? 4 : 3;
  const spare = (cols - (shown % cols)) % cols;
  const later = LEVELS.find((lv) => lv.id > g.level.id && lv.towers.some((k) => !g.level.towers.includes(k)));
  if (spare && later && !player) {
    const note = document.createElement("p");
    note.className = "tray-later";
    note.style.setProperty("--spare", String(spare));
    note.dataset.spare = String(spare);
    const kind = later.towers.find((k) => !g.level.towers.includes(k))!;
    // Plan item 628: a sealed packet, the coming tower's shadow through its paper, 'Opens at level N' on its band.
    const sealed = document.createElement("span");
    sealed.className = "tray-later-packet";
    sealed.setAttribute("aria-hidden", "true");
    sealed.append(img(towerIcon(kind), "tray-later-art"));
    const words = document.createElement("span");
    words.className = "tray-later-words";
    words.textContent = `More seeds at level ${later.id}`;
    note.append(sealed, words);
    note.title = `${TOWERS[kind].name} joins the rack at level ${later.id}.`;
    tray.append(note);
  } else if (spare) tray.classList.add("tray-all-seeds");
  const more = document.createElement("button");
  more.type = "button";
  more.className = "tray-more";
  more.setAttribute("aria-label", "More towers");
  more.hidden = true;
  more.onclick = () => tray.scrollBy({ left: tray.clientWidth * 0.8, behavior: reducedMotion() ? "auto" : "smooth" });
  // Plan item 788: a sideways rack (a phone's) counts how far along it the player is, 'n/11' (the last packet wholly
  // in view), on the More arrow's tab.
  const count = document.createElement("span");
  count.className = "tray-count";
  count.setAttribute("aria-hidden", "true");
  const packets = [...tray.querySelectorAll<HTMLElement>(":scope > .tray-tower")];
  const sync = () => {
    const over = tray.scrollWidth > tray.clientWidth + 2;
    more.hidden = !over || tray.scrollLeft + tray.clientWidth >= tray.scrollWidth - 4;
    wrap.classList.toggle("overflows", over);
    wrap.classList.toggle("more-shown", !more.hidden);
    // Plan item 439: no card shows cut by the tray's edge or under the More arrow: a card that isn't wholly in
    // the window fades out until a scroll brings it all the way in (the arrow says there are more).
    // Plan item 698: a packet's tilt (a degree or two) pushes its box a few px past its slot; that isn't a cut, and
    // reading it as one hid the rack's first, whole packet (an empty strip at the phone tray's left). And the next
    // packet under the More arrow peeks (the arrow's fade covers it) rather than leaving a blank gap before it.
    const tb = tray.getBoundingClientRect();
    const lo = tb.left + (parseFloat(getComputedStyle(tray).paddingLeft) || 0) - 4;
    const hi = (more.hidden ? tb.right : more.getBoundingClientRect().left) + 4;
    let peeked = false;
    for (const k of tray.children) {
      const b = k.getBoundingClientRect();
      const cut = over && b.width > 0 && (b.left < lo || b.right > hi);
      const peek = cut && !peeked && !more.hidden && b.left >= lo && b.left < hi - 8;
      if (peek) peeked = true;
      k.classList.toggle("tray-cut", cut && !peek);
      k.classList.toggle("tray-peek", peek);
    }
    // (a packet under the arrow, faded or peeking, isn't counted as seen)
    let seen = 0;
    packets.forEach((k, i) => {
      const r = k.getBoundingClientRect();
      if (r.width > 0 && r.right <= hi) seen = i + 1;
    });
    count.hidden = !over;
    more.classList.toggle("counted", over);
    count.textContent = `${seen}/${packets.length}`;
  };
  tray.addEventListener("scroll", sync, { passive: true });
  requestAnimationFrame(sync);
  // (and once the webfont is in: names set in the fallback face are wider, and a rack measured then read as overflowing)
  void document.fonts?.ready.then(() => tray.isConnected && requestAnimationFrame(sync));
  // Item 439: her dock folding (item 392) or the drawer opening moves the packets' start: check the cut again.
  const mo = new MutationObserver(() => (tray.isConnected ? requestAnimationFrame(sync) : mo.disconnect()));
  const dock = document.querySelector(".cath-dock");
  if (dock) mo.observe(dock, { attributes: true, attributeFilter: ["data-folded", "hidden"] });
  mo.observe(p, { attributes: true, attributeFilter: ["class"] });
  // (on the arrow's own brass tab, under its chevron: below the tray it sat under the powers' row)
  more.append(count);
  wrap.append(tray, more);
  p.append(wrap);
  suggestKey = "";
  syncSuggested(g, tray);
  placeCathChip(wrap);
}

/** Plan item 698: on a phone Cath's button (her face, health ring and level) is a 56 px chip at the rack's left,
 *  not dropped from the bar for room; wider screens keep it first in the action bar. */
const CHIP_QUERY = matchMedia("(max-width: 520px)");
const HERO_HOME = ui.btnHero.parentElement;
function placeCathChip(wrap: HTMLElement | null = document.querySelector<HTMLElement>(".play .tray-wrap")): void {
  const btn = ui.btnHero;
  if (CHIP_QUERY.matches && wrap) {
    if (btn.parentElement !== wrap) wrap.prepend(btn);
    btn.classList.add("cath-chip");
  } else {
    if (btn.parentElement !== HERO_HOME) HERO_HOME?.prepend(btn);
    btn.classList.remove("cath-chip");
  }
}
CHIP_QUERY.addEventListener("change", () => placeCathChip());

/** Plan item 628: the rack's picked packet (lifted, its numbers showing), kept across the panel's redraws. */
let pickedKind: TowerKind | null = null;
const ROLE_NAMES: Record<TowerRole, string> = { slow: "Slows", splash: "Splash", boost: "Boosts", income: "Earns", shot: "Shoots" };
/** Plan item 527: the rack's group order. */
const ROLE_ORDER: readonly TowerRole[] = ["slow", "shot", "splash", "income", "boost"];
/** Small ink glyphs for each role (24-unit viewBox, stroked in currentColor). */
const ROLE_GLYPHS: Record<TowerRole, string> = {
  slow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15c3-6 6-6 9 0s6 6 9 0"/></svg>',
  splash: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>',
  boost: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M6 11l6-6 6 6"/></svg>',
  income: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 10h4a2 2 0 0 1 0 4h-3"/></svg>',
  shot: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/></svg>',
};
/** Range and damage per second as 1-4 pips each, against the strongest tower in this level's roster. */
function trayPips(g: Game, kind: TowerKind): HTMLElement {
  const fleet = isFleet(g.level);
  const of = (k: TowerKind) => {
    const st = towerStats({ kind: k, tier: 1, spec: null, fleet });
    return { range: st.range, dps: st.damage > 0 ? (st.damage * Math.max(1, st.pierce ?? 1)) / st.cooldown : 0 };
  };
  const all = g.level.towers.filter((k) => towerAllowed(g.level, k)).map(of);
  const me = of(kind);
  const scale = (v: number, max: number) => (v <= 0 || max <= 0 ? 0 : Math.max(1, Math.round((v / max) * 4)));
  const wrap = document.createElement("span");
  wrap.className = "tray-pips";
  wrap.setAttribute("aria-hidden", "true");
  for (const [label, n] of [
    ["Range", scale(me.range, Math.max(...all.map((a) => a.range)))],
    ["Damage", scale(me.dps, Math.max(...all.map((a) => a.dps)))],
  ] as const) {
    const row = document.createElement("span");
    row.className = `pip-row ${label.toLowerCase()}`;
    row.dataset.pips = String(n);
    row.title = label;
    for (let i = 0; i < 4; i++) {
      const pip = document.createElement("b");
      if (i < n) pip.className = "on";
      row.append(pip);
    }
    wrap.append(row);
  }
  return wrap;
}

let ringTimer = 0;
/**
 * Plan item 31: while a tray card is hovered (or long-pressed) its range ring is drawn on the field before placing:
 * on the selected plot if it's free, else on the open plot nearest the middle of the lane.
 */
function ringFor(kind: TowerKind | null): void {
  if (!game || !renderer || drag?.moved) return;
  if (!kind) {
    renderer.selected = selected;
    renderer.preview = null;
    return;
  }
  const g = game;
  let at = selected && canDrop(g, kind, selected) ? selected : null;
  if (!at) {
    const lane = [...laneCellsOf(g.level)].map((k) => k.split(",").map(Number) as [number, number]);
    const mid = lane[Math.floor(lane.length / 2)] ?? [g.level.cols / 2, g.level.rows / 2];
    let best = Infinity;
    for (let row = 0; row < g.level.rows; row++)
      for (let col = 0; col < g.level.cols; col++) {
        const c = { col, row };
        if (!canDrop(g, kind, c)) continue;
        // Plain ground first, so the ring shows the card's own range (high ground would stretch it by a quarter).
        const d = Math.hypot(col - mid[0], row - mid[1]) + (plotKind(g.level, col, row) === "plain" ? 0 : 100);
        if (d < best) {
          best = d;
          at = c;
        }
      }
  }
  if (!at) return;
  renderer.selected = at;
  renderer.preview = kind;
}

function startDrag(e: PointerEvent, kind: TowerKind): void {
  if (!game || player || e.button > 0) return;
  // No native image drag (it would cancel the pointer stream) and no text selection.
  e.preventDefault();
  drag = { kind, id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, cell: null, ok: false };
}

/** Can `kind` be built on this cell right now (the same checks the engine makes, bar the price)? */
function canDrop(g: Game, kind: TowerKind, c: { col: number; row: number } | null): boolean {
  if (!c || !isPlot(g.level, c.col, c.row) || towerAt(g, c.col, c.row)) return false;
  if (laneCellsOf(g.level).has(`${c.col},${c.row}`)) return false;
  const ground = plotKind(g.level, c.col, c.row);
  return !(ground === "water" && kind !== "pond") && towerAllowed(g.level, kind);
}

window.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id || !game || !renderer) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 10) return;
  if (!drag.moved) {
    drag.moved = true;
    drag.ghost = img(towerIcon(drag.kind), "drag-ghost");
    document.body.append(drag.ghost);
    renderer.preview = drag.kind;
  }
  drag.ghost!.style.left = `${e.clientX}px`;
  drag.ghost!.style.top = `${e.clientY}px`;
  const r = ui.canvas.getBoundingClientRect();
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  drag.cell = inside ? renderer.cellAt(e.clientX, e.clientY, game) : null;
  drag.ok = canDrop(game, drag.kind, drag.cell);
  drag.ghost!.classList.toggle("bad", !drag.ok);
  renderer.selected = drag.cell;
});

function endDrag(e: PointerEvent, cancel: boolean): void {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (!d.moved) return;
  dragEndedAt = performance.now();
  d.ghost?.remove();
  if (renderer) {
    renderer.selected = selected;
    renderer.preview = null;
  }
  if (cancel || !game || !d.cell || !d.ok) return;
  if (doAct({ t: "place", kind: d.kind, col: d.cell.col, row: d.cell.row })) {
    sfx.playBuild();
    hostFeel("smirk");
    haptic.build();
    const nt = game.towers[game.towers.length - 1];
    if (nt) renderer?.built_(nt.id, nt.col, nt.row, false);
    if (selected) deselect();
    else renderPanel(true);
  }
}
window.addEventListener("pointerup", (e) => endDrag(e, false));
window.addEventListener("pointercancel", (e) => endDrag(e, true));

const TARGET_LABEL: Record<TargetMode, string> = { first: "First", last: "Last", strong: "Strongest", close: "Closest" };

type Stats = ReturnType<typeof towerStats>;

/** The numbers a player compares: label and value, for a tower at some tier. */
function statList(st: Stats): Array<[string, string]> {
  const rows: Array<[string, string]> = [];
  if (st.damage && st.sweep) {
    // Whirling Scythe: no aimed shots, a spin every so often.
    rows.push(["Sweep", `every ${+st.gustEvery.toFixed(2)}s`], ["Hit", st.damage.toFixed(0)]);
  } else if (st.damage) {
    // Fleet hits are a layer or two: small rates need a decimal or every tier reads "1".
    const dps = (st.damage * st.fan) / st.cooldown;
    rows.push(["Damage/s", dps < 10 ? `${+dps.toFixed(1)}` : dps.toFixed(0)]);
    rows.push(["Hit", st.damage.toFixed(0)]);
    rows.push(["Rate", `${(1 / st.cooldown).toFixed(1)}/s`]);
  }
  if (st.fan > 1) rows.push(["Targets", `${st.fan} a shot`]);
  if (st.pierce > 1) rows.push(["Pierce", `${st.pierce} vehicles`]);
  if (st.range) rows.push(["Range", st.global ? "the whole field" : st.range.toFixed(1)]);
  if (st.detect) rows.push(["Stealth", "sees it"]);
  if (st.stun) rows.push(["Stun", `${st.stun}s`]);
  if (st.shellMul > 1) rows.push(["Long shells", `×${st.shellMul}`]);
  if (st.plantDamage) rows.push(["vs Plant", `${st.plantDamage} layers`]);
  if (st.piles) rows.push(["Thorn piles", `${st.piles.hits} hits, up to ${st.piles.max}`]);
  if (st.hold) rows.push(["Holds", `${st.hold.count} for ${st.hold.secs}s, every ${st.hold.every}s`]);
  if (st.vuln > 1) rows.push(["Marked", `+${Math.round((st.vuln - 1) * 100)}% layers taken`]);
  if (st.rangeAura > 1) rows.push(["Nearby towers", `+${Math.round((st.rangeAura - 1) * 100)}% range`]);
  if (st.damage || st.slow < 1 || st.thorns) rows.push(["Hits", st.air ? "air + ground" : "ground only"]);
  if (st.splash) rows.push(["Splash", st.splash.toFixed(1)]);
  if (st.damage || st.gustEvery) {
    const pct = (k: EnemyClass) => `${CLASS_NAMES[k]} ×${+st.vs[k].toFixed(2)}`;
    const classes = (Object.keys(CLASS_NAMES) as EnemyClass[]).filter((k) => st.air || k !== "air");
    const strong = classes.filter((k) => st.vs[k] > 1);
    const weak = classes.filter((k) => st.vs[k] < 1);
    if (strong.length) rows.push(["Strong vs", strong.map(pct).join(", ")]);
    if (weak.length) rows.push(["Weak vs", weak.map(pct).join(", ")]);
  }
  if (st.slow < 1) rows.push(["Slows to", `${Math.round(st.slow * 100)}%`]);
  if (st.thorns) rows.push(["Thorns", `${st.thorns}/s`]);
  if (st.poison) rows.push(["Poison", `${st.poison.dps}/s for ${st.poison.secs}s`]);
  if (st.sticky) rows.push(["Honey", `${Math.round(st.sticky.factor * 100)}% speed, ${st.sticky.secs}s`]);
  if (st.knockback) rows.push(["Knockback", st.knockback.toFixed(2)]);
  if (st.crit) rows.push(["Crit", `every ${st.crit.every} shots ×${st.crit.mult}`]);
  if (st.ignoresArmour) rows.push(["Armour", "ignored"]);
  // On the Fleet a boost speeds a tower's firing instead of adding damage (engine: cooldown / boost).
  const boostWord = game && isFleet(game.level) ? "faster" : "damage";
  if (st.buff > 1) rows.push(["Nearby towers", `+${Math.round((st.buff - 1) * 100)}% ${boostWord}`]);
  if (st.aura > 1) rows.push(["Every tower", `+${Math.round((st.aura - 1) * 100)}% ${boostWord}`]);
  if (st.income) rows.push(["Income", `+${st.income} a wave`]);
  // On the Fleet a Mast's reveal is detection only (Pirate Radio's marking is `vuln`, above).
  if (st.reveal > 1) rows.push(game && isFleet(game.level) ? ["Reveals", st.global ? "stealth everywhere" : "stealth in range"] : ["Marked", `+${Math.round((st.reveal - 1) * 100)}% damage taken`]);
  if (st.injunction) rows.push(["Injunction", `${st.injunction}s on ${st.classAction ? "everything" : "bosses"}`]);
  if (st.mend) rows.push(["Mends", `+${st.mend} Goodwill a wave`]);
  if (st.pieHaste) rows.push(["Pie", `${Math.round(st.pieHaste * 100)}% faster`]);
  if (st.cleanse) rows.push(["Cures", "charm"]);
  return rows;
}

/** A stat grid; with `next`, each row shows the change ("12 → 19"), changed rows highlighted. */
function statGrid(st: Stats, next?: Stats): HTMLElement {
  const dl = document.createElement("dl");
  dl.className = "stats";
  const now = new Map(statList(st));
  const rows = next ? statList(next) : [...now];
  for (const [label, value] of rows) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    const before = now.get(label);
    if (next && before !== value) {
      dd.className = "up";
      dd.textContent = before ? `${before} → ${value}` : `new: ${value}`;
    } else dd.textContent = value;
    dl.append(dt, dd);
  }
  return dl;
}

function towerCard(p: HTMLElement, g: Game, t: Tower): void {
  // Fleet levels: every tower grows on the three-column path sheet (Hedgerow 2 M4; the towers without paths
  // yet show their tiers as path A through the legacy adapter).
  if (t.fleet && !t.mega) {
    pathCard(p, g, t);
    return;
  }
  p.classList.add("panel-tower");
  const spec = TOWERS[t.kind];
  const st = towerStats(t);
  const head = document.createElement("div");
  head.className = "tower-head";
  head.append(img(towerIcon(t.kind, t.tier, t.spec ?? null), "tower-icon"));
  const titles = document.createElement("div");
  titles.className = "tower-titles";
  const name = t.mega ? MEGAS[t.mega].name : t.tier === 4 && t.spec != null ? SPECIALISATIONS[t.kind][t.spec].name : spec.name;
  const title = line(name, "panel-title");
  title.setAttribute("aria-label", `${name}, tier ${t.tier} of 4`);
  const pips = document.createElement("span");
  pips.className = "pips";
  pips.setAttribute("aria-hidden", "true");
  pips.textContent = t.mega ? "◆" : "★".repeat(t.tier) + "☆".repeat(4 - t.tier);
  title.append(" ", pips);
  titles.append(title);
  // Fleet: its damage type, and a green or red badge for every lock (Hedgerow 2 section 2), as a compact
  // strip in the header, so a phone held sideways shows them without scrolling past Upgrade and Sell.
  // (At tier 3 the specialisation choice owns the top of the card, so the strip goes below it.)
  const badges = t.fleet && !t.mega ? badgeRow(t.kind, t.tier, t.spec ?? null) : null;
  if (badges && t.tier !== 3) titles.append(badges);
  // Veterans: kills, rank, and how far to the next.
  const kills = t.kills ?? 0;
  const rank = rankOf(kills);
  if (t.fleet && (st.damage > 0 || st.thorns > 0 || st.gustEvery > 0)) {
    // Hedgerow 2: every layer a tower knocks off is a Knockout and a Mark. A big live counter (updateHud
    // keeps it ticking without rebuilding the panel).
    const ko = document.createElement("p");
    ko.className = "ko-line";
    ko.dataset.tower = String(t.id);
    ko.innerHTML = `<strong class="ko-n"></strong> <span>Knockouts</span> <span class="ko-m"></span>`;
    titles.append(ko);
    syncKnockouts();
  } else if (st.damage > 0 || st.thorns > 0 || st.gustEvery > 0) {
    const vet = line(
      rank > 0
        ? `Veteran ${"★".repeat(rank)} · ${kills} knockouts${rank < 3 ? ` · next rank at ${RANKS[rank]}` : ""}`
        : `${kills} knockouts · veteran at ${RANKS[0]}`,
      "vet-line",
    );
    titles.append(vet);
  }
  if (st.damage > 0 || st.gustEvery > 0) {
    const hits = document.createElement("p");
    hits.className = "hits-line";
    hits.dataset.tower = String(t.id);
    titles.append(hits);
    syncHits();
  }
  if (st.damage > 0) {
    // Targeting is one small cycling button: it rarely needs changing.
    const tb = document.createElement("button");
    tb.type = "button";
    tb.className = "target-btn";
    const mode = t.target ?? "first";
    tb.textContent = `Target: ${TARGET_LABEL[mode]}`;
    tb.setAttribute("aria-label", `Target ${TARGET_LABEL[mode]}. Change target`);
    tb.onclick = () => {
      const next = TARGET_MODES[(TARGET_MODES.indexOf(mode) + 1) % TARGET_MODES.length]!;
      doAct({ t: "target", id: t.id, mode: next });
      renderPanel(true);
    };
    titles.append(tb);
  }
  head.append(titles);
  p.append(head);

  const row = document.createElement("div");
  row.className = "panel-row";
  if (t.mega) {
    p.append(line(MEGAS[t.mega].blurb, "hint"), statGrid(st));
  } else if (t.tier < 3) {
    const cost = upgradeCost(t)!;
    const nextStats = previewStats(t, { tier: (t.tier + 1) as 2 | 3, spec: null });
    p.append(statGrid(st, nextStats));
    const up = document.createElement("button");
    up.type = "button";
    up.className = "btn";
    up.id = "btn-upgrade";
    up.dataset.cost = String(cost);
    up.textContent = `Upgrade → T${t.tier + 1} · ${cost}`;
    up.disabled = g.marks < cost;
    up.onclick = () => {
      if (doAct({ t: "upgrade", id: t.id })) {
        sfx.playUpgrade();
        haptic.upgrade();
        renderer?.built_(t.id, t.col, t.row, true);
        renderPanel(true);
      }
    };
    row.append(up);
  } else if (t.tier === 3) {
    // The choice comes first, right under the name, so a phone's short panel shows it without scrolling.
    p.classList.add("choosing");
    const ownStats = statGrid(st);
    const choices = document.createElement("div");
    choices.className = "spec-row";
    const open = specsUnlocked(g.level);
    ([0, 1] as const).forEach((i) => {
      const sp = SPECIALISATIONS[t.kind][i];
      const cost = specCost(t, i)!;
      const b = document.createElement("button");
      b.type = "button";
      b.className = `spec spec-${i}`;
      b.dataset.cost = String(cost);
      b.dataset.locked = open ? "0" : "1";
      b.disabled = !open || g.marks < cost;
      const top = document.createElement("span");
      top.className = "spec-top";
      top.append(img(towerIcon(t.kind, 4, i), "spec-icon"));
      const n = document.createElement("strong");
      n.textContent = sp.name;
      const c = document.createElement("span");
      c.className = "build-cost";
      c.textContent = String(cost);
      top.append(n, c);
      const d = document.createElement("small");
      d.textContent = sp.blurb;
      b.append(top, d, statGrid(st, previewStats(t, { tier: 4, spec: i })));
      b.setAttribute("aria-label", `${sp.name}, ${cost} Marks. ${sp.blurb}`);
      b.onclick = () => {
        if (doAct({ t: "upgrade", id: t.id, spec: i })) {
          haptic.upgrade();
          renderer?.built_(t.id, t.col, t.row, true);
          sfx.playUpgrade();
          renderPanel(true);
        }
      };
      choices.append(b);
    });
    p.append(choices);
    // Right under the choice, above the fold on a phone held upright.
    if (badges) p.append(badges);
    if (!open) p.append(line(`Specialisations open at level ${SPEC_FIRST_LEVEL}.`, "hint"));
    p.append(ownStats);
  } else p.append(statGrid(st));
  if (!t.mega && t.tier >= 3) mergeSection(p, g, t);
  const sl = document.createElement("button");
  sl.type = "button";
  sl.className = "btn btn-quiet";
  sl.id = "btn-sell";
  sl.textContent = `Sell +${sellValue(t, g)}`;
  sl.onclick = () => {
    if (doAct({ t: "sell", id: t.id })) sfx.playSell();
    deselect();
  };
  row.append(sl);
  p.append(row);
  if (badges && t.tier === 3 && !badges.isConnected) p.append(badges);
}

const PATH_COLOURS = ["#d4543c", "#3f7fd0", "#4f9a3e"];

/** A path tower's name as it stands: its tier 3's name once it has one. */
function towerName(t: Tower): string {
  if (t.path && hasPaths(t.kind)) {
    const top = topPath(t.path);
    if (t.crown !== undefined) return PATHS[t.kind].paths[t.crown].crown?.name ?? PATHS[t.kind].paths[t.crown].tiers[2].name;
    if (top !== null) return PATHS[t.kind].paths[top].tiers[2].name;
  }
  if (t.tier === 4 && t.spec != null) return SPECIALISATIONS[t.kind][t.spec].name;
  return TOWERS[t.kind].name;
}

/**
 * The tower sheet on fleet levels (Hedgerow 2 M4): a header (name, build, Knockouts, targeting), then three path
 * columns. Each shows its tiers, bought ones filled, and its next tier as a button with the price, a fill bar,
 * an "affordable" glow and "in about N rounds". On a phone the panel becomes a bottom sheet over the field.
 */
function pathCard(p: HTMLElement, g: Game, t: Tower): void {
  p.classList.add("panel-tower", "panel-paths");
  // A landscape phone docks the sheet to the side away from the tower, so the tower being grown stays in view
  // (styles.css; portrait keeps the bottom sheet, under the field's top half).
  const at = renderer?.cellCenter(t.col, t.row);
  p.classList.toggle("dock-left", !!at && at.x > window.innerWidth / 2);
  const st = towerStats(t);
  const path: Path = t.path ?? legacyPath(t.tier, t.spec);
  const head = document.createElement("div");
  head.className = "tower-head";
  head.append(img(towerIcon(t.kind, t.tier, t.spec ?? null, t.path), "tower-icon"));
  const titles = document.createElement("div");
  titles.className = "tower-titles";
  const name = towerName(t);
  const title = line(name, "panel-title");
  const chip = document.createElement("span");
  chip.className = "build-chip";
  chip.textContent = buildName(path);
  chip.title = `Build ${buildName(path)}: tiers bought along each path`;
  title.setAttribute("aria-label", `${name}, build ${buildName(path)}`);
  title.append(" ", chip);
  titles.append(title);
  if (st.damage > 0 || st.thorns > 0 || st.gustEvery > 0 || st.piles) {
    const ko = document.createElement("p");
    ko.className = "ko-line";
    ko.dataset.tower = String(t.id);
    ko.innerHTML = `<strong class="ko-n"></strong> <span>Knockouts</span> <span class="ko-m"></span>`;
    titles.append(ko);
  }
  if (st.damage > 0 || st.gustEvery > 0) {
    const hits = document.createElement("p");
    hits.className = "hits-line";
    hits.dataset.tower = String(t.id);
    titles.append(hits);
  }
  if (st.damage > 0) {
    const tb = document.createElement("button");
    tb.type = "button";
    tb.className = "target-btn";
    const mode = t.target ?? "first";
    tb.textContent = `Target: ${TARGET_LABEL[mode]}`;
    tb.setAttribute("aria-label", `Target ${TARGET_LABEL[mode]}. Change target`);
    tb.onclick = () => {
      const next = TARGET_MODES[(TARGET_MODES.indexOf(mode) + 1) % TARGET_MODES.length]!;
      doAct({ t: "target", id: t.id, mode: next });
      renderPanel(true);
    };
    titles.append(tb);
  }
  // Sell sits in the head beside Target (AAA UI M3 review): always in view, never below the fold of the
  // packets and Details, and away from the close button.
  const sl = document.createElement("button");
  sl.type = "button";
  sl.className = "sell-btn";
  sl.id = "btn-sell";
  sl.textContent = `Sell +${sellValue(t, g)}`;
  sl.onclick = () => {
    if (doAct({ t: "sell", id: t.id })) sfx.playSell();
    deselect();
  };
  titles.append(sl);
  head.append(titles);
  // On a phone the sheet covers the bottom of the field: a clear way to put it away.
  const close = document.createElement("button");
  close.type = "button";
  close.className = "sheet-close";
  close.setAttribute("aria-label", "Close the tower sheet");
  close.textContent = "×";
  close.onclick = () => deselect();
  head.append(close);
  p.append(head);
  syncKnockouts();

  const grid = statGrid(st);
  const sheet = document.createElement("div");
  sheet.className = "path-sheet";
  sheet.setAttribute("role", "group");
  sheet.setAttribute("aria-label", "Upgrade paths");
  if (t.path && hasPaths(t.kind)) {
    const kind = t.kind;
    for (const i of [0, 1, 2] as const) sheet.append(pathColumn(g, t, kind, i, path, () => grid));
  } else sheet.append(...legacyColumns(g, t));
  p.append(sheet);
  const badges = badgeRow(t.kind, t.tier, t.spec ?? null, t.path);
  p.append(badges);
  // Last time's build for this tower, as a reminder of a plan that worked.
  const last = t.path && hasPaths(t.kind) ? data.builds?.[t.kind] : undefined;
  if (last && buildName(last) !== buildName(path)) p.append(line(`Last time: ${buildName(last)}`, "hint last-build"));
  // The numbers fold away under "Details" on a phone, so the three packets come first; the side panel shows them.
  const details = document.createElement("details");
  details.className = "stat-details";
  details.open = statsOpen ?? !phoneSheet();
  const summary = document.createElement("summary");
  summary.textContent = "Details";
  details.append(summary, grid);
  details.addEventListener("toggle", () => (statsOpen = details.open));
  p.append(details);
  refreshPaths();
}

/** Whether the tower sheet is a phone's bottom or side sheet (styles: max-width 899.98px or max-height 520px). */
function phoneSheet(): boolean {
  return matchMedia("(max-width: 899.98px), (max-height: 520px)").matches;
}
/** The "Details" fold's last state this visit (null: open on a desktop, shut on a phone). */
let statsOpen: boolean | null = null;

/**
 * The upgrade-bought beat (AAA UI M3): the button squashes, the new pip fills with an ink-splat ring in the
 * path's colour, the packet's header flashes, the build code ticks, and a tier 3's new name flips in. The sound
 * and haptic already fired with the purchase. Reduced motion keeps only the end state.
 */
function celebrate(path: number, tier: number, renamed: boolean): void {
  const col = ui.panel.querySelector<HTMLElement>(`.path-col[data-path="${path}"]`);
  if (!col) return;
  col.classList.add("just-bought", "flash");
  ui.panel.querySelector(".build-chip")?.classList.add("ticked");
  if (renamed) ui.panel.querySelector(".panel-title")?.classList.add("renamed");
  const pip = col.querySelectorAll<HTMLElement>(".path-pips i")[tier];
  if (!pip || reducedMotion()) return;
  pip.classList.add("fresh");
  const a = pip.getBoundingClientRect();
  const b = col.getBoundingClientRect();
  const host = document.createElement("span");
  host.className = "path-burst";
  host.style.setProperty("left", `${a.left - b.left + a.width / 2 - 6}px`);
  host.style.setProperty("top", `${a.top - b.top + a.height / 2 - 6}px`);
  col.append(host);
  burst(host, { color: "var(--c)", n: 8, ring: true, dist: 26 });
  setTimeout(() => host.remove(), 1300);
}

/** One path's column: its name, its three tiers (bought ones filled) and the button for the next. */
function pathColumn(g: Game, t: Tower, kind: PathKind, i: PathIndex, path: Path, grid: () => HTMLElement): HTMLElement {
  const def = PATHS[kind].paths[i];
  const col = document.createElement("section");
  col.className = "path-col";
  col.dataset.path = String(i);
  col.style.setProperty("--path", PATH_COLOURS[i]!);
  const done = path[i];
  const block = pathBlock(path, i, g.level.id) ?? (done === 2 ? xpBlock(g, kind, 3) : null);
  if (done > 0) col.classList.add("taken");
  if (block && done < PATH_TIERS) col.classList.add("shut");
  const h = document.createElement("h4");
  h.className = "path-name";
  h.innerHTML = `<span class="path-long"></span><span class="path-short"></span>`;
  h.querySelector(".path-long")!.textContent = def.name;
  h.querySelector(".path-short")!.textContent = def.short;
  // The ladder at a glance, on the packet's header: one pip a tier (tier 3 a diamond), then the Crown.
  const pips = document.createElement("span");
  pips.className = "path-pips";
  pips.setAttribute("aria-hidden", "true");
  def.tiers.forEach((_, k) => {
    const pip = document.createElement("i");
    if (k < done) pip.className = "on";
    if (k === 2) pip.classList.add("t3");
    pips.append(pip);
  });
  if (def.crown) {
    const pip = document.createElement("i");
    pip.className = t.crown === i ? "t4 on" : "t4";
    pips.append(pip);
  }
  h.append(pips);
  col.append(h);
  const steps = document.createElement("ol");
  steps.className = "path-steps";
  def.tiers.forEach((tier, k) => {
    const li = document.createElement("li");
    li.className = k < done ? "bought" : k === done ? "next" : "later";
    if (k === 2) li.classList.add("t3");
    li.textContent = tier.name;
    li.title = `${tier.name}: ${tier.blurb}`;
    steps.append(li);
  });
  if (def.crown) {
    const li = document.createElement("li");
    li.className = t.crown === i ? "bought t4" : done >= PATH_TIERS ? "next t4" : "later t4";
    li.textContent = def.crown.name;
    li.title = `${def.crown.name} (Crown): ${def.crown.blurb}`;
    steps.append(li);
  }
  col.append(steps);
  if (done >= PATH_TIERS) {
    const crown = def.crown;
    if (!crown || t.crown === i) {
      col.append(line(t.crown === i ? `Crowned: ${crown!.name}.` : "Complete. Its Crown comes later.", "path-done"));
      const ab = t.crown === i ? crown?.ability : undefined;
      if (ab) {
        const ub = document.createElement("button");
        ub.type = "button";
        ub.className = "path-buy crown-use";
        ub.dataset.tower = String(t.id);
        ub.innerHTML = `<span class="path-tier">Ability</span><strong class="path-next"></strong><span class="path-adds"></span><span class="path-foot"><span class="path-eta"></span></span>`;
        ub.querySelector(".path-next")!.textContent = ab.name;
        ub.querySelector(".path-adds")!.textContent = ab.blurb;
        ub.title = ab.blurb;
        ub.onclick = () => {
          if (doAct({ t: "crownUse", id: t.id })) {
            sfx.playBoss();
            haptic.boss();
            banner(ab.name, `${crown!.name}`, false, "small");
            refreshPaths();
          } else toast(`${ab.name} isn't ready.`);
        };
        col.append(ub);
        refreshPaths();
      }
      return col;
    }
    const cblock = crownBlock(g, t, i);
    const cb = document.createElement("button");
    cb.type = "button";
    cb.className = "path-buy t4";
    cb.dataset.path = String(i);
    cb.dataset.cost = String(crown.cost);
    cb.dataset.locked = cblock ? "1" : "0";
    cb.disabled = !!cblock || g.marks < crown.cost;
    cb.innerHTML = `<span class="path-tier"></span><strong class="path-next"></strong><span class="path-adds"></span><span class="path-foot"><span class="build-cost"></span><span class="path-eta"></span></span>`;
    cb.querySelector(".path-tier")!.textContent = "Crown";
    cb.querySelector(".path-next")!.textContent = crown.name;
    cb.querySelector(".path-adds")!.textContent = crown.adds;
    cb.querySelector(".build-cost")!.textContent = String(crown.cost);
    cb.querySelector(".path-eta")!.textContent = cblock ?? "";
    cb.setAttribute("aria-label", `${def.name} Crown: ${crown.name}, ${crown.cost} Marks. ${crown.blurb}${cblock ? ` ${cblock}` : ""}`);
    cb.title = crown.blurb;
    cb.onclick = () => {
      if (doAct({ t: "upgrade", id: t.id, path: i })) {
        sfx.playUpgrade();
        haptic.upgrade();
        renderer?.built_(t.id, t.col, t.row, true);
        renderPanel(true);
      }
    };
    col.append(cb);
    return col;
  }
  const tier = def.tiers[done]!;
  const cost = pathUpgradeCost(g, t, i) ?? tier.cost;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "path-buy";
  b.dataset.path = String(i);
  b.dataset.cost = String(cost);
  b.dataset.locked = block ? "1" : "0";
  b.disabled = !!block || g.marks < cost;
  if (done === 2) b.classList.add("t3");
  b.innerHTML = `<span class="path-tier"></span><strong class="path-next"></strong><span class="path-adds"></span><span class="path-foot"><span class="build-cost"></span><span class="path-eta"></span></span><span class="path-bar" aria-hidden="true"></span>`;
  b.querySelector(".path-tier")!.textContent = `Tier ${done + 1}`;
  b.querySelector(".path-next")!.textContent = tier.name;
  b.querySelector(".path-adds")!.textContent = tier.adds;
  b.querySelector(".build-cost")!.textContent = String(cost);
  b.querySelector(".path-eta")!.textContent = block ?? "";
  b.setAttribute("aria-label", `${def.name} tier ${done + 1}: ${tier.name}, ${cost} Marks. ${tier.blurb}${block ? ` ${block}` : ""}`);
  b.title = tier.blurb;
  // Hover or focus: the stat grid shows what it would change.
  const next = previewPath(t, i);
  let shown: HTMLElement | null = null;
  const show = () => {
    if (!next || shown) return;
    const base = grid();
    shown = statGrid(towerStats(t), next);
    shown.classList.add("stats-preview");
    base.hidden = true;
    base.after(shown);
  };
  const hide = () => {
    shown?.remove();
    shown = null;
    grid().hidden = false;
  };
  b.addEventListener("pointerenter", show);
  b.addEventListener("pointerleave", hide);
  b.addEventListener("focus", show);
  b.addEventListener("blur", hide);
  b.onclick = () => {
    if (doAct({ t: "upgrade", id: t.id, path: i })) {
      sfx.playUpgrade();
      haptic.upgrade();
      renderer?.built_(t.id, t.col, t.row, true);
      // A tier 3 is a new tower: say its name.
      if (done === 2) banner(tier.name, `${TOWERS[t.kind].name}, ${def.name} tier 3`, false, "small");
      renderPanel(true);
      celebrate(i, done, done === 2);
    }
  };
  col.append(b);
  return col;
}

/**
 * The legacy adapter (M4): a tower without paths yet shows its tiers as path A (tier 2, tier 3, then a choice
 * of its two specialisations), beside two quiet columns saying its other paths come later.
 */
function legacyColumns(g: Game, t: Tower): HTMLElement[] {
  const col = document.createElement("section");
  col.className = "path-col taken legacy";
  col.dataset.path = "0";
  col.style.setProperty("--path", PATH_COLOURS[0]!);
  const h = document.createElement("h4");
  h.className = "path-name";
  h.textContent = "Grow";
  col.append(h);
  const steps = document.createElement("ol");
  steps.className = "path-steps";
  const names = ["Tier 2", "Tier 3", t.tier === 4 && t.spec != null ? SPECIALISATIONS[t.kind][t.spec].name : "Specialise"];
  names.forEach((n, k) => {
    const li = document.createElement("li");
    li.className = k < t.tier - 1 ? "bought" : k === t.tier - 1 ? "next" : "later";
    li.textContent = n;
    steps.append(li);
  });
  col.append(steps);
  const buy = (label: string, adds: string, cost: number, locked: string | null, act: () => void, cls = "") => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `path-buy ${cls}`.trim();
    b.dataset.path = "0";
    b.dataset.cost = String(cost);
    b.dataset.locked = locked ? "1" : "0";
    b.disabled = !!locked || g.marks < cost;
    b.innerHTML = `<strong class="path-next"></strong><span class="path-adds"></span><span class="path-foot"><span class="build-cost"></span><span class="path-eta"></span></span><span class="path-bar" aria-hidden="true"></span>`;
    b.querySelector(".path-next")!.textContent = label;
    b.querySelector(".path-adds")!.textContent = adds;
    b.querySelector(".build-cost")!.textContent = String(cost);
    b.querySelector(".path-eta")!.textContent = locked ?? "";
    b.setAttribute("aria-label", `${label}, ${cost} Marks. ${adds}${locked ? ` ${locked}` : ""}`);
    b.onclick = act;
    col.append(b);
  };
  const grown = () => {
    sfx.playUpgrade();
    haptic.upgrade();
    renderer?.built_(t.id, t.col, t.row, true);
    renderPanel(true);
  };
  if (t.tier < 3) buy(`Tier ${t.tier + 1}`, "Bigger numbers all round.", upgradeCost(t)!, null, () => doAct({ t: "upgrade", id: t.id }) && grown());
  else if (t.tier === 3) {
    const open = specsUnlocked(g.level);
    ([0, 1] as const).forEach((i) => {
      const sp = SPECIALISATIONS[t.kind][i];
      buy(sp.name, sp.blurb, specCost(t, i)!, open ? null : `Opens at level ${SPEC_FIRST_LEVEL}.`, () => doAct({ t: "upgrade", id: t.id, spec: i }) && grown(), `spec spec-${i}`);
    });
  } else col.append(line("Complete.", "path-done"));
  const later = (k: number) => {
    const c = document.createElement("section");
    c.className = "path-col shut legacy-later";
    c.dataset.path = String(k);
    c.append(line("Two more paths for this tower arrive in a later update.", "hint"));
    return c;
  };
  return [col, later(1), later(2)];
}

/** Megastructures: merge buttons for grown neighbours, or a hint about what this tower could become. */
function mergeSection(p: HTMLElement, g: Game, t: Tower): void {
  const heirloom = heirloomsUnlocked(g.level);
  if (!megasUnlocked(g.level) && !heirloom) return;
  const opts = mergeOptions(g, t.id);
  const box = document.createElement("div");
  box.className = "merge-row";
  for (const o of opts) {
    const m = MEGAS[o.mega];
    const partner = g.towers.find((x) => x.id === o.partner)!;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn merge-btn";
    b.dataset.cost = String(o.cost);
    b.disabled = g.marks < o.cost;
    const top = document.createElement("strong");
    top.textContent = `${heirloom ? "Forge" : "Merge with"} the ${TOWERS[partner.kind].name} → ${m.name} · ${o.cost}`;
    const d = document.createElement("small");
    d.textContent = m.blurb;
    b.append(top, d, statGrid(st0(t), previewStats(t, { tier: 4, mega: o.mega })));
    b.onclick = () => {
      if (doAct({ t: "merge", id: t.id, partner: o.partner })) {
        renderer?.built_(t.id, t.col, t.row, true);
        renderPanel(true);
      }
    };
    box.append(b);
  }
  if (!opts.length) {
    const partners = (Object.keys(TOWERS) as Array<Tower["kind"]>).filter((k) => megaFor(t.kind, k) && g.level.towers.includes(k));
    if (!partners.length) return;
    box.append(
      line(
        heirloom
          ? `Heirloom: crown a ${partners.map((k) => `${TOWERS[k].name} (→ ${MEGAS[megaFor(t.kind, k)!].name})`).join(" or a ")} right beside this Crowned tower, then forge them (${HEIRLOOM_FEE} Marks, one a field).`
          : `Megastructure: grow a ${partners.map((k) => `${TOWERS[k].name} (→ ${MEGAS[megaFor(t.kind, k)!].name})`).join(" or a ")} to tier 3 right beside this one, then merge them.`,
        "hint",
      ),
    );
  }
  p.append(box);
}

const st0 = (t: Tower) => towerStats(t);

function act(fn: () => { ok: boolean; reason?: string }): boolean {
  const r = fn();
  if (!r.ok && r.reason) {
    say(r.reason);
    toast(r.reason);
  }
  updateHud();
  return r.ok;
}

let toastTimer = 0;
function toast(text: string): void {
  ui.toast.textContent = text;
  ui.toast.className = "banner small show";
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (ui.toast.className = "banner small"), 2200);
}

function deselect(): void {
  selected = null;
  if (renderer) {
    renderer.selected = null;
    renderer.heroSelected = false;
  }
  renderPanel(true);
  syncControls();
}

function select(col: number, row: number): void {
  if (!game || !renderer) return;
  selected = { col, row };
  renderer.selected = selected;
  renderer.heroSelected = false;
  renderer.cursor = { col, row };
  renderPanel(true);
  syncControls();
}

/**
 * Cath holds a post (Hedgerow 2 section 6). Between rounds, tapping her picks her up: the next tap on the
 * field is her new post. During a round, tapping her shows how she's doing.
 */
function heroStatus(): void {
  if (!game || !renderer) return;
  const h = game.hero;
  // Plan item 897: a tap on her always rings out her reach.
  (renderer as { showReach?: () => void }).showReach?.();
  if (!player && h.down <= 0 && betweenRounds(game) && game.phase !== "won" && game.phase !== "lost") {
    posting = !posting;
    renderer.heroSelected = posting;
    renderer.postPreview = null;
    if (posting) {
      selected = null;
      renderer.selected = null;
      renderPanel(true);
    }
    toast(posting ? "Tap where Cath should stand. She holds that post through the next wave." : "Cath stays put.");
    syncControls();
    return;
  }
  toast(
    h.down > 0
      ? `Cath is catching her breath: back in ${Math.ceil(h.down)}s.`
      : `Cath: ${Math.round(h.hp)}/${h.maxHp} health, ${h.kills} knockouts. She holds her post; move her between waves.`,
  );
}

function placeHero(x: number, y: number): void {
  if (!game || !renderer) return;
  posting = false;
  renderer.heroSelected = false;
  if (doAct({ t: "hero", x, y })) {
    sfx.playSwing();
    toast("Cath takes her new post.");
  }
  syncControls();
}

const ABILITY_NAME: Record<Ability, string> = { pie: "The pie", neighbours: "Neighbours", rally: "Rally" };

/** A cast by hand: three of them earn the ability its Auto toggle. */
function noteCast(a: Ability): void {
  const n = recordCast(data, a);
  save(data);
  if (n === AUTO_AFTER_CASTS)
    toast(`${ABILITY_NAME[a]} has earned Auto: press and hold it (or right-click) to let it cast itself.`);
}

function toggleAuto(a: Ability): void {
  if (!game || player) return;
  if (!autoEarned(data, a)) {
    const left = AUTO_AFTER_CASTS - (data.casts?.[a] ?? 0);
    toast(`Cast it by hand ${left} more time${left === 1 ? "" : "s"} to earn Auto.`);
    return;
  }
  const on = !game.auto[a];
  if (!doAct({ t: "auto", ability: a, on })) return;
  setAuto(data, a, on);
  save(data);
  toast(`${ABILITY_NAME[a]}: Auto ${on ? "on" : "off"}`);
  syncControls();
}

/** Why a leak happened, in today's traits, with the counter that answers it (Hedgerow 2 section 2). */
function leakCause(g: Game, k: EnemyKind, dropped = false, stacked = false): string {
  const e = ENEMIES[k];
  // Cath went down holding it: her post is out of the towers' reach, not short of damage near the farmhouse.
  if (dropped) return "Cath was knocked down holding them. Put towers in range of her post so they finish what she holds.";
  const have = (kind: TowerKind) => g.level.towers.includes(kind);
  const named = (kinds: TowerKind[]) => kinds.filter(have).map((x) => TOWERS[x].name);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);
  if (e.stealth) {
    const seen = g.towers.some((t) => t.kind === "mast" && towerActive(t));
    return have("mast")
      ? `${seen ? "It slipped past where your Masts could see." : "Nothing could see it."} A Radio Mast reveals stealth, and Cath spots it close to her post.`
      : "Nothing could see it. Cath spots stealth close to her post: put her where it will pass.";
  }
  if (e.flying) {
    const air = (g.level.towers as TowerKind[]).filter((x) => towerStats({ kind: x, tier: 1, spec: null }).air).map((x) => TOWERS[x].name);
    return `It flew over the hedges. Only towers that hit air touch it${air.length ? `: ${list(air)}` : ""}.`;
  }
  if (e.shield) {
    const splash = named(["beehive", "pond", "cannon"]);
    return `Bubble wrap soaked up the single shots. Splash bursts it${splash.length ? `: ${list(splash)}` : ""}, and so does a pie.`;
  }
  if (isBig(k)) return "A boss shrugs off a lot. Upgrade along the last stretch, and save a pie or an Injunction for it.";
  if (isHeavy(k)) {
    const movers = named(["silo", "cannon"]);
    return `Heavy plant ploughs on and hedges slow it only half as much.${movers.length ? ` ${list(movers)} move it.` : " Stack damage where it bunches up."}`;
  }
  if (e.armor) return have("silo") ? "Armour shrugged off the hits. Grain Silos ignore armour." : "Armour shrugged off the hits. Bigger hits get through it: upgrade.";
  if (stacked)
    return "Too many at once: the next wave was stacked on before this one was through. Stack only when the towers clear a wave with room to spare.";
  return "Not enough damage near the farmhouse. Build or upgrade along the last stretch of lane.";
}

function leakReport(g: Game, k: EnemyKind, dropped = false, lost = 0): void {
  const cause = leakCause(g, k, dropped, stackedWave > 0 && stackedWave === g.wave);
  // Fleet levels: the banner says what the leak cost (its Fleet Value), "Leaked: Same-Day van (5)".
  const name = isFleet(g.level) && lost > 0 ? `${ENEMIES[k].name} (${lost})` : ENEMIES[k].name;
  banner(`Leaked: ${name}`, cause, false, "leak");
  say(`Leaked: ${name}. ${cause}`);
  haptic.leakReport();
  if (!REDUCED) slowUntil = performance.now() + 600;
}

function startAim(): void {
  if (!game || !renderer) return;
  if (aiming) {
    // Second press: throw at the front of the queue.
    fire();
    return;
  }
  aiming = true;
  renderer.selected = null;
  selected = null;
  renderer.heroSelected = false;
  renderPanel(true);
  syncControls();
}

function fire(x?: number, y?: number): void {
  if (!game || !renderer) return;
  aiming = false;
  renderer.aim = null;
  if (doAct({ t: "pie", x, y })) {
    sfx.playPie();
    noteCast("pie");
  }
  renderPanel(true);
  syncControls();
}

// ---- banners and enemy introductions ----

/** Plan item 681: Cath's level-up as a moment on her, not a banner over the lane: a small 'Lv N' badge rises from her
 *  head and flies to the Cath button (the phone's action bar or the desktop panel's), which bumps as it lands. Under
 *  reduced motion it fades in on the button instead. */
/** Plan item 705: the game whose level-up already carried 'stronger, tougher' (she levels every few seconds in a busy
 *  fight, and the full badge's hover over her head stood over a tower or the queue in every shot of one). */
let levelTaught: Game | null = null;
function levelBadge(g: Game | null, level: number): void {
  // Plan item 689: fly to the Cath control the player can see (the in-game Cath key, the phone's dock bust, else the
  // menu's button); #btn-cath is hidden in a level, and its empty box sent the badge to the top-left over the HUD.
  // Plan item 698: the phone's rack chip keeps its box while hidden under her docked line, so visibility counts too
  const shown = (el: HTMLElement | null): el is HTMLElement =>
    !!el && el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== "hidden";
  const btn = [document.getElementById("btn-hero"), document.querySelector<HTMLElement>(".cath-dock-bust"), document.getElementById("btn-cath")].find(shown);
  if (!btn) return;
  const to = btn.getBoundingClientRect();
  const stage = ui.stage.getBoundingClientRect();
  const her = g && renderer ? cathBox(g, stage) : null;
  const from = her ? { x: stage.left + her.x + her.w / 2, y: stage.top + her.y } : { x: to.left + to.width / 2, y: to.top - 40 };
  const badge = document.createElement("div");
  badge.className = "lvl-badge";
  badge.setAttribute("aria-hidden", "true");
  const b = document.createElement("b");
  b.textContent = `Lv ${level}`;
  // Plan item 705: the first level-up in a level says what it means and hovers over her; the later ones are the number
  // alone, flying straight to her button in about half the time
  const brief = !!g && levelTaught === g;
  if (g) levelTaught = g;
  badge.append(b);
  if (brief) badge.classList.add("is-brief");
  else {
    const sub = document.createElement("span");
    sub.textContent = "stronger, tougher";
    badge.append(sub);
  }
  document.body.append(badge);
  // Plan item 682: kept whole on screen (at P Cath stood by the right edge and the badge rose half off it)
  const half = badge.offsetWidth / 2 + 8;
  // Plan item 689: its rise (34 px) never reaches under the top HUD: when she stands near the top it starts beside
  // her, on the side toward the screen's middle, instead of over her head
  const hud = document.querySelector(".hud")?.getBoundingClientRect();
  const minY = Math.max(hud && hud.height > 0 ? hud.bottom : 0, stage.top) + 8 + 34 + badge.offsetHeight / 2;
  if (from.y < minY) {
    from.y = minY;
    if (her) from.x = stage.left + her.x + her.w / 2 + (from.x > window.innerWidth / 2 ? -1 : 1) * (her.w / 2 + half);
  }
  from.x = Math.max(half, Math.min(window.innerWidth - half, from.x));
  badge.style.setProperty("left", `${Math.round(from.x)}px`);
  badge.style.setProperty("top", `${Math.round(from.y)}px`);
  const dx = to.left + to.width / 2 - from.x;
  const dy = to.top + to.height / 2 - from.y;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const run = brief
    ? badge.animate(
        [
          { opacity: 0, transform: "translate(-50%, -50%) scale(0.6)" },
          { opacity: 1, offset: 0.2, transform: "translate(-50%, calc(-50% - 10px)) scale(1)" },
          { opacity: 0.9, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.5)` },
        ],
        { duration: still ? 1 : 520, easing: "cubic-bezier(0.45, 0, 0.3, 1)" },
      )
    : still
    ? badge.animate([{ opacity: 0, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }, { opacity: 1, offset: 0.3, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }, { opacity: 0, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))` }], { duration: 900 })
    : badge.animate(
        [
          { opacity: 0, transform: "translate(-50%, -50%) scale(0.4)" },
          { opacity: 1, offset: 0.25, transform: "translate(-50%, calc(-50% - 34px)) scale(1.12)" },
          { opacity: 1, offset: 0.4, transform: "translate(-50%, calc(-50% - 30px)) scale(1)" },
          { opacity: 0.9, transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.45)` },
        ],
        { duration: 900, easing: "cubic-bezier(0.45, 0, 0.3, 1)" },
      );
  run.onfinish = () => {
    badge.remove();
    btn.classList.remove("lvl-bump");
    void btn.offsetWidth;
    btn.classList.add("lvl-bump");
    window.setTimeout(() => btn.classList.remove("lvl-bump"), 2000);
  };
}

/**
 * Plan item 952: while a boss is on the field its health is Hollowell's share price, a ticker over the field ('HOLLOWELL
 * HEAVY · THE MEGA-DOZER   HWL 62.4 ▼'), in both renderers (it replaces the 2D canvas's bar and the 3D bar). Each
 * time it falls through 66 and 33 the boss is in a new phase: the ticker marks it (`data-phase`).
 */
let bossTickerEl: HTMLElement | null = null;
const bossPhases = new Map<number, number>();
function syncBossTicker(g: Game): void {
  const boss = g.phase === "wave" ? g.enemies.filter((e) => isBig(e.kind)).sort((a, b) => b.dist - a.dist)[0] : undefined;
  if (!boss) {
    // (held a beat after the boss falls: 'trading suspended', bossDefeat)
    if (bossTickerEl && !bossTickerEl.hasAttribute("data-suspended")) bossTickerEl.hidden = true;
    if (g.phase !== "wave") bossPhases.clear();
    return;
  }
  if (!bossTickerEl) {
    bossTickerEl = document.createElement("div");
    bossTickerEl.className = "boss-ticker";
    bossTickerEl.setAttribute("role", "status");
    bossTickerEl.innerHTML = `<span class="bt-name"></span><span class="bt-price"><b></b><i aria-hidden="true">\u25BC</i></span><span class="bt-track"><span class="bt-fill"></span></span>`;
    ui.stage.append(bossTickerEl);
  }
  const max = maxHpOf(boss);
  const price = sharePrice(boss.hp, max);
  const phase = bossPhase(boss.hp, max);
  const c = bossCard(boss.kind, ENEMIES[boss.kind].name);
  const name = `${c.kicker} \u00b7 ${c.name}`;
  const el = bossTickerEl;
  el.hidden = false;
  // (on a phone's 3D field the 'Closer' pill stands at the top right: the ticker stops short of it)
  const fit = !ui.fieldFit.hidden ? ui.fieldFit.getBoundingClientRect() : null;
  const sb = ui.stage.getBoundingClientRect();
  const avoid = fit && fit.width && fit.top < sb.top + 120 ? Math.round(sb.right - fit.left + 8) : 0;
  if (el.dataset.avoid !== String(avoid)) {
    el.dataset.avoid = String(avoid);
    el.style.setProperty("--bt-avoid", `${avoid}px`);
  }
  const nm = el.querySelector<HTMLElement>(".bt-name")!;
  if (nm.textContent !== name) nm.textContent = name;
  const p = el.querySelector<HTMLElement>(".bt-price b")!;
  const txt = `HWL ${price.toFixed(1)}`;
  if (p.textContent !== txt) p.textContent = txt;
  el.style.setProperty("--f", (price / 100).toFixed(3));
  el.dataset.price = price.toFixed(1);
  const id = (boss as { id?: number }).id ?? -1;
  const was = bossPhases.get(id) ?? 0;
  // (Cath's line and the field's ring come from the engine's bossPhase event, lane A's half of item 952)
  if (phase > was) {
    bossPhases.set(id, phase);
    el.dataset.phase = String(phase);
  } else if (!bossPhases.has(id)) {
    bossPhases.set(id, phase);
    el.dataset.phase = String(phase);
  }
}

/**
 * Plan item 952: the boss's defeat on the ticker: the price drops to 0.0 and 'Trading suspended' holds for 1.8 s, and a
 * handful of seed packets burst from it and fly to the purse (the village's motion: an arc with a little overshoot).
 * Reduced motion: the ticker's word alone.
 */
function bossDefeat(): void {
  const el = bossTickerEl;
  if (!el) return;
  el.hidden = false;
  el.setAttribute("data-suspended", "");
  el.style.setProperty("--f", "0");
  el.dataset.price = "0.0";
  el.querySelector<HTMLElement>(".bt-price b")!.textContent = "HWL 0.0";
  const nm = el.querySelector<HTMLElement>(".bt-name")!;
  nm.textContent = "Trading suspended";
  window.setTimeout(() => {
    el.removeAttribute("data-suspended");
    el.hidden = true;
  }, 1800);
  if (REDUCED) return;
  const from = el.getBoundingClientRect();
  const to = ui.hudMarks.getBoundingClientRect();
  const hues = ["#c2513a", "#3f7fa3", "#b8902e", "#5b8a3a", "#7b58a8"];
  for (let i = 0; i < 10; i++) {
    const p = document.createElement("i");
    p.className = "seed-packet";
    p.setAttribute("aria-hidden", "true");
    p.style.setProperty("--c", hues[i % hues.length]!);
    const x0 = from.left + from.width * (0.2 + 0.6 * (i / 9));
    const y0 = from.bottom;
    p.style.setProperty("--x", `${x0}px`);
    p.style.setProperty("--y", `${y0}px`);
    document.body.append(p);
    const dx = to.left + to.width / 2 - x0;
    const dy = to.top + to.height / 2 - y0;
    const lift = 40 + (i % 3) * 18;
    const a = p.animate(
      [
        { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
        { transform: `translate(${dx * 0.4}px, ${-lift}px) rotate(${(i % 2 ? 1 : -1) * 160}deg) scale(1.1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) rotate(${(i % 2 ? 1 : -1) * 320}deg) scale(0.5)`, opacity: 0.2 },
      ],
      { duration: 900 + i * 40, delay: i * 45, easing: "cubic-bezier(0.3, 0.9, 0.4, 1.1)", fill: "forwards" },
    );
    a.onfinish = () => p.remove();
  }
}

/**
 * Plan item 952: a boss arrives as Hollowell's product launch: the boss billboard carries its kicker ('Hollowell
 * Heavy'), its name and one line of PR, dropping in straight (corporate motion, no spring), and the stage carries
 * `data-boss-intro` for 1.6 s (0.4 s at x3 and up) while the depot's shutter is up.
 */
let bossIntroTimer = 0;
function bossIntro(kind: EnemyKind): void {
  const c = bossCard(kind, ENEMIES[kind].name);
  banner(c.name, c.pr, true, "boss-intro");
  const head = document.createElement("em");
  head.className = "call-head";
  head.textContent = c.kicker;
  ui.banner.prepend(head);
  ui.stage.dataset.bossIntro = kind;
  clearTimeout(bossIntroTimer);
  bossIntroTimer = window.setTimeout(() => delete ui.stage.dataset.bossIntro, speed >= 3 ? 400 : 1600);
}

/**
 * Plan item 942: a round is called as Hollowell's dispatch: its banner is the corporation's glossy card (a
 * 'HOLLOWELL · DISPATCH' band over the round's name, then the round's vehicles with their counts and tags) while
 * the depot's shutter rolls up (item 179). It marks the stage `data-round-call` for 1.35 s (0.3 s at x3 and up).
 */
let roundCallTimer = 0;
function roundCall(g: Game, wave: number): void {
  if (player) return;
  const convoy = gripConvoy(g, wave - 1);
  ui.banner.classList.add("call");
  const head = document.createElement("em");
  head.className = "call-head";
  head.textContent = "Hollowell · Dispatch";
  ui.banner.prepend(head);
  if (convoy) {
    convoy.className = "call-convoy";
    ui.banner.append(convoy);
  }
  ui.stage.dataset.roundCall = String(wave);
  clearTimeout(roundCallTimer);
  const quick = speed >= 3;
  roundCallTimer = window.setTimeout(() => {
    delete ui.stage.dataset.roundCall;
    if (ui.banner.classList.contains("call")) ui.banner.classList.remove("show");
    const next = afterCall;
    afterCall = null;
    if (next) window.setTimeout(() => banner(next[0], next[1], false, next[2]), 260);
  }, quick ? 300 : 1350);
}

let afterCall: [string, string, string] | null = null;
function banner(text: string, sub = "", boss = false, cls = ""): void {
  // Plan item 942: a toast or a twist's rule waits for a live round call to finish rather than wiping Hollowell's card
  // (l27's 'Tight budget' rule replaced it 160 ms in)
  if ((cls === "small" || cls === "rule") && !boss && ui.stage.dataset.roundCall) {
    afterCall = [text, sub, cls];
    return;
  }
  ui.banner.replaceChildren();
  const big = document.createElement("strong");
  big.textContent = text;
  ui.banner.append(big);
  if (sub) {
    const s = document.createElement("span");
    s.textContent = sub;
    ui.banner.append(s);
  }
  ui.banner.className = `banner show${boss ? " boss" : ""}${cls ? ` ${cls}` : ""}`;
  delete ui.stage.dataset.roundCall;
  if (cls === "round" || cls === "small") clearOfDepots(ui.banner, cls === "round" ? "down" : "up");
  else delete ui.banner.dataset.clear;
  clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => ui.banner.classList.remove("show"), boss ? 2600 : 1700);
}

/** Hollowell's depots on the field (2D DOM boards or the 3D ones' screen boxes), in `host`'s box. */
function depotBoxesIn(host: HTMLElement): Box[] {
  const hb = host.getBoundingClientRect();
  const depots: Box[] = [];
  for (const d of document.querySelectorAll<HTMLElement>(".depot")) {
    const r = d.getBoundingClientRect();
    if (!r.width) continue;
    // Plan item 795: with its board (a phone's stands over the roof at 18 px).
    const b = d.querySelector(".depot-board")?.getBoundingClientRect();
    const x0 = Math.min(r.left, b?.width ? b.left : r.left), y0 = Math.min(r.top, b?.width ? b.top : r.top);
    const x1 = Math.max(r.right, b?.width ? b.right : r.right), y1 = Math.max(r.bottom, b?.width ? b.bottom : r.bottom);
    depots.push({ x: x0 - hb.left, y: y0 - hb.top, w: x1 - x0, h: y1 - y0 });
  }
  if (renderer && is3D(renderer)) {
    const c = ui.canvas.getBoundingClientRect();
    for (const r of renderer.depotRects()) depots.push({ x: r.x + c.left - hb.left, y: r.y + c.top - hb.top, w: r.w, h: r.h });
  }
  return depots;
}

/**
 * Plan item 661: what lays itself over the field's edge keeps off Hollowell's depots, the vans' source: a round's
 * banner (at the field's top) slides down, a toast (at its foot) up, and Cath's tip bubble (bottom left) slides
 * along the foot first, then up. On level 34 'Round 17: The wall' sat over a phone's top depot and her tip over the
 * lower one at D. Measured from the layout box (the show transitions move it a few px).
 */
let bubbleClearAt = 0;
function clearOfDepots(el: HTMLElement, way: "down" | "up" | "along"): void {
  // (the shift is a data attribute and custom properties, read by components.css: no inline layout styles)
  delete el.dataset.clear;
  const host = el.offsetParent as HTMLElement | null;
  if (!host || el.hidden) return;
  const depots = depotBoxesIn(host);
  if (!depots.length) return;
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  // (a banner is centred with translate(-50%): its layout box starts half its width left of where it paints)
  const dx = el === ui.banner ? -w / 2 : 0;
  // (8 px clear: the pop-in overshoots its box by a few px)
  const meets = (x: number, y: number) => depots.some((d) => d.x < x + w + 8 && x - 8 < d.x + d.w && d.y < y + h + 8 && y - 8 < d.y + d.h);
  const x0 = el.offsetLeft + dx;
  const y0 = el.offsetTop;
  if (!meets(x0, y0)) return;
  const room = { w: host.clientWidth, h: host.clientHeight };
  if (way === "along")
    for (let x = x0 + 6; x + w <= room.w - 10; x += 6)
      if (!meets(x, y0)) {
        el.style.setProperty("--clear-w", `${w}px`);
        el.style.setProperty("--clear-x", `${x}px`);
        el.dataset.clear = "x";
        return;
      }
  for (let k = 1; k * 6 < room.h; k++) {
    const y = way === "down" ? y0 + k * 6 : y0 - k * 6;
    if (y < 0 || y + h > room.h) break;
    if (!meets(x0, y)) {
      el.style.setProperty("--clear-y", `${y}px`);
      el.dataset.clear = "y";
      return;
    }
  }
}

function describeEnemy(kind: EnemyKind): string {
  // Fleet rungs (Hedgerow 2): what it looks like, what it pops into and what a leak costs.
  const rung = game && isFleet(game.level) ? RUNGS[kind] : undefined;
  if (rung && !isBig(kind)) return `${rung.look} Worth ${fvOf(kind)} Mark${fvOf(kind) === 1 ? "" : "s"} popped; a leak costs ${fvOf(kind)} Goodwill.`;
  const e = ENEMIES[kind];
  const bits: string[] = [];
  // A Fleet boss is Heavy Plant by the Fleet's rules (no damage-type resistances): say those, not act 1's.
  if (isBig(kind) && game && isFleet(game.level)) return `A boss: Cath can't hold it and pies only stun it half as long. ${PROPERTIES.plant.lock} ${PROPERTIES.plant.key}`;
  if (isBig(kind)) bits.push("A boss: Cath can't hold it and pies only stun it half as long.");
  if (e.flying) bits.push("Flies over Cath. Scarecrows and Windmills bring it down fastest.");
  else if (isHeavy(kind))
    bits.push("Heavy plant: hedges and honey only half slow it, gusts can't shift it, and turnips and stings barely dent it. Grain Silos and Seed Cannons do.");
  if (e.armor) bits.push(`Armoured: shrugs off ${Math.round(e.armor * 100)}% of ordinary shots. Grain Silos go straight through.`);
  if (e.stealth) bits.push("Invisible until a Radio Mast has it in range.");
  if (e.charm) bits.push("Charms nearby towers into holding fire. A Clinic Tent cures it.");
  if (e.jam) bits.push("Buries nearby towers in paperwork: they fire at half speed.");
  if (e.heal) bits.push("Patches up anything beside it.");
  if (e.splits) bits.push(`Breaks into ${e.splits.count} × ${ENEMIES[e.splits.kind].name}.`);
  if (!bits.length) bits.push(e.speed >= 1.3 ? "Quick and flimsy." : "Slow, steady and very full of parcels.");
  if (e.speed >= 1.3 && bits.length) bits.push("Fast.");
  return bits.join(" ");
}

/**
 * Plan item 64: a new enemy arrives as a page of Cath's field guide. The round's first unmet vehicle rolls on,
 * the sim holds and the field dims, and the page shows its sketch, its traits and the level's towers that reach
 * it. Tap (or Enter, Space, Escape) to carry on. A replay never holds; the sandbox and automated browsers let the
 * page go by itself after a few seconds (`?intro=hold` keeps it, for the e2e), so screenshot scripts never stall.
 */
let introQueue: { g: Game; kinds: EnemyKind[]; at: number } | null = null;
/** The page is up and the sim is held for it. */
let introHold = false;
const INTRO_AUTO = !new URLSearchParams(location.search).has("intro") && (SANDBOX || navigator.webdriver);

function introduce(kinds: EnemyKind[], round?: number): void {
  const g = game;
  if (!g) return;
  const fresh = round ? newThisRound(g.level, round, data.seen) : kinds.filter((k) => !data.seen[k]);
  if (!fresh.length) return;
  for (const k of fresh) data.seen[k] = true;
  save(data);
  // A boss has its own banner; the rest wait for their vehicle to roll on.
  introQueue = { g, kinds: fresh, at: g.waveClock };
}

/** Called each stepped frame: open the queued page once its vehicle is a little way down the lane. */
function introWatch(g: Game): void {
  const q = introQueue;
  if (!q || q.g !== g || introHold || !ui.intro.hidden) return;
  // The round's ribbon says its piece first: the page never lands on it.
  if (g.phase !== "wave" || ui.banner.classList.contains("show")) return;
  const k = q.kinds[0]!;
  const on = g.enemies.some((e) => e.kind === k && e.dist >= 1.2);
  if (!on && g.waveClock - q.at < 7) return;
  q.kinds.shift();
  if (!q.kinds.length) introQueue = null;
  showIntroPage(g, k);
}

const TRAIT_PROP: Partial<Record<Trait, Property>> = { flies: "airborne", armour: "plated", stealth: "stealth", wrapped: "wrapped", sealed: "sealed", reefer: "reefer", heavy: "plant" };
const TRAIT_SVG: Partial<Record<Trait, string>> = {
  boss: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18 L5 7 L9.5 12 L12 5 L14.5 12 L19 7 L21 18 Z" fill="currentColor"/></svg>',
  fast: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 L5 14 H11 L10 21 L19 9 H13 Z" fill="currentColor"/></svg>',
  slow: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="7" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 9 V13 L15 15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M9 3 H15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  splits: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21 V12 M12 12 L5 5 M12 12 L19 5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 5 h4 M5 5 v4 M19 5 h-4 M19 5 v4" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
};

/** Plan item 662: the vehicle the page is about, ringed where it stands on the lane (the round holds under the page),
 *  so the page points at the field rather than standing in for it. The lead one of its kind; none yet, no ring. */
function ringNewcomer(g: Game, k: EnemyKind, el: HTMLElement): void {
  const e = g.enemies.filter((x) => x.kind === k).sort((a, b) => b.dist - a.dist)[0];
  const at = e && renderer ? enemyPoint(g.level, e) : null;
  const sc = at ? renderer!.cellCenter(at.x - 0.5, at.y - 0.5) : null;
  if (!sc) return;
  const box = el.getBoundingClientRect();
  const ring = document.createElement("span");
  ring.className = "intro-ring";
  ring.setAttribute("aria-hidden", "true");
  ring.style.setProperty("--rx", `${Math.round(sc.x - box.left)}px`);
  ring.style.setProperty("--ry", `${Math.round(sc.y - box.top)}px`);
  el.append(ring);
}

/** Plan item 672: on a desktop the field-guide page docks over the side panel (the tower rack and round book it pauses),
 *  not over the field's middle: the page is placed against the panel's own box, since the stage clips its children. */
function dockIntro(el: HTMLElement): void {
  const pr = ui.panel.getBoundingClientRect();
  const sr = ui.stage.getBoundingClientRect();
  const side = matchMedia("(min-width: 601px) and (min-height: 521px)").matches && pr.width >= 300 && pr.height >= 360 && pr.left >= sr.right - 4;
  el.classList.toggle("intro-side", side);
  if (!side) return;
  el.style.setProperty("--dock-x", `${Math.round(pr.left)}px`);
  el.style.setProperty("--dock-y", `${Math.round(pr.top)}px`);
  el.style.setProperty("--dock-w", `${Math.round(pr.width)}px`);
  el.style.setProperty("--dock-h", `${Math.round(pr.height)}px`);
}
addEventListener("resize", () => {
  if (!ui.intro.hidden && ui.intro.classList.contains("intro-page")) dockIntro(ui.intro);
});

function showIntroPage(g: Game, k: EnemyKind): void {
  const el = ui.intro;
  el.replaceChildren();
  el.className = "intro intro-page";
  el.dataset.kind = k;
  const sheet = document.createElement("div");
  sheet.className = "intro-sheet";
  const sketch = document.createElement("figure");
  sketch.className = "intro-sketch";
  sketch.append(img(enemyIcon(k), "intro-icon"));
  // Plan item 529: and its driver, a mugshot clipped to the sketch's corner: Hollowell's fleet has faces.
  const driver = document.createElement("span");
  driver.className = "intro-driver";
  driver.innerHTML = driverFace(k);
  sketch.append(driver);
  const body = document.createElement("div");
  body.className = "intro-body";
  const eb = document.createElement("p");
  eb.className = "eyebrow";
  eb.textContent = isBig(k) ? "Cath's field guide · Boss" : "Cath's field guide · New on the lane";
  const n = document.createElement("h2");
  n.id = "intro-name";
  n.textContent = ENEMIES[k].name;
  const traits = document.createElement("ul");
  traits.className = "intro-traits";
  for (const t of traitsOf(k)) {
    const li = document.createElement("li");
    const prop = TRAIT_PROP[t];
    if (prop) li.append(img(propIcon(prop), "intro-trait-icon"));
    else if (TRAIT_SVG[t]) li.insertAdjacentHTML("beforeend", TRAIT_SVG[t]!);
    li.append(TRAIT_TEXT[t]);
    traits.append(li);
  }
  // ...and the line its driver would put on the side of the van.
  const slogan = document.createElement("p");
  slogan.className = "intro-slogan";
  slogan.textContent = `\u201c${driverSlogan(k)}\u201d`;
  const d = document.createElement("p");
  d.className = "intro-desc";
  d.textContent = describeEnemy(k);
  const reachH = document.createElement("p");
  reachH.className = "intro-reach-h";
  reachH.textContent = "Your towers that reach it";
  const reach = document.createElement("ul");
  reach.className = "intro-reach";
  const counters = countersFor(k, g.level.towers);
  // plan item 656: the towers that reach it first, then the rest under a 'can't reach' label (struck through, mixed
  // in among the lit ones, they read as sold out)
  const kit = [...g.level.towers].sort((a, b) => Number(counters.includes(b)) - Number(counters.includes(a)));
  for (const t of kit) {
    const lit = counters.includes(t);
    if (!lit && counters.length && t === kit[counters.length]) {
      const sep = document.createElement("li");
      sep.className = "sep";
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "Can't reach it";
      reach.append(sep);
    }
    const li = document.createElement("li");
    li.className = lit ? "lit" : "dim";
    li.append(img(towerIcon(t), "intro-tower"));
    const label = document.createElement("span");
    label.textContent = TOWERS[t].name;
    li.append(label);
    if (lit && needsUpgrade(k, t)) {
      const up = document.createElement("small");
      up.textContent = "once upgraded";
      li.append(up);
    }
    if (!lit) li.setAttribute("aria-label", `${TOWERS[t].name}: can't reach it`);
    reach.append(li);
  }
  if (!counters.length) {
    const none = document.createElement("li");
    none.className = "none";
    none.textContent = "Nothing in this kit reaches it: save Cath's pie for it.";
    reach.append(none);
  }
  const go = document.createElement("button");
  go.type = "button";
  go.className = "btn intro-go";
  go.textContent = "Got it";
  body.append(eb, n, slogan, traits, d, reachH, reach, go);
  sheet.append(sketch, body);
  el.append(sheet);
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-labelledby", "intro-name");
  el.hidden = false;
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
  dockIntro(el);
  ringNewcomer(g, k, el);
  say(`${ENEMIES[k].name}. ${describeEnemy(k)}`);
  // Plan item 19: one voice at a time. Cath's tip steps aside and comes back after the page.
  if (!ui.bubble.hidden && bubbleTip) {
    pendingTip = { id: bubbleTip, text: ui.bubbleText.textContent ?? "", expression: bubbleFace };
    clearTimeout(bubbleTimer);
    hideBubble();
  }
  clearTimeout(introTimer);
  // A replay never holds the field; elsewhere the sim waits for the tap.
  introHold = !player;
  if (player || INTRO_AUTO) introTimer = window.setTimeout(hideIntro, player ? 2600 : 3200);
  if (introHold) go.focus({ preventScroll: true });
}

function hideIntro(): void {
  clearTimeout(introTimer);
  ui.intro.hidden = true;
  introHold = false;
  const p = pendingTip;
  pendingTip = null;
  if (p && game) tip(p.id, p.text, p.expression, true);
  if (document.activeElement && ui.intro.contains(document.activeElement)) ui.canvas.focus({ preventScroll: true });
}

ui.intro.addEventListener("click", () => {
  if (!ui.intro.hidden) hideIntro();
});
ui.intro.addEventListener("keydown", (e) => {
  if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    hideIntro();
  }
});

// ---- plan item 95: Cath's advice for the round, said beside her on the field before Go ----

/** What the bubble shows now (field px), for the e2e tests through the sandbox hook. */
let sayShown: { text: string; box: BarkSpot; cath: Box } | null = null;
let sayText = "";
let sayAt = -1e9;

/** Her line for the next round (plan item 72's advice), or "" when she has nothing to say. */
function adviceLine(g: Game): string {
  if (!betweenRounds(g)) return "";
  const groups = g.level.waves[g.wave];
  if (!groups) return "";
  // Plan item 447: the round's flood comes first (it washes towers out), then a lock this round brings that
  // nothing on the field answers (the ticket stamps it too).
  const flood = floodAdvice(setPiece(g.level, "flood"), g.wave + 1, g.towers, g.level.towers);
  if (flood) return flood;
  const gap = gapAdvice(unanswered(g, roundProps(g.level, groups)), g.level.towers, (k) => towerCost(g, k));
  return gap ?? roundAdvice(waveSpawns(g, groups, g.wave + 1), g.level.towers, g.towers.map((x) => x.kind))?.line ?? "";
}

/** Plan item 128: a line of hers for a few seconds in place of the advice (the fly-in's closing word). */
let sayOverride: { text: string; until: number } | null = null;

/** Plan item 171: an upright phone docks her line over the tray instead of on the field. */
const DOCK_QUERY = matchMedia("(max-width: 599.98px) and (orientation: portrait)");
/** Plan item 297: the crowded-field dock is for a desktop-sized panel (D). On a landscape phone (844x390) the panel's
 *  card sits beside a short field the eye never leaves, so her line stays a compact bubble there (item 250's 64 px). */
const CROWD_DOCK_QUERY = matchMedia("(min-width: 900px) and (min-height: 560px)");
/** Plan item 392: the build (`level:wave`) her dock is folded for: folded, only her portrait shows, as a tab on the
 *  panel's top edge (off the tray and the field), and new lines in that build wait behind it until a tap reopens. */
let dockFoldedFor = "";
/** When her line last opened (shown, or reopened by a tap): it folds to her portrait by itself after DOCK_OPEN_MS. */
let dockOpenAt = 0;
const DOCK_OPEN_MS = 6000;
/** Plan item 611: the fold is also timed, so it happens when nothing redraws the panel (the 2D field draws without
 *  calling `syncCathDock` once a build goes quiet: her line stayed over the tray for good, where 3D folded it). */
let dockFoldTimer = 0;
const armDockFold = () => {
  clearTimeout(dockFoldTimer);
  dockFoldTimer = window.setTimeout(() => {
    const el = ui.cathDock;
    if (!el.hidden && !el.hasAttribute("data-folded") && !!dockText && performance.now() - dockOpenAt >= DOCK_OPEN_MS - 20) foldDock();
  }, DOCK_OPEN_MS + 30);
};
/** Once folded, or once the player picks a plot, the dock stays away for that build (`level:wave`), so a new line
 *  after each tower never covers the tray again mid-build. */
let dockQuietFor = "";
/** Plan item 297: the build phase (level:wave) whose field at D is too crowded for her bubble: her line docks in the panel. */
let crowdDock = "";
let dockText = "";
let dockFace: CathExpression | null = null;
// A tap on her open line folds it to her portrait, so the tray under it is free (a drag can start at once after);
// a tap on the portrait opens it again.
const dockBuild = () => (game ? `${game.level.id}:${game.wave}` : "");
const foldDock = () => {
  dockFoldedFor = dockBuild();
  syncDockFold();
};
const toggleDock = () => {
  if (ui.cathDock.hasAttribute("data-folded")) {
    dockFoldedFor = "";
    dockOpenAt = performance.now();
    armDockFold();
    ui.cathDock.removeAttribute("data-news");
    syncDockFold();
  } else {
    // Folding it by a tap on the line also shows where she means (on the phone the line is the plate).
    pingCoached();
    foldDock();
  }
};
ui.cathDock.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  toggleDock();
});
// A keyboard press on her portrait (no pointer) does the same.
ui.cathDockBust.addEventListener("click", (e) => {
  if (e.detail === 0) toggleDock();
});
function syncDockFold(): void {
  const folded = !!dockText && !!dockFoldedFor && dockFoldedFor === dockBuild();
  ui.cathDock.toggleAttribute("data-folded", folded);
  ui.cathDockBust.setAttribute("aria-label", folded ? "Show Cath's line" : "Fold Cath's line away and show the tray");
}

/** Her face follows the line: a gap nothing answers worries her, a closing word is a smirk, advice is determined. */
function dockExpression(g: Game, text: string): CathExpression {
  if (sayOverride?.text === text) return "smirk";
  const groups = g.level.waves[g.wave];
  if (groups && gapAdvice(unanswered(g, roundProps(g.level, groups)), g.level.towers, (k) => towerCost(g, k)) === text) return "worried";
  return "determined";
}

/** Plan item 297: the panel's Coming up / notebook card at D, the space her docked line takes (null if dropped). */
function deskDockCard(): DOMRect | null {
  const parts = [...ui.panel.querySelectorAll<HTMLElement>(":scope > .round-group > :is(.field-tabs, .field-notebook)")].filter((e) => e.getClientRects().length > 0);
  if (!parts.length) return null;
  const rs = parts.map((e) => e.getBoundingClientRect());
  const top = Math.min(...rs.map((r) => r.top));
  const bottom = Math.max(...rs.map((r) => r.bottom));
  const left = Math.min(...rs.map((r) => r.left));
  const right = Math.max(...rs.map((r) => r.right));
  return bottom - top >= 80 ? new DOMRect(left, top, right - left, bottom - top) : null;
}

function syncCathDock(g: Game, text: string): void {
  const el = ui.cathDock;
  if (!text) {
    if (!el.hidden) el.hidden = true;
    dockText = "";
    return;
  }
  const panel = ui.panel.getBoundingClientRect();
  // Plan item 297: at D on a crowded field she docks over the panel's Coming up / notebook card (the tower packets
  // above it stay free to tap); with that card dropped for room, her bubble goes back on the field.
  const desk = !DOCK_QUERY.matches;
  const card = desk ? deskDockCard() : null;
  if (desk && !card) {
    el.hidden = true;
    crowdDock = "";
    return;
  }
  // The round drawer open (the panel grown over the field's foot) is the player reading on: she folds away.
  if (!desk && (!panel.height || panel.height > 120)) {
    el.hidden = true;
    if (panel.height) dockQuietFor = `${g.level.id}:${g.wave}`;
    return;
  }
  const folded = dockFoldedFor === `${g.level.id}:${g.wave}`;
  // Plan item 392: open, her line folds to her portrait by itself after a few seconds.
  if (!folded && !el.hidden && text === dockText && performance.now() - dockOpenAt > DOCK_OPEN_MS) foldDock();
  const fresh = text !== dockText || el.hidden;
  if (fresh) {
    if (!folded) {
      dockOpenAt = performance.now();
      armDockFold();
    }
    // A new line while folded: a dot on her portrait says she has something to say.
    el.toggleAttribute("data-news", folded && !!dockText && text !== dockText);
    dockText = text;
    ui.cathDockLine.textContent = text;
    const face = dockExpression(g, text);
    if (face !== dockFace) {
      dockFace = face;
      ui.cathDockBust.innerHTML = cathSvg({ framing: "bust", expression: face, outfit: art(), animate: true });
    }
    el.dataset.expression = face;
    el.hidden = false;
    syncDockFold();
    // Plan item 208: the 3D Cath on the field points as her docked line arrives, as she does for a field bubble.
    if (!folded) (renderer as { cathPoints?: () => void } | null)?.cathPoints?.();
    if (!REDUCED && !folded) {
      el.classList.remove("slide");
      void el.offsetWidth;
      el.classList.add("slide");
    }
  }
  el.toggleAttribute("data-desk", desk);
  if (card) {
    el.style.setProperty("--dock-top", `${Math.round(card.top)}px`);
    el.style.setProperty("--dock-left", `${Math.round(card.left)}px`);
    el.style.setProperty("--dock-w", `${Math.round(card.width)}px`);
    el.style.setProperty("--dock-h", `${Math.round(Math.max(96, card.height))}px`);
    return;
  }
  // Over the tray (never the field), under the round drawer's handle so that stays a tap away.
  const handle = ui.panel.querySelector(".drawer-handle")?.getBoundingClientRect();
  const top = Math.max(panel.top, handle && handle.height ? handle.bottom + 1 : 0);
  // Plan item 188: the dock reaches the panel's top either side of the handle (a notch round it), so no strip of the
  // tray's cards shows above it; its content stays below the handle.
  const notch = Math.round(top - panel.top);
  // Plan item 424: the tray can run a few px past the panel's foot (its packets' shadows and the overflow cue); the
  // dock reaches its foot too, short of the controls bar, so no sliver of the rack shows under her line.
  const trayFoot = ui.panel.querySelector(".tray-wrap")?.getBoundingClientRect().bottom ?? 0;
  const barTop = document.querySelector<HTMLElement>(".screen.play footer.controls")?.getBoundingClientRect().top ?? Infinity;
  const foot = Math.min(Math.max(panel.bottom, trayFoot), barTop);
  el.style.setProperty("--dock-top", `${Math.round(panel.top)}px`);
  el.style.setProperty("--dock-h", `${Math.round(Math.max(66, foot - top)) + notch}px`);
  el.style.setProperty("--notch-h", `${notch}px`);
  const dl = 8;
  el.style.setProperty("--notch-l", `${handle && handle.height ? Math.round(handle.left - dl - 4) : -1}px`);
  el.style.setProperty("--notch-r", `${handle && handle.height ? Math.round(handle.right - dl + 4) : -1}px`);
}

/** Plan item 250: what last happened on the field, for her host portrait: a leak worries her, a clean round delights
 * her, a tower going up gets her smirk. It holds for the next build phase (a leak is felt at the round's end). */
let hostEvent: { face: CathExpression; at: number } | null = null;
function hostFeel(face: CathExpression): void {
  hostEvent = { face, at: performance.now() };
}
/** Her portrait's face: the latest field event within 8 s, else a boss in the next round (determined), else the line's. */
function hostFace(g: Game, text: string): CathExpression {
  if (hostEvent && performance.now() - hostEvent.at < 8000) return hostEvent.face;
  const groups = g.level.waves[g.wave] ?? [];
  if (groups.some((gr) => isBig(gr.enemy))) return "determined";
  return dockExpression(g, text);
}
let hostShown = "";
function syncHostFace(g: Game, text: string): void {
  const el = ui.cathSay;
  const face = hostFace(g, text);
  if (el.dataset.expr !== face) el.dataset.expr = face;
  const key = `${face}:${art()}`;
  if (key === hostShown) return;
  hostShown = key;
  let slot = el.querySelector<HTMLElement>(".cath-say-face");
  if (!slot) {
    slot = document.createElement("span");
    slot.className = "cath-say-face";
    slot.setAttribute("aria-hidden", "true");
    el.prepend(slot);
  }
  slot.innerHTML = cathSvg({ framing: "bust", expression: face, outfit: art(), animate: true });
}

/** Plan item 297: the tower her advice tells you to build (one not yet on the field), or null. */
function coachTower(g: Game): TowerKind | null {
  if (!betweenRounds(g) || g.towers.length >= 3) return null;
  const groups = g.level.waves[g.wave];
  if (!groups) return null;
  if (gapAdvice(unanswered(g, roundProps(g.level, groups)), g.level.towers, (k) => towerCost(g, k))) return null;
  const tower = roundAdvice(waveSpawns(g, groups, g.wave + 1), g.level.towers, g.towers.map((x) => x.kind))?.tower ?? null;
  return tower && !g.towers.some((t) => t.kind === tower) ? tower : null;
}
let coachKey = "";
function syncCoach(g: Game, kind: TowerKind | null): void {
  // Plan item 396: the tower her line names pulses in the rack, so the player sees which packet she means.
  for (const t of ui.panel.querySelectorAll<HTMLElement>(".tray-tower")) {
    const on = !!kind && t.dataset.kind === kind;
    // On a phone's sideways tray, the packet she names slides into view when she first names it.
    if (on && !t.hasAttribute("data-coached")) {
      const tray = t.parentElement;
      if (tray && tray.scrollWidth > tray.clientWidth + 1) {
        const left = t.offsetLeft - tray.offsetLeft;
        if (left < tray.scrollLeft || left + t.offsetWidth > tray.scrollLeft + tray.clientWidth)
          tray.scrollTo({ left: Math.max(0, left - 8), behavior: REDUCED ? "auto" : "smooth" });
      }
    }
    t.toggleAttribute("data-coached", on);
  }
  const r = renderer as { coach?: { col: number; row: number; kind: TowerKind } | null } | null;
  if (!r || !("coach" in r)) return;
  // On a phone's close 3D frame she means a plot you can see: the best one in view (rechecked each second while the
  // camera settles or pans), else the best on the field.
  const close = !!renderer && is3D(renderer) && renderer.zoomed;
  const key = kind ? `${g.level.id}:${g.wave}:${g.towers.length}:${kind}:${close ? Math.floor(performance.now() / 1000) : "all"}` : "";
  if (key === coachKey) return;
  coachKey = key;
  let at = kind && close ? suggestedPlot(g, kind, inViewCells()) : null;
  if (kind && !at) at = suggestedPlot(g, kind);
  r.coach = kind && at ? { col: at[0], row: at[1], kind } : null;
}

/** Plan item 392: a desktop-sized column (the side panel's fit query) takes her coaching on a plate. */
const DESK_PLATE_QUERY = matchMedia("(min-width: 900px) and (min-height: 560px)");
const deskPlate = () => DESK_PLATE_QUERY.matches && !DOCK_QUERY.matches && !document.documentElement.hasAttribute("data-keyart");
/** Plan item 392: 'Cath says', one plate in the desk panel: her portrait (her face from the field's events) and her line.
 *  A tap rings the plot she means and pulses the packet she names. */
const cathPlate = document.createElement("button");
cathPlate.type = "button";
cathPlate.className = "cath-plate";
cathPlate.id = "cath-plate";
cathPlate.hidden = true;
cathPlate.innerHTML =
  '<span class="cath-plate-face" aria-hidden="true"></span><span class="cath-plate-body"><span class="cath-plate-who">Cath says</span><span class="cath-plate-line" id="cath-plate-line" role="status" aria-live="polite"></span></span>';
let plateFaceKey = "";
/** Plan item 392: a tap on her tip rings the plot she means on the field and pings the packet she names. */
function pingCoached(): void {
  const r = renderer as { coachPulseAt?: number } | null;
  if (r && "coachPulseAt" in r) r.coachPulseAt = performance.now();
  for (const t of ui.panel.querySelectorAll<HTMLElement>(".tray-tower[data-coached]")) {
    t.classList.remove("coach-ping");
    void t.offsetWidth;
    t.classList.add("coach-ping");
  }
}
cathPlate.addEventListener("click", () => {
  pingCoached();
  // Plan item 447: and opens the build ring on that plot, the tower she names pulsing in it, so her tip is one tap
  // from done.
  const coach = (renderer as { coach?: { col: number; row: number } | null } | null)?.coach;
  if (coach && game && betweenRounds(game)) select(coach.col, coach.row);
  if (!REDUCED) {
    cathPlate.classList.remove("ping");
    void cathPlate.offsetWidth;
    cathPlate.classList.add("ping");
  }
});
/** Fills the plate; true when its words changed (the column refits). */
function fillCathPlate(g: Game, text: string): boolean {
  const line = cathPlate.querySelector<HTMLElement>(".cath-plate-line")!;
  const changed = line.textContent !== text || cathPlate.hidden !== !text;
  if (line.textContent !== text) line.textContent = text;
  cathPlate.hidden = !text;
  if (!text) return changed;
  const face = hostFace(g, text);
  cathPlate.dataset.mood = face;
  const key = `${face}:${art()}`;
  if (key !== plateFaceKey) {
    plateFaceKey = key;
    cathPlate.querySelector<HTMLElement>(".cath-plate-face")!.innerHTML = cathSvg({ framing: "half", expression: face, outfit: art(), animate: true });
    // Plan item 599: her column is taller than the half framing: keep her head at the top, crop her sides
    cathPlate.querySelector(".cath-plate-face svg")?.setAttribute("preserveAspectRatio", "xMidYMin slice");
  }
  cathPlate.title = "Show me where";
  return changed;
}

function syncCathSay(g: Game, now: number): void {
  const el = ui.cathSay;
  const quiet =
    !!player || g.phase !== "build" || !!selected || posting || aiming || !ui.intro.hidden || !ui.bubble.hidden || hasTwist(g.level, "nocath") || !renderer;
  if (sayOverride && (now > sayOverride.until || g.phase !== "build")) sayOverride = null;
  if (debriefGhost && g.phase !== "build") {
    debriefGhost.remove();
    debriefGhost = null;
  }
  const said = quiet ? "" : (sayOverride?.text ?? adviceLine(g));
  // Plan item 297: when her line says to build a tower not yet on the field, the field marks the plot for it.
  syncCoach(g, quiet || !!sayOverride ? null : coachTower(g));
  // Plan item 392: at D her line is on the panel's plate, not on the field or over Coming up.
  if (cathPlate.isConnected && deskPlate()) {
    const plateText = player || hasTwist(g.level, "nocath") ? "" : (sayOverride?.text ?? adviceLine(g));
    if (fillCathPlate(g, plateText)) refit();
    if (plateText !== sayText && plateText && !cathPlate.hidden) (renderer as { cathPoints?: () => void } | null)?.cathPoints?.();
    sayText = plateText;
    syncCathDock(g, "");
    if (!el.hidden) el.hidden = true;
    sayShown = null;
    return;
  }
  const build = `${g.level.id}:${g.wave}`;
  const docked = (DOCK_QUERY.matches || crowdDock === build) && !document.documentElement.hasAttribute("data-keyart");
  if (docked && g.phase === "build" && (!!selected || posting || aiming)) dockQuietFor = build;
  syncCathDock(g, docked && dockQuietFor !== build ? said : "");
  const text = docked ? "" : said;
  if (!text) {
    if (!el.hidden) el.hidden = true;
    sayShown = null;
    sayText = "";
    return;
  }
  // Re-place a few times a second (the 3D camera eases; she can be moved) and at once when the line changes.
  if (text === sayText && now - sayAt < 250) return;
  const fresh = text !== sayText || el.hidden;
  sayText = text;
  sayAt = now;
  const p = el.querySelector("p")!;
  if (p.textContent !== text) p.textContent = text;
  syncHostFace(g, text);
  if (el.hidden) {
    el.hidden = false;
    el.classList.remove("pop");
  }
  const field = ui.stage.getBoundingClientRect();
  const cath = cathBox(g, field);
  if (!cath || !field.width) return;
  const shift = (b: Box): Box => ({ x: b.x - field.left, y: b.y - field.top, w: b.w, h: b.h });
  const win = { x: cath.x - 360, y: cath.y - 260, w: cath.w + 720, h: cath.h + 520 };
  const near = (b: Box) => b.x < win.x + win.w && win.x < b.x + b.w && b.y < win.y + win.h && win.y < b.y + b.h;
  const avoid: Box[] = [];
  // Plan item 627: and Hollowell's depots, the vans' source (on a phone's level 34 the bubble hid the second one).
  for (const o of ui.stage.querySelectorAll<HTMLElement>(".gate-plate, .banner.show, .round-rosette, .depot")) {
    const r = o.getBoundingClientRect();
    if (r.width) avoid.push(shift({ x: r.left, y: r.top, w: r.width, h: r.height }));
  }
  // The gate queue's leads and "N coming" plate (canvas px; the canvas sits at the field's corner).
  const canvas = ui.canvas.getBoundingClientRect();
  const q = (renderer as { shownQueue?: { leads: Box[]; plates: Box[]; names?: Box[] } | null }).shownQueue;
  // Plan item 132: and the gate's own sign, whose town name the bubble covered at D.
  const signs = (renderer as { gateSignRects?: () => Box[] }).gateSignRects?.() ?? [];
  for (const b of [...(q?.leads ?? []), ...(q?.plates ?? []), ...(q?.names ?? []), ...signs]) avoid.push({ x: b.x + canvas.left - field.left, y: b.y + canvas.top - field.top, w: b.w, h: b.h });
  // Plan item 297: the plot her coaching marks is never under her bubble.
  const coach = (renderer as { coach?: { col: number; row: number } | null } | null)?.coach;
  if (coach) {
    const pb = cellBoxes(g, (c, r) => c === coach.col && r === coach.row)[0];
    if (pb) avoid.push(shift({ x: pb.x - 6, y: pb.y - 6, w: pb.w + 12, h: pb.h + 12 }));
  }
  const empties = emptyPlotBoxes(g).map(shift).filter(near);
  const place = () =>
    barkSpot(
      cath,
      { w: el.offsetWidth, h: el.offsetHeight },
      { w: field.width, h: field.height },
      // Plan item 120: she only speaks in the build phase, when the lane is empty and an empty plot is what she
      // tells you to tap, so those are the cells to keep clear; built plots cost little.
      // Plan item 297: the lane is kept clear as hard as the empty plots (it ran under her bubble on level 5).
      [...empties, ...laneBoxes(g).map(shift).filter(near)],
      builtPlotBoxes(g).map(shift).filter(near),
      avoid,
    );
  // Plan item 250: her 96 px host portrait where the field has room; on a crowded field (the bubble would cover
  // more than 12% of itself in empty plots) the compact 64 px one, so item 120's plots stay clear.
  el.classList.remove("compact");
  let spot = place();
  const over = (b: { x: number; y: number }) =>
    empties.reduce((n, p) => n + Math.max(0, Math.min(b.x + el.offsetWidth, p.x + p.w) - Math.max(b.x, p.x)) * Math.max(0, Math.min(b.y + el.offsetHeight, p.y + p.h) - Math.max(b.y, p.y)), 0) /
    (el.offsetWidth * el.offsetHeight);
  if (over(spot) > 0.12) {
    el.classList.add("compact");
    spot = place();
  }
  // Plan item 297: still over the plots she tells you to tap, or on the lane (a crowded field at D): her line docks in
  // the panel for the rest of this build phase, if its Coming up card is there to take it.
  const lanes = laneBoxes(g).map(shift).filter(near);
  const onLane =
    lanes.reduce((n, p) => n + Math.max(0, Math.min(spot.x + el.offsetWidth, p.x + p.w) - Math.max(spot.x, p.x)) * Math.max(0, Math.min(spot.y + el.offsetHeight, p.y + p.h) - Math.max(spot.y, p.y)), 0) /
    (el.offsetWidth * el.offsetHeight);
  if ((over(spot) > 0.12 || onLane > 0.12) && !DOCK_QUERY.matches && CROWD_DOCK_QUERY.matches && deskDockCard()) {
    crowdDock = `${g.level.id}:${g.wave}`;
    el.hidden = true;
    sayShown = null;
    sayText = "";
    return;
  }
  el.dataset.side = spot.side;
  el.style.setProperty("--tail", `${spot.tail}px`);
  el.style.setProperty("--at-x", `${spot.x}px`);
  el.style.setProperty("--at-y", `${spot.y}px`);
  if (fresh && !REDUCED) {
    void el.offsetWidth;
    el.classList.add("pop");
  }
  // Plan item 208: a new line, and the 3D Cath points out over the field as she gives it.
  if (fresh) (renderer as { cathPoints?: () => void } | null)?.cathPoints?.();
  sayShown = { text, box: spot, cath };
}

/** The painted rosette (plan item 64): two tails, sixteen petals, a paper face with a stitched ring. */
const ROSETTE_SVG = `<svg class="rosette-art" viewBox="0 0 100 120"><path class="tail" d="M34 58 L22 116 L34 106 L44 118 L50 62 Z"/><path class="tail" d="M66 58 L78 116 L66 106 L56 118 L50 62 Z"/><g class="petals">${Array.from({ length: 16 }, (_, i) => `<ellipse cx="50" cy="20" rx="9" ry="16" transform="rotate(${i * 22.5} 50 50)"/>`).join("")}</g><circle class="face" cx="50" cy="50" r="26"/><circle class="ring" cx="50" cy="50" r="21"/></svg>`;

/**
 * Plan item 64: a cleared round is a painted rosette pinned on the field, on the spot nearest the lane's end that
 * covers no plot, with the round's Marks flying from it to the Marks chip. A round with no leaks gets the gold
 * "Clean sweep" rosette. Reduced motion: no flight, a fade.
 */
function roundRosette(g: Game, round: number, reward: number, clean: boolean): void {
  hostFeel(clean ? "delighted" : "worried");
  if (!renderer || player) return;
  ui.stage.querySelector(".round-rosette")?.remove();
  const el = document.createElement("div");
  el.className = `round-rosette${clean ? " clean" : ""}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `${ROSETTE_SVG}<span class="rosette-text"><em>${reward > 0 ? `+${reward}` : "✓"}</em><small>${clean ? "Clean sweep" : `Round ${round}`}</small></span>`;
  ui.stage.append(el);
  const field = ui.stage.getBoundingClientRect();
  const size = { w: el.offsetWidth || 120, h: el.offsetHeight || 144 };
  el.title = `Round ${round} cleared`;
  // The plots as boxes on the field (2D or 3D: cellCenter projects either way).
  const plots = plotBoxes(g).map((p) => ({ ...p, x: p.x - field.left, y: p.y - field.top }));
  // Cath's bubble and the round ribbon are on the field too: keep off them as well as the plots.
  // Plan item 114: and off Cath herself, so a clean sweep doesn't hide her cheer.
  const her = hasTwist(g.level, "nocath") ? null : cathBox(g, field);
  const avoid: Box[] = her ? [her] : [];
  for (const o of [ui.bubble, ui.banner]) {
    const r = o.getBoundingClientRect();
    if (!o.hidden && r.width && (o !== ui.banner || o.classList.contains("show"))) avoid.push({ x: r.left - field.left, y: r.top - field.top, w: r.width, h: r.height });
  }
  // Plan item 845: and off the depots' counters (l34 P: the clean-sweep rosette sat on '105 TO GO', its text 1.2:1
  // against the ribbon), their reps and the gate plates: weighed as plots are, a counter being as much the game.
  const counters: Box[] = [];
  for (const o of ui.stage.querySelectorAll<HTMLElement>(".depot-board, .depot-rep, .gate-plate")) {
    const r = o.getBoundingClientRect();
    if (r.width && r.height) counters.push({ x: r.left - field.left - 4, y: r.top - field.top - 4, w: r.width + 8, h: r.height + 8 });
  }
  // (and the 2D field's lane badges and '+N' gains, drawn on the canvas: D l27's rosette sat on a lane's count badge)
  const r2 = renderer as { gainRects?: () => Box[]; badgeBoxes?: Box[] } | null;
  if (r2 && !is3D(r2)) {
    const c = ui.canvas.getBoundingClientRect();
    for (const b of [...(r2.badgeBoxes ?? []), ...(r2.gainRects?.() ?? [])]) counters.push({ x: b.x + c.left - field.left - 4, y: b.y + c.top - field.top - 4, w: b.w + 8, h: b.h + 8 });
  }
  const [ec, er] = g.level.path[g.level.path.length - 1]!;
  const end = renderer.cellCenter(ec, er);
  const near = end ? { x: end.x - field.left, y: end.y - field.top } : { x: field.width / 2, y: field.height / 2 };
  // (Plan item 576: Cath weighs like a plot, so the phone's shore strip beside the gate, free of plots, doesn't put
  // the rosette over her as she stands there.)
  const spot = rosetteSpot([...plots, ...counters, ...(her ? [her] : [])], size, { w: field.width, h: field.height }, near, 6, avoid);
  el.style.setProperty("--at-x", `${Math.round(spot.x)}px`);
  el.style.setProperty("--at-y", `${Math.round(spot.y)}px`);
  el.classList.add("show");
  if (reward > 0 && !REDUCED) coinFlight(el, Math.min(8, 3 + Math.round(reward / 20)));
  // Plan item 845: the next round's badges and '+N's, drawn on the 2D canvas, keep off it while it shows.
  const r2d = renderer && !is3D(renderer) ? renderer : null;
  let box: Box | null = null;
  if (r2d) {
    const c = ui.canvas.getBoundingClientRect();
    box = { x: spot.x + field.left - c.left - 4, y: spot.y + field.top - c.top - 4, w: size.w + 8, h: size.h + 8 };
    r2d.rosetteBox = box;
  }
  window.setTimeout(() => {
    el.remove();
    if (r2d && r2d.rosetteBox === box) r2d.rosetteBox = null;
  }, 2600);
}

/**
 * Cath's box on the field (field px): her feet at her cell, as tall as she is drawn. Plan item 114: the 2D
 * renderer draws her at `HERO_SCALE`, so the 2D box is measured from the sprite, not a fixed guess.
 */
function cathBox(g: Game, field: DOMRect): Box | null {
  const at = renderer!.cellCenter(g.hero.x - 0.5, g.hero.y - 0.5);
  const right = renderer!.cellCenter(g.hero.x + 0.5, g.hero.y - 0.5);
  if (!at) return null;
  const cell = right ? Math.max(16, Math.abs(right.x - at.x)) : 40;
  const px = is3D(renderer!) ? null : (renderer as { heroPx?: () => { h: number; w: number } }).heroPx?.();
  // Plan item 208: her 3D figure is about five heads tall (1.15 model units at CATH_3D_SCALE: 1.3 cells since item 346).
  // Plan item 821: she stands 1.29x taller in 3D (CATH_3D_SCALE 1.32 -> 1.7); plan item 965: 1.5.
  const tall = px?.h ? px.h / cell + 0.3 : is3D(renderer!) ? 1.5 : 1.25;
  const wide = px?.w ? px.w / cell : is3D(renderer!) ? 1 : 0.8;
  return { x: at.x - field.left - cell * wide / 2, y: at.y - field.top - cell * (tall - 0.3), w: cell * wide, h: cell * tall };
}

/**
 * Plan item 135: after a round that leaked, the stretch of lane no tower reached glows red for 1.5 s, a ghost of the
 * tower that answers what got through stands on the free plot beside it (a tap builds it), and Cath's line on the
 * field says so. The ghost goes when the next round starts.
 */
let debriefGhost: HTMLButtonElement | null = null;
function debriefLeaks(g: Game, kind: EnemyKind | undefined): void {
  if (!renderer || hasTwist(g.level, "nocath")) return;
  const fleet = isFleet(g.level);
  const reach = g.towers.map((t) => ({ col: t.col, row: t.row, range: towerStats({ ...t, fleet }).range }));
  const lanes = [g.level.path, g.level.path2].filter((p): p is Level["path"] => !!p);
  const free = (c: number, r: number) => isPlot(g.level, c, r) && !g.towers.some((t) => t.col === c && t.row === r);
  const d = leakDebrief(lanes, reach, free, g.level.cols, g.level.rows);
  if (!d.cells.length) return;
  const field = ui.stage.getBoundingClientRect();
  const want = new Set(d.cells.map(([c, r]) => `${c},${r}`));
  const glow = document.createElement("div");
  glow.className = "debrief-glow";
  glow.setAttribute("aria-hidden", "true");
  for (const b of cellBoxes(g, (c, r) => want.has(`${c},${r}`))) {
    const cell = document.createElement("i");
    cell.style.cssText = `left:${b.x - field.left}px;top:${b.y - field.top}px;width:${b.w}px;height:${b.h}px`;
    glow.append(cell);
  }
  ui.stage.append(glow);
  ui.stage.dataset.leakStretch = String(d.cells.length);
  window.setTimeout(() => {
    glow.remove();
    delete ui.stage.dataset.leakStretch;
  }, 1500);
  debriefGhost?.remove();
  debriefGhost = null;
  const kit = g.level.towers.filter((k) => towerAllowed(g.level, k));
  const pick = (kind ? countersFor(kind, kit)[0] : undefined) ?? kit[0];
  const at = d.plot && renderer.cellCenter(d.plot.col, d.plot.row);
  const plot = d.plot;
  if (pick && plot && at) {
    const ghost = document.createElement("button");
    ghost.type = "button";
    ghost.className = "debrief-ghost";
    ghost.dataset.kind = pick;
    ghost.style.cssText = `left:${at.x - field.left}px;top:${at.y - field.top}px`;
    ghost.setAttribute("aria-label", `Build a ${TOWERS[pick].name} here, as Cath suggests`);
    ghost.append(img(towerIcon(pick), "debrief-ghost-art"));
    ghost.onclick = () => {
      if (doAct({ t: "place", kind: pick, col: plot.col, row: plot.row })) {
        ghost.remove();
        debriefGhost = null;
      } else toast(`Not enough Marks for a ${TOWERS[pick].name} yet.`);
    };
    ui.stage.append(ghost);
    debriefGhost = ghost;
  }
  const what = kind ? ENEMIES[kind].name : "They";
  const laneLen = Math.max(...lanes.map((l) => l.length));
  const where = d.cells.length >= laneLen * 0.8 ? `${what} got through: nothing reaches most of the lane yet` : `${what} got through the stretch nothing covers`;
  const line = pick && plot ? `${where}. A ${TOWERS[pick].name} on the plot I've marked would catch it.` : `${where}. Something there next round.`;
  sayOverride = { text: line, until: performance.now() + Math.max(6000, line.length * 70) };
}

/** Every plot's box on screen (client pixels), each sized from its own projected neighbours (3D shrinks with distance). */
function plotBoxes(g: Game): Box[] {
  return cellBoxes(g, (c, r) => isPlot(g.level, c, r));
}

/** The plots with no tower on them, and those with one (client pixels). */
function emptyPlotBoxes(g: Game): Box[] {
  return cellBoxes(g, (c, r) => isPlot(g.level, c, r) && !g.towers.some((t) => t.col === c && t.row === r));
}
function builtPlotBoxes(g: Game): Box[] {
  const out = cellBoxes(g, (c, r) => isPlot(g.level, c, r) && g.towers.some((t) => t.col === c && t.row === r));
  // Plan item 721: on the 2D field a tower stands over its plot as tall as its sprite (the windmill's sails, the mast's
  // tip): l34's line at D sat on the radio mast's top, its cell clear.
  if (renderer && !is3D(renderer))
    for (const b of out) {
      const tw = g.towers.find((t) => {
        const p = renderer!.cellCenter(t.col, t.row);
        return !!p && Math.abs(p.x - (b.x + b.w / 2)) < 1 && Math.abs(p.y - (b.y + b.h / 2)) < 1;
      });
      if (!tw) continue;
      const r = fieldReach(tw.kind, tw.tier, tw.path);
      const up = Math.max(0, r.up * b.h - b.h / 2);
      const side = Math.max(0, r.half * b.w - b.w / 2);
      b.y -= up;
      b.h += up;
      b.x -= side;
      b.w += side * 2;
    }
  // Plan item 822: in 3D, as tall as the tower stands on screen (l34's line at D sat on the lighthouse's lamp).
  if (renderer && is3D(renderer)) {
    const c = ui.canvas.getBoundingClientRect();
    for (const t of renderer.towerRects()) out.push({ x: t.x + c.left, y: t.y + c.top, w: t.w, h: t.h });
  }
  return out;
}

/** Every lane cell's box on screen (client pixels). */
function laneBoxes(g: Game): Box[] {
  const lane = laneCellsOf(g.level);
  return cellBoxes(g, (c, r) => lane.has(`${c},${r}`));
}

/** Plan item 297: a test for the cells whose centre is well inside the field's canvas (40 px clear of its edges). */
function inViewCells(): (col: number, row: number) => boolean {
  const c = ui.canvas.getBoundingClientRect();
  return (col, row) => {
    const p = renderer?.cellCenter(col, row);
    return !!p && p.x > c.left + 40 && p.x < c.right - 40 && p.y > c.top + 40 && p.y < c.bottom - 40;
  };
}

function cellBoxes(g: Game, keep: (col: number, row: number) => boolean): Box[] {
  const out: Box[] = [];
  if (!renderer) return out;
  for (let r = 0; r < g.level.rows; r++)
    for (let c = 0; c < g.level.cols; c++) {
      if (!keep(c, r)) continue;
      const p = renderer.cellCenter(c, r);
      if (!p) continue;
      const e = renderer.cellCenter(c + 1, r) ?? renderer.cellCenter(c - 1, r);
      const s = renderer.cellCenter(c, r + 1) ?? renderer.cellCenter(c, r - 1);
      const w = e ? Math.abs(e.x - p.x) : 32;
      const h = s ? Math.abs(s.y - p.y) : w;
      out.push({ x: p.x - w / 2, y: p.y - h / 2, w, h });
    }
  return out;
}

const COIN_SVG = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" class="coin-rim"/><circle cx="10" cy="10" r="5.5" class="coin-face"/></svg>';

/** Coins lift off the rosette and land on the Marks chip, which bumps as the last one lands. */
function coinFlight(from: HTMLElement, n: number): void {
  const chip = ui.hudMarks.parentElement;
  if (!chip) return;
  const a = from.getBoundingClientRect();
  const z = chip.getBoundingClientRect();
  if (!z.width) return;
  const sx = a.left + a.width / 2;
  const sy = a.top + a.height * 0.42;
  const dx = z.left + 16 - sx;
  const dy = z.top + z.height / 2 - sy;
  for (let i = 0; i < n; i++) {
    const coin = document.createElement("span");
    coin.className = "flying-coin";
    coin.innerHTML = COIN_SVG;
    coin.style.setProperty("--at-x", `${sx - 9}px`);
    coin.style.setProperty("--at-y", `${sy - 9}px`);
    document.body.append(coin);
    const lift = -40 - (i % 3) * 14;
    const spread = (i - n / 2) * 10;
    const anim = coin.animate(
      [
        { transform: "translate(0, 0) scale(0.6)", opacity: 0 },
        { transform: `translate(${spread}px, ${lift}px) scale(1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.7)`, opacity: 1 },
      ],
      { duration: 820, delay: 260 + i * 70, easing: "cubic-bezier(0.45, 0, 0.3, 1)", fill: "backwards" },
    );
    anim.onfinish = () => {
      coin.remove();
      if (i === n - 1) bump(chip, "gain");
    };
    anim.oncancel = () => coin.remove();
  }
}

// ---- the loop ----

/** Pop pitch steps by rung: the smaller the rung that was hit, the higher the pop. */
const RUNG_STEP: Partial<Record<EnemyKind, number>> = { courier: 7, drone: 7, hatchback: 5, quad: 5, van: 4, pickup: 2, sprinter: 1, lorry: 0, boss: -5 };

// Plan item 468: a knockout's Marks fly from the vehicle to the purse (at most six coins in the air); the purse bumps
// as each lands. Reduced motion keeps the count and the field's own number only.
// Plan item 806: a short stream of plain coins (one, two for 10+, three for 100+), not a '+N' pill: the field's number
// already says how much, and the pill was a second reward label that met it (and the convoy's badge) on the lane.
let coinsInAir = 0;
let coinsLanded = 0;
function flyCoin(x: number, y: number, n: number): void {
  if (REDUCED || !renderer) return;
  const from = renderer.cellCenter(x - 0.5, y - 0.5);
  const purse = ui.hudMarks.parentElement!;
  const to = purse.getBoundingClientRect();
  if (!from || to.width === 0) return;
  // Plan item 682: it lands on the purse's coin, not its middle, and fades as it lands.
  const ico = purse.querySelector("svg")?.getBoundingClientRect();
  const tx = ico && ico.width ? ico.left + ico.width / 2 : to.left + 16;
  const ty = to.top + to.height / 2;
  const at = (x: number, y: number, k: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${k})`;
  const count = Math.min(6 - coinsInAir, n >= 100 ? 3 : n >= 10 ? 2 : 1);
  for (let i = 0; i < count; i++) {
    const coin = document.createElement("span");
    coin.className = "coin-fly";
    coin.setAttribute("aria-hidden", "true");
    coin.innerHTML = COIN_SVG;
    document.body.append(coin);
    coinsInAir++;
    // The coin sits at the page's corner (components.css) and the keyframes carry it, so no inline style is set.
    // Plan item 748: it leaves the lane small and faint and comes to full size once it has lifted off.
    const side = (i - (count - 1) / 2) * 14;
    const a = coin.animate(
      [
        { transform: at(from.x, from.y, 0.5), opacity: 0.35 },
        { transform: at(from.x + side + (tx - from.x) * 0.1, from.y + (ty - from.y) * 0.04 - 22, 0.9), opacity: 0.95, offset: 0.16 },
        { transform: at(from.x + side * 0.6 + (tx - from.x) * 0.35, from.y + (ty - from.y) * 0.15 - 28, 1.1), opacity: 1, offset: 0.32 },
        { transform: at(tx, ty, 0.6), opacity: 0 },
      ],
      { duration: 460, delay: i * 60, easing: "ease-in", fill: "backwards" },
    );
    const done = () => {
      coin.remove();
      coinsInAir--;
      coinsLanded++;
      ui.stage.dataset.coins = String(coinsLanded);
      bump(purse, "gain");
    };
    a.onfinish = done;
    a.oncancel = done;
  }
}

// Plan item 884: gains landing within COIN_MERGE_MS of a flight join one (from the latest spot), so a burst of knocks
// sends one short stream of coins, not one per knock; the first goes at once.
const COIN_MERGE_MS = 300;
const coinQueue = { n: 0, x: 0, y: 0, last: -Infinity, timer: 0 };
function queueCoins(x: number, y: number, n: number): void {
  const now = performance.now();
  if (now - coinQueue.last >= COIN_MERGE_MS && coinQueue.n === 0) {
    coinQueue.last = now;
    flyCoin(x, y, n);
    return;
  }
  coinQueue.n += n;
  coinQueue.x = x;
  coinQueue.y = y;
  if (coinQueue.timer) return;
  coinQueue.timer = window.setTimeout(() => {
    coinQueue.timer = 0;
    coinQueue.last = performance.now();
    const m = coinQueue.n;
    coinQueue.n = 0;
    if (m > 0) flyCoin(coinQueue.x, coinQueue.y, m);
  }, Math.max(0, COIN_MERGE_MS - (now - coinQueue.last)));
}

// Plan item 468: which towers attacked in the last second, for the field's `data-attack` (e2e) and its count.
const lastAttack = new Map<number, number>();
let attacks = 0;
/** Plan item 468: each tower's hits (shots and gusts) in the current round, for its card. */
const roundHits = { wave: -1, by: new Map<number, number>() };
function countHit(g: Game, tower: number): void {
  if (roundHits.wave !== g.wave) {
    roundHits.wave = g.wave;
    roundHits.by.clear();
  }
  roundHits.by.set(tower, (roundHits.by.get(tower) ?? 0) + 1);
}

/** Plan item 468: a hedge attacks by slowing; every quarter second, each slower with a slowed vehicle in reach counts. */
let slowSeenAt = 0;
function noteSlowers(g: Game): void {
  const now = performance.now();
  if (now - slowSeenAt < 250 || g.phase !== "wave") return;
  slowSeenAt = now;
  const slowed = g.enemies.filter((e) => e.slowed && e.hp > 0);
  for (const t of slowed.length ? g.towers : []) {
    const st = towerStats(t);
    if (st.slow >= 1) continue;
    const near = slowed.some((e) => {
      const p = enemyPoint(g.level, e);
      return Math.hypot(t.col + 0.5 - p.x, t.row + 0.5 - p.y) <= st.range;
    });
    if (!near) continue;
    // A hedge that just caught something rustles (one voice of the three attack sounds may have).
    if (now - (lastAttack.get(t.id) ?? -1e9) > 1500 && attackVoice(now)) sfx.playRustle();
    lastAttack.set(t.id, now);
  }
  publishAttacks(now);
}
/** Plan item 468: at most three attack sounds ring at once (any family), each counted for 150 ms. */
const attackVoices: number[] = [];
function attackVoice(now: number): boolean {
  while (attackVoices.length && now - attackVoices[0]! > 150) attackVoices.shift();
  if (attackVoices.length >= 3) return false;
  attackVoices.push(now);
  return true;
}
function publishAttacks(now: number): void {
  ui.stage.dataset.attackTowers = [...lastAttack].filter(([, t]) => now - t < 1000).map(([id]) => id).join(",");
}

// ---- plan item 713: Cath's lines in a round (bark.ts) ----
const barkGate = new BarkGate();
let barkTimer = 0;
let barkWatch = 0;
let barkShown: { text: string; kind: BarkKind; box: Box } | null = null;
/** Plan item 866: the sandbox's way to see her docked line on a field with a clear spot. */
let forceBarkDock = false;

function hideBark(): void {
  clearTimeout(barkTimer);
  const el = ui.cathBark;
  if (el.hidden) return;
  el.classList.add("leaving");
  barkTimer = window.setTimeout(() => {
    el.hidden = true;
    el.classList.remove("leaving");
    document.body.removeAttribute("data-bark-dock");
    barkShown = null;
  }, 300);
}

/** Her line in a corner of the field, at most one every 8 s; quiet in a replay, on a no-Cath field or outside a round. */
function bark(g: Game, kind: BarkKind): void {
  // (plan item 942: her line on a clean round comes as the lane clears, between rounds)
  if (player || hasTwist(g.level, "nocath") || (g.phase !== "wave" && kind !== "cleared") || !renderer || !ui.intro.hidden || !ui.duel.hidden) return;
  // Her tip bubble is already her voice on the field: no second line beside it.
  if (!ui.bubble.hidden) return;
  const line = barkGate.speak(kind, performance.now() / 1000);
  if (!line) return;
  const el = ui.cathBark;
  clearTimeout(barkTimer);
  el.classList.remove("leaving", "show");
  el.querySelector(".cath-bark-face")!.innerHTML = cath(line.face);
  el.querySelector("p")!.textContent = line.text;
  el.dataset.kind = kind;
  el.hidden = false;
  placeBark(g);
  void el.offsetWidth;
  el.classList.add("show");
  say(`Cath: ${line.text}`);
  barkTimer = window.setTimeout(hideBark, BARK_SHOW * 1000);
  clearInterval(barkWatch);
  barkWatch = window.setInterval(() => {
    if (ui.cathBark.hidden) clearInterval(barkWatch);
    else recheckBark(g);
    shareSayBox();
  }, 250);
}

/** Plan item 791: margin pieces that are buildings, which her bubble keeps off before any field or flock. */
const MARGIN_BUILDINGS = new Set(["mill", "hut", "kiln", "cabin", "stall", "tower", "marquee", "hustings", "crane"]);

/** The boxes (viewport px) her line must stay off: the tray, the gate plates, the convoys' count badges... and (plan
 *  item 854) the 3D phone's Closer pill in the field's top corner, which her line's top row ran into. */
const BARK_COUNTERS = ".gate-plate, .depot, .depot-board, .depot-rep, .round-rosette, .swarm-badge";
function barkHard(canvas: DOMRect, countersOnly = false): Box[] {
  const hard: Box[] = [];
  const sel = countersOnly ? BARK_COUNTERS : `.tray-wrap, .controls, #btn-send, .banner.show, .cath-dock:not([hidden]), #bubble:not([hidden]), .cath-say:not([hidden]), .replay-bar:not([hidden]), .field-fit:not([hidden]), ${BARK_COUNTERS}`;
  for (const o of document.querySelectorAll<HTMLElement>(sel)) {
    const r = o.getBoundingClientRect();
    if (r.width && r.height) hard.push({ x: r.left, y: r.top, w: r.width, h: r.height });
  }
  const q = (renderer as { shownQueue?: { leads: Box[]; plates: Box[]; names?: Box[] } | null }).shownQueue;
  // Item 805: and the convoys' count badges (2D draws them on the canvas; 3D's are the `.swarm-badge` above): at l34
  // her 'Look at them go!' sat on the windmill lane's '112 60 32 13' (plan1202b hedge-l34-2d-D).
  const badges = (renderer as { badgeBoxes?: Box[] }).badgeBoxes ?? [];
  // Plan item 828: with 6 px of air, so her bubble's tail doesn't rest on a badge's edge (plan1203d hedge-l34-2d-D:
  // 'Look at them go!' 3 px above the windmill lane's '111 60 31 13').
  const AIR = 6;
  for (const b of [...(q?.leads ?? []), ...(q?.plates ?? []), ...badges]) hard.push({ x: b.x + canvas.left - AIR, y: b.y + canvas.top - AIR, w: b.w + AIR * 2, h: b.h + AIR * 2 });
  return hard;
}

/**
 * Plan item 806: the convoys move on after her line is placed, and a count badge drove under it (plan1203
 * hedge-l34-2d-D: 'Look at them go!' over the windmill lane's badge). While she speaks, a badge or plate that meets
 * her line moves it to the next clear corner (eased by CSS).
 */
/** Plan item 806: Cath's line outranks a reward number: the 2D field keeps its '+N's off her bubble's box. */
function shareSayBox(): void {
  if (!renderer || is3D(renderer)) return;
  const el = ui.cathBark;
  const r = el.hidden || el.classList.contains("leaving") ? null : el.getBoundingClientRect();
  const c = ui.canvas.getBoundingClientRect();
  renderer.sayBox = r && r.width ? { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height } : null;
}

function recheckBark(g: Game): void {
  const el = ui.cathBark;
  // (item 866: a docked line is off the field: nothing there drives under it)
  if (el.hidden || el.classList.contains("leaving") || !barkShown || el.dataset.dock !== undefined) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const meets = barkHard(ui.canvas.getBoundingClientRect()).some((b) => b.x < r.right && b.x + b.w > r.left && b.y < r.bottom && b.y + b.h > r.top);
  // (876: and the placed towers, against the line's planned box (its entrance scales it): a 3D camera still easing
  // after she spoke can slide a tower under her line)
  const p = barkShown.box;
  if (meets || builtPlotBoxes(g).some((b) => b.x < p.x + p.w && b.x + b.w > p.x && b.y < p.y + p.h && b.y + b.h > p.y)) placeBark(g);
}

function placeBark(g: Game): void {
  const el = ui.cathBark;
  const field = ui.stage.getBoundingClientRect();
  if (!field.width) return;
  const canvas = ui.canvas.getBoundingClientRect();
  // The field's own box: the canvas where it sits inside the stage.
  const fx = Math.max(field.left, canvas.left);
  const fy = Math.max(field.top, canvas.top);
  const fr = Math.min(field.right, canvas.right || field.right);
  const fb = Math.min(field.bottom, canvas.bottom || field.bottom);
  const hard = barkHard(canvas);
  const me = cathBox(g, field);
  const soft: Array<Box & { k?: number }> = [...builtPlotBoxes(g)];
  if (me) soft.push({ x: me.x + field.left, y: me.y + field.top, w: me.w, h: me.h });
  // Plan item 791: the act's painted margin pieces too, its buildings (Rivermead's water mills, a beach hut) weighing
  // 40x their area (still well under a lane's 1000x): at l34 her bubble sat in a corner over a mill (2D only: the 3D
  // world paints its own margins).
  if (!is3D(renderer!) && lastMargin)
    for (const p of lastMargin.pieces) soft.push({ x: canvas.left + p.x - p.w / 2, y: canvas.top + p.y - p.h / 2, w: p.w, h: p.h, k: MARGIN_BUILDINGS.has(p.kind) ? 40 : 1 });
  // Plan item 837 (hedge-l34-2d-D: 'Look at them go!' over the lock): the level's landmarks (a lock, a mill, a
  // bridge) weigh 4x their area, so her line keeps off the field's set pieces before the open grass.
  const scenery = sceneryCells(g.level);
  if (scenery.size) for (const b of cellBoxes(g, (c, r) => scenery.has(`${c},${r}`))) soft.push({ ...b, k: 4 });
  const area = { x: fx, y: fy, w: fr - fx, h: fb - fy };
  const lanes = laneBoxes(g);
  delete el.dataset.narrow;
  delete el.dataset.dock;
  let spot = barkCorner(area, { w: el.offsetWidth, h: el.offsetHeight }, lanes, hard, soft);
  // Plan item 845: where no spot clears the lane and every counter (l34 on a phone), her line narrows to more lines.
  if (spot.cost >= 1e3) {
    el.dataset.narrow = "";
    const thin = barkCorner(area, { w: el.offsetWidth, h: el.offsetHeight }, lanes, hard, soft);
    if (thin.cost < spot.cost) spot = thin;
    else delete el.dataset.narrow;
  }
  // Plan item 866: no spot on the field clear of every tower (and the counters): she says it off the field, in the
  // phone's bench strip above the tray or under Coming up at D, her face chip kept so it still reads as her voice.
  const towers = builtPlotBoxes(g);
  const meets = (b: Box) => b.x < spot.x + spot.w && b.x + b.w > spot.x && b.y < spot.y + spot.h && b.y + b.h > spot.y;
  if (forceBarkDock || spot.cost >= 1e12 || towers.some(meets)) {
    delete el.dataset.narrow;
    el.dataset.dock = "";
    // (and every counter: plan1205e's dock sat on l34 P's round rosette, E2E 6e460e0e hedgerow-labels)
    const at = barkDock(canvas, { w: el.offsetWidth, h: el.offsetHeight }, [...towers, ...lanes, ...barkHard(canvas, true)]);
    if (at) {
      el.style.setProperty("--at-x", `${Math.round(at.x)}px`);
      el.style.setProperty("--at-y", `${Math.round(at.y)}px`);
      document.body.toggleAttribute("data-bark-dock", true);
      barkShown = { text: el.querySelector("p")!.textContent ?? "", kind: el.dataset.kind as BarkKind, box: { ...at, w: el.offsetWidth, h: el.offsetHeight } };
      shareSayBox();
      return;
    }
    delete el.dataset.dock;
    if (spot.cost >= 1e3) el.dataset.narrow = "";
    // (plan1205e: on a phone with no clear spot, on the field's foot or anywhere on it, she keeps the line to
    // herself: it would sit on a tower, and under the field are the tray's cards.)
    if (DOCK_QUERY.matches && (forceBarkDock || towers.some(meets))) {
      clearTimeout(barkTimer);
      el.hidden = true;
      document.body.removeAttribute("data-bark-dock");
      barkShown = null;
      return;
    }
  }
  document.body.removeAttribute("data-bark-dock");
  el.style.setProperty("--at-x", `${Math.round(spot.x - field.left)}px`);
  el.style.setProperty("--at-y", `${Math.round(spot.y - field.top)}px`);
  el.dataset.corner = spot.corner;
  barkShown = { text: el.querySelector("p")!.textContent ?? "", kind: el.dataset.kind as BarkKind, box: { x: spot.x, y: spot.y, w: spot.w, h: spot.h } };
  shareSayBox();
}

/**
 * Plan item 866: where her docked line goes (viewport px, the line fixed there), or null when there's no room off the
 * field. Upright phone: on the field's foot, right-aligned to the 'Next: Round' grip, its bottom on the tray's top
 * edge, where no tower or lane is under it (`keepOff`). D: under the panel's Coming up / notebook tab bar (or the round group's last part), inside the
 * panel and clear of the controls.
 */
function barkDock(canvas: DOMRect, size: { w: number; h: number }, keepOff: Box[] = []): Box | null {
  const panel = ui.panel.getBoundingClientRect();
  if (!panel.width || !panel.height) return null;
  const free = (b: Box) =>
    b.y >= canvas.bottom - 0.5 || b.x >= canvas.right - 0.5 || b.x + b.w <= canvas.left + 0.5 || b.y + b.h <= canvas.top + 0.5;
  let at: Box | null = null;
  if (DOCK_QUERY.matches) {
    const grip = ui.panel.querySelector<HTMLElement>(".drawer-handle")?.getBoundingClientRect();
    const right = grip?.width ? grip.right : panel.right - 8;
    // (plan1205e hedge-l34-2d-P: under the field it sat over the tray's tower cards, which you tap: it now stands on
    // the field's foot, its bottom on the tray's top edge, and only where no tower or lane is under it.)
    const foot = Math.min(panel.top, canvas.bottom) - 4;
    // (E2E 6e460e0e: the round's rosette or a depot board can stand there too: she slides left along the foot to the
    // first clear place, right-aligned to the grip first.)
    const y = foot - size.h;
    if (y < canvas.top) return null;
    for (let x = Math.max(panel.left + 4, right - size.w); x >= panel.left + 4 - 0.5; x -= 8) {
      const box = { x, y, w: size.w, h: size.h };
      const meets = (b: Box) => b.x < box.x + box.w && b.x + b.w > box.x && b.y < box.y + box.h && b.y + b.h > box.y;
      if (!keepOff.some(meets)) return box;
    }
    return null;
  } else {
    // Under Coming up's tabs, or (a round on, Coming up folded away) under the round's ticket: the group's last part.
    // Right under the tab bar (over its page for the 2.5 s), else under the group's last part.
    const bar = ui.panel.querySelector<HTMLElement>(":scope > .round-group > .field-tabs > .field-tabbar");
    const parts = [...ui.panel.querySelectorAll<HTMLElement>(":scope > .round-group > *")].filter((e) => e.getClientRects().length > 0);
    const anchor = bar?.getClientRects().length ? bar : parts.at(-1);
    const r = anchor?.getBoundingClientRect();
    if (!r) return null;
    const w = Math.min(size.w, panel.width - 16);
    const controls = document.querySelector<HTMLElement>(".controls")?.getBoundingClientRect();
    const foot = Math.min(controls?.top ?? panel.bottom, panel.bottom) - 4;
    at = { x: Math.max(panel.left + 8, r.left), y: r.bottom + 10, w, h: size.h };
    if (at.y + at.h > foot) return null;
  }
  return free(at) ? at : null;
}

function onEvents(g: Game, evs: GameEvent[]): void {
  noteSlowers(g);
  let shots = 0;
  let gusts = 0;
  const knocks: number[] = [];
  let peeled = false;
  for (const ev of evs) {
    switch (ev.type) {
      case "knock":
        knocks.push(RUNG_STEP[ev.from] ?? 3);
        if (!ev.to && barkGate.knock(performance.now() / 1000)) bark(g, "combo");
        if (ev.to) peeled = true;
        // Fleet pays a Mark a layer. Plan item 884: every layer's Marks fly to the purse (the field shows no '+N').
        if (ev.n > 0) queueCoins(ev.x, ev.y, ev.n);
        break;
      case "crown": {
        // A Crown is a moment: a gold banner and a stinger (the camera beat is the banner's 1 s).
        banner(ev.name, "Crown", false, "hero");
        sfx.playBoss();
        haptic.boss();
        break;
      }
      case "wreck":
        banner(`${ENEMIES[ev.kind].name.toUpperCase()} WRECKED`, `+${ev.marks} layers`);
        sfx.playKill(true);
        haptic.boss();
        if (!REDUCED) slowUntil = performance.now() + 80;
        break;
      case "closeCall":
        banner("Close call!", "Popped at the gate", false, "leak");
        if (!REDUCED) slowUntil = performance.now() + 400;
        break;
      case "shot":
        if (shots++ < 2 && attackVoice(performance.now())) sfx.playShot(ev.kind, !!ev.crit);
        {
          const now = performance.now();
          countHit(g, ev.tower);
          lastAttack.set(ev.tower, now);
          attacks++;
          ui.stage.dataset.attack = String(attacks);
          publishAttacks(now);
        }
        break;
      case "kill":
        if (barkGate.knock(performance.now() / 1000)) bark(g, "combo");
        // Fleet: the last layer's pop already sounded (its Mark came with the knock); bosses still crash.
        if (ev.bounty > 0 || isBig(ev.kind)) sfx.playKill(isBig(ev.kind));
        if (ev.bounty > 0) queueCoins(ev.x, ev.y, ev.bounty);
        // Defeat vignette: a beat of slow motion, a gold banner and a word from Cath.
        if (isBig(ev.kind) && !player) {
          banner(`${ENEMIES[ev.kind].name} is beaten`, "The lane is quiet again", true, "hero");
          say(`That's the last of ${ENEMIES[ev.kind].name}. Tea, everyone?`);
          if (!REDUCED) slowUntil = performance.now() + 900;
          bossDefeat();
        }
        break;
      case "leak":
        bark(g, "leak");
        doorstepLeak(doorstep);
        hostFeel("worried");
        if (ev.kind) runLeaks.push({ kind: ev.kind, lost: ev.lost ?? 1, round: waveNo(g, g.wave) });
        sfx.playLeak();
        haptic.leak();
        // The first leak of a round gets a moment of slow motion and a banner naming the cause; on the Fleet so
        // does the first leak of each further cause in it (scouts after a filler leak still get named).
        if (leakCauses.wave !== g.wave) {
          leakCauses.wave = g.wave;
          leakCauses.seen.clear();
        }
        if (ev.kind && !player && !leakCauses.seen.has(isFleet(g.level) ? (ev.cause ?? "damage") : "any")) {
          leakCauses.seen.add(isFleet(g.level) ? (ev.cause ?? "damage") : "any");
          if (isFleet(g.level)) {
            // Hedgerow 2 section 2: the property that got through, what it cost, and the key to it.
            const r = fleetLeakReport({ kind: ev.kind, pm: ev.pm, lost: ev.lost, cause: ev.cause });
            banner(r.title, r.sub, false, "leak");
            say(`${r.title}. ${r.sub}`);
            haptic.leakReport();
            if (!REDUCED) slowUntil = performance.now() + 600;
          } else leakReport(g, ev.kind, !!ev.dropped, ev.lost ?? 0);
        }
        if (g.goodwill <= g.maxGoodwill / 2 && g.goodwill > 0) {
          // When the leak report named a property, Cath backs it up rather than giving generic advice that
          // would contradict it (hedges don't help against stealth).
          const lock = isFleet(g.level) && ev.cause && ev.cause in PROPERTIES ? PROPERTIES[ev.cause as keyof typeof PROPERTIES] : null;
          tip(
            `low-${g.level.id}`,
            lock ? `They're getting through! ${lock.why} ${lock.key}` : "They're getting through! Hedges near the farmhouse, and between waves move me to the end of the lane.",
            "worried",
            true,
          );
        }
        break;
      case "wave": {
        doorstepRound(doorstep);
        sfx.playWave();
        const groups = g.level.waves[ev.wave - 1] ?? [];
        const kinds = waveSummary(groups).map((x) => x.kind);
        const boss = kinds.find((k) => isBig(k));
        if (boss) {
          bark(g, "boss");
          bossIntro(boss);
          sfx.playBoss();
          haptic.boss();
        } else if (isFleet(g.level) && g.level.book) {
          // Fleet levels name the Round Book's round and read its one-line card.
          const r = g.level.book.from + ev.wave - 1;
          const page = roundFor(g.level.id, r);
          if (page?.spike) sfx.playSpike();
          banner(`Round ${r}${page ? `: ${page.theme}` : ""}`, ev.early ? `Stacked early · +${ev.early} Marks` : page ? cardBody(page.card) : `Round ${r} of ${lastNo(g)}`, false, "round");
          roundCall(g, ev.wave);
        } else {
          banner(`Wave ${ev.wave}`, ev.early ? `Stacked early · +${ev.early} Marks` : `of ${g.level.waves.length}`);
          roundCall(g, ev.wave);
        }
        // Plan item 479: the last round is called as a showdown: a ribbon unrolls over the field, Cath squares up,
        // the music goes to its top layer (a boss round keeps its boss banner: the boss is already the finale).
        if (ev.wave === g.level.waves.length && !player) {
          showdown = true;
          ui.stage.dataset.showdown = "";
          if (!boss) banner("Last round", ui.banner.querySelector("span")?.textContent ?? "", false, "showdown");
          hostFeel("determined");
          // (in her bubble, as her other lines: `say` alone only reached the screen reader)
          tip("showdown", "Last lot. Hold the lane and the field is ours.", "determined", true);
        }
        // Let the round's banner say its piece first: the new-unit card follows it rather than stacking on it.
        introduce(kinds, ev.wave);
        if (ev.early) {
          earlyCalls += 1;
          stackedWave = ev.wave;
        }
        break;
      }
      case "cleared":
        sfx.playCleared();
        // Plan item 480: after a clean round the neighbours cart one of Hollowell's parcels back off the step.
        if (doorstepCleared(doorstep) && !player && ev.wave < g.level.waves.length) say("The neighbours are taking one of those parcels back to Hollowell.");
        if (ev.wave < g.level.waves.length) roundRosette(g, waveNo(g, ev.wave), ev.reward, !runLeaks.some((l) => l.round === waveNo(g, ev.wave)));
        // Plan item 942: a clean round gets one short line from her as the lane clears (a leaked one, her debrief below)
        // (one Cath voice at a time: on an upright phone her docked line opens between rounds and speaks for her)
        if (ev.wave < g.level.waves.length && !runLeaks.some((l) => l.round === waveNo(g, ev.wave)) && !uprightPhone()) bark(g, "cleared");
        // Plan item 135: a round that leaked gets Cath's debrief on the field.
        if (ev.wave < g.level.waves.length && !player) {
          const leaked = runLeaks.filter((l) => l.round === waveNo(g, ev.wave)).at(-1);
          if (leaked) debriefLeaks(g, leaked.kind);
        }
        break;
      case "pie":
        bark(g, "pie");
        break;
      case "neighbours":
        tip("neighbours", "The neighbours are in the lane. Nothing on wheels gets past them for ten seconds.", "determined");
        break;
      case "rally":
        tip("rally", "Come on, all of you! Everything fires faster for a few seconds.", "delighted");
        bark(g, "rally");
        break;
      case "lastOrders":
        banner("Last orders, please!", `${ev.hit} Plants take a hit`, false, "small");
        break;
      case "swing":
        sfx.playSwing();
        break;
      case "heroDown":
        sfx.playHeroDown();
        tip("down", "Oof. Give me a few seconds. They hit harder than they look.", "worried");
        break;
      case "heroUp":
        break;
      case "heroLevel":
        // Plan item 681: no banner over the battle (it covered the lane mid-round): a badge rises from her and flies to
        // her button, which takes the new number.
        levelBadge(game, ev.level);
        // Plan item 492: her rosette stamps the new number and the leaves spiral (2D); tests read the level here.
        ui.stage.dataset.heroLevel = String(ev.level);
        (renderer as { levelUp?: () => void } | null)?.levelUp?.();
        hostFeel("delighted");
        break;
      case "injunction":
        sfx.playInjunction();
        break;
      case "split":
        break;
      case "gust":
        if (gusts++ < 1 && attackVoice(performance.now())) sfx.playGust();
        countHit(g, ev.tower);
        lastAttack.set(ev.tower, performance.now());
        break;
      case "pop":
        sfx.playPop();
        tip("pop", "Bubble wrap! Single shots barely dent it. Splash (bees, ponds, the Seed Cannon), gusts and my pies burst it.", "determined");
        break;
      case "rankUp":
        toast(`${TOWERS[g.towers.find((t) => t.id === ev.tower)?.kind ?? "scarecrow"].name} is a veteran now: ${"★".repeat(ev.rank)}`);
        break;
      case "merge":
        banner(MEGAS[ev.mega].name, "Megastructure raised", false, "hero");
        sfx.playUpgrade();
        haptic.boss();
        break;
      case "ambush":
        banner("Ambush!", `${ENEMIES[ev.kind].name}s are lying in wait halfway down the lane.`);
        tip("ambush", "Scouts say some of them are hiding partway down the lane. The red ring marks the spot: cover it.", "worried");
        break;
      case "duel":
        sfx.playBoss();
        haptic.boss();
        say(`Cath squares up to ${ENEMIES[ev.kind].name}. Tap Strike when the pin is in the gold.`);
        break;
      case "duelStrike":
        sfx.playSwing();
        if (ev.quality >= 0.85) haptic.upgrade();
        break;
      case "duelEnd":
        toast(ev.perfect ? `Perfect duel! The ${ENEMIES[ev.kind].name} loses a tenth of its health, and you pocket 150 Marks.` : ev.won ? `Cath wins the duel: the ${ENEMIES[ev.kind].name} reels.` : "Cath's knocked back. She'll be up in a moment.");
        break;
      case "flood":
        if (ev.warn) banner("The river's rising", "Next wave it floods the plots by the ford. Only Duck Ponds will stand there.");
        else {
          banner("Flood!", "The plots by the ford are under water; anything but a pond is washed out for a while.", true);
          haptic.boss();
        }
        break;
      case "bridge":
        if (ev.open) tip("bridge", "The swing bridge is up! Nothing crosses while it's open, so they bunch up in front of it. Splash them there.", "determined");
        break;
      case "bossPhase":
        // Plan item 952: the boss bar's 66% and 33% marks: Cath calls it.
        bark(g, "phase");
        break;
      case "bossMove":
        sfx.playBossMove(ev.move);
        toast(ev.text);
        if (ev.towers.length) tip("boss-move", "Bosses have tricks. Knocked-out towers come back in a few seconds; a pie or an Injunction buys time.", "determined");
        break;
    }
  }
  if (knocks.length) {
    sfx.playKnocks(knocks);
    // The first time something actually peels down a rung (not a courier vanishing), say what happened.
    if (peeled && isFleet(g.level)) tip("knock", "Every pop knocks a layer off and pays a Mark. A hatchback peels down to a courier; vans peel to hatchbacks.", "delighted");
  }
}

/** Phones: x5 steps down to x3 while the lane is crowded, so a big cascade doesn't cost frames (section 5). */
const PHONE_BUSY = Math.round(LIVE_CAP * 0.85);
const coarse = (() => {
  try {
    return window.matchMedia("(pointer: coarse)");
  } catch {
    return null;
  }
})();
function runSpeed(g: Game): number {
  const capped = speed > 3 && !!coarse?.matches && g.enemies.length >= PHONE_BUSY;
  ui.btnSpeed.classList.toggle("capped", capped);
  return capped ? 3 : speed;
}

// Plan item 152: the level's twists you can see on the field. A flood that's up marks the stage
// `data-twist-active~="flood"` with the count of plots under it (the renderers draw the water); a fog level's
// sea fret is a drifting layer over the field (`.field-fog`) that thickens as the round runs.
// Plan item 157: Hollowell's depot at each gate (2D, where the field has a margin beside the gate wide enough for
// a 2 x 2-cell depot clear of every plot). Its departures board shows the next round's count; the rep's mood follows
// the last round (smug, then gleeful after a leak or rattled after a clean one).

let depotLeaksAtStart = 0;
let depotMood: RepMood = "smug";
let depotJudged = 0;
let depotKey = "";
let depotLevel = -1;
function syncDepots(g: Game): void {
  const layer0 = document.getElementById("depots");
  const show = !!renderer && g.phase !== "won" && g.phase !== "lost";
  // Plan item 955: at a win the depots go but Hollowell's speaker stays a moment, slumped at the lectern.
  const slumped = g.phase === "won" ? layer0?.querySelector<HTMLElement>(".field-pell") : null;
  if (!show && slumped) {
    if (slumped.dataset.pellPose !== "slump") {
      for (const el of layer0!.querySelectorAll(":scope > :not(.field-pell)")) el.remove();
      slumped.dataset.pellPose = "slump";
      slumped.querySelector(".field-pell-line")?.toggleAttribute("hidden", true);
    }
    depotKey = "";
    if (renderer && !is3D(renderer)) { (renderer as Renderer).depotLanes.clear(); (renderer as Renderer).roadLanes.clear(); (renderer as Renderer).depotBoxes = []; }
    return;
  }
  if (!show) {
    layer0?.remove();
    depotKey = "";
    if (renderer && !is3D(renderer)) { (renderer as Renderer).depotLanes.clear(); (renderer as Renderer).roadLanes.clear(); (renderer as Renderer).depotBoxes = []; }
    return;
  }
  // The mood: each time a round is over (the round counter moves on and the field is between rounds), compare the
  // leaks with the last time he judged. A new level starts him smug.
  const L0 = g.level;
  if (depotLevel !== L0.id) {
    depotLevel = L0.id;
    depotMood = "smug";
    depotJudged = g.wave;
    depotLeaksAtStart = g.leaks ?? 0;
  } else if (betweenRounds(g) && g.wave !== depotJudged) {
    depotMood = repMood(depotLeaksAtStart, g.leaks ?? 0);
    depotJudged = g.wave;
    depotLeaksAtStart = g.leaks ?? 0;
  }
  // The door rolls up as a round's convoy pulls out of it (the first 2.5 s of a wave).
  const doorOpen = g.phase === "wave" && g.waveClock < 2.5;
  // Plan item 479: through the last round the shutter stays fully up and the rep stands out at the door (2D and 3D).
  const standOut = showdown && g.phase === "wave";
  if (renderer && "showdown" in renderer) (renderer as { showdown: boolean }).showdown = standOut;
  if (renderer && is3D(renderer)) {
    // 3D: the depot is in the world (buildDepot); its rep leans out over its roof as a small overlay.
    const canvas3 = ui.stage.querySelector("#canvas")!.getBoundingClientRect();
    const stage3 = ui.stage.getBoundingClientRect();
    const hudFoot = document.querySelector("#screen-play .hud")?.getBoundingClientRect().bottom ?? stage3.top;
    const reps = renderer
      .depotRects()
      // Plan item 479: in the showdown he stands at the door (the depot's foot), stepping down from the roof.
      .map((d, i) => ({
        x: canvas3.left - stage3.left + (standOut ? d.doorX : d.roofX),
        y: canvas3.top - stage3.top + (standOut ? d.doorY : d.roofY),
        fromX: standOut ? d.roofX - d.doorX : 0,
        fromY: standOut ? d.roofY - d.doorY : 0,
        w: d.w,
        lane: i,
      }))
      .filter((d) => d.x > 0 && d.x < canvas3.width && d.y > 0 && d.y < canvas3.height)
      // Plan item 200: on an upright phone the depot's roof can sit under the top bar; the rep stands down there
      // rather than show a headless suit under the bar.
      .filter((d) => d.y - 1.1 * Math.max(24, Math.min(40, d.w * 0.28)) >= hudFoot - stage3.top);
    // Plan item 479: a moving camera only moves the reps (their elements are kept, so the showdown's step down from the
    // roof isn't restarted by every frame of a camera move); the mood, the showdown or the lanes in frame rebuild them.
    const place = (el: HTMLElement, d: (typeof reps)[number]): void => {
      el.style.setProperty("--x", `${Math.round(d.x)}px`);
      el.style.setProperty("--y", `${Math.round(d.y)}px`);
      el.style.setProperty("--size", `${Math.round(Math.max(24, Math.min(40, d.w * 0.28)))}px`);
      if (standOut) {
        el.style.setProperty("--from-x", `${Math.round(d.fromX)}px`);
        el.style.setProperty("--from-y", `${Math.round(d.fromY)}px`);
      }
    };
    const key3 = `3d|${depotMood}|${standOut}|${reps.map((d) => d.lane).join(";")}`;
    if (key3 === depotKey && layer0) {
      const els = layer0.querySelectorAll<HTMLElement>(".depot-3d");
      reps.forEach((d, i) => els[i] && place(els[i], d));
      placePell3d(layer0, canvas3, stage3, hudFoot);
      return;
    }
    depotKey = key3;
    let layer3 = layer0;
    if (!layer3) {
      layer3 = document.createElement("div");
      layer3.id = "depots";
      layer3.className = "depots";
      layer3.setAttribute("aria-hidden", "true");
      ui.stage.querySelector("#fx-layer")?.before(layer3);
    }
    layer3.replaceChildren(
      ...reps.map((d) => {
        const el = document.createElement("div");
        el.className = "depot depot-3d";
        el.dataset.depot = String(d.lane);
        el.dataset.repMood = depotMood;
        place(el, d);
        el.toggleAttribute("data-showdown", standOut);
        // (On the roof he stands in its hatch; at the door, out of it.)
        el.innerHTML = `<span class="depot-rep">${repSvg(depotMood, !standOut)}</span>`;
        return el;
      }),
    );
    placePell3d(layer3, canvas3, stage3, hudFoot);
    return;
  }
  const r = renderer as Renderer;
  const L = g.level;
  const c00 = r.cellCenter(0, 0);
  const c11 = r.cellCenter(1, 1);
  if (!c00 || !c11) return;
  const cell = c11.x - c00.x;
  const size = Math.round(cell * 2);
  const canvas = ui.stage.querySelector("#canvas")!.getBoundingClientRect();
  const stage = ui.stage.getBoundingClientRect();
  // Plan item 748: between rounds each board counts its lane's next round ('12 next'); during a round, its vehicles
  // still to leave ('5 to go', as the 3D depot's plate), dimmed once the last has pulled out (both read '0 next'
  // mid-round, which said nothing about the convoy on the lane).
  const going = g.phase === "wave" && !betweenRounds(g);
  const counts = [0, 0];
  if (going) for (const q of g.spawnQueue) counts[q.lane ? 1 : 0]!++;
  else if (L.waves[g.wave]) for (const q of waveSpawns(g, L.waves[g.wave]!, g.wave + 1)) counts[(q as { lane?: number }).lane ? 1 : 0]!++;
  // Plan item 989: and those stacked behind its gate, still to pull out (their '×45' chip stood beside the board as a
  // second unlabelled number; the renderer stands it down for a lane with a depot).
  if (going) for (const lane of [0, 1]) counts[lane]! += r.waitingAt(lane);
  const lanes = [L.path, L.path2].map((path, i) => ({ path, i })).filter((l) => !!l.path);
  const spots: Array<{ x: number; y: number; count: number; lane: number; size: number; jetty: boolean; yard?: { x: number; y: number; w: number; h: number } | null }> = [];
  // Plan item 246: where no margin holds the full two-cell depot, a smaller one (1.3 cells, 48 px at least) is tried.
  const sizes = [size, Math.max(48, Math.round(cell * 1.3))].filter((v, k, a) => k === 0 || v < a[0]!);
  // Plan item 576: an upright phone keeps a strip of the act's land at the gate (render.ts PHONE_STRIP); a depot
  // sized to that strip stands in it, off the lane, rather than on the lane's mouth.
  if (canvas.width < 600 && canvas.height > canvas.width) sizes.push(PHONE_DEPOT);
  // Plan item 795: placed by theme.ts's depotSpots (pure, unit-tested over every level): in a margin that holds the
  // whole building, on its own lot beside the road with a forecourt to it (it used to stand across the lead-in).
  const layout2 = { width: canvas.width, height: canvas.height, cell, offX: r.view.offX, offY: r.view.offY };
  for (const sp of depotSpots(L, layout2, sizes)) {
    const dx = canvas.left - stage.left, dy = canvas.top - stage.top;
    const yard = sp.yard ? { x: sp.yard.x - sp.x, y: sp.yard.y - sp.y, w: sp.yard.w, h: sp.yard.h } : null;
    spots.push({ x: sp.x + dx, y: sp.y + dy, count: counts[sp.lane]!, lane: sp.lane, size: sp.size, jetty: sp.jetty, yard });
  }
  // Plan item 391: a gate with no margin wide enough (an upright phone's l21, its field edge to edge) still gets its
  // depot: a small one on the lane's mouth (theme.ts's mouthDepot, which also leaves the painted sign off there).
  const mouths = new Map<number, number>();
  for (const { path, i } of lanes) {
    if (spots.some((sp) => sp.lane === i)) continue;
    const m = mouthDepot(L, path!, { width: canvas.width, height: canvas.height, cell, offX: r.view.offX, offY: r.view.offY });
    if (m) {
      spots.push({ x: canvas.left + m.x - stage.left, y: canvas.top + m.y - stage.top, count: counts[i]!, lane: i, size: m.size, jetty: false });
      // Plan item 403: the queue waits past the depot, not under it (its last van sat half under the shed at P).
      mouths.set(i, m.cell + (m.size / cell) / 2 + 0.2);
    }
  }
  r.depotLanes = new Set(spots.map((sp) => sp.lane));
  // (plan item 989: each depot counts its lane's vehicles on the road: beside a big board's 'to go', on a small one's front)
  r.roadLanes = new Set(spots.map((sp) => sp.lane));
  r.depotMouths = mouths;
  // Plan item 537: the depots' boxes in the canvas's CSS px, so the queue's name tag keeps off them (it lay under the
  // upper depot at D l34).
  // (with the rep, who stands outside a tiny depot's wall: item 246)
  r.depotBoxes = spots.map((sp) => ({ x: sp.x + stage.left - canvas.left, y: sp.y + stage.top - canvas.top, w: sp.size * (sp.size < 72 ? 1.28 : 1), h: sp.size }));
  // Plan item 838: and a phone board docked beside its building (the chips and tags keep off it too).
  r.depotBoxes.push(...dockedBoards);
  if (pellBox) r.depotBoxes.push(pellBox);
  // Toggled in place, not rebuilt: rebuilding the depots' SVG in the round's call frame delayed that frame.
  if (layer0) for (const el of layer0.querySelectorAll<HTMLElement>(".depot")) el.toggleAttribute("data-showdown", standOut);
  // (The counts are written in place below, not keyed: a rebuild per vehicle leaving would redo the SVG each spawn.)
  const key = `${L.id}|${size}|${depotMood}|${doorOpen}|${spots.map((s) => `${Math.round(s.x)},${Math.round(s.y)},${s.size},${s.jetty},${s.yard ? Math.round(s.yard.y) : "-"}`).join(";")}`;
  const writeBoards = (root: HTMLElement): void => {
    for (const sp of spots) {
      const el = root.querySelector<HTMLElement>(`.depot[data-depot="${sp.lane}"]`);
      const board = el?.querySelector<HTMLElement>(".depot-board");
      if (!el || !board) continue;
      const n = String(sp.count);
      const word = going ? " to go" : " next";
      if (board.dataset.depotCount !== n) {
        const was = board.dataset.depotCount;
        board.dataset.depotCount = n;
        const b = board.querySelector("b")!;
        b.textContent = n;
        // Plan item 916: a clinical tick as the count steps down: 120 ms, linear, no overshoot; none under reduced motion
        if (was !== undefined && Number(n) < Number(was) && !matchMedia("(prefers-reduced-motion: reduce)").matches)
          // (plan item 1005: no fade in the step: at 0.55 the count read 3.6:1 grey on the white whenever a shot or a
          // busy lane caught a tick; the drop alone marks it)
          b.animate([{ transform: "translateY(-0.18em)" }, { transform: "none" }], { duration: 120, easing: "linear" });
      }
      const w = board.querySelector<HTMLElement>(".depot-next")!;
      if (w.textContent !== word) w.textContent = word;
      // Plan item 989: the lane's vehicles out on the road, labelled, beside the board's 'to go', a van before it (the lane's swarm
      // badge, an unlabelled '52' bubble a cell off the depot, stands down for a lane with a depot).
      const road = board.querySelector<HTMLElement>(".depot-road");
      if (road) {
        const on = 0; // (plan item 989: the count stands on the depot's front instead, below)
        road.hidden = on === 0;
        // (empty while hidden, so the board's text stays '12 next' between rounds)
        if (!on) road.replaceChildren();
        else {
          if (!road.firstChild) road.innerHTML = `${ROAD_VAN}<b></b>`;
          const rb = road.querySelector("b")!;
          if (rb.textContent !== String(on)) rb.textContent = String(on);
        }
        board.toggleAttribute("data-road", on > 0);
      }
      // (a small board, a phone's docked beside its depot, keeps one width: the van and its count stand on the depot's
      // own front instead, inside the building, off the towers the board's dock keeps clear of)
      const out = el.querySelector<HTMLElement>(".depot-out");
      if (out) {
        const on = going ? r.roadCounts[sp.lane] ?? 0 : 0;
        out.hidden = on === 0;
        if (on && !out.firstChild) out.innerHTML = `${ROAD_VAN}<b></b>`;
        const ob = out.querySelector("b");
        if (ob && ob.textContent !== String(on)) ob.textContent = String(on);
      }
      board.toggleAttribute("data-going", going);
      el.toggleAttribute("data-spent", going && sp.count === 0);
      el.toggleAttribute("data-going", going);
    }
  };
  if (key === depotKey) {
    if (layer0) writeBoards(layer0);
    return;
  }
  depotKey = key;
  let layer = layer0;
  if (!layer) {
    layer = document.createElement("div");
    layer.id = "depots";
    layer.className = "depots";
    layer.setAttribute("aria-hidden", "true");
    ui.stage.querySelector("#fx-layer")?.before(layer);
  }
  layer.replaceChildren(
    ...spots.map((sp) => {
      const el = document.createElement("div");
      el.className = "depot";
      el.dataset.depot = String(sp.lane);
      el.dataset.repMood = depotMood;
      el.toggleAttribute("data-door-open", doorOpen);
      el.toggleAttribute("data-showdown", standOut);
      el.style.setProperty("--x", `${Math.round(sp.x)}px`);
      el.style.setProperty("--y", `${Math.round(sp.y)}px`);
      el.style.setProperty("--size", `${sp.size}px`);
      // Plan item 160: a phone's small depot shows the count alone ('485 NEXT' overflowed its board at 12 px).
      el.toggleAttribute("data-small", sp.size < 100);
      el.toggleAttribute("data-tiny", sp.size < 72);
      el.toggleAttribute("data-jetty", sp.jetty);
      // Plan item 166: a quiet gate reads "0 next" (a bare dash read as a broken board).
      // Plan item 336: as the shutter rolls up on Go, the round's lead vehicle noses out of the door (a fade under
      // reduced motion), then the convoy takes over on the lane.
      const lead = doorOpen ? (L.waves[g.wave - 1] ?? []).find((gr) => ((gr as { lane?: number }).lane ? 1 : 0) === sp.lane)?.enemy ?? L.waves[g.wave - 1]?.[0]?.enemy : undefined;
      // Plan item 795: the forecourt joining the building to its road (behind the building, so the door stands on it).
      const yard = sp.yard ? `<span class="depot-yard"${sp.yard.w > sp.yard.h ? " data-across" : ""}></span>` : "";
      el.toggleAttribute("data-yard", !!sp.yard);
      // Plan item 954 line 6: a forecourt longer than it is wide (a phone's near-side depot, joined up to the road in a
      // thin margin) is a drive, not a loading bay: the bay's hatching on it read as a dark slab.
      el.toggleAttribute("data-drive", !!sp.yard && Math.max(sp.yard.w, sp.yard.h) > Math.min(sp.yard.w, sp.yard.h) * 1.4);
      if (sp.yard) {
        el.style.setProperty("--yard-x", `${Math.round(sp.yard.x)}px`);
        el.style.setProperty("--yard-y", `${Math.round(sp.yard.y)}px`);
        el.style.setProperty("--yard-w", `${Math.round(sp.yard.w)}px`);
        el.style.setProperty("--yard-h", `${Math.round(sp.yard.h)}px`);
      }
      el.innerHTML = `${yard}${sp.jetty ? jettySvg() : ""}${depotSvg()}${lead ? `<img class="depot-lead" src="${enemyIcon(lead)}" alt="">` : ""}<span class="depot-board" data-depot-count="${sp.count}"><b>${sp.count}</b><span class="depot-next"> next</span><span class="depot-road" title="on the road" hidden></span></span><span class="depot-out" title="on the road" hidden></span><span class="depot-rep">${repSvg(depotMood)}</span>`;
      return el;
    }),
  );
  writeBoards(layer);
  // Plan item 838: a phone depot's TO GO board docks beside its building, off the field, its roads and the other
  // depots (on l34 P the lower depot's board stood over the field's foot, on a tower). A mouth depot (item 391) stands
  // on its lane: its board goes under it, on one line, where the margin holds it.
  const cdx = canvas.left - stage.left, cdy = canvas.top - stage.top;
  const lotOf = (sp: (typeof spots)[number]): Box2 => ({ x: sp.x - cdx, y: sp.y - cdy, w: sp.size, h: sp.size });
  // (another depot with its rep, outside a tiny one's wall; and every forecourt, its own too)
  const others = (sp: (typeof spots)[number]): Box2[] =>
    spots.flatMap((o) => {
      const lot = lotOf(o);
      const yard = o.yard ? [{ x: lot.x + o.yard.x, y: lot.y + o.yard.y, w: o.yard.w, h: o.yard.h }] : [];
      return o === sp ? yard : [{ ...lot, w: lot.w * (o.size < 72 ? 1.28 : 1) }, ...yard];
    });
  dockedBoards = [];
  for (const sp of spots) {
    const el = layer.querySelector<HTMLElement>(`.depot[data-depot="${sp.lane}"]`);
    const bd = el?.querySelector<HTMLElement>(".depot-board");
    if (!el || !bd) continue;
    delete el.dataset.dock;
    delete el.dataset.dockAlign;
    if (sp.size >= 100) continue;
    // (measured as it reads mid-round, two lines (or one, under a mouth depot), with room for another digit)
    const going = bd.hasAttribute("data-going");
    bd.setAttribute("data-going", "");
    // (plan item 989: with its van and count beside 'to go', three digits of it, as it reads mid-round)
    const road = bd.querySelector<HTMLElement>(".depot-road")!;
    const roadWas = { hidden: road.hidden, html: road.innerHTML, on: bd.hasAttribute("data-road") };
    if (false as boolean) {
      road.hidden = false;
      road.innerHTML = `${ROAD_VAN}<b>000</b>`;
      bd.setAttribute("data-road", "");
    }
    const size = { w: bd.offsetWidth + 10, h: bd.offsetHeight };
    el.dataset.dock = "under";
    const line = { w: bd.offsetWidth + 10, h: bd.offsetHeight };
    el.dataset.dock = "front";
    const plate = { w: bd.offsetWidth, h: bd.offsetHeight };
    delete el.dataset.dock;
    bd.toggleAttribute("data-going", going);
    road.hidden = roadWas.hidden;
    road.innerHTML = roadWas.html;
    bd.toggleAttribute("data-road", roadWas.on);
    const mouth = mouths.has(sp.lane) ? { lane: sp.lane, line } : undefined;
    const dock = boardDock(L, layout2, lotOf(sp), size, [...others(sp), ...dockedBoards], sp.size < 72 ? 1.28 : 1, mouth);
    // (where the margin can't hold it, a mouth depot's board stands on its roof centred over its own lane, not reaching
    // across the next cell's tower: D l27's met the Radio Mast)
    if (mouth && dock.side !== "under") {
      el.dataset.dock = "over";
      const lot = lotOf(sp);
      // (its bottom where the CSS stands a going board: 78% up a small depot, 62% up a tiny one; item 871: a flat 0.38
      // put the reserved box 11 px under the drawn board at D l27, so the first van out drove onto '371 TO GO')
      // (item 901: a small one's stands on posts at 86%, clear of the cornice; the posts are in its box)
      const over = { x: lot.x + lot.w / 2 - size.w / 2, y: lot.y + lot.h * (sp.size < 72 ? 0.38 : 0.14) - size.h, w: size.w, h: size.h + (sp.size < 72 ? 0 : lot.h * 0.045) };
      // (plan item 916: a tiny mouth depot in the field between two towers, whose roof board would stand on the one
      // above (P l18's '62 TO GO' over a hedge's roots), hangs a count plate on its own front instead, over the HOLLOWELL
      // band, clear of both towers' boxes (1 px inset: flush isn't over))
      const front = { x: lot.x + lot.w / 2 - plate.w / 2, y: lot.y + 2, w: plate.w, h: plate.h };
      const inset = { x: front.x + 1, y: front.y + 1, w: front.w - 2, h: front.h - 2 };
      const slots = sp.size < 72 ? slotBoxes(L, layout2) : [];
      if (slots.some((sl) => boxesMeet(over, sl)) && !slots.some((sl) => boxesMeet(inset, sl))) {
        el.dataset.dock = "front";
        dockedBoards.push(front);
        continue;
      }
      dockedBoards.push(over);
      continue;
    }
    if (dock.side !== "top") el.dataset.dock = dock.side;
    if (dock.align) el.dataset.dockAlign = dock.align;
    dockedBoards.push(dock.box);
  }
  // Plan item 955: Hollowell's man on the field. Pell stands at his glossy lectern beside a depot (theme.ts pellSpot:
  // off the field, the roads, the depots, their forecourts and boards), with the rep's mood: smug, gleeful at a leak,
  // rattled at a wreck.
  const lots = spots.map((sp) => ({ ...lotOf(sp), lane: sp.lane, rep: sp.size < 72 ? 1.28 : 1, yard: sp.yard ? { x: lotOf(sp).x + sp.yard.x, y: lotOf(sp).y + sp.yard.y, w: sp.yard.w, h: sp.yard.h } : null }));
  const at = pellSpot(L, layout2, lots, dockedBoards);
  pellBox = at;
  if (at) {
    const el = document.createElement("div");
    el.className = "field-pell";
    el.dataset.pellMood = depotMood;
    el.style.setProperty("--x", `${Math.round(at.x + cdx)}px`);
    el.style.setProperty("--y", `${Math.round(at.y + cdy)}px`);
    el.style.setProperty("--w", `${at.w}px`);
    el.style.setProperty("--h", `${at.h}px`);
    el.dataset.speaker = fieldSpeaker(game?.level.id ?? 0);
    el.innerHTML = `<span class="field-pell-man">${castSvg(fieldSpeaker(game?.level.id ?? 0), "half")}</span>${lecternSvg()}${pellPropsSvg(fieldSpeaker(game?.level.id ?? 0))}`;
    layer.append(el);
  }
  if (at) r.depotBoxes.push(at);
}
/** Plan item 955 (3D): Pell stands at his lectern on the first in-frame depot's roof, where the rep leaned out (on the
 *  building, so never on a road or the convoy queue; a first try beside it stood him among the lorries), under the top
 *  bar and inside the canvas; the rep gives way to him there. */
function placePell3d(layer: HTMLElement, canvas3: DOMRect, stage3: DOMRect, hudFoot: number): void {
  const r3 = renderer as unknown as { depotRects(): Array<{ x: number; y: number; w: number; h: number; roofX: number; roofY: number }> };
  const { w, h } = pellSize({ width: canvas3.width, height: canvas3.height, cell: 1, offX: 0, offY: 0 });
  let at: { x: number; y: number; lane: number } | null = null;
  for (const [lane, d] of r3.depotRects().entries()) {
    const x = d.roofX - w / 2, y = d.roofY - h * 0.92;
    if (x < 8 || x + w > canvas3.width - 8 || y < hudFoot - canvas3.top + 4 || y + h > canvas3.height - 8) continue;
    at = { x, y, lane };
    break;
  }
  for (const rep of layer.querySelectorAll<HTMLElement>(".depot-3d")) rep.toggleAttribute("data-pell", !!at && rep.dataset.depot === String(at.lane));
  let el = layer.querySelector<HTMLElement>(".field-pell");
  if (!at) {
    el?.remove();
    pellBox = null;
    return;
  }
  if (!el || el.dataset.pellMood !== depotMood || el.dataset.speaker !== fieldSpeaker(game?.level.id ?? 0)) {
    el?.remove();
    el = document.createElement("div");
    el.className = "field-pell field-pell-3d";
    el.dataset.pellMood = depotMood;
    el.dataset.speaker = fieldSpeaker(game?.level.id ?? 0);
    el.innerHTML = `<span class="field-pell-man">${castSvg(fieldSpeaker(game?.level.id ?? 0), "half")}</span>${lecternSvg()}${pellPropsSvg(fieldSpeaker(game?.level.id ?? 0))}`;
    layer.append(el);
  }
  el.style.setProperty("--x", `${Math.round(canvas3.left - stage3.left + at.x)}px`);
  el.style.setProperty("--y", `${Math.round(canvas3.top - stage3.top + at.y)}px`);
  el.style.setProperty("--w", `${w}px`);
  el.style.setProperty("--h", `${h}px`);
  pellBox = { x: at.x, y: at.y, w, h };
}
/** Plan item 955: Pell's box this layout (canvas CSS px), so the queue's tags keep off him too. */
let pellBox: Box2 | null = null;

// Plan item 955 slice 2: his poses and lines. The megaphone through the round call, his watch while the player builds;
// a line on his glossy plate at the round call, a leak (the rep turns gleeful) or a wreck (rattled), never while
// Cath's bark or tip shows (her voice first), at most one every 4 s.
let pellCallSeen = "";
let pellMoodSeen: RepMood = "smug";
let pellN = 0;
let pellSaidAt = -Infinity;
let pellTimer = 0;
function syncPell(g: Game): void {
  const el = document.querySelector<HTMLElement>("#depots .field-pell");
  const call = ui.stage.dataset.roundCall ?? "";
  let cue: PellCue | null = call && call !== pellCallSeen ? "call" : null;
  pellCallSeen = call;
  cue = moodCue(pellMoodSeen, depotMood) ?? cue;
  pellMoodSeen = depotMood;
  if (!el || g.phase === "won") return;
  const pose = call ? "megaphone" : g.phase === "build" || betweenRounds(g) ? "watch" : "";
  if ((el.dataset.pellPose ?? "") !== pose) {
    if (pose) el.dataset.pellPose = pose;
    else delete el.dataset.pellPose;
  }
  const now = performance.now();
  // (her voice first: a bark or tip that comes up while he speaks hides his line)
  const herVoice = !ui.cathBark.hidden || !ui.bubble.hidden;
  if (herVoice) el.querySelector<HTMLElement>(".field-pell-line:not([hidden])")?.toggleAttribute("hidden", true);
  if (!cue || player || now - pellSaidAt < 4000 || herVoice) return;
  pellSaidAt = now;
  let line = el.querySelector<HTMLElement>(".field-pell-line");
  if (!line) {
    line = document.createElement("span");
    line.className = "field-pell-line";
    el.append(line);
  }
  line.textContent = pellLine(cue, pellN++);
  line.dataset.cue = cue;
  line.style.removeProperty("--line-dx");
  line.hidden = false;
  // (kept inside the stage: shifted back in from an edge)
  const lb = line.getBoundingClientRect(), sb = ui.stage.getBoundingClientRect();
  const dx = lb.left < sb.left + 6 ? sb.left + 6 - lb.left : lb.right > sb.right - 6 ? sb.right - 6 - lb.right : 0;
  if (dx) line.style.setProperty("--line-dx", `${Math.round(dx)}px`);
  say(`${SPEAKER_NAME[(el.dataset.speaker as CorpSpeaker | undefined) ?? "pell"]}: ${line.textContent}`);
  clearTimeout(pellTimer);
  pellTimer = window.setTimeout(() => {
    const l = document.querySelector<HTMLElement>("#depots .field-pell-line");
    if (l) l.hidden = true;
  }, 2400);
}
/** Plan item 838: the phone boards docked beside their depots this layout, in the canvas's CSS px. */
let dockedBoards: Box2[] = [];

let twistKey = "";
let twistWarned = "";
function syncTwists(g: Game): void {
  const flood = setPiece(g.level, "flood");
  // Cath calls it on the field in the build before it bites: the round whose Go floods the ford, and a fog
  // level's first build. Once per level and round; the stage says which (data-twist-warn) for tests.
  const warn = g.phase === "build" && !player && !hasTwist(g.level, "nocath")
    ? flood && g.wave + 1 === flood.wave
      ? "flood"
      : hasTwist(g.level, "fog") && g.wave === 0
        ? "fog"
        : ""
    : "";
  const warnKey = warn ? `${g.level.id}:${g.wave}:${warn}` : "";
  if (warnKey !== twistWarned) {
    twistWarned = warnKey;
    if (warn) {
      ui.stage.dataset.twistWarn = warn;
      const line =
        warn === "flood"
          ? "The river's coming over the ford when you press Go. Only Duck Ponds stand by the water: move what you can't lose."
          : "Sea fret's rolled in. Every tower reaches a fifth less, so build closer to the lanes.";
      sayOverride = { text: line, until: performance.now() + Math.max(8000, line.length * 80) };
    } else delete ui.stage.dataset.twistWarn;
  }
  const under = flood ? flood.cells.filter(([c, r]) => flooded(g, c, r)).length : 0;
  const active = [under > 0 ? "flood" : "", hasTwist(g.level, "fog") ? "fog" : ""].filter(Boolean).join(" ");
  const key = `${active}|${under}`;
  if (key === twistKey) return;
  twistKey = key;
  if (active) ui.stage.dataset.twistActive = active;
  else delete ui.stage.dataset.twistActive;
  if (under) ui.stage.dataset.flooded = String(under);
  else delete ui.stage.dataset.flooded;
  let fog = document.getElementById("field-fog");
  if (hasTwist(g.level, "fog")) {
    if (!fog) {
      fog = document.createElement("div");
      fog.id = "field-fog";
      fog.className = "field-fog";
      fog.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 3; i++) fog.appendChild(document.createElement("span"));
      ui.stage.querySelector("#fx-layer")?.before(fog);
    }
  } else fog?.remove();
}

function frame(now: number): void {
  raf = requestAnimationFrame(frame);
  if (!game || !renderer) return;
  placeRing();
  const g = game;
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!paused && !frozen && !introHold && !ui.dlgStory.open && !ui.dlgResult.open && !ui.dlgUnlock.open) {
    if (!player && g.phase === "build" && g.wave > 0 && g.wave < g.level.waves.length && autoNext) {
      // Hold the countdown while the player is choosing something.
      if (!selected && !posting && !aiming) autoLeft -= dt * speed;
      if (autoLeft <= 0) {
        autoLeft = AUTO_SECS;
        doAct({ t: "wave" });
      }
      syncControls();
    } else if (g.phase !== "build") autoLeft = AUTO_SECS;
    // A duel runs in real time, whatever the game speed; a replay runs at least x2.
    const slow = now < slowUntil ? 0.4 : 1;
    acc += dt * (player ? Math.max(2, speed) : g.duel ? 1 : runSpeed(g) * slow);
    let stepped = false;
    while (acc >= STEP) {
      acc -= STEP;
      if (player) player.step();
      else if (recorder) recorder.step(g);
      else stepGame(g);
      stepped = true;
    }
    if (player) {
      ui.replayFill.style.setProperty("--p", String(player.progress));
      if (player.done && !finished) {
        finished = true;
        toast("End of the replay.");
        window.setTimeout(() => {
          if (game === g) leaveLevel();
        }, 2500);
      }
    }
    if (stepped && recorder && !SANDBOX && !player && recorder.setup.mode === "level" && isFleet(g.level) && g.phase === "wave" && g.wave !== runSavedWave) {
      runSavedWave = g.wave;
      saveRun({ levelId: g.level.id, wave: g.wave, replay: recorder.replay() });
    }
    if (stepped) {
      const evs = drainEvents(g);
      onEvents(g, evs);
      renderer.feed(evs, g);
      updateHud();
      introWatch(g);
      sfx.setIntensity(g.phase !== "wave" ? 0 : showdown || g.enemies.some((e) => isBig(e.kind)) ? 2 : 1);
      // The field takes on the boss's colours while it is alive.
      const bossNow = g.enemies.find((e) => isBig(e.kind) && e.hp > 0);
      if (bossNow) ui.stage.dataset.arena = bossNow.kind;
      else delete ui.stage.dataset.arena;
      // The stacking tip waits for the wave banner and any new-unit card to clear, and goes once Next can't stack.
      if (canCallEarly(g) && g.level.id <= 3 && g.waveClock >= 4 && ui.intro.hidden && ui.bubble.hidden)
        tip("early", "Feeling brave? Tap Next to stack the next wave on this one for bonus Marks.", "wink");
      if (bubbleTip === "early" && !canCallEarly(g)) hideBubble();
      // Act 1's cliff is the player who keeps building and never upgrades (M2 review): once Marks pile up,
      // Cath says what to spend them on, before the rounds that need it.
      if (isFleet(g.level) && g.level.id <= 3 && g.wave >= 3 && ui.intro.hidden && bubbleTip !== "early") {
        const cheapest = Math.min(...g.towers.filter((t) => t.tier < 3 && !t.mega).map((t) => upgradeCost(t) ?? Infinity));
        if (cheapest < Infinity && g.marks >= cheapest + 100)
          tip("upgrade", "Marks burning a hole in your apron? Tap a tower and upgrade it: a tier-two Scarecrow knocks four vehicles a throw.", "wink");
      }
      if (pieUnlocked(g.level) && g.pieCd === 0 && g.phase === "wave" && g.enemies.length > 3)
        tip("pie-ready", "Pie's ready. Tap it, then tap the thick of them.", "delighted");
    }
  }
  // Plan item 469: a stable 3D key-art frame. Under `?keyart` the 3D world runs 5 s (the camera settles, the crops
  // and folk take their places), then its clock stands still between rounds, so two shots of an act's frame match
  // (sway, ripples, drifting cloud shadows and sparks all stop). `data-keyart-still` tells the shot script.
  const still = KEYART && is3D(renderer) && g.phase !== "wave" && now - keyartBorn > 5000;
  if (KEYART) document.documentElement.toggleAttribute("data-keyart-still", still);
  const held = now < knockoutUntil;
  if (held) knockoutLog?.frames.push(now);
  renderer.draw(g, paused || introHold || still ? 0 : renderStep(dt * Math.min(speed, 2), now, knockoutUntil));
  syncFieldFit();
  syncCathSay(g, now);
  // Plan item 713: her round line goes with the round, or when her tip bubble takes the field.
  // (plan item 942: her line on a clean round is said between rounds, so it stays its 2.6 s)
  if (!ui.cathBark.hidden && !ui.cathBark.classList.contains("leaving") && ((g.phase !== "wave" && ui.cathBark.dataset.kind !== "cleared") || !ui.bubble.hidden || !!player)) hideBark();
  // Plan item 661: the tip bubble's spot is re-checked as the field's foot changes under it (a phone's drawer tab
  // and controls come and go with the round, moving its CSS spot back over a depot).
  if (!ui.bubble.hidden && now - bubbleClearAt > 300) {
    bubbleClearAt = now;
    clearOfDepots(ui.bubble, "along");
  }
  syncTwists(g);
  // Plan item 162: her pose on the stage (rest, cheer after a clean round, worried after a leak), for tests and CSS.
  const pose = (renderer as { heroMood?: string } | null)?.heroMood;
  if (pose && ui.stage.dataset.cathPose !== pose) ui.stage.dataset.cathPose = pose;
  // the 2D renderer knows the round's cheer (a wink after a clean round); the 3D one falls back to the field state
  const face = (renderer as { heroFace?: CathExpression } | null)?.heroFace ?? fieldFace({
    down: g.hero.down > 0,
    mood: pose ?? null,
    lowGoodwill: g.goodwill <= g.maxGoodwill / 3 && g.phase === "wave",
    boss: g.enemies.some((e) => isBig(e.kind)),
  });
  if (ui.heroFace.dataset.expression !== face) syncHeroFace(face);
  syncBossTicker(g);
  // Plan item 492: her run level (a resumed run starts where it was).
  if (ui.stage.dataset.heroLevel !== String(g.hero.level)) ui.stage.dataset.heroLevel = String(g.hero.level);
  syncDepots(g);
  syncPell(g);
  if (g.phase === "won" && doorstep.parcels) doorstepSwept(doorstep);
  syncDoorstep(g);
  syncDay(g);
  drawGhost(g);
  drawDuel(g);
  if (!finished && !player && (g.phase === "won" || g.phase === "lost")) {
    finished = true;
    countFinish("hedgerow", g.phase);
    clearRun();
    lastReplay = recorder?.replay() ?? null;
    ui.resultWatch.hidden = ui.resultShare.hidden = !lastReplay;
    sfx.setIntensity(0);
    if (g.phase === "won") {
      haptic.win();
      renderer?.celebrate();
      // The last enemy falls in slow motion; then the chime, a gold banner and the harvest; the result card follows.
      const hold = holdsKnockout(REDUCED, navigator.webdriver, location.search);
      const t0 = performance.now();
      const harvestNow = (): void => {
        if (game !== g) return;
        knockoutUntil = 0;
        delete ui.stage.dataset.knockout;
        sfx.playWin();
        banner("The lane holds", "Last one down", false, "hero");
        harvest(g);
        if (knockoutLog) {
          knockoutLog.end = knockoutLog.frames.at(-1) ?? performance.now();
          knockoutLog.harvest = performance.now();
        }
      };
      if (hold) {
        knockoutUntil = t0 + KNOCKOUT_MS;
        knockoutLog = { start: t0, end: 0, frames: [], harvest: 0 };
        ui.stage.dataset.knockout = renderer && is3D(renderer) ? "3d" : "2d";
        if (renderer && is3D(renderer)) renderer.holdKnockout(KNOCKOUT_MS);
        window.setTimeout(harvestNow, KNOCKOUT_MS);
      } else {
        knockoutLog = null;
        harvestNow();
      }
    } else {
      sfx.playLose();
      haptic.lose();
    }
    window.setTimeout(() => finish(g), g.phase === "won" ? 1800 + (knockoutUntil ? KNOCKOUT_MS : 0) : 700);
  }
}


/** A wicker basket of the act's harvest, for Cath's arm in the harvest (plan item 59). */
const BASKET_SVG = `<svg class="harvest-basket" viewBox="0 0 40 30" aria-hidden="true"><path d="M6 12 Q20 -6 34 12" fill="none" stroke="#7a5a32" stroke-width="2.4"/><circle cx="13" cy="11" r="4" fill="#e7c25a"/><circle cx="20" cy="9" r="4.4" fill="#e07a26"/><circle cx="27" cy="11" r="4" fill="#8cbf5a"/><path d="M4 12 H36 L32 28 H8 Z" fill="#b8874a" stroke="#6e4e26" stroke-width="1.4"/><path d="M6 17 H34 M7 22 H33" stroke="#8a6436" stroke-width="1.2"/></svg>`;
const SHEAF_SVG = `<svg viewBox="0 0 24 32" aria-hidden="true"><g stroke="#b8902f" stroke-width="1.6" stroke-linecap="round"><path d="M12 30 L6 6"/><path d="M12 30 L12 4"/><path d="M12 30 L18 6"/></g><g fill="#e7c25a"><ellipse cx="6" cy="6" rx="2.4" ry="5"/><ellipse cx="12" cy="4" rx="2.4" ry="5"/><ellipse cx="18" cy="6" rx="2.4" ry="5"/></g><rect x="7" y="18" width="10" height="3" rx="1.5" fill="#c4621c"/></svg>`;

/**
 * Plan item 59: the win's harvest on the field. While the renderers ripen every empty plot in a wave from the
 * farmhouse, Cath walks the nearest beds with a basket and a sheaf lifts off each plot as it ripens, flying up
 * to where the result card's Seed Bank chip will land. The card (finish) clears it. Reduced motion: she stands
 * by the farmhouse with the basket, no flights.
 */
function harvest(g: Game): void {
  document.querySelector(".harvest")?.remove();
  if (!renderer) return;
  renderer.harvesting = true;
  const occupied = occupiedPlots(g);
  const plots = growthPlots(g.level).filter((p) => !occupied.has(p.key));
  const box = document.createElement("div");
  box.className = "harvest";
  box.setAttribute("aria-hidden", "true");
  const cath = document.createElement("div");
  cath.className = "harvest-cath";
  cath.innerHTML = cathSvg({ framing: "half", expression: "delighted", outfit: art() }) + BASKET_SVG;
  box.append(cath);
  document.body.append(box);
  const end = g.level.path[g.level.path.length - 1]!;
  const home = renderer.cellCenter(end[0], end[1]);
  const walk = [home, ...plots.slice(0, 3).map((p) => renderer!.cellCenter(p.col, p.row))];
  const at = (q: { x: number; y: number }) => `translate(${Math.round(q.x)}px, ${Math.round(q.y)}px) translate(-50%, -92%)`;
  cath.style.setProperty("--x", `${Math.round(walk[0]!.x)}px`);
  cath.style.setProperty("--y", `${Math.round(walk[0]!.y)}px`);
  if (REDUCED || typeof cath.animate !== "function") return;
  cath.animate(
    walk.map((q, i) => ({ transform: at(q), offset: i / Math.max(1, walk.length - 1) })),
    { duration: HARVEST_SECONDS * 1000 + 300, easing: "ease-in-out", fill: "forwards" },
  );
  // Sheaves from up to ten plots, spread along the harvest wave, toward the top centre (the card's Seed Bank chip).
  const pick = plots.length <= 10 ? plots : Array.from({ length: 10 }, (_, k) => plots[Math.floor((k * plots.length) / 10)]!);
  const to = { x: innerWidth / 2, y: Math.min(innerHeight * 0.32, 260) };
  for (const p of pick) {
    const from = renderer.cellCenter(p.col, p.row);
    const sheaf = document.createElement("span");
    sheaf.className = "harvest-sheaf";
    sheaf.innerHTML = SHEAF_SVG;
    box.append(sheaf);
    sheaf.animate(
      [
        { transform: `translate(${from.x}px, ${from.y}px) translate(-50%, -50%) scale(0.4)`, opacity: 0 },
        { transform: `translate(${from.x}px, ${from.y - 26}px) translate(-50%, -50%) scale(1.1)`, opacity: 1, offset: 0.25 },
        { transform: `translate(${(from.x + to.x) / 2}px, ${Math.min(from.y, to.y) - 50}px) translate(-50%, -50%) scale(1)`, opacity: 1, offset: 0.6 },
        { transform: `translate(${to.x}px, ${to.y}px) translate(-50%, -50%) scale(0.5)`, opacity: 0 },
      ],
      { duration: 900, delay: harvestAt(p) * 1000, easing: "ease-in", fill: "both" },
    );
  }
}

/** Save v3: each path tower kind's most grown build this run, for its sheet's "Last time" next run. */
function rememberBuilds(g: Game): void {
  if (player) return;
  const best = new Map<PathKind, Path>();
  for (const t of g.towers) {
    if (!t.path || !hasPaths(t.kind)) continue;
    const have = best.get(t.kind);
    if (!have || t.path[0] + t.path[1] + t.path[2] > have[0] + have[1] + have[2]) best.set(t.kind, t.path);
  }
  for (const [k, p] of best) recordBuild(data, k, p);
  if (best.size) save(data);
}

/** The end screen's XP bars: each kind that scored, filling toward its next gate (tier 3 at 1,500, Crown at 10,000). */
function renderXpBars(gain: Partial<Record<TowerKind, number>>): void {
  const box = document.getElementById("result-xp");
  if (!box) return;
  box.replaceChildren();
  const rows = Object.entries(gain).filter(([, n]) => (n ?? 0) > 0).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0)).slice(0, 4);
  for (const [k, n] of rows) {
    const have = data.xp?.[k as TowerKind] ?? 0;
    const goal = have < XP_T3 ? XP_T3 : XP_CROWN;
    const row = document.createElement("div");
    row.className = "xp-row";
    const name = document.createElement("span");
    name.textContent = TOWERS[k as TowerKind].name;
    const track = document.createElement("span");
    track.className = "xp-track";
    const fill = document.createElement("span");
    fill.className = "xp-fill";
    fill.style.setProperty("--fill", `${Math.min(100, Math.round((have / goal) * 100))}%`);
    track.append(fill);
    const num = document.createElement("span");
    num.textContent = have >= XP_CROWN ? `${have.toLocaleString()} XP (+${(n ?? 0).toLocaleString()})` : `${have.toLocaleString()} / ${goal.toLocaleString()} (+${(n ?? 0).toLocaleString()})`;
    row.append(name, track, num);
    box.append(row);
  }
  box.hidden = rows.length === 0;
}

/**
 * The end tally (plan item 10): after the stars, the run's Marks, knockouts and Goodwill count up, then the
 * leaks are replayed in round order, each vehicle landing with what it cost. Reduced motion: all at once.
 */
function renderTally(g: Game, won: boolean, stars: number): void {
  const box = document.createElement("div");
  box.id = "result-tally";
  box.className = "tally";
  const knockouts = g.towers.reduce((a, t) => a + (t.kills ?? 0), 0) + g.hero.kills;
  const counters: TallyCounter[] = [
    { label: "Marks earned", value: g.earned },
    { label: "Knockouts", value: knockouts },
    { label: "Goodwill kept", value: Math.max(0, g.goodwill), suffix: ` / ${g.maxGoodwill}` },
  ];
  const row = document.createElement("dl");
  row.className = "tally-counts";
  const nums: Array<[HTMLElement, TallyCounter]> = [];
  for (const c of counters) {
    const cell = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = c.label;
    const dd = document.createElement("dd");
    const num = document.createElement("span");
    num.className = "tally-num";
    dd.append(num);
    if (c.suffix) {
      const sfxEl = document.createElement("span");
      sfxEl.className = "tally-of";
      sfxEl.textContent = c.suffix;
      dd.append(sfxEl);
    }
    cell.append(dt, dd);
    row.append(cell);
    nums.push([num, c]);
  }
  const { chips, more } = foldLeaks(runLeaks);
  const reel = document.createElement("div");
  reel.className = "tally-leaks";
  const head = document.createElement("p");
  head.className = "tally-head";
  head.textContent = chips.length ? "What got through" : "Nothing got through";
  const strip = document.createElement("ol");
  strip.className = "tally-strip";
  const chipEls: HTMLElement[] = [];
  for (const c of chips) {
    const li = document.createElement("li");
    li.className = "tally-leak";
    li.append(img(enemyIcon(c.kind), "tally-icon"));
    const cap = document.createElement("span");
    cap.className = "tally-cap";
    cap.textContent = `${waveWord(g)[0]!.toUpperCase()}${c.round} −${c.lost}`;
    li.append(cap);
    if (c.n > 1) {
      const b = document.createElement("span");
      b.className = "tally-n";
      b.textContent = `×${c.n}`;
      li.append(b);
    }
    li.title = `${ENEMIES[c.kind].name}${c.n > 1 ? ` ×${c.n}` : ""}, ${waveWord(g)} ${c.round}: −${c.lost} Goodwill`;
    strip.append(li);
    chipEls.push(li);
  }
  if (more) {
    const li = document.createElement("li");
    li.className = "tally-leak tally-more";
    li.textContent = `+${more}`;
    strip.append(li);
    chipEls.push(li);
  }
  reel.append(head);
  if (chipEls.length) reel.append(strip);
  reel.setAttribute(
    "aria-label",
    chips.length ? `Leaks: ${chips.map((c) => `${ENEMIES[c.kind].name}${c.n > 1 ? ` times ${c.n}` : ""} in ${waveWord(g)} ${c.round}, ${c.lost} Goodwill`).join("; ")}${more ? `; ${more} more` : ""}` : "Nothing got through",
  );
  box.append(row, reel);
  ui.resultStats.after(box);
  box.classList.toggle("lost", !won);

  const settle = () => {
    for (const [el, c] of nums) el.textContent = c.value.toLocaleString();
    for (const el of chipEls) el.classList.add("in");
  };
  if (REDUCED || reducedMotion()) return settle();
  const tl = tallyTimeline(stars, chipEls.length);
  for (const [el] of nums) el.textContent = "0";
  const t0 = performance.now();
  const tick = () => {
    if (!box.isConnected) return;
    const t = performance.now() - t0 - tl.counters;
    for (const [el, c] of nums) el.textContent = countAt(c.value, t, tl.countMs).toLocaleString();
    if (t < tl.countMs) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  chipEls.forEach((el, i) =>
    setTimeout(() => {
      if (!box.isConnected) return;
      el.classList.add("in");
      if (i === 0) sfx.playLeak();
    }, tl.leaks[i]),
  );
}

function finish(g: Game): void {
  if (game !== g) return;
  document.querySelector(".harvest")?.remove();
  if (renderer) renderer.harvesting = false;
  document.getElementById("loss-causes")?.remove();
  document.getElementById("result-tally")?.remove();
  const xpBox = document.getElementById("result-xp");
  if (xpBox) xpBox.hidden = true;
  document.getElementById("result-retry")?.remove();
  document.getElementById("result-replay3")?.remove();
  document.getElementById("orchard-offers")?.remove();
  ui.resultPrimary.classList.remove("btn-quiet");
  ui.resultNote.hidden = false;
  ui.resultStars.hidden = false;
  ui.resultPrimary.hidden = false;
  ui.dlgResult.classList.remove("has-causes");
  fieldWin(null);
  const lv = g.level;
  rememberBuilds(g);
  if (lv.orchard) return finishOrchard(g, lv);
  if (lv.endless) return finishEndless(g, lv);
  if (dailyDay !== null) return finishDaily(g, lv, dailyDay);
  if (showRun) return finishShow(g, lv, showRun);
  const won = g.phase === "won";
  const n = starsOf(g);
  const idx = LEVELS.findIndex((l) => l.id === lv.id);
  const next = LEVELS[idx + 1];
  const before = data.stars[String(lv.id)] ?? 0;
  ui.resultCath.innerHTML = cathSceneSvg(momentForResult(won, n), { framing: "bust", outfit: art() });
  ui.resultEyebrow.textContent = `${lv.place}: ${lv.name}`;
  ui.resultTitle.textContent = won ? (n === 3 ? "Not a scratch on the farmhouse." : "The lane holds.") : "They got through.";
  ui.resultStars.replaceChildren();
  if (won) {
    for (let i = 0; i < 3; i++) {
      const sEl = document.createElement("span");
      sEl.className = `star${i < n ? " earned" : ""}`;
      sEl.textContent = i < n ? "★" : "☆";
      ui.resultStars.append(sEl);
      if (i < n) {
        // The fanfare: a gold spark burst and a rising chime as each star lands.
        setTimeout(() => {
          // Plan item 613: on a win scene the stars stamp in her bubble on the field.
          const shown = document.querySelector<HTMLElement>(`#win-cath .star:nth-child(${i + 1})`);
          burst(shown?.offsetParent ? shown : sEl, { color: "#f2c94c", n: 10, dist: 54 });
          sfx.playStar(i);
        }, 260 * i + 200);
      }
    }
  }
  ui.resultStars.setAttribute("aria-label", won ? `${n} of 3 stars` : "");
  // A loss has no stars: don't leave an empty row where the causes should be.
  ui.resultStars.hidden = !won;
  // Goodwill and knockouts count up in the tally below; this line keeps the run's other honours.
  const stats = [`Cath's knockouts ${g.hero.kills}`];
  const crew = g.towers.filter((t) => (t.kills ?? 0) > 0).sort((a, b) => (b.kills ?? 0) - (a.kills ?? 0));
  if (g.closeCalls) stats.push(`Close calls ${g.closeCalls}`);
  if (crew[0]) stats.push(`MVP ${TOWERS[crew[0].kind].name} (${(crew[0].kills ?? 0).toLocaleString()})`);
  if (g.difficulty !== "normal") stats.push(`${g.difficulty[0]!.toUpperCase() + g.difficulty.slice(1)} difficulty`);
  if (g.remix) stats.push(`${REMIX_NAMES[g.remix]} remix`);
  if (g.heroic) stats.push("Heroic run ◆");
  if (earlyCalls) stats.push(`${Word(g)}s called early ${earlyCalls}`);
  if (!SANDBOX) {
    const reward = awardRun(data, g, won);
    save(data);
    if (won && reward.acorns) stats.push(`Acorns +${reward.acorns}`);
    if (reward.packet) stats.push(`Seed Packet: ${reward.packet}`);
    const top = Object.entries(reward.xp).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0];
    if (won && top) stats.push(`${TOWERS[top[0] as TowerKind].name} XP +${(top[1] ?? 0).toLocaleString()}`);
    renderXpBars(reward.xp);
  }
  ui.resultStats.textContent = won ? stats.join(" · ") : `Reached ${waveWord(g)} ${waveNo(g, g.wave)} of ${lastNo(g)}`;
  const gained = won ? Math.max(0, n - before) : 0;
  // Plan item 46: a win's rewards are staged as their own pieces (renderPayout), not one dot-separated line.
  const pay: Payout = { bank: gained, rosettes: [] };
  ui.resultNote.textContent = won
    ? lv.reward
    : "Regroup and try again. Hedges slow them, scarecrows finish them, and Cath can hold the lane where it bends. Stars buy perks in the Seed Bank.";
  document.getElementById("result-payout")?.remove();
  ui.resultNote.hidden = false;
  ui.dlgResult.classList.remove("levelup");
  renderLossCauses(g, won);
  renderTally(g, won, won ? n : 0);
  resultPostcard(lv, won, n);
  if (won) {
    const cathBefore = levelOf(xpOf(data.stars)).level;
    recordStars(data, lv.id, n);
    mountWeekChip(document.getElementById("week-slot"), "Hedgerow"); // plan item 677: a clear counts at once
    if (!lv.endless && dailyDay === null) {
      const mode: MedalMode = g.remix ?? (g.heroic ? "hollow" : g.difficulty);
      if (recordMedal(data, lv.id, mode)) pay.medal = `${mode[0]!.toUpperCase() + mode.slice(1)} medal`;
    }
    if (g.heroic) {
      recordHeroic(data, lv.id);
      pay.heroic = true;
    }
    const cathAfter = levelOf(xpOf(data.stars)).level;
    if (cathAfter > cathBefore) pay.level = { to: cathAfter, points: cathAfter - cathBefore, talent: TALENTS.some(([l]) => l > cathBefore && l <= cathAfter) };
    const fresh = newRosettes(
      {
        levelId: lv.id,
        won: true,
        stars: n,
        kept: g.goodwill / g.maxGoodwill,
        heroKills: g.hero.kills,
        earlyCalls,
        heroic: g.heroic,
        towerKinds: new Set(g.towers.map((t) => t.kind)).size,
        towers: g.towers.length,
        perkRanks: startPerkRanks,
      },
      data,
    );
    if (fresh.length) {
      data.rosettes = { ...data.rosettes, ...Object.fromEntries(fresh.map((id) => [id, true])) };
      save(data);
      const names = fresh.map((id) => ROSETTES.find((r) => r.id === id)?.name ?? id);
      pay.rosettes = names;
    }
    renderPayout(pay, next, lv.reward);
    // Plan item 931: short of three stars, a quiet way straight back in for them
    if (n < 3) {
      const again = document.createElement("button");
      again.type = "button";
      again.id = "result-replay3";
      again.className = "btn btn-quiet";
      again.textContent = "Replay for ★★★";
      again.setAttribute("aria-label", `Replay ${lv.name} for three stars`);
      again.onclick = () => {
        ui.dlgResult.close();
        startLevel(lv);
      };
      ui.resultSecondary.before(again);
    }
    ui.resultPrimary.textContent = next ? "Continue" : "Finale";
    ui.resultPrimary.onclick = () => {
      ui.dlgResult.close();
      showStory(
        next ? lv.after : [...lv.after, ...FINALE],
        lv.place,
        () => {
          if (next && isUnlocked(data, next.id)) openLevel(next);
          else leaveLevel();
        },
        actOf(lv),
      );
    };
  } else {
    ui.resultPrimary.textContent = "Try again";
    ui.resultPrimary.onclick = () => {
      ui.dlgResult.close();
      startLevel(lv);
    };
    retryButton(g, lv);
  }
  ui.resultSecondary.onclick = () => {
    ui.dlgResult.close();
    leaveLevel();
  };
  ui.dlgResult.classList.toggle("lost", !won);
  fieldWin(won ? momentForResult(won, n) : null);
  ui.dlgResult.showModal();
}

/**
 * Plan item 613: a win is a scene on the field, not a form over a blur. On a desktop the field stays sharp, the card
 * docks over the bench, and Cath stands full length on the field beside it, delighted. She leaves with the card.
 */
function fieldWin(moment: Parameters<typeof cathSceneSvg>[0] | null): void {
  document.getElementById("win-cath")?.remove();
  ui.dlgResult.classList.toggle("field-win", !!moment);
  if (!moment) return;
  const fig = document.createElement("div");
  fig.id = "win-cath";
  fig.className = "win-cath";
  fig.setAttribute("aria-hidden", "true");
  fig.innerHTML = cathSceneSvg(moment, { framing: "full", outfit: art() });
  // The result is her line, said over the field (the card's heading stays for screen readers).
  const say = document.createElement("p");
  say.className = "win-say";
  say.textContent = ui.resultTitle.textContent;
  // ...and her stars stamp in under it (the card's row stays for screen readers).
  if (!ui.resultStars.hidden && ui.resultStars.childElementCount) {
    const stars = ui.resultStars.cloneNode(true) as HTMLElement;
    stars.removeAttribute("id");
    stars.removeAttribute("role");
    stars.removeAttribute("aria-label");
    stars.className = "stars win-stars";
    stars.setAttribute("aria-hidden", "true");
    say.append(stars);
  }
  fig.append(say);
  document.body.append(fig);
  ui.dlgResult.addEventListener("close", () => fig.remove(), { once: true });
}

interface Payout {
  /** New stars for the Seed Bank. */
  bank: number;
  medal?: string;
  heroic?: boolean;
  level?: { to: number; points: number; talent: boolean };
  rosettes: string[];
}

/**
 * Plan item 46: a win pays out on stage, after the tally: the Seed Bank stars as a chip, a medal, the rosettes
 * pinned on a ribbon with their names, Cath's level-up with her whole figure cheering and the talent choice one
 * tap away, then a Next card naming the next level's landmark and its twist in a plain sentence. Each piece lands
 * in turn (CSS, `--i`); reduced motion shows them at once.
 */
function renderPayout(pay: Payout, next: Level | undefined, reward = ""): void {
  const box = document.createElement("div");
  box.id = "result-payout";
  box.className = "payout";
  let i = 0;
  const piece = (cls: string): HTMLElement => {
    const el = document.createElement("div");
    el.className = `payout-piece ${cls}`;
    el.style.setProperty("--i", String(i++));
    box.append(el);
    return el;
  };
  const chips: string[] = [];
  if (pay.bank) chips.push(`+${pay.bank} ★ for the Seed Bank`);
  const bankAt = chips.length - 1;
  if (pay.medal) chips.push(`${pay.medal} ●`);
  if (pay.heroic) chips.push("Heroic ◆ one Goodwill, no pies");
  if (chips.length) {
    const row = piece("payout-chips");
    row.dataset.payout = "bank";
    chips.forEach((c, k) => {
      const chip = document.createElement("span");
      chip.className = "payout-chip";
      chip.textContent = c;
      if (k === bankAt && pay.bank) {
        chip.dataset.bank = String(pay.bank);
        flyCoins(chip, pay.bank);
      }
      row.append(chip);
    });
  }
  if (pay.rosettes.length) {
    const rib = piece("payout-ribbon");
    rib.dataset.payout = "rosettes";
    const head = document.createElement("p");
    head.className = "payout-head";
    head.textContent = pay.rosettes.length > 1 ? "Rosettes won" : "Rosette won";
    const list = document.createElement("ul");
    for (const name of pay.rosettes) {
      const li = document.createElement("li");
      const badge = document.createElement("span");
      badge.className = "payout-rosette";
      badge.setAttribute("aria-hidden", "true");
      // Plan item 613: the same painted rosette the rounds pin on the field.
      badge.innerHTML = ROSETTE_SVG;
      const label = document.createElement("span");
      label.textContent = name;
      li.append(badge, label);
      list.append(li);
    }
    rib.append(head, list);
  }
  if (pay.level) {
    const lvl = piece("payout-level");
    lvl.dataset.payout = "level";
    const fig = document.createElement("div");
    fig.className = "payout-cath";
    fig.setAttribute("aria-hidden", "true");
    fig.innerHTML = cathSceneSvg("perfect", { framing: "half", outfit: art() });
    const text = document.createElement("div");
    const h = document.createElement("p");
    h.className = "payout-level-title";
    h.textContent = `Cath reached level ${pay.level.to}`;
    const sub = document.createElement("p");
    sub.textContent = `${pay.level.points} skill point${pay.level.points > 1 ? "s" : ""} to spend${pay.level.talent ? ", and a talent to choose" : ""}.`;
    const go = document.createElement("button");
    go.type = "button";
    go.className = "btn btn-small";
    go.id = "payout-spend";
    go.textContent = pay.level.talent ? "Choose her talent" : "Spend her points";
    go.onclick = () => renderCath();
    text.append(h, sub);
    // A talent level reached: its two choices are right here, and a pick is saved at once.
    const { c, level } = cathState();
    const at = talentsWaiting(c, level)[0];
    const opts = at !== undefined ? TALENTS.find(([l]) => l === at)?.[1] : undefined;
    if (at !== undefined && opts) {
      const pick = document.createElement("div");
      pick.className = "payout-talents";
      pick.setAttribute("role", "group");
      pick.setAttribute("aria-label", `Choose a talent for level ${at}`);
      ([0, 1] as const).forEach((i) => {
        const t = opts[i];
        const b = document.createElement("button");
        b.type = "button";
        b.className = "talent";
        b.dataset.talent = String(i);
        const n = document.createElement("strong");
        n.textContent = t.name;
        const d = document.createElement("small");
        d.textContent = t.blurb;
        b.append(n, d);
        b.onclick = () => {
          if (!pickTalent(c, level, at, i)) return;
          save(data);
          sfx.playUpgrade();
          renderCathButton();
          const done = document.createElement("p");
          done.className = "payout-picked";
          done.textContent = `${t.name}: ${t.blurb}`;
          pick.replaceWith(done);
          sub.textContent = `${pay.level!.points} skill point${pay.level!.points > 1 ? "s" : ""} to spend.`;
        };
        pick.append(b);
      });
      text.append(pick);
      go.textContent = "Spend her points";
    }
    text.append(go);
    lvl.append(fig, text);
    ui.dlgResult.classList.add("levelup");
  }
  if (next) {
    const card = piece("payout-next");
    card.dataset.payout = "next";
    const kicker = document.createElement("p");
    kicker.className = "payout-head";
    kicker.textContent = `Next: ${next.id}. ${next.name}`;
    const what = document.createElement("p");
    const mark = landmarkKinds(next).map((k) => LANDMARKS[k].name);
    const tw = next.twists ?? [];
    const twist = tw.length ? ` ${tw.map((t) => `${TWISTS[t].name}: ${twistRule(next, t)}`).join(" ")}` : " No twist: a straight fight.";
    what.textContent = `${mark.join(" and ")} on the field.${twist}`;
    card.append(kicker, what);
    // The level's own reward line (what it unlocks) belongs with what comes next.
    if (reward) {
      const r = document.createElement("p");
      r.className = "payout-reward";
      r.textContent = reward;
      card.append(r);
      ui.resultNote.hidden = true;
    }
  }
  if (!box.childElementCount) return;
  (document.getElementById("result-xp") ?? ui.resultStats).after(box);
  // A tap on the card (not on a button) skips the sequence: every piece lands at once.
  ui.dlgResult.classList.remove("payout-skip");
  ui.dlgResult.addEventListener(
    "pointerdown",
    (ev) => {
      if ((ev.target as HTMLElement).closest("button")) return;
      ui.dlgResult.classList.add("payout-skip");
      for (const a of coinFlights.splice(0)) a.finish();
    },
    { once: true },
  );
}

/** The Seed Bank coins in flight (a skip finishes them). */
const coinFlights: Animation[] = [];

/**
 * Plan item 46: the new stars fly as coins from the stars row into the Seed Bank chip, which counts up as each
 * lands. (The game's Seed Bank button is on the map, not the play screen, so the card's chip is where they go.)
 * Reduced motion: no flight, the chip simply says the total.
 */
function flyCoins(chip: HTMLElement, n: number): void {
  const word = (k: number) => `+${k} ★ for the Seed Bank`;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof chip.animate !== "function") return;
  chip.textContent = word(0);
  // Plan item 613: the coins leave from the stars that show (her bubble's on a win scene, else the card's).
  const shown = [...document.querySelectorAll<HTMLElement>("#win-cath .star.earned")];
  const stars = (shown.some((e) => e.offsetParent) ? shown : [...ui.resultStars.querySelectorAll<HTMLElement>(".star.earned")]).slice(-n);
  setTimeout(() => {
    if (!chip.isConnected) return;
    // Skipped before the coins set off: bank them at once.
    if (ui.dlgResult.classList.contains("payout-skip")) {
      chip.textContent = word(n);
      return;
    }
    const to = chip.getBoundingClientRect();
    stars.forEach((st, k) => {
      const from = st.getBoundingClientRect();
      const coin = document.createElement("span");
      coin.className = "coin-fly";
      coin.textContent = "★";
      coin.setAttribute("aria-hidden", "true");
      ui.dlgResult.append(coin);
      const dlg = ui.dlgResult.getBoundingClientRect();
      const x0 = from.left + from.width / 2 - dlg.left;
      const y0 = from.top + from.height / 2 - dlg.top + ui.dlgResult.scrollTop;
      const x1 = to.left + 18 - dlg.left;
      const y1 = to.top + to.height / 2 - dlg.top + ui.dlgResult.scrollTop;
      const a = coin.animate(
        [
          { transform: `translate(${x0}px, ${y0}px) scale(1)`, opacity: 1 },
          { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 40}px) scale(1.25)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${x1}px, ${y1}px) scale(0.6)`, opacity: 0.2 },
        ],
        { duration: 620, delay: k * 180, easing: "cubic-bezier(0.4, 0, 0.6, 1)", fill: "both" },
      );
      coinFlights.push(a);
      a.finished
        .catch(() => {})
        .then(() => {
          coin.remove();
          chip.textContent = word(Math.min(n, k + 1));
          chip.classList.remove("bump");
          void chip.offsetWidth;
          chip.classList.add("bump");
        });
    });
  }, 900);
}

/**
 * Retry from round N (Hedgerow 2 section 2): on a lost fleet level, a button that replays the run up to just
 * before the lost round and hands it back, so a fix (a Radio Mast for the stealth round) can be tried without
 * replaying every clean round first. The rewind is a deterministic re-run of the recorded inputs.
 */
function retryButton(g: Game, lv: Level): void {
  const replay = lastReplay;
  if (!isFleet(lv) || !replay || replay.setup.mode !== "level" || g.wave < 1) return;
  const lost = g.wave;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn";
  b.id = "result-retry";
  b.textContent = `Retry from ${waveWord(g)} ${waveNo(g, lost)}`;
  b.onclick = () => {
    const back = rewindToWave(lv, replay, lost);
    ui.dlgResult.close();
    if (!back) return startLevel(lv);
    startLevel(lv, back.game.heroic, back);
    toast(`Back to the start of ${waveWord(g)} ${waveNo(g, lost)}: your field, Marks and Goodwill as they were.`);
  };
  ui.resultPrimary.before(b);
  ui.resultPrimary.textContent = "Start over";
  ui.resultPrimary.classList.add("btn-quiet");
}

/**
 * The loss screen's top three leak causes (Hedgerow 2 section 2): what got through, the Goodwill it cost from
 * which round, and the towers this level has that answer it, highlighted.
 */
function renderLossCauses(g: Game, won: boolean): void {
  if (won || !isFleet(g.level)) return;
  const causes = lossCauses(g);
  if (!causes.length) return;
  // The causes and their answers are the advice: the generic line goes.
  ui.resultNote.textContent = "";
  ui.resultNote.hidden = true;
  const box = document.createElement("div");
  box.id = "loss-causes";
  box.className = "loss-causes";
  box.append(line("What got through", "loss-head"));
  const list = document.createElement("ol");
  for (const c of causes) {
    const li = document.createElement("li");
    li.dataset.cause = c.cause;
    if (c.cause in PROPERTIES) li.append(img(propIcon(c.cause as keyof typeof PROPERTIES), "prop-icon"));
    const text = document.createElement("span");
    const strong = document.createElement("strong");
    strong.textContent = `${c.title}: ${c.lost} Goodwill from round ${c.round}.`;
    text.append(strong, ` ${c.why} ${c.key}`);
    li.append(text);
    if (c.towers.length) {
      const keys = document.createElement("span");
      keys.className = "loss-keys";
      for (const k of c.towers) {
        const k1 = img(towerIcon(k), "loss-key");
        k1.removeAttribute("aria-hidden");
        k1.alt = TOWERS[k].name;
        k1.title = `${TOWERS[k].name} answers it`;
        keys.append(k1);
      }
      li.append(keys);
    }
    list.append(li);
  }
  box.append(list);
  // Right under the title and stars (on a phone held sideways, at the head of the card's right-hand column).
  ui.resultStars.parentElement!.after(box);
  ui.dlgResult.classList.add("has-causes");
}

/** A County Show field ends: on to the next with the Goodwill left, or the prize after the third. */
function finishShow(g: Game, lv: Level, run: ShowRun): void {
  const won = g.phase === "won";
  const fields = showFields(run.week, run.picks);
  const last = run.field >= fields.length - 1;
  ui.resultCath.innerHTML = cath(won ? "delighted" : "worried");
  ui.resultEyebrow.textContent = `County Show · field ${run.field + 1} of ${fields.length}: ${lv.name}`;
  ui.resultStars.replaceChildren();
  ui.resultStars.setAttribute("aria-label", "");
  ui.resultWatch.hidden = ui.resultShare.hidden = true;
  ui.resultStats.textContent = `Goodwill ${g.goodwill}/${g.maxGoodwill} · kit: ${showKit(run.week, run.picks).map((k) => TOWERS[k].name).join(", ")}`;
  ui.resultSecondary.onclick = () => {
    ui.dlgResult.close();
    leaveLevel();
  };
  if (!won) {
    ui.resultTitle.textContent = "Out of the running.";
    ui.resultNote.textContent = "The Show runs all week: have another go.";
    ui.resultPrimary.textContent = "Try again";
    ui.resultPrimary.onclick = () => {
      ui.dlgResult.close();
      showRun = { week: run.week, field: 0, carry: null, picks: run.picks };
      startLevel(fields[0]!, false);
    };
  } else if (last) {
    const id = showPacket(run.week);
    const key = `show${run.week}`;
    const first = !(data.showWon ??= {})[key];
    if (first) {
      data.showWon[key] = true;
      (data.packets ??= {})[id] = (data.packets[id] ?? 0) + 1;
      save(data);
    }
    ui.resultTitle.textContent = "Best in Show.";
    ui.resultNote.textContent = first ? "A Seed Packet for the winner, waiting in the Seed Bank." : "Won again. The ribbon's already yours this week.";
    ui.resultPrimary.textContent = "Back to the map";
    ui.resultPrimary.onclick = ui.resultSecondary.onclick;
  } else {
    ui.resultTitle.textContent = `Field ${run.field + 1} is yours.`;
    ui.resultNote.textContent = `${g.goodwill} Goodwill goes with you into the next field.`;
    ui.resultPrimary.textContent = "Next field";
    ui.resultPrimary.onclick = () => {
      ui.dlgResult.close();
      showRun = { ...run, field: run.field + 1, carry: g.goodwill };
      startLevel(fields[run.field + 1]!, false);
    };
  }
  ui.dlgResult.classList.toggle("lost", !won);
  ui.dlgResult.showModal();
}

/** A daily challenge ends: the score, today's best and a share card to copy. */
function finishDaily(g: Game, lv: Level, day: number): void {
  const won = g.phase === "won";
  const score = dailyScore(won, g.goodwill / g.maxGoodwill, earlyCalls);
  const placed: Array<[string, number, number]> = [];
  for (const [, a] of recorder?.replay().log ?? []) if (a.t === "place" || a.t === "packet") placed.push([a.kind, a.col, a.row]);
  const record = recordDaily(data, day, won ? score : 0, won ? placed : undefined);
  ui.resultCath.innerHTML = cath(won ? "delighted" : "worried");
  ui.resultEyebrow.textContent = `Daily #${day + 1}: ${lv.name}`;
  ui.resultTitle.textContent = won ? `${score} out of 100.` : "Not today.";
  ui.resultStars.replaceChildren();
  ui.resultStars.setAttribute("aria-label", "");
  ui.resultStats.textContent = `Today's best ${data.daily?.[String(day)] ?? 0}${record && won ? " (new)" : ""} · Goodwill ${g.goodwill}/${g.maxGoodwill}`;
  const card = shareCard(day, lv, won, score, dailyRule(day));
  ui.resultNote.textContent = "Same field for everyone today, no Seed Bank. Copy your card and send it round.";
  ui.resultPrimary.textContent = "Copy card";
  ui.resultPrimary.onclick = () => {
    void navigator.clipboard?.writeText(card).then(
      () => (ui.resultPrimary.textContent = "Copied"),
      () => (ui.resultNote.textContent = card),
    );
  };
  ui.resultSecondary.onclick = () => {
    ui.dlgResult.close();
    leaveLevel();
  };
  ui.dlgResult.classList.toggle("lost", !won);
  ui.dlgResult.showModal();
}

/** An Endless Orchard run: the day's seed, how deep it is and the boons taken so far. */
let orchardRun: { seed: number; depth: number; taken: string[] } | null = null;

function startOrchard(): void {
  dailyDay = null;
  showRun = null;
  endlessArgs = null;
  if (!data.heirlooms?.length && (data.seeds ?? 0) < HEIRLOOMS[0]!.cost && !data.orchard) return plantOrchard();
  openPantry();
}

/** The daily ladder in one line: today's best, then the last few days as depths. */
function orchardLadderLine(): string {
  const today = dayOf(Date.now());
  const at = (d: number): string => {
    const e = data.orchardDays?.[String(d)];
    return e ? String(e.depth) : "\u2013";
  };
  const past = [1, 2, 3, 4, 5, 6].map((i) => at(today - i)).reverse().join(" ");
  return `Today's orchard: ${at(today) === "\u2013" ? "not planted yet" : `${at(today)} fields so far`} · last 6 days ${past}`;
}

function plantOrchard(): void {
  const start = heirloomBoons(data.heirloom);
  orchardRun = { seed: dayOf(Date.now()), depth: 1, taken: [...start] };
  startLevel(orchardLevel(orchardRun.seed, 1, orchardRun.taken), false);
}

/** Cath's pantry: spend Seeds on Heirlooms, carry one into the run, then plant. */
function openPantry(): void {
  document.getElementById("dlg-pantry")?.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "dlg-pantry";
  dlg.className = "sheet pantry";
  const draw = (): void => {
    const h = document.createElement("h2");
    h.textContent = "Cath's pantry";
    const seeds = document.createElement("p");
    seeds.className = "pantry-seeds";
    seeds.textContent = `${data.seeds ?? 0} Seeds · every field you clear in the Orchard earns more`;
    const ladder = document.createElement("p");
    ladder.className = "pantry-seeds";
    ladder.textContent = orchardLadderLine();
    const list = document.createElement("div");
    list.className = "orchard-offers";
    for (const hl of HEIRLOOMS) {
      const owned = data.heirlooms?.includes(hl.id) ?? false;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "orchard-boon";
      btn.disabled = !owned && (data.seeds ?? 0) < hl.cost;
      btn.setAttribute("aria-pressed", String(data.heirloom === hl.id));
      const n = document.createElement("strong");
      n.textContent = owned ? (data.heirloom === hl.id ? `\u2713 ${hl.name} (carried)` : `${hl.name} (tap to carry)`) : `${hl.name} · ${hl.cost} Seeds`;
      const t = document.createElement("small");
      t.textContent = hl.text;
      btn.append(n, t);
      btn.onclick = () => {
        if (owned) carryHeirloom(data, hl.id);
        else if (!buyHeirloom(data, hl.id, hl.cost)) return;
        dlg.replaceChildren();
        draw();
      };
      list.append(btn);
    }
    const go = document.createElement("button");
    go.type = "button";
    go.className = "btn primary";
    go.textContent = "Plant today's orchard";
    go.onclick = () => {
      dlg.close();
      dlg.remove();
      plantOrchard();
    };
    const back = document.createElement("button");
    back.type = "button";
    back.className = "btn";
    back.textContent = "Not now";
    back.onclick = () => {
      dlg.close();
      dlg.remove();
    };
    dlg.append(h, seeds, ladder, list, go, back);
  };
  draw();
  document.body.append(dlg);
  dlg.showModal();
}

/** Win a field: pick one of three boons and walk on. Lose one: the run is over and its depth is kept. */
/** Plan item 931: the won level as a postcard on the result sheet (item 923's still, its weather and postmark), its
 *  three stars stamped one at a time under it (260 ms apart, the field bubble's beat), each naming what earned it:
 *  the lane held, half the Goodwill kept, nine-tenths kept. Gone on a loss. */
const STAR_REASONS = ["The lane held", "Half the Goodwill kept", "Nine-tenths kept"] as const;
function resultPostcard(lv: Level, won: boolean, n: number): void {
  ui.dlgResult.querySelector(".result-postcard")?.remove();
  if (!won) return;
  const fig = document.createElement("figure");
  fig.className = "result-postcard";
  const still = `${import.meta.env.BASE_URL}stills/level-${lv.id}.webp`;
  fig.innerHTML =
    `<svg class="rp-card" viewBox="0 0 400 275" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="${still}" width="400" height="275"/>${postcardMarks(lv, "rp")}</svg>` +
    `<figcaption class="rp-stars" aria-label="${n} of 3 stars">${STAR_REASONS.map((why, i) => `<span class="rp-stamp${i < n ? " is-won" : ""}" data-i="${i}"><b aria-hidden="true">${i < n ? "★" : "☆"}</b><small>${why}</small></span>`).join("")}</figcaption>`;
  ui.dlgResult.querySelector(".win-actions")?.before(fig);
}

function finishOrchard(g: Game, lv: Level): void {
  const run = orchardRun;
  if (!run) return leaveLevel();
  const won = g.phase === "won";
  const cleared = won ? run.depth : run.depth - 1;
  const record = recordOrchard(data, cleared);
  if (!won || run.depth >= ORCHARD_MAX_DEPTH) recordOrchardDay(data, run.seed, cleared, run.taken);
  const ended = !won || run.depth >= ORCHARD_MAX_DEPTH;
  const earned = ended ? orchardSeeds(cleared) : 0;
  if (ended) addSeeds(data, earned);
  ui.resultCath.innerHTML = cath(won ? "delighted" : record ? "smirk" : "worried");
  ui.resultEyebrow.textContent = lv.name;
  ui.resultStars.replaceChildren();
  ui.resultStars.setAttribute("aria-label", "");
  const best = data.orchard ?? cleared;
  ui.resultSecondary.onclick = () => {
    ui.dlgResult.close();
    leaveLevel();
  };
  if (!won || run.depth >= ORCHARD_MAX_DEPTH) {
    ui.resultTitle.textContent = won ? "The whole orchard, picked clean." : record ? "A new deepest row." : "The row fell.";
    ui.resultStats.textContent = `${cleared} field${cleared === 1 ? "" : "s"} cleared · best ${best} · ${run.taken.length} boon${run.taken.length === 1 ? "" : "s"}`;
    ui.resultNote.textContent = `+${earned} Seeds for Cath's pantry (${data.seeds ?? 0} banked). Same orchard for everyone today; a new one tomorrow.`;
    ui.resultPrimary.hidden = false;
    ui.resultStars.hidden = true;
    const card = `Hedgerow Orchard #${run.seed + 1}\n${"\u{1F34E}".repeat(Math.min(cleared, 10))}${cleared > 10 ? "+" : ""}\n${cleared} of ${ORCHARD_MAX_DEPTH} fields · ${run.taken.length} boons\n${run.taken.map((id) => BOONS.find((b) => b.id === id)?.name ?? id).join(", ")}`;
    ui.resultPrimary.textContent = "Copy card";
    ui.resultPrimary.onclick = () => {
      void navigator.clipboard?.writeText(card).then(
        () => (ui.resultPrimary.textContent = "Copied"),
        () => (ui.resultNote.textContent = card),
      );
    };
    ui.dlgResult.classList.add("lost");
    ui.dlgResult.showModal();
    return;
  }
  ui.resultTitle.textContent = "Field cleared. Pick a boon.";
  ui.resultStats.textContent = `Field ${run.depth} of the orchard · best ${best}`;
  ui.resultNote.textContent = "";
  const offers = orchardOffers(run.seed, run.depth, run.taken);
  const take = (b: Boon): void => {
    run.taken.push(b.id);
    run.depth += 1;
    ui.dlgResult.close();
    startLevel(orchardLevel(run.seed, run.depth, run.taken), false);
  };
  ui.resultPrimary.hidden = true;
  ui.resultStars.hidden = true;
  const row = document.createElement("div");
  row.id = "orchard-offers";
  row.className = "orchard-offers";
  for (const b of offers) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "orchard-boon";
    const n = document.createElement("strong");
    n.textContent = b.kind === "cath" ? `\u2665 ${b.name}` : b.name;
    const t = document.createElement("small");
    t.textContent = b.text;
    btn.append(n, t);
    btn.onclick = () => {
      ui.resultPrimary.hidden = false;
      ui.resultStars.hidden = false;
      take(b);
    };
    row.append(btn);
  }
  document.getElementById("orchard-offers")?.remove();
  ui.resultNote.after(row);
  ui.dlgResult.classList.remove("lost");
  ui.dlgResult.showModal();
}

/** An Endless run ends when Goodwill does: the best wave reached is kept for the act. */
function finishEndless(g: Game, lv: Level): void {
  const act = actOf(lv);
  const reached = Math.max(1, g.wave - 1);
  const record = recordEndless(data, act, reached);
  ui.resultCath.innerHTML = cath(record ? "delighted" : "smirk");
  ui.resultEyebrow.textContent = lv.name;
  ui.resultTitle.textContent = record ? "A new best." : "They got through, in the end.";
  ui.resultStars.replaceChildren();
  ui.resultStars.setAttribute("aria-label", "");
  ui.resultStats.textContent = `Wave ${reached} · best ${data.endless?.[String(act)] ?? reached} · Cath's knockouts ${g.hero.kills}`;
  ui.resultNote.textContent = "Same field and same waves all week; a new run next Monday.";
  ui.resultPrimary.textContent = "Go again";
  ui.resultPrimary.onclick = () => {
    ui.dlgResult.close();
    startLevel(lv, false);
  };
  ui.resultSecondary.onclick = () => {
    ui.dlgResult.close();
    leaveLevel();
  };
  ui.dlgResult.classList.add("lost");
  ui.dlgResult.showModal();
}

// ---- the Seed Bank ----

function renderRosettes(): void {
  ui.rosettes.replaceChildren();
  let got = 0;
  for (const r of ROSETTES) {
    const has = data.rosettes?.[r.id] === true;
    if (has) got += 1;
    const li = document.createElement("li");
    li.className = `rosette${has ? " earned" : ""}`;
    const n = document.createElement("strong");
    n.textContent = `${has ? "✿" : "·"} ${r.name}`;
    const how = document.createElement("small");
    how.textContent = r.how;
    li.append(n, how);
    ui.rosettes.append(li);
  }
  ui.rosetteCount.textContent = `Rosettes ${got}/${ROSETTES.length}`;
}

/** The Compost Heap: XP past a kind's Crown gate, spent on any kind that still has room, 2 compost per XP. */
function renderCompost(): void {
  const heap = data.compost ?? 0;
  const show = heap > 0;
  ui.compost.hidden = ui.compostHead.hidden = !show;
  ui.compost.replaceChildren();
  if (!show) return;
  ui.compostHead.textContent = `Compost Heap ${heap.toLocaleString()}`;
  for (const [kind, spec] of Object.entries(TOWERS) as [TowerKind, (typeof TOWERS)[TowerKind]][]) {
    const have = data.xp?.[kind] ?? 0;
    if (have >= XP_CROWN || have === 0) continue;
    const li = document.createElement("li");
    li.className = "perk";
    const text = document.createElement("div");
    const n = document.createElement("strong");
    n.textContent = spec.name;
    const sm = document.createElement("small");
    sm.textContent = `XP ${have.toLocaleString()} of ${XP_CROWN.toLocaleString()}`;
    text.append(n, sm);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    const give = Math.min(COMPOST_FEED, XP_CROWN - have);
    b.textContent = `+${give} XP`;
    b.disabled = heap < give * COMPOST_RATE;
    b.onclick = () => {
      if (feedCompost(data, kind)) sfx.playUpgrade();
      save(data);
      renderBank();
    };
    li.append(text, b);
    ui.compost.append(li);
  }
}

/** The Seed Packet shop: one-use pre-grown towers, bought with Acorns and planted free from the build menu. */
function renderPackets(): void {
  ui.packets.replaceChildren();
  for (const pk of PACKETS) {
    const li = document.createElement("li");
    li.className = "perk";
    const text = document.createElement("div");
    const n = document.createElement("strong");
    n.textContent = pk.name;
    const have = document.createElement("small");
    have.textContent = `Plants a ready-grown ${TOWERS[pk.kind].name}, free, once. You have ${packetCount(data, pk.id)}.`;
    text.append(n, have);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = `🌰 ${pk.cost}`;
    b.disabled = freeAcorns(data) < pk.cost;
    b.setAttribute("aria-label", `Buy a ${pk.name} Seed Packet for ${pk.cost} acorns`);
    b.onclick = () => {
      if (buyPacket(data, pk.id)) sfx.playUpgrade();
      save(data);
      renderBank();
    };
    li.append(text, b);
    ui.packets.append(li);
  }
}

function renderBank(): void {
  renderRosettes();
  renderPackets();
  renderCompost();
  ui.bankFree.textContent = `${freeStars(data)} stars to spend. Earn more by clearing levels with three stars.${(data.acorns ?? 0) > 0 ? ` ${freeAcorns(data)} acorns to spend (earned by winning).` : ""}`;
  ui.perks.replaceChildren();
  for (const p of PERKS) {
    const rank = data.bank[p.id] ?? 0;
    const li = document.createElement("li");
    li.className = "perk";
    const text = document.createElement("div");
    const n = document.createElement("strong");
    n.textContent = p.name;
    const pips = document.createElement("span");
    pips.className = "pips";
    pips.textContent = "●".repeat(rank) + "○".repeat(p.costs.length - rank);
    pips.setAttribute("aria-label", `rank ${rank} of ${p.costs.length}`);
    const each = document.createElement("small");
    each.textContent = `${p.each} per rank. ${p.blurb}`;
    text.append(n, " ", pips, each);
    const cost = nextCost(data, p.id);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    const purse = p.acorns ? freeAcorns(data) : freeStars(data);
    const coin = p.acorns ? "acorns" : "stars";
    b.textContent = cost === null ? "Full" : `${p.acorns ? "🌰" : "★"} ${cost}`;
    b.disabled = cost === null || cost > purse;
    b.setAttribute("aria-label", cost === null ? `${p.name}: fully grown` : `Buy ${p.name} rank ${rank + 1} for ${cost} ${coin}`);
    b.onclick = () => {
      if (buyPerk(data, p.id)) sfx.playUpgrade();
      renderBank();
      ui.bankStars.textContent = String(freeStars(data));
    };
    li.append(text, b);
    ui.perks.append(li);
  }
}

ui.btnBank.addEventListener("click", () => {
  renderBank();
  ui.dlgBank.showModal();
});
ui.bankClose.addEventListener("click", () => ui.dlgBank.close());
ui.bankRefund.addEventListener("click", () => {
  refundAll(data);
  renderBank();
  ui.bankStars.textContent = String(freeStars(data));
});

// ---- input ----

// Pan and zoom on the 3D field: pinch or scroll to zoom, drag (when zoomed in) to look around. A drag
// doesn't count as a tap.
const pointers = new Map<number, { x: number; y: number }>();
let dragged = 0;
let pinch = 0;
ui.canvas.addEventListener("pointerdown", (e) => {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) dragged = 0;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
  }
});
ui.canvas.addEventListener("pointermove", (e) => {
  const prev = pointers.get(e.pointerId);
  if (!prev || !is3D(renderer)) return;
  const dx = e.clientX - prev.x;
  const dy = e.clientY - prev.y;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    if (pinch > 0) renderer.zoomBy(d / pinch);
    pinch = d;
    dragged = 99;
  } else if (pointers.size === 1 && renderer.zoomed && !aiming) {
    dragged += Math.abs(dx) + Math.abs(dy);
    if (dragged > 8) renderer.panBy(dx, dy);
  }
});
for (const ev of ["pointerup", "pointercancel", "pointerleave"] as const)
  ui.canvas.addEventListener(ev, (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = 0;
  });
ui.canvas.addEventListener(
  "wheel",
  (e) => {
    if (!is3D(renderer)) return;
    e.preventDefault();
    renderer.zoomBy(Math.exp(-e.deltaY * 0.0015));
  },
  { passive: false },
);
// Plan item 215: an upright phone's 3D field opens close; this button fits the whole field, and comes back.
function syncFieldFit(): void {
  const on = !!renderer && is3D(renderer) && renderer.hasCloseFrame;
  if (ui.fieldFit.hidden === on) ui.fieldFit.hidden = !on;
  if (!on || !is3D(renderer)) return;
  const whole = !renderer.zoomed;
  const word = whole ? "Closer" : "Whole field";
  const label = ui.fieldFit.querySelector<HTMLElement>(".field-fit-word")!;
  if (label.textContent !== word) {
    label.textContent = word;
    ui.fieldFit.setAttribute("aria-pressed", String(whole));
    ui.fieldFit.dataset.view = whole ? "whole" : "close";
  }
}
ui.fieldFit.addEventListener("click", () => {
  if (!renderer || !is3D(renderer)) return;
  if (renderer.zoomed) renderer.resetView();
  else renderer.frameClose();
  syncFieldFit();
});
ui.canvas.addEventListener("dblclick", (e) => {
  // Plan item 191: a double-tap pushes in on the plot; a second comes back to the whole field.
  if (!is3D(renderer)) return;
  if (renderer.zoomed) renderer.resetView();
  else renderer.pushTo(e.clientX, e.clientY);
});

ui.canvas.addEventListener("click", (e) => {
  if (!game || !renderer) return;
  if (dragged > 8) {
    dragged = 0;
    return;
  }
  sfx.unlock();
  const w = renderer.worldAt(e.clientX, e.clientY);
  if (aiming) {
    fire(w.x, w.y);
    return;
  }
  if (posting && !renderer.onHero(e.clientX, e.clientY, game)) {
    placeHero(w.x, w.y);
    return;
  }
  if (renderer.onHero(e.clientX, e.clientY, game)) {
    heroStatus();
    return;
  }
  const c = renderer.cellAt(e.clientX, e.clientY, game);
  if (!c) {
    deselect();
    return;
  }
  if (laneCellsOf(game.level).has(`${c.col},${c.row}`)) {
    deselect();
    return;
  }
  if (selected && selected.col === c.col && selected.row === c.row) {
    deselect();
    return;
  }
  select(c.col, c.row);
});
ui.canvas.addEventListener("pointermove", (e) => {
  if (!game || !renderer) return;
  if (posting) {
    const w = renderer.worldAt(e.clientX, e.clientY);
    renderer.postPreview = { x: w.x, y: w.y };
  }
  if (!aiming) return;
  const w = renderer.worldAt(e.clientX, e.clientY);
  renderer.aim = { x: w.x, y: w.y, r: pieRadius(game) };
});
ui.canvas.addEventListener("pointerleave", () => {
  if (renderer && aiming) renderer.aim = null;
  if (renderer) renderer.postPreview = null;
});

ui.canvas.addEventListener("keydown", (e) => {
  if (!game || !renderer) return;
  const g = game;
  const cur = renderer.cursor ?? { col: 0, row: 0 };
  const d: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  };
  const m = d[e.key];
  if (m) {
    e.preventDefault();
    renderer.cursor = renderer.cursor
      ? {
          col: Math.min(g.level.cols - 1, Math.max(0, cur.col + m[0])),
          row: Math.min(g.level.rows - 1, Math.max(0, cur.row + m[1])),
        }
      : { col: 0, row: 0 };
    if (aiming) renderer.aim = { x: renderer.cursor.col + 0.5, y: renderer.cursor.row + 0.5, r: pieRadius(g) };
    const lane = laneCellsOf(g.level).has(`${renderer.cursor.col},${renderer.cursor.row}`);
    const tw = towerAt(g, renderer.cursor.col, renderer.cursor.row);
    say(`Column ${renderer.cursor.col + 1}, row ${renderer.cursor.row + 1}: ${tw ? TOWERS[tw.kind].name : lane ? "lane" : "empty plot"}`);
  } else if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    if (aiming) fire(cur.col + 0.5, cur.row + 0.5);
    else if (posting) placeHero(cur.col + 0.5, cur.row + 0.5);
    else if (!laneCellsOf(g.level).has(`${cur.col},${cur.row}`)) select(cur.col, cur.row);
  } else if (e.key === "Escape") {
    aiming = false;
    posting = false;
    renderer.heroSelected = false;
    renderer.aim = null;
    deselect();
  } else if (e.key === "c" || e.key === "C") {
    heroStatus();
  } else if ((e.key === "p" || e.key === "P") && e.shiftKey) {
    toggleAuto("pie");
  } else if ((e.key === "b" || e.key === "B") && e.shiftKey) {
    toggleAuto("neighbours");
  } else if ((e.key === "r" || e.key === "R") && e.shiftKey) {
    toggleAuto("rally");
  } else if (e.key === "p" || e.key === "P") {
    if (!ui.btnPie.disabled) startAim();
  } else if (e.key === "b" || e.key === "B") {
    if (!ui.btnNeighbours.disabled) ui.btnNeighbours.click();
  } else if (e.key === "r" || e.key === "R") {
    if (!ui.btnRally.disabled) ui.btnRally.click();
  } else if (e.key === "n" || e.key === "N") {
    ui.btnSend.click();
  }
});
ui.btnSend.addEventListener("click", () => {
  if (!game) return;
  sfx.unlock();
  doAct({ t: "wave" });
});
ui.btnPie.addEventListener("click", () => {
  sfx.unlock();
  startAim();
});
ui.btnNeighbours.addEventListener("click", () => {
  if (!game) return;
  sfx.unlock();
  if (doAct({ t: "neighbours" })) {
    sfx.playNeighbours();
    noteCast("neighbours");
  }
  syncControls();
});
ui.btnRally.addEventListener("click", () => {
  if (!game) return;
  sfx.unlock();
  if (doAct({ t: "rally" })) {
    sfx.playRally();
    noteCast("rally");
  }
  syncControls();
});
ui.btnHero.addEventListener("click", () => {
  sfx.unlock();
  heroStatus();
});
ui.btnAuto.addEventListener("click", () => {
  autoNext = !autoNext;
  autoLeft = AUTO_SECS;
  setKeepGoing(data, autoNext);
  save(data);
  syncControls();
});
ui.btnSpeed.addEventListener("click", () => {
  speed = speed === 1 ? 3 : speed === 3 && maxSpeed === 5 ? 5 : 1;
  if (speed === 3 && maxSpeed === 3) tip("x5", "Win this level once and x5 opens here.", "wink");
  try {
    localStorage.setItem("hedgerow:speed", String(speed));
  } catch {
    /* storage blocked: speed lasts this visit */
  }
  syncControls();
});
ui.btnSound.addEventListener("click", () => {
  sfx.setMuted(!sfx.isMuted());
  setHaptics(!sfx.isMuted());
  syncControls();
});
ui.btnPause.addEventListener("click", () => {
  paused = !paused;
  syncControls();
});
ui.btnLevels.addEventListener("click", leaveLevel);
// Phones fold Pause and Sound into one button: it pauses and opens the pause card; closing it resumes.
let pausedByMenu = false;
ui.btnMenu.addEventListener("click", () => {
  pausedByMenu = !paused;
  paused = true;
  syncControls();
  $<HTMLElement>("pause-cath").innerHTML = cath("smirk");
  ui.dlgPause.showModal();
});
ui.dlgPause.addEventListener("close", () => {
  if (pausedByMenu) paused = false;
  pausedByMenu = false;
  syncControls();
});
ui.pauseResume.addEventListener("click", () => {
  pausedByMenu = true;
  ui.dlgPause.close();
});
ui.pauseSound.addEventListener("click", () => ui.btnSound.click());
ui.pauseLevels.addEventListener("click", () => {
  pausedByMenu = false;
  ui.dlgPause.close();
  leaveLevel();
});
window.addEventListener("resize", () => {
  if (game && renderer) renderer.resize(game);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game && game.phase === "wave") {
    paused = true;
    syncControls();
  }
});

  // ---- one-on-one boss duels ----

let duelShownFor = -1;
function drawDuel(g: Game): void {
  const d = g.duel;
  ui.duel.hidden = !d;
  if (!d) {
    duelShownFor = -1;
    return;
  }
  if (duelShownFor !== d.enemy) {
    duelShownFor = d.enemy;
    ui.duelTitle.textContent = `Cath vs ${ENEMIES[d.kind].name}`;
    $<HTMLElement>("duel-cath").innerHTML = cath("determined");
    ui.duelStrike.focus({ preventScroll: true });
  }
  ui.duelRounds.textContent = [0, 1, 2]
    .map((i) => (i < d.strikes.length ? (d.strikes[i]! >= 0.85 ? "★" : d.strikes[i]! >= 0.45 ? "●" : "✕") : i === d.round ? "◉" : "○"))
    .join(" ");
  ui.duelMark.style.setProperty("--x", String(duelPos(d.clock, d.round)));
}

/** Where the rolling pin is on the bar (0 to 1): it swings faster each round. */
function duelPos(clock: number, round: number): number {
  return 0.5 + 0.5 * Math.sin(clock * (2.6 + round * 0.9) - Math.PI / 2);
}

function strike(): void {
  if (!game?.duel) return;
  const d = game.duel;
  const off = Math.abs(duelPos(d.clock, d.round) - 0.5);
  const q = Math.max(0, Math.min(1, 1 - Math.max(0, off - 0.06) * 2.6));
  if (!doAct({ t: "strike", q })) return;
  const evs = drainEvents(game);
  onEvents(game, evs);
  renderer?.feed(evs, game);
  toast(q >= 0.85 ? "Perfect!" : q >= 0.45 ? "Good hit." : "Missed!");
}
ui.duelStrike.addEventListener("click", () => {
  sfx.unlock();
  strike();
});
document.addEventListener("keydown", (e) => {
  // 1-9 plant the nth tower in the open build menu (the badge on each card).
  if (/^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLInputElement)) {
    const b = document.querySelectorAll<HTMLButtonElement>(".panel-build .btn-build")[Number(e.key) - 1];
    if (b && !b.disabled) {
      e.preventDefault();
      b.click();
    }
  }
  if (game?.duel && (e.key === " " || e.key === "Enter")) {
    e.preventDefault();
    strike();
  }
});

// ---- tooltips: hover (or press and hold) any control to see what it does ----

const AUTO_HINT = ` Cast it by hand ${AUTO_AFTER_CASTS} times and it earns Auto: press and hold (or right-click) to switch it on.`;
const AUTO_BUTTONS: Record<string, Ability> = { "btn-pie": "pie", "btn-neighbours": "neighbours", "btn-rally": "rally" };
let lastPointer = "mouse";

const TIPS: Record<string, () => string> = {
  "btn-pie": () =>
    `Cath's pie. Tap it, then tap where it should land: everything in the splash freezes for ${PIE_STUN}s (bosses half that) and takes ${PIE_DAMAGE} damage. Ready again ${Math.round(game ? pieCooldown(game) : 30)}s later. Tap the pie twice to throw at the front of the queue.${AUTO_HINT}`,
  "btn-neighbours": () =>
    `Call the neighbours: three farmhands block the lane just ahead of the leading vehicle for ${NEIGHBOURS_SECS}s. Nothing on wheels gets past; bosses crawl. Unlocks at level ${NEIGHBOURS_FIRST_LEVEL}.${AUTO_HINT}`,
  "btn-rally": () => `Rally: every tower fires half as fast again for ${RALLY_SECS}s. Unlocks at level ${RALLY_FIRST_LEVEL}.${AUTO_HINT}`,
  "btn-auto": () =>
    autoNext
      ? "Keep Going is on: the next wave starts by itself 2 seconds after the last is cleared. Tap to send each wave yourself."
      : "Keep Going is off: you press Go for each wave. Tap to let the waves roll on.",
  "btn-hero": () => "Cath holds her post: two vehicles at a time, so your towers get a clean shot. Between waves, tap her, then tap where she should stand.",
  "btn-speed": () => `Game speed (now x${speed}). Tap to cycle x1, x3${maxSpeed === 5 ? ", x5" : " (x5 once you've won this level)"}; it's remembered.`,
  "btn-pause": () => (paused ? "Resume the game." : "Pause the game."),
  "btn-sound": () => (sfx.isMuted() ? "Sound and vibration are off." : "Sound and vibration are on."),
  "btn-send": () => "Go starts the next wave. While a wave is on the lane, Next stacks the following one on top for bonus Marks.",
  "btn-levels": () => "Back to the map.",
  "btn-cath": () => "Cath's character sheet: spend skill points on her attributes and pick talents as she levels up.",
  "btn-show": () => "The County Show: three fields, one kit of six towers and one Goodwill purse. A new Show every week; win it for a Seed Packet.",
  "btn-daily": () => "Today's challenge: one level a day, no Seed Bank, and a score to share.",
  "btn-orchard": () => "Orchard: a run of fields, one boon after each, ending when a field falls. Same orchard for everyone today.",
  "btn-heroic": () => "Heroic: the next level starts with one Goodwill and no pies. Win it for a gold diamond.",
  "btn-bank": () => "The Seed Bank: spend stars on perks for every level.",
};

const HOVER = (() => {
  try {
    return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  } catch {
    return true;
  }
})();
let tipTimer = 0;
let tipHide = 0;
let tipSuppress = false;
function showTip(el: HTMLElement): void {
  const text = TIPS[el.id]?.();
  if (text) showTipText(el, text);
}
/** The paper-tag tooltip over (or under) `el`, saying `text`. */
function showTipText(el: HTMLElement, text: string): void {
  ui.tooltip.textContent = text;
  ui.tooltip.hidden = false;
  const r = el.getBoundingClientRect();
  const w = ui.tooltip.offsetWidth;
  const h = ui.tooltip.offsetHeight;
  const x = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
  const above = r.top - h - 10;
  const y = above > 8 ? above : Math.min(window.innerHeight - h - 8, r.bottom + 10);
  ui.tooltip.style.setProperty("--x", `${x}px`);
  ui.tooltip.style.setProperty("--y", `${y}px`);
  // The paper tag's tail points at the control, above or below it.
  ui.tooltip.style.setProperty("--tail-x", `${Math.round(Math.max(14, Math.min(w - 14, r.left + r.width / 2 - x)))}px`);
  ui.tooltip.classList.toggle("below", !(above > 8));
  clearTimeout(tipHide);
  tipHide = window.setTimeout(hideTip, Math.max(3500, text.length * 55));
}
function hideTip(): void {
  clearTimeout(tipTimer);
  ui.tooltip.hidden = true;
}
for (const id of Object.keys(TIPS)) {
  const el = document.getElementById(id);
  if (!el) continue;
  el.classList.add("has-tip");
  el.addEventListener("pointerenter", (e) => {
    // Hover tips only where there's real hover (a phone's emulated mouse events don't count).
    if (e.pointerType !== "mouse" || !HOVER) return;
    clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => showTip(el), 380);
  });
  el.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") hideTip();
  });
  // Press and hold on a touch screen: the tip, and the press doesn't count as a tap.
  el.addEventListener("pointerdown", (e) => {
    lastPointer = e.pointerType;
    if (e.pointerType === "mouse") return;
    tipSuppress = false;
    clearTimeout(tipTimer);
    tipTimer = window.setTimeout(() => {
      tipSuppress = true;
      haptic.build();
      // An ability that has earned Auto: press and hold switches it.
      const ab = AUTO_BUTTONS[el.id];
      if (ab && game && autoEarned(data, ab)) toggleAuto(ab);
      else showTip(el);
    }, 450);
  });
  for (const ev of ["pointerup", "pointercancel"] as const) el.addEventListener(ev, () => clearTimeout(tipTimer));
  el.addEventListener(
    "click",
    (e) => {
      hideTip();
      if (tipSuppress) {
        tipSuppress = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  el.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    // Right-click switches an ability's Auto (a touch long-press is handled above).
    const ab = AUTO_BUTTONS[el.id];
    if (ab && lastPointer === "mouse") toggleAuto(ab);
  });
}

// ---- Cath's character sheet ----

function cathState() {
  data.cath ??= emptyCath();
  const xp = xpOf(data.stars);
  const lv = levelOf(xp);
  return { c: data.cath, xp, ...lv };
}

function renderCathButton(): void {
  const { c, level } = cathState();
  ui.cathLevel.textContent = String(level);
  ui.cathDot.hidden = freePoints(c, level) === 0 && talentsWaiting(c, level).length === 0;
  ui.cathBtnFace.innerHTML = cathSvg({ framing: "face", expression: "smirk", outfit: art() });
}

/** Kit chips on the level-select screen, so the kit is chosen before the field, not buried in her sheet. */
function renderSelectKits(): void {
  const box = $<HTMLElement>("select-kits");
  box.replaceChildren();
  const lab = document.createElement("span");
  lab.className = "select-kits-label";
  lab.textContent = "Cath's kit";
  box.append(lab);
  for (const k of [null, ...KITS]) {
    const b = document.createElement("button");
    b.type = "button";
    const on = (data.kit ?? null) === (k?.id ?? null);
    b.className = `kit-chip${on ? " picked" : ""}`;
    b.setAttribute("aria-pressed", String(on));
    b.textContent = k?.name ?? "Plain";
    b.title = k?.blurb ?? "No kit: Cath plays as she is.";
    b.onclick = () => {
      if (k) data.kit = k.id;
      else delete data.kit;
      save(data);
      sfx.playUpgrade();
      renderSelectKits();
    };
    box.append(b);
  }
}

function renderKits(): void {
  const box = $<HTMLElement>("cath-kits");
  box.replaceChildren();
  const h = document.createElement("h3");
  h.className = "rosette-head";
  h.textContent = "Kit";
  const row = document.createElement("div");
  row.className = "wardrobe";
  for (const k of [null, ...KITS]) {
    const b = document.createElement("button");
    b.type = "button";
    const on = (data.kit ?? null) === (k?.id ?? null);
    b.className = `outfit${on ? " picked" : ""}`;
    b.setAttribute("aria-pressed", String(on));
    const n = document.createElement("strong");
    n.textContent = k?.name ?? "Plain";
    const d = document.createElement("small");
    d.textContent = k?.blurb ?? "No kit: Cath plays as she is.";
    b.append(n, d);
    b.onclick = () => {
      if (k) data.kit = k.id;
      else delete data.kit;
      save(data);
      sfx.playUpgrade();
      renderKits();
      renderSelectKits();
    };
    row.append(b);
  }
  box.append(h, row);
}

function renderWardrobe(): void {
  const box = $<HTMLElement>("cath-wardrobe");
  box.replaceChildren();
  const h = document.createElement("h3");
  h.className = "rosette-head";
  h.textContent = "Wardrobe";
  const row = document.createElement("div");
  row.className = "wardrobe";
  const on = outfitFor(data);
  for (const o of OUTFITS) {
    const ok = outfitUnlocked(o, data);
    const b = document.createElement("button");
    b.type = "button";
    b.className = `outfit${o === on ? " picked" : ""}`;
    b.disabled = !ok;
    b.setAttribute("aria-pressed", String(o === on));
    const sw = document.createElement("span");
    sw.className = "outfit-pic";
    sw.innerHTML = cathSvg({ framing: "bust", expression: "smirk", outfit: o.art });
    const n = document.createElement("strong");
    n.textContent = ok ? o.name : "Locked";
    const d = document.createElement("small");
    d.textContent = ok ? "" : o.how;
    b.append(sw, n, d);
    b.onclick = () => {
      data.outfit = o.id;
      wear(o);
      shareOutfit(o);
      save(data);
      ui.cathPortrait.innerHTML = cath("delighted");
      syncHeroFace((ui.heroFace.dataset.expression as CathExpression | undefined) ?? "smirk", o.art);
      renderCathButton();
      sfx.playUpgrade();
      renderWardrobe();
    };
    row.append(b);
  }
  box.append(h, row);
}

function renderCath(): void {
  const { c, level, into, need, xp } = cathState();
  ui.cathPortrait.innerHTML ||= cath("delighted");
  ui.cathTitle.textContent = `Cath, level ${level}`;
  ui.cathXpFill.style.setProperty("--xp", String(into / need));
  const free = freePoints(c, level);
  ui.cathXp.textContent = `${xp} XP · ${need - into} to level ${level + 1} · ${free} skill point${free === 1 ? "" : "s"} to spend. Every level cleared earns XP, and each star earns more.`;
  ui.cathAttrs.replaceChildren();
  for (const a of ATTRS) {
    const n = c.attrs[a.id] ?? 0;
    const li = document.createElement("li");
    li.className = "attr";
    const text = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = a.name;
    const pips = document.createElement("span");
    pips.className = "pips";
    pips.textContent = "●".repeat(n) + "○".repeat(ATTR_CAP - n);
    pips.setAttribute("aria-label", `${n} of ${ATTR_CAP}`);
    const each = document.createElement("small");
    each.textContent = `${a.each} per point`;
    text.append(name, " ", pips, each);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn";
    b.textContent = "+";
    b.disabled = free === 0 || n >= ATTR_CAP;
    b.setAttribute("aria-label", `Raise ${a.name}`);
    b.onclick = () => {
      if (raise(c, level, a.id)) {
        save(data);
        sfx.playUpgrade();
      }
      renderCath();
      renderCathButton();
    };
    li.append(text, b);
    ui.cathAttrs.append(li);
  }
  renderKits();
  renderWardrobe();
  ui.cathTalents.replaceChildren();
  const head = document.createElement("h3");
  head.className = "rosette-head";
  head.textContent = "Talents";
  ui.cathTalents.append(head);
  for (const [at, opts] of TALENTS) {
    const row = document.createElement("div");
    row.className = "talent-row";
    const lab = document.createElement("span");
    lab.className = "talent-at";
    lab.textContent = `Lv ${at}`;
    row.append(lab);
    const picked = c.talents[String(at)];
    ([0, 1] as const).forEach((i) => {
      const t = opts[i];
      const b = document.createElement("button");
      b.type = "button";
      b.className = `talent${picked === i ? " picked" : ""}`;
      b.disabled = level < at || picked !== undefined;
      const n = document.createElement("strong");
      n.textContent = t.name;
      const d = document.createElement("small");
      d.textContent = t.blurb;
      b.append(n, d);
      b.setAttribute("aria-pressed", String(picked === i));
      b.onclick = () => {
        if (pickTalent(c, level, at, i)) {
          save(data);
          sfx.playUpgrade();
        }
        renderCath();
        renderCathButton();
      };
      row.append(b);
    });
    ui.cathTalents.append(row);
  }
}

const openAlmanac = setupAlmanac(
  $<HTMLDialogElement>("dlg-almanac"),
  $<HTMLElement>("almanac-tabs"),
  $<HTMLElement>("almanac-list"),
  () => data.seen,
  describeEnemy,
  { box: $<HTMLElement>("almanac-view"), canvas: $<HTMLCanvasElement>("almanac-canvas"), caption: $<HTMLElement>("almanac-caption") },
);
$<HTMLButtonElement>("btn-almanac").addEventListener("click", openAlmanac);
// U225: the Modes drawer (desktop/landscape) opens on the toggle and closes on a pick, an outside click or Escape.
{
  const drawer = $<HTMLElement>("tools-drawer");
  const toggle = $<HTMLButtonElement>("btn-modes");
  const setOpen = (open: boolean): void => {
    drawer.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(!drawer.classList.contains("open")));
  drawer.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest("button");
    if (btn && btn.id !== "btn-diff" && btn.id !== "btn-remix") setOpen(false);
  });
  document.addEventListener("click", (e) => {
    if (!drawer.contains(e.target as Node) && !toggle.contains(e.target as Node)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setOpen(false);
  });
}

$<HTMLButtonElement>("almanac-close").addEventListener("click", () => $<HTMLDialogElement>("dlg-almanac").close());

ui.btnCath.addEventListener("click", () => {
  renderCath();
  ui.dlgCath.showModal();
  ui.dlgCath.scrollTop = 0;
});
ui.cathClose.addEventListener("click", () => ui.dlgCath.close());
ui.cathRespec.addEventListener("click", () => {
  respec(cathState().c);
  save(data);
  renderCath();
  renderCathButton();
});

renderLevels();

// ---- replays: watch a finished run again, or share it as a link ----

function watch(r: Replay): void {
  if (USE_3D && !r3d && !r3dSettled) {
    void loadR3D().then(() => {
      r3dSettled = true;
      watch(r);
    });
    return;
  }
  const lv = levelFor(r.setup);
  if (!lv) {
    toast("That replay is for a field this version doesn't have.");
    return;
  }
  dailyDay = null;
  startLevel(lv, r.setup.heroic);
  recorder = null;
  player = new Player(lv, r);
  game = player.game;
  renderer?.reset();
  renderer?.resize(game);
  ui.hudTitle.textContent = `Replay · ${ui.hudTitle.textContent}`;
  ui.replayBar.hidden = false;
  document.documentElement.classList.add("watching");
  hideBubble();
  syncControls();
  renderPanel(true);
}

ui.resultWatch.addEventListener("click", () => {
  if (!lastReplay) return;
  ui.dlgResult.close();
  watch(lastReplay);
});
ui.resultShare.addEventListener("click", async () => {
  if (!lastReplay) return;
  try {
    const url = `${location.origin}${location.pathname}#replay=${await encodeReplay(lastReplay)}`;
    await navigator.clipboard.writeText(url);
    toast("Replay link copied.");
  } catch {
    toast("Couldn't copy the link here.");
  }
});
ui.replayExit.addEventListener("click", () => {
  history.replaceState(null, "", location.pathname + location.search);
  leaveLevel();
});

/** A shared replay link opens straight into the replay. */
async function openSharedReplay(): Promise<void> {
  const m = /^#replay=([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) return;
  const r = await decodeReplay(m[1]!);
  if (r === "old") toast("This replay is from an older Hedgerow and can't be played back.");
  else if (r) watch(r);
  else toast("That replay link is damaged.");
}
void openSharedReplay();

mountWeekChip(document.getElementById("week-slot"), "Hedgerow");
