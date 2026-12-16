// CATHODE's front door (C13, docs/design/cathode-combat.md S9): the cold open, the 18+ gate, the title over the
// live street (render/frontscene.ts), settings and credits, and the push into the game. three.js and the street
// load behind the cold open; the game's own code loads during the push. Design: docs/design/cathode.md.

// The 2D Cath art (character sheet, level-up) needs its stylesheet; the front door itself has no 2D Cath (S9.1).
import { LAST_DISTRICT_KEY, resumeDistrict } from "./game/zones";
import "../../../shared/ui/base.css";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/components.css";
import "./styles/hud.css";
import "./styles/death.css";
import "./styles/front.css";
import "./styles.css";
import { applyMotionPref, loadPrefs, resolveQuality, savePrefs, type Intensity, type QualityChoice } from "./prefs";
import { openClassPick } from "./ui/classpick";
import { Progress } from "./game/progress";
import { canStartNewGamePlus, startSecondBroadcast } from "./sim/newgameplus";
import { pickDeck } from "./ui/deck";
import { newCharacter } from "./sim/character";
import { SAVE_KEY } from "./sim/save";
import type { ClassId } from "./sim/types";
import type { World } from "./render/types";
import type { FrontScene } from "./render/frontscene";
import { bindMenu, menuKey, type MenuBinding } from "./ui/menu";
import { areaTitle, COLD_OPEN_LINE, dossierFor, freshlyStruck, struckLine, frontSet, listRows, LIST_FILE, loadingCard, openLead, slotHint, slotKicker, struckJobs, THE_LIST, titleSubtitle } from "./ui/frontcopy";
import { OPENER_MS, openerHour, playOpener } from "./ui/opener";
import { BUST_FOR_CASE, mugshotSvg } from "./ui/busts";
import { listSeen, openLoading } from "./ui/loadingview";
import { FrontAudio, renderRack } from "./ui/frontaudio";
import { el, reducedMotion } from "./ui/dom";
import { countPlay, initCounts } from "../../../shared/count/count";
import { frontPageFor, LAST_CASE_KEY, MASTHEAD, PAPER_SEEN_KEY, parseLastCase, type LastCase } from "./sim/frontpage";

// GOALS 4: one anonymous count of this page (live site only; see shared/count/count.ts and /privacy).
initCounts();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const prefs = loadPrefs();
const params = new URLSearchParams(location.search);
// Reduce motion: html.reduce-motion from Settings, else from the system (and it follows a system change).
applyMotionPref(prefs);
try {
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => applyMotionPref(loadPrefs()));
} catch {
  // Very old Safari: the setting still applies on the next load.
}

type ScreenId = "screen-gate" | "screen-title" | "screen-game" | "none";
function show(id: ScreenId): void {
  for (const s of document.querySelectorAll<HTMLElement>(".screen")) s.hidden = s.id !== id;
}

function checked(name: string): string | undefined {
  return document.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value;
}

function setChecked(name: string, value: string): void {
  const el = document.querySelector<HTMLInputElement>(`input[name="${name}"][value="${value}"]`);
  if (el) el.checked = true;
}

// ?front=gate|title|settings|credits|loading|areatitle|classpick&shot&t=30&focus=continue: the screenshot stages (scripts/cathode-feel-shots.mjs).
const frontStage = params.get("front");
const shot = params.has("shot");
// C19: screenshot runs shoot the reduced-violence stages at every size (&intensity=reduced, ?shot only; never saved).
if (shot && params.get("intensity") === "reduced") prefs.intensity = "reduced";
const audio = new FrontAudio(prefs.volume);
/** Read at each use, not once at boot: Settings → Reduce motion can change it mid-session (C14 review). */
const still = (): boolean => reducedMotion();

// ---- the live street behind the front door ----
let scene: FrontScene | null = null;
/** Plan item 313: the pick's class weapon, lit by the street's renderer in the class's key colour. */
const pickGunReel = (weaponCls: string, cls: ClassId, still: boolean) => scene?.gunReel(weaponCls, cls, still) ?? null;
const pickGunIcon = (weaponCls: string, cls?: ClassId) => scene?.gunIcon(weaponCls, cls) ?? null;
const pickBookingPhoto = (cls: ClassId) => scene?.bookingPhoto(cls) ?? null;
let sceneReady: Promise<FrontScene | null> = Promise.resolve(null);
function webgl2(): boolean {
  try {
    // A probe, so give its context straight back: an unreleased probe holds a second GL context for the page's life.
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
function quality() {
  return resolveQuality((["phone", "high", "ultra"].includes(params.get("quality") ?? "") ? params.get("quality") : prefs.quality) as typeof prefs.quality);
}
/** The boot line (index.html) goes once the street has drawn its first frame, or once there is no street. */
function built(): void {
  const line = document.getElementById("front-building");
  line?.classList.add("is-done");
  // Plan item 89: the progress line only while loading. After its fade it leaves the page for good (a frozen
  // frame, as in ?shot, held it at full strength under the title).
  if (line) setTimeout(() => (line.hidden = true), shot || reducedMotion() ? 0 : 650);
}
let sceneStarted = false
function startScene(): void {
  if (sceneStarted) return
  sceneStarted = true
  if (!webgl2()) return built();
  const rs = Math.max(0.25, Math.min(1, Number(params.get("rs") ?? 1) || 1));
  sceneReady = import("./render/frontscene")
    .then(({ openFrontScene }) =>
      openFrontScene($<HTMLCanvasElement>("view"), {
        quality: quality(),
        intensity: prefs.intensity,
        shot,
        still: still(),
        renderScale: rs,
        set: frontSet(Progress.load()?.jobsDone ?? []),
        keyart: params.has("keyart"),
        stage: titleStage,
        lift: () => (document.getElementById("screen-gate")?.hidden === false ? 1 : 0),
      }),
    )
    .then((s) => {
      scene = s;
      stageTitle();
      // Leaving the page (or a bfcache eviction): free the street's GPU memory and its context now, not at GC.
      addEventListener("pagehide", (e) => {
        if (e.persisted || scene !== s) return;
        scene = null;
        s.dispose();
        ($<HTMLCanvasElement>("view").getContext("webgl2") as WebGL2RenderingContext | null)?.getExtension("WEBGL_lose_context")?.loseContext();
      });
      // Plan item 65: the poster stays until the street has drawn a frame, then cross-fades to it (no black gap).
      const reveal = () => {
        if (s.stats.frames > 0) {
          $("front-fallback").classList.add("is-off");
          $("front-grain").classList.add("is-baked");
          built();
        } else if (scene === s) requestAnimationFrame(reveal);
      };
      reveal();
      return s;
    })
    .catch((e: unknown) => {
      console.warn("front scene unavailable", e);
      built();
      return null;
    });
}

// Pointer parallax and the bars easing open on the first interaction.
let interacted = false;
function interact(): void {
  audio.wake();
  if (interacted) return;
  interacted = true;
  if (!shot) $("front-bars").classList.add("is-wide");
}
addEventListener("pointerdown", interact, { passive: true });
addEventListener("keydown", interact);
addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType !== "mouse") return;
    scene?.parallax((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
  },
  { passive: true },
);

// ---- the cold open (S9.3) ----
async function coldOpen(full: boolean): Promise<void> {
  const co = $("coldopen");
  co.hidden = false;
  $("coldopen-line").textContent = full ? COLD_OPEN_LINE : "";
  audio.bed(true);
  let skip = false;
  const onKey = () => (skip = true);
  addEventListener("keydown", onKey, { once: true });
  addEventListener("pointerdown", onKey, { once: true });
  const wait = async (ms: number) => {
    const t0 = performance.now();
    while (!skip && performance.now() - t0 < ms) await sleep(50);
  };
  if (full) {
    await sleep(60);
    co.classList.add("is-line");
    await wait(1200);
  }
  // The street fades up behind the line once it is built (at most 4 s more; the fallback night if not).
  const t0 = performance.now();
  await Promise.race([sceneReady, sleep(skip ? 600 : 4000)]);
  // A hard bound: if the build held the main thread past the 4 s (a slow GPU, software WebGL), the player has
  // waited long enough; the line goes at once instead of holding through more slow frames.
  const late = performance.now() - t0 > 4500;
  co.classList.add("is-up");
  if (!late) await wait(full ? 1400 : 500);
  co.classList.add("is-out");
  await sleep(full && !late ? 450 : 0);
  co.hidden = true;
  co.classList.remove("is-boot", "is-line", "is-up", "is-out");
  removeEventListener("keydown", onKey);
  removeEventListener("pointerdown", onKey);
}

// ---- the gate (S9.3) ----
/** On a phone held sideways the gate plate takes the left 55%: Cath moves to 80% of the width so she stays in view. */
const gateFraming = () => (innerHeight <= 520 && innerWidth > innerHeight ? 0.62 : 0.42);
function openGate(): Promise<void> {
  show("screen-gate");
  scene?.setFraming(gateFraming());
  scene?.setLift(1);
  void sceneReady.then((s) => {
    if (!$("screen-gate").hidden) {
      s?.setFraming(gateFraming());
      s?.setLift(1);
    }
  });
  const gate = $("screen-gate");
  requestAnimationFrame(() => gate.classList.add("is-in"));
  const tiles = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="intensity"]'));
  (tiles.find((t) => t.checked) ?? tiles[0])?.focus({ preventScroll: true });
  return new Promise<void>((resolve) => {
    const accept = () => {
      removeEventListener("keydown", onKey);
      prefs.adult = true;
      prefs.intensity = (checked("intensity") as Intensity | undefined) ?? "full";
      savePrefs(prefs);
      audio.confirm();
      const plate = $("gate-plate");
      plate.classList.add("is-wiping");
      setTimeout(() => {
        scene?.setFraming(0.42);
        scene?.setLift(0);
        gate.classList.remove("is-in");
        plate.classList.remove("is-wiping");
        resolve();
      }, still() ? 0 : 460);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "a" || e.key === "d") {
        e.preventDefault();
        const i = tiles.findIndex((t) => t.checked);
        const n = tiles[(i + (e.key === "ArrowLeft" || e.key === "a" ? -1 : 1) + tiles.length) % tiles.length]!;
        n.checked = true;
        n.focus({ preventScroll: true });
        audio.tick();
      } else if (e.key === "Enter" && document.activeElement?.tagName !== "A") {
        e.preventDefault();
        accept();
      } else if (e.key === "Escape") location.href = "/";
    };
    addEventListener("keydown", onKey);
    for (const t of tiles) t.addEventListener("change", () => audio.tick());
    $<HTMLButtonElement>("gate-yes").addEventListener("click", accept, { once: true });
  });
}

// ---- the title (S9.4) ----
let menu: MenuBinding | null = null;
let armed = false;
let starting = false;
const hasSave = () => Progress.hasSave();
const jobs = () => Progress.load()?.jobsDone ?? [];

function hint(id: string): void {
  const done = jobs();
  let district: string | undefined;
  try {
    // Where Continue really lands (a district no longer open to this save sends it to the Market).
    district = resumeDistrict(localStorage.getItem(LAST_DISTRICT_KEY), done);
  } catch {
    district = undefined;
  }
  // Plan item 340: an "A · B · C" hint wraps only between its parts (on a phone 'THE HARBOUR' split over two lines).
  {
    const hint = $("menu-hint");
    const parts = slotHint(id, { hasSave: hasSave(), jobsDone: done, district, ngPlus: hasSave() && canStartNewGamePlus(done), armed: armed && id === "new" }).split(" · ");
    hint.replaceChildren();
    hint.dataset.kicker = slotKicker(id, hasSave());
    parts.forEach((part, i) => {
      if (i) {
        // Plan item 378: the dot is its own span, so an upright phone can stack the parts as lines without one
        // dangling at each line's end.
        const sep = document.createElement("span");
        sep.className = "mh-sep";
        sep.textContent = " · ";
        hint.append(sep);
      }
      const span = document.createElement("span");
      span.className = "mh-part";
      span.textContent = part;
      hint.append(span);
    });
  }
  showDossier(dossierFor(id, { hasSave: hasSave(), jobsDone: done, district }));
}

/** Plan item 412: a case file's typed number, steady for a name (four digits). */
function caseFileNo(target: string): string {
  let h = 7;
  for (const c of target) h = (h * 31 + c.charCodeAt(0)) % 9973;
  return String(1000 + (h % 9000)).padStart(4, "0");
}

/** Plan item 494: the title spins a new edition in once (the first visit after a case closes). */
let paperSpun = false;

/**
 * Plan items 89 and 494: the morning paper that slides in beside the menu at D (in the hint's place on an upright
 * phone) while New Case or Continue has the focus: Hollowell's own rag, folded, its front page the last closed case
 * in the city's slant (a teaser on Tomas Reed on a fresh save), the case's best kill-cam still halftoned (else the
 * target's booking photo), and below the fold the case file for the row in focus.
 */
function showDossier(d: ReturnType<typeof dossierFor>): void {
  const box = document.getElementById("dossier") ?? el("aside", "dossier", $("menu").parentElement!);
  box.id = "dossier";
  box.setAttribute("aria-hidden", "true");
  box.classList.toggle("is-open", !!d);
  // Plan item 379: on an upright phone the case file stands in the menu hint's place, under the menu.
  const phone = innerWidth <= 600 && innerHeight > innerWidth;
  // Plan item 652: there the paper is folded to a tab under the menu (it stood over her coat), and a tap opens it
  // under the tab, over the hint (which says the same).
  const fold = ledgerTab(box, phone && !!d);
  box.style.setProperty("--dossier-top", `${phone ? (fold ? fold.offsetTop + fold.offsetHeight + 8 : $("menu-hint").offsetTop) : $("menu").offsetTop}px`);
  if (fold) requestAnimationFrame(() => liftLedger(box, fold));
  if (!d) return;
  let last: LastCase | null = null;
  try {
    last = parseLastCase(localStorage.getItem(LAST_CASE_KEY));
  } catch {
    last = null;
  }
  const page = frontPageFor(jobs(), last);
  box.classList.add("front-page");
  box.dataset.frontPage = "";
  box.dataset.case = page.caseId;
  box.dataset.edition = page.edition;
  if (!paperSpun) {
    paperSpun = true;
    let seen: string | null = null;
    try {
      seen = localStorage.getItem(PAPER_SEEN_KEY);
      localStorage.setItem(PAPER_SEEN_KEY, page.edition);
    } catch {
      seen = page.edition;
    }
    // A fresh save's teaser never spins; a new edition does, once.
    if (page.caseId !== "reed" && seen !== page.edition) {
      box.classList.add("is-fresh");
      box.addEventListener("animationend", () => box.classList.remove("is-fresh"), { once: true });
    }
  }
  box.replaceChildren();
  const mast = el("header", "fp-mast", box);
  el("b", "fp-title", mast, MASTHEAD);
  const dateline = el("span", "fp-date", mast);
  el("span", "", dateline, "Morning edition \u00B7 2 scrip");
  el("span", "fp-weather", dateline, page.weather);
  el("h3", "fp-head", box, page.headline);
  const body = el("div", "fp-body", box);
  const photo = el("figure", "dossier-photo fp-photo", body);
  // The story's own picture: the case's best kill-cam still when the debrief kept one; else the booking photo of
  // who the story is about (Tomas Reed on a fresh save or after the fish market, the struck name after a case).
  const struck = page.caseId === "reed" || page.caseId === "fishMarket" ? "reed" : BUST_FOR_CASE[page.caseId];
  const struckName = struck === "reed" ? "Tomas Reed" : THE_LIST.find((n) => n.job === page.caseId)?.name;
  const still = last && last.caseId === page.caseId ? last.still : undefined;
  if (still) {
    const img = el("img", "fp-still", photo);
    img.src = still;
    img.alt = "";
  } else {
    const who = struck ?? (d.job ? BUST_FOR_CASE[d.job] : d.target === "Tomas Reed" ? "reed" : undefined);
    // Plan item 139: the print carries item 107's lettered shapes; the name stands in type beside it.
    // Plan item 754: the slate carries the file's own number in big type, not chalk strokes read as a placeholder.
    photo.innerHTML = mugshotSvg(who ?? null, who ? (struckName ?? d.target).toUpperCase().slice(0, 16) : "CASE FILE", true, 0, who ? caseFileNo(struckName ?? d.target) : undefined);
  }
  photo.classList.toggle("is-struck", page.caseId !== "reed" && page.caseId !== "fishMarket" && !still);
  const col = el("div", "fp-col", body);
  const dek = el("p", "fp-dek", col);
  el("b", "fp-kicker", dek, page.kicker);
  dek.append(` ${page.dek}`);
  // Below the fold: the case file for the row in focus (who the case is after, where, the tag).
  const file = el("div", "fp-file", col);
  const tab = el("span", "fp-tab", file);
  el("span", "dossier-kicker", tab, "Case file");
  // Plan item 412: the file's typed number, steady for a name (Hollowell Police, the year, four digits).
  el("span", "dossier-no", tab, `HPD 2079 \u00B7 ${caseFileNo(d.target)}`);
  el("b", "dossier-target", file, d.target);
  const where = el("span", "fp-where", file);
  el("span", "dossier-place", where, d.place);
  el("span", "dossier-tag", where, d.tag);
  el("p", "fp-classified", col, page.classified);
  placeDossier(box);
  // Plan item 765: the folded paper shows its front without a tap: the story's photo and headline on the fold.
  if (fold) foldFront(fold, page.headline, photo.innerHTML);
}

/** Plan item 765: the phone's folded Ledger carries the front page's photo and headline (it was a bare 'The Ledger
 *  READ' chip), so the story reads from the title; a tap still opens the whole paper. */
function foldFront(tab: HTMLButtonElement, headline: string, photo: string): void {
  let front = tab.querySelector<HTMLElement>(".lt-front");
  if (!front) {
    const pic = document.createElement("span");
    pic.className = "lt-photo";
    pic.setAttribute("aria-hidden", "true");
    tab.prepend(pic);
    front = document.createElement("span");
    front.className = "lt-front";
    tab.querySelector(".lt-title")!.after(front);
  }
  tab.querySelector<HTMLElement>(".lt-photo")!.innerHTML = photo;
  front.textContent = headline;
  tab.setAttribute("aria-label", `The Ledger: ${headline}`);
  ledgerTicker();
}

/** Plan item 912: on the poster's index card (shut), the Ledger's headline runs as one folded line under the
 *  masthead; a tap opens the drawer with the paper unfolded. Hidden wherever the Ledger's tab is (D, no case). */
function ledgerTicker(): void {
  const menu = document.getElementById("menu");
  const tab = document.getElementById("ledger-tab") as HTMLButtonElement | null;
  const line = tab && !tab.hidden ? (tab.querySelector(".lt-front")?.textContent ?? "") : "";
  let tick = document.getElementById("ledger-ticker") as HTMLButtonElement | null;
  if (!tick && line && menu) {
    tick = document.createElement("button");
    tick.type = "button";
    tick.id = "ledger-ticker";
    tick.className = "ledger-ticker";
    el("b", "lk-title", tick, "The Ledger");
    el("span", "lk-line", tick);
    menu.append(tick);
    tick.addEventListener("click", () => {
      openDrawer(true);
      const t = document.getElementById("ledger-tab") as HTMLButtonElement | null;
      if (t && !t.hidden && !document.getElementById("dossier")?.classList.contains("is-unfolded")) t.click();
    });
  }
  if (!tick) return;
  tick.hidden = !line;
  tick.querySelector(".lk-line")!.textContent = line;
  tick.setAttribute("aria-label", `The Ledger: ${line}. Read it`);
  // the card grew (or shrank) by its line: the List's prints stand on its new top
  measureStrip();
}

/** Item 939: the most of the shut List that peeks over the index card (its names and the mugshots' tops). */
const PEEK_MAX = 60;

/** Plan items 907 and 912: the List stands on the poster's index card: --strip is the card's height from the foot
 *  (its ticker line shows only while the drawer is shut, so it is measured again on every change). */
function measureStrip(): void {
  const screen = document.getElementById("screen-title");
  const strip = document.getElementById("menu")?.getBoundingClientRect();
  if (!screen?.classList.contains("is-poster") || !strip || strip.height <= 0) return;
  screen.style.setProperty("--strip", `${Math.round(innerHeight - strip.top + 8)}px`);
  // Plan item 912: the shut List's prints peek no higher than her waist (item 907: nothing over her head to waist)
  const waist = scene?.waistBox().bottom;
  // Item 939: and no more than their names and mugshots' tops (60 px): filling all the room under her waist, whole
  // prints crossed her coat and umbrella hand (ns-title-P 550-640).
  if (waist !== undefined && Number.isFinite(waist)) screen.style.setProperty("--peek", `${Math.max(40, Math.min(PEEK_MAX, Math.floor(strip.top - 8 - waist - 4)))}px`);
}

/** Plan item 652: an upright phone's folded Ledger: a tab under the menu that opens the paper (and folds it
 *  again). Null where the paper isn't folded (D, a landscape phone, no case row in focus). */
function ledgerTab(box: HTMLElement, on: boolean): HTMLButtonElement | null {
  let tab = document.getElementById("ledger-tab") as HTMLButtonElement | null;
  if (!tab && on) {
    tab = document.createElement("button");
    tab.type = "button";
    tab.id = "ledger-tab";
    tab.className = "ledger-tab";
    tab.setAttribute("aria-controls", "dossier");
    tab.setAttribute("aria-expanded", "false");
    el("b", "lt-title", tab, "The Ledger");
    el("span", "lt-act", tab, "Read");
    $("menu").after(tab);
    tab.addEventListener("click", () => {
      const open = !box.classList.contains("is-unfolded");
      box.classList.toggle("is-unfolded", open);
      box.setAttribute("aria-hidden", String(!open));
      tab!.setAttribute("aria-expanded", String(open));
      tab!.querySelector(".lt-act")!.textContent = open ? "Fold" : "Read";
      reading(open);
      liftLedger(box, tab!);
    });
    // On a short phone the open paper may stand over the tab: a tap on the paper folds it too.
    box.addEventListener("click", () => {
      if (box.classList.contains("is-unfolded") && !tab!.hidden) tab!.click();
    });
  }
  if (tab) tab.hidden = !on;
  ledgerTicker();
  if (on && box.classList.contains("is-unfolded")) box.setAttribute("aria-hidden", "false");
  reading(on && box.classList.contains("is-unfolded"));
  return on ? tab : null;
}

/** Item 776's polaroid List (an upright phone 760 px+ tall) fills the band under the tab, so there the open paper
 *  takes the List's band and the List steps aside while it is read (CSS `.is-reading`); folding brings it back. */
const POLAROID_LIST = "(max-width: 600px) and (orientation: portrait) and (min-height: 760px)";
function reading(on: boolean): void {
  document.getElementById("screen-title")?.classList.toggle("is-reading", on);
}

/** Plan item 652: the open paper stands under its tab, lifted (over the tab) where its foot would meet The List on a
 *  short phone (375x667), never above the menu's last row. */
function liftLedger(box: HTMLElement, tab: HTMLElement): void {
  const parent = box.offsetParent;
  const list = document.querySelector(".the-list");
  if (!parent || !list || tab.hidden) return;
  const aside = box.classList.contains("is-unfolded") && matchMedia(POLAROID_LIST).matches;
  // Plan item 907: in the poster's drawer the open paper takes the List's band, which grows to hold it (the tab and
  // the case line rise), so the paper stands whole under its tab.
  const screen = document.getElementById("screen-title");
  if (screen?.classList.contains("is-poster")) {
    const h = (list as HTMLElement).offsetHeight;
    screen.style.setProperty("--list-h", `${aside ? Math.max(h, box.offsetHeight + 14) : h}px`);
  }
  const p = parent.getBoundingClientRect().top;
  const want = tab.getBoundingClientRect().bottom + 8;
  const room = (aside ? list.getBoundingClientRect().bottom : list.getBoundingClientRect().top) - 6 - box.offsetHeight;
  // (plan item 907: the poster's menu strip is under the drawer, so it bounds nothing)
  const menu = document.getElementById("screen-title")?.classList.contains("is-poster") ? -Infinity : Math.max(...[...document.querySelectorAll("#menu .menu-label")].map((e) => e.getBoundingClientRect().bottom)) + 6;
  box.style.setProperty("--dossier-top", `${Math.round(Math.max(menu, Math.min(want, room)) - p)}px`);
}

/** Plan item 194: the case file stands beside the menu while its foot clears The List; on a shorter screen (16:9 at
 *  1366x768, say) it moves past the List's last print instead of covering it. */
function placeDossier(box: HTMLElement | null): void {
  if (!box) return;
  box.style.removeProperty("--dossier-left");
  box.style.removeProperty("--dossier-raise");
  // Plan item 833: at D the paper hangs just right of the menu's cutting (it floated mid-frame), so the two read as
  // one board on the left.
  const menuEl = document.getElementById("menu");
  if (menuEl && menuEl.offsetParent === box.offsetParent) box.style.setProperty("--dossier-x", `${menuEl.offsetLeft + menuEl.offsetWidth}px`);
  else box.style.removeProperty("--dossier-x");
  const wall = document.getElementById("the-list-wall");
  const parent = box.offsetParent;
  if (!wall || !parent || !box.classList.contains("is-open")) return;
  let b = box.getBoundingClientRect();
  const w = wall.getBoundingClientRect();
  if (b.height === 0 || w.height === 0) return;
  // A short desktop: beside the menu the paper's foot would meet the List. It rises as far as the subtitle allows;
  // past that it takes its old place over the street (item 505's), and item 194's push past the List after that.
  if (box.style.getPropertyValue("--dossier-x") && b.bottom > w.top - 12 && b.left < w.right) {
    const need = b.bottom - (w.top - 12);
    const sub = document.getElementById("title-sub")?.getBoundingClientRect();
    if (sub && b.top - need >= sub.bottom + 4) box.style.setProperty("--dossier-raise", `${Math.ceil(need)}px`);
    else {
      box.style.removeProperty("--dossier-x");
      box.style.setProperty("--dossier-raise", "calc(var(--u) * 44)");
    }
    b = box.getBoundingClientRect();
  }
  if (b.bottom > w.top - 12 && b.left < w.right) {
    box.style.setProperty("--dossier-left", `${Math.round(w.right - parent.getBoundingClientRect().left + 28)}px`);
  }
}

/** Plan item 137: the boss jobs whose names the title has already shown struck off The List. */
const LIST_STRUCK_KEY = "cathode:list-struck:v1";
let subTick = 0;

function fillTitle(): void {
  const done = jobs();
  // Plan item 137: the first title visit after a boss case closes strikes that name with a red marker, develops
  // the next target's photo and ticks the count down. Once: the strike is remembered as soon as it plays.
  let seen: string[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(LIST_STRUCK_KEY) ?? "[]") as unknown;
    if (Array.isArray(raw)) seen = raw.filter((j): j is string => typeof j === "string");
  } catch {
    seen = [];
  }
  const fresh = freshlyStruck(done, seen);
  try {
    localStorage.setItem(LIST_STRUCK_KEY, JSON.stringify(struckJobs(done)));
  } catch {
    // private mode: the strike may play again next visit
  }
  const sub = $("title-sub");
  window.clearTimeout(subTick);
  if (fresh >= 0) {
    const before = done.filter((j) => j !== THE_LIST[fresh]!.job);
    sub.textContent = titleSubtitle(before);
    sub.classList.remove("is-ticking");
    subTick = window.setTimeout(() => {
      sub.textContent = titleSubtitle(done);
      sub.classList.add("is-ticking");
    }, 1300);
  } else sub.textContent = titleSubtitle(done);
  // Plan item 137: and Cath says so, under The List's heading, on that visit only.
  const say = $("list-line");
  say.hidden = fresh < 0;
  say.textContent = fresh >= 0 ? `\u201C${struckLine(fresh)}\u201D \u2014 Cath` : "";
  const list = $("the-list");
  list.replaceChildren();
  // C13T: names the player hasn't reached are not drawn as grey bars (they read as a web skeleton loader): the
  // file just says how many more there are.
  let sealed = 0;
  for (const r of listRows(done)) {
    if (r.redacted) {
      sealed++;
      continue;
    }
    const li = el("li", r.done ? "is-done" : r.next ? "is-next" : "", list, r.name);
    if (r.done) li.setAttribute("aria-label", `${r.name}, dealt with`);
    if (r.done) li.dataset.struck = THE_LIST[fresh]?.name === r.name ? "fresh" : "";
  }
  if (sealed) el("li", "is-more", list, `${sealed} more ${sealed === 1 ? "name" : "names"}`);
  // Plan item 89: at D the List is five pinned mugshots (the case board's stills): the dealt-with struck through,
  // the next one lit, the unreached blank prints with their names withheld. The names list stays for phones.
  const wall = document.getElementById("the-list-wall") ?? el("ol", "the-list-wall", list.parentElement!);
  wall.id = "the-list-wall";
  wall.setAttribute("aria-label", "The List, as a case wall");
  wall.replaceChildren();
  const rows = listRows(done);
  // Plan item 169: the wall is a living case wall. Each print carries its district's stamp and Cath's rumour; red
  // string runs from every other print to the open case; a hovered or focused print comes forward with a typed note.
  const open = Math.max(0, rows.findIndex((r) => r.next));
  rows.forEach((r, i) => {
    const file = LIST_FILE[i]!;
    const li = el("li", `mug${r.done ? " is-done" : r.next ? " is-next" : r.redacted ? " is-sealed" : ""}`, wall);
    if (r.done) li.dataset.struck = i === fresh ? "fresh" : "";
    if (r.next && fresh >= 0) li.dataset.developing = "";
    li.dataset.district = file.district;
    li.tabIndex = 0;
    const status = r.done ? "dealt with" : r.next ? "the open case" : "name withheld";
    li.setAttribute("aria-label", `${r.redacted ? "Withheld" : r.name}, ${DISTRICT_LABEL[file.district] ?? file.stamp}, ${status}. ${file.rumour}`);
    li.style.setProperty("--tilt", `${((i * 37) % 7) - 3}deg`);
    const photo = el("figure", "mug-photo", li);
    photo.setAttribute("aria-hidden", "true");
    // Plan item 99: a noir mugshot for every name; one not reached yet is a redacted silhouette, never a black square.
    const who = r.redacted ? undefined : BUST_FOR_CASE[THE_LIST[i]!.job];
    photo.innerHTML = mugshotSvg(who ?? null, `NO. ${i + 1}`, true, i);
    el("span", "mug-stamp", photo, file.stamp);
    el("b", "mug-name", li, r.redacted ? "Withheld" : r.name).setAttribute("aria-hidden", "true");
    el("span", "rumour", li, file.rumour).setAttribute("aria-hidden", "true");
    const note = el("span", "mug-note", li);
    note.setAttribute("aria-hidden", "true");
    const typed = `${DISTRICT_LABEL[file.district] ?? file.stamp} \u00B7 ${r.done ? "CLOSED" : r.next ? "OPEN" : "SEALED"}`;
    el("span", "mug-note-type", note, typed).style.setProperty("--chars", String(typed.length));
    if (i === open) li.dataset.open = "";
  });
  stringWall(wall, open);
  listDots(wall);
  // Plan item 536 (reverses item 159's reserved row): Continue shows only with a case open, as a tag naming the
  // open lead; with no save it is absent, so the menu has no dead row.
  const cont = $<HTMLButtonElement>("btn-continue");
  cont.disabled = !hasSave();
  cont.hidden = cont.disabled;
  cont.setAttribute("aria-disabled", String(cont.disabled));
  const why = $("continue-why");
  why.textContent = hasSave() ? (canStartNewGamePlus(done) ? "The List is closed" : (openLead(done) ?? "The case")) : "";
  why.hidden = !hasSave();
  // Plan item 12: the board opens on a fresh save too, as a teaser (one lead, five blank prints).
  $<HTMLButtonElement>("btn-cases").disabled = false;
  const ng = hasSave() && canStartNewGamePlus(done);
  $("btn-continue").querySelector(".menu-label")!.textContent = ng ? "New Game+" : "Continue";
}

/** Plan item 169: the district names the case wall's typed notes use. */
const DISTRICT_LABEL: Record<string, string> = {
  market: "THE DROWNED MARKET",
  clinic: "THE CANDOR CLINIC",
  plaza: "HOLLOWELL PLAZA",
  tower: "THE BOARD TOWER",
  vault: "THE HOLLOW VAULT",
};

/**
 * Plan item 169: red string from each print's pin to the open case's pin, sagging under its own weight. Drawn in the
 * wall's own box from the prints' layout positions, and again whenever the wall changes size.
 */
function stringWall(wall: HTMLElement, open: number): void {
  const draw = (): void => {
    wall.querySelector(":scope > .list-string")?.remove();
    const mugs = Array.from(wall.querySelectorAll<HTMLElement>(":scope > .mug"));
    // (plan item 765: the phone's strip scrolls, so the string spans every print, not only those in view)
    const w = wall.scrollWidth;
    const h = wall.clientHeight;
    if (!w || !h || mugs.length < 2) return;
    const pin = (m: HTMLElement): [number, number] => [m.offsetLeft + m.offsetWidth / 2, m.offsetTop];
    const [ox, oy] = pin(mugs[open]!);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "list-string");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.setProperty("--string-w", `${w}px`);
    mugs.forEach((m, i) => {
      if (i === open) return;
      const [x, y] = pin(m);
      const sag = Math.min(h * 0.3, 10 + Math.abs(x - ox) * 0.13);
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M${x.toFixed(1)} ${y.toFixed(1)} Q${((x + ox) / 2).toFixed(1)} ${(Math.max(y, oy) + sag).toFixed(1)} ${ox.toFixed(1)} ${oy.toFixed(1)}`);
      path.dataset.from = String(i);
      svg.append(path);
    });
    wall.prepend(svg);
  };
  draw();
  requestAnimationFrame(draw);
  wallObserver?.disconnect();
  wallObserver = new ResizeObserver(() => draw());
  wallObserver.observe(wall);
}
let wallObserver: ResizeObserver | null = null;

/**
 * Plan item 776: under the phone's strip of prints, a dot per print, the one in view lit, so the strip reads as
 * something to swipe (CSS shows it only on an upright phone). The prints' photos crop to the polaroid's frame.
 */
function listDots(wall: HTMLElement): void {
  const mugs = [...wall.querySelectorAll<HTMLElement>(".mug")];
  for (const svg of wall.querySelectorAll(".mug-photo svg")) svg.setAttribute("preserveAspectRatio", "xMidYMid slice");
  const host = wall.parentElement!;
  const dots = host.querySelector<HTMLElement>(".list-dots") ?? el("div", "list-dots", host);
  dots.setAttribute("aria-hidden", "true");
  dots.replaceChildren(...mugs.map(() => document.createElement("i")));
  const mark = () => {
    const step = mugs.length > 1 ? mugs[1]!.offsetLeft - mugs[0]!.offsetLeft : 1;
    const at = Math.min(mugs.length - 1, Math.max(0, Math.round(wall.scrollLeft / Math.max(1, step))));
    dots.querySelectorAll("i").forEach((d, i) => d.classList.toggle("is-on", i === at));
  };
  mark();
  // Plan item 872: she glances down at The List as it scrolls under her (a glance already playing runs on).
  wall.onscroll = () => {
    mark();
    scene?.cath.glance();
  };
}

/**
 * Plan item 148: on an upright phone the title gives her the screen above The List's photo strip, edge to edge, and
 * the scene fits her whole figure, umbrella to shoes, into it (right-aligned, beside the menu).
 */
/** Plan item 907: the title's poster layout (styles/front.css): a tall upright phone. */
const POSTER_TITLE = "(max-width: 600px) and (orientation: portrait) and (min-height: 720.02px)";

/** Plan item 907: the pull at the menu strip's end that raises the drawer (the case line, the Ledger, The List), and
 *  the strip's and the List's heights the drawer's layout reads. Off (and shut) anywhere but the poster layout. */
function posterDrawer(on: boolean): void {
  const screen = document.getElementById("screen-title");
  const menuEl = document.getElementById("menu");
  if (!screen || !menuEl) return;
  screen.classList.toggle("is-poster", on);
  let pull = document.getElementById("drawer-pull") as HTMLButtonElement | null;
  if (!pull && on) {
    pull = document.createElement("button");
    pull.type = "button";
    pull.id = "drawer-pull";
    pull.className = "drawer-pull";
    pull.setAttribute("aria-expanded", "false");
    pull.innerHTML = `<span>The List</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>`;
    menuEl.append(pull);
    pull.addEventListener("click", () => openDrawer(!screen.classList.contains("is-drawer")));
    // Plan item 943: an open drawer shuts on Escape (before the title's own Escape) or a swipe down, and the pull takes
    // the focus back
    const shut = () => {
      openDrawer(false);
      pull?.focus({ preventScroll: true });
    };
    addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !screen.classList.contains("is-drawer") || screen.hidden) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      shut();
    }, true);
    let y0: number | null = null;
    let x0 = 0;
    screen.addEventListener("touchstart", (e) => {
      const t = e.touches[0];
      y0 = screen.classList.contains("is-drawer") && t ? t.clientY : null;
      x0 = t?.clientX ?? 0;
    }, { passive: true });
    screen.addEventListener("touchend", (e) => {
      const t = e.changedTouches[0];
      if (y0 === null || !t) return;
      const dy = t.clientY - y0;
      if (dy > 70 && Math.abs(t.clientX - x0) < dy / 2) shut();
      y0 = null;
    }, { passive: true });
  }
  if (!on) openDrawer(false);
  if (!on || !pull) return;
  screen.style.setProperty("--pull-w", `${Math.ceil(pull.offsetWidth) + 24}px`);
  measureStrip();
  const list = document.querySelector<HTMLElement>(".the-list");
  if (list?.offsetHeight) screen.style.setProperty("--list-h", `${list.offsetHeight}px`);
  // Plan item 912: shut, the List's prints peek over the strip from the wall's top (styles/front.css --list-top), and
  // a tap on one opens the drawer (a swipe only scrolls them: no click follows it).
  const wall = document.getElementById("the-list-wall");
  if (wall) screen.style.setProperty("--list-top", `${wall.offsetTop}px`);
  if (list && !list.dataset.peek) {
    list.dataset.peek = "";
    list.addEventListener("click", (e) => {
      if (!screen.classList.contains("is-poster") || screen.classList.contains("is-drawer")) return;
      e.preventDefault();
      e.stopPropagation();
      openDrawer(true);
    }, true);
  }
}
function openDrawer(open: boolean): void {
  const screen = document.getElementById("screen-title");
  const pull = document.getElementById("drawer-pull");
  if (!screen || screen.classList.contains("is-drawer") === open) return;
  // Shutting the drawer folds an open Ledger with it.
  const tab = document.getElementById("ledger-tab");
  if (!open && document.getElementById("dossier")?.classList.contains("is-unfolded") && tab && !tab.hidden) tab.click();
  screen.classList.toggle("is-drawer", open);
  // Plan item 943: shut, the phone's prints are compact; the List's height is measured again in the state it is in
  const list = document.querySelector<HTMLElement>(".the-list");
  if (list?.offsetHeight) screen.style.setProperty("--list-h", `${list.offsetHeight}px`);
  measureStrip();
  pull?.setAttribute("aria-expanded", String(open));
  pull?.setAttribute("aria-label", open ? "Close The List" : "Open The List and The Ledger");
  if (open) {
    const box = document.getElementById("dossier");
    if (box && tab && !tab.hidden) requestAnimationFrame(() => liftLedger(box, tab));
  }
}

function stageTitle(): void {
  scene?.setStage(titleStage());
  measureStrip();
}
function titleStage(): { left: number; top: number; right: number; bottom: number; bust?: boolean; poster?: boolean } | null {
  const wall = document.getElementById("the-list-wall")?.getBoundingClientRect();
  const upright = innerWidth < innerHeight && innerWidth < 900;
  if (!upright || !wall || wall.height <= 0) return null;
  const m = Math.round(Math.min(innerWidth, innerHeight) * 0.02);
  // Plan item 887: a tall upright phone (styles/front.css) runs the column down to just above The List, the menu a
  // sheet at its foot; she is framed face and shoulders, centred, in the band between the subtitle and the sheet.
  // Plan item 907: there the title is a poster: the menu a strip at the foot, the List in a drawer over her legs, and
  // she is framed down to mid-thigh between the subtitle and the strip (`poster`), the drawer's opening never
  // reframing her.
  const col = document.querySelector<HTMLElement>(".title-col");
  const poster = !!col && matchMedia(POSTER_TITLE).matches;
  posterDrawer(poster);
  if (col && poster) {
    const menu = document.getElementById("menu")?.getBoundingClientRect();
    const sub = document.getElementById("title-sub")?.getBoundingClientRect();
    if (menu && sub && menu.height > 0) return { left: m, top: Math.round(sub.bottom - innerHeight * 0.02), right: innerWidth - m, bottom: Math.round(menu.top - 6), bust: true, poster: true };
  }
  // The top leaves the umbrella room under the screen's edge so her face falls below the logotype's subtitle.
  // Plan item 294: from 11% down, not 3%, so she stands ~10% smaller and her coat clears the menu plate (at 3% the
  // right-aligned figure's left edge ran 13 px under the plate at 390x844).
  return { left: m, top: Math.round(innerHeight * 0.11), right: innerWidth - m, bottom: wall.top - Math.max(4, m / 2) };
}
addEventListener("resize", () => {
  stageTitle();
  placeDossier(document.getElementById("dossier"));
});

/**
 * Plan item 161: on a landscape class pick she stands whole in the gap between the class list and the stat sheet
 * (its plate bleeds left of the type), key-lit and centred, never behind either column.
 */
function stagePick(): void {
  const left = document.querySelector(".cp .cp-left")?.getBoundingClientRect();
  const sheet = document.querySelector(".cp .cp-sheet");
  if (!left || !sheet) {
    scene?.setPickStage(null);
    return;
  }
  // Plan item 294: upright, she stands whole and large between the heading and her name (she was a small figure
  // from the wardrobe's step-back framing), across the screen's width.
  if (innerWidth < innerHeight) {
    const head = document.querySelector(".cp .cp-title")?.getBoundingClientRect();
    const words = Array.from(document.querySelectorAll(".cp .cp-kicker, .cp .cp-nameplate, .cp .cp-dots"))
      .map((e) => e.getBoundingClientRect())
      .filter((b) => b.height > 0);
    if (!head || !words.length) {
      scene?.setPickStage(null);
      return;
    }
    const gap = Math.round(innerHeight * 0.012);
    // Plan item 397: the class title is gone on a phone, so the tabs under her are the stage's foot.
    // Plan item 381: at hero size: the stage runs on behind her name (cut at about mid-shin, the name's shade over
    // her feet) and across nearly the screen's width, so her slung gun no longer caps her height (she stood about
    // 290 px of a 390x844 screen).
    scene?.setPickStage({
      left: Math.round(innerWidth * 0.02),
      top: head.bottom + gap,
      right: Math.round(innerWidth * 0.98),
      // Over the tabs (item 397), her shins run a little further down behind them than behind the old title.
      bottom: Math.min(...words.map((b) => b.top)) + Math.round(innerHeight * (document.querySelector(".cp .cp-nameplate")?.getBoundingClientRect().height ? 0.06 : 0.13)),
    });
    return;
  }
  // The sheet's dark plate (its ::before) runs past the type on the left; she clears the plate, not just the words.
  const plate = parseFloat(getComputedStyle(sheet, "::before").left) || 0;
  const r = sheet.getBoundingClientRect();
  const gap = Math.round(innerWidth * 0.012);
  const list = Array.from(document.querySelectorAll(".cp .cp-opt-name, .cp .cp-title")).reduce((m, el) => Math.max(m, el.getBoundingClientRect().right), left.left);
  scene?.setPickStage({
    left: Math.max(list, left.right - left.width * 0.25) + gap,
    // Plan item 180: she stands nearly the frame's height (her face 90 px+ at 1440x900), shoes just above its foot.
    top: Math.round(innerHeight * 0.02),
    right: r.left + Math.min(0, plate) - gap,
    bottom: Math.round(innerHeight * 0.985),
  });
}
addEventListener("resize", () => {
  if (document.querySelector(".cp")) stagePick();
});

function openTitle(drawLogo: boolean): void {
  fillTitle();
  show("screen-title");
  stageTitle();
  const title = $("screen-title");
  title.classList.remove("is-leaving");
  const logo = $("title-word");
  if (drawLogo && !shot) {
    logo.classList.remove("is-drawing");
    void logo.offsetWidth;
    logo.classList.add("is-drawing");
  }
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("#menu .menu-item"));
  if (!menu) {
    menu = bindMenu(buttons, {
      start: params.get("focus") ?? (hasSave() ? "continue" : "new"),
      tick: (i) => {
        audio.tick();
        hook.ticks++;
        const id = buttons[i]?.dataset.slot ?? "";
        if (armed && id !== "new") disarm();
        hint(id);
        scene?.focusBias((i - (buttons.length - 1) / 2) / ((buttons.length - 1) / 2));
        // Plan item 465: and her face answers the entry.
        scene?.menuMood(id);
      },
      confirm: (id) => void confirm(id),
      back: () => {
        if (armed) disarm();
      },
    });
  } else menu.refresh();
  menu.active = true;
  hint(menu.model.current?.id ?? "new");
}

function disarm(): void {
  armed = false;
  $("btn-begin").classList.remove("is-armed");
  hint(menu?.model.current?.id ?? "new");
}

function flash(id: string): void {
  const b = document.querySelector<HTMLElement>(`#menu [data-slot="${id}"]`);
  if (!b) return;
  b.classList.add("is-confirm");
  requestAnimationFrame(() => requestAnimationFrame(() => b.classList.remove("is-confirm")));
}

async function confirm(id: string): Promise<void> {
  if (starting) return;
  if (id === "new" && hasSave() && !armed) {
    armed = true;
    $("btn-begin").classList.add("is-armed");
    audio.tick();
    hint("new");
    return;
  }
  flash(id);
  audio.confirm();
  if (id === "settings") return openSettings();
  if (id === "credits") return openCredits();
  if (id === "cases") return openCases();
  if (id === "new") {
    try {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem("cathode.district");
    } catch {
      // Private mode: nothing was saved.
    }
    Progress.resetUnlocks();
    armed = false;
  } else if (id === "continue" && canStartNewGamePlus(jobs())) {
    const p = new Progress();
    if (menu) menu.active = false;
    const picks = await pickDeck($("screen-title"), p.jobsDone);
    p.jobsDone = startSecondBroadcast(p.jobsDone, picks);
    p.save();
  }
  void begin(true);
}

// ---- credits: who made it, no story (the ending roll stays for the ending) ----
async function openCases(): Promise<void> {
  if (menu) menu.active = false;
  const { openCaseBoard } = await import("./ui/caseboard");
  openCaseBoard($("screen-title"), jobs(), () => {
    setTimeout(() => {
      if (menu) menu.active = true;
      document.querySelector<HTMLElement>("#menu .is-focus")?.focus({ preventScroll: true });
    }, 0);
  });
}

async function openCredits(): Promise<void> {
  if (menu) menu.active = false;
  const title = $("screen-title");
  const { showFrontCredits } = await import("./ui/credits");
  title.classList.add("is-credits");
  showFrontCredits(title, {
    tick: () => audio.tick(),
    onClose: () => {
      title.classList.remove("is-credits");
      // The key that closed it must not reach the menu as a "back" in the same event.
      setTimeout(() => {
        if (menu) menu.active = true;
        document.querySelector<HTMLElement>("#menu .is-focus")?.focus({ preventScroll: true });
      }, 0);
    },
  });
}

// ---- settings ----
const dlg = $<HTMLDialogElement>("dlg-settings");
function openSettings(): void {
  if (menu) menu.active = false;
  setChecked("quality", prefs.quality);
  setChecked("intensity2", prefs.intensity);
  setChecked("motion", prefs.reduceMotion === null ? "auto" : prefs.reduceMotion ? "on" : "off");
  dlg.showModal();
}
function closeSettings(): void {
  prefs.quality = (checked("quality") as QualityChoice | undefined) ?? "auto";
  prefs.intensity = (checked("intensity2") as Intensity | undefined) ?? prefs.intensity;
  const motion = checked("motion");
  prefs.reduceMotion = motion === "on" ? true : motion === "off" ? false : null;
  savePrefs(prefs);
  applyMotionPref(prefs);
  if (dlg.open) dlg.close();
}
$<HTMLButtonElement>("settings-close").addEventListener("click", closeSettings);
dlg.addEventListener("close", () => {
  if (menu) menu.active = true;
  document.querySelector<HTMLElement>("#menu .is-focus")?.focus();
});
dlg.addEventListener("cancel", () => closeSettings());
// Escape always goes back (S9.1), even where the browser's close watcher would swallow a quick second Escape.
dlg.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  e.preventDefault();
  closeSettings();
});

// ---- the game: the push (S9.4), then the street in first person ----
async function begin(fromTitle: boolean): Promise<void> {
  if (starting) return;
  starting = true;
  if (menu) menu.active = false;
  // A new game starts with the case file: who walks back in? (?class=ghost picks for tests and links; ?shot
  // skips it for screenshots.)
  const given = params.get("class") as ClassId | null;
  if (!Progress.hasSave() && (given || shot)) new Progress(given ?? "ghost").set(newCharacter(given ?? "ghost"));
  // Plan item 192: a case opened from the case file starts on the district opener (`?opener` forces it for tests).
  let fresh = params.has("opener");
  if (!Progress.hasSave()) {
    fresh = true;
    $("screen-title").classList.add("is-leaving");
    // Plan item 112: a `?play` link opens the case file before the street exists, so the pick showed the static
    // poster (her back under the umbrella). Build the street now and turn her to the camera once it's up; the
    // game below disposes of it, as it does for another district.
    let shown: ClassId = "ghost";
    let picking = true;
    if (!sceneStarted) startScene();
    void sceneReady.then((s) => {
      if (!picking) return;
      stagePick();
      s?.wardrobe(shown, true);
    });
    const cls = await new Promise<ClassId | null>((resolve) => {
      const h = openClassPick(
        document.body,
        (c) => {
          h.close();
          resolve(c);
        },
        "ghost",
        {
          onSelect: (c) => ((shown = c), scene?.wardrobe(c), audio.rack(c), audio.prepareGun(c)),
          onThump: () => audio.thump(),
          onCommit: () => scene?.ready(),
          // Plan item 464: a test shot: her muzzle flashes and the class's own gun sounds.
          // (through sceneReady, the street this pick stands in: `scene` can still be unset when the pick opens from the title)
          onTestFire: (c) => (void sceneReady.then((fs) => fs?.testFire(c)), audio.testFire(c)),
          onSkillPreview: (t) => void sceneReady.then((fs) => fs?.skillPreview(t)),
          gunReel: pickGunReel,
          gunIcon: pickGunIcon,
          bookingPhoto: pickBookingPhoto,
        },
      );
      stagePick();
      // Escape from the case file goes back to the title.
      const onKey = (e: KeyboardEvent) => {
        if (menuKey(e.key) !== "back" || e.key === "Backspace") return;
        removeEventListener("keydown", onKey, true);
        h.close();
        resolve(null);
      };
      addEventListener("keydown", onKey, true);
    });
    picking = false;
    scene?.setPickStage(null);
    if (!cls) {
      scene?.wardrobe(null);
      starting = false;
      openTitle(false);
      return;
    }
    Progress.resetUnlocks();
    const p = new Progress(cls);
    p.set(newCharacter(cls));
  }
  // Per-district save: Continue returns to the district last played (an explicit ?district= or ?shot wins).
  let district = params.get("district") ?? undefined;
  const zones = await import("./game/zones");
  const { continueDistrict } = await import("./game/office");
  try {
    // Plan item 16: Continue from the title lands in Cath's office once the first job is done (the hub between
    // cases); a `?play` link keeps the last district.
    if (!district && !shot && fromTitle) district = continueDistrict(new Progress().jobsDone);
    if (!district && !shot) district = zones.resumeDistrict(localStorage.getItem(zones.LAST_DISTRICT_KEY), new Progress().jobsDone);
    if (district !== "office") localStorage.setItem(zones.LAST_DISTRICT_KEY, district ?? "market");
  } catch {
    // Private mode: no resume.
  }
  const sessionMod = import("./game/session");
  const fade = $("front-fade");
  const s = fromTitle ? scene : null;
  if (!fromTitle && sceneStarted) {
    // Plan item 112: the street built for a `?play` case file goes; the game builds its own on a fresh canvas.
    // It may still be building, so it is disposed of whenever it's up (drawing to the detached canvas till then).
    const old = $<HTMLCanvasElement>("view");
    old.replaceWith(old.cloneNode(false));
    void sceneReady.then((fs) => {
      fs?.dispose();
      if (scene === fs) scene = null;
    });
  }
  const sameWorld = !!s && (district ?? "market") === "market";
  let world: World | undefined;
  if (fromTitle) {
    // The UI fades over 400 ms while the camera flies past her into the street; the swell carries it.
    $("screen-title").classList.add("is-leaving");
    audio.swell(1.6);
    if (s) {
      const pushing = s.push(1.6);
      await sleep(still() ? 300 : 1350);
      fade.style.setProperty("--fade-ms", "250ms");
      fade.classList.add("is-black");
      await pushing;
      await sleep(still() ? 0 : 200);
    } else {
      fade.style.setProperty("--fade-ms", "400ms");
      fade.classList.add("is-black");
      await sleep(420);
    }
    if (sameWorld && s) world = s.handover();
    else if (s) {
      // Another district: the title's street goes, and the game builds its own on a fresh canvas.
      s.dispose();
      const old = $<HTMLCanvasElement>("view");
      const fresh = old.cloneNode(false) as HTMLCanvasElement;
      old.replaceWith(fresh);
    }
    scene = null;
    $("front-bars").classList.add("is-gone");
  }
  $("front-grain").classList.add("is-off");
  show("screen-game");
  // C14 (S9.6): the case file, unless the push handed over a built street (no load to cover).
  const travel = takeTravel();
  const card = loadingCard(jobs(), district, { seen: listSeen(), travel });
  const loading = world ? null : openLoading($("loading"), card, { still: still(), onLand: () => audio.tock() });
  if (loading) fade.classList.remove("is-black");
  const progress = (share: number) => loading?.set(share);
  const { startSession } = await sessionMod;
  await startSession({
    canvas: $<HTMLCanvasElement>("view"),
    hud: $("hud"),
    touch: $("touch"),
    // ?quality=phone|high|ultra overrides the setting (screenshot runs pick the phone profile).
    quality: quality(),
    intensity: prefs.intensity,
    shot,
    district,
    world,
    areaTitle: true,
    opener: fresh && (!shot || params.has("opener")) && !still(),
    onProgress: progress,
    onExit: () => location.reload(),
    // A death while the case file is still easing out drops it: the fall is never played under the loading card.
    onDying: () => loading?.close(),
  });
  countPlay("nightshift"); // GOALS 4: a visit to a district began (each travel is its own page load)
  $("front-fallback").classList.add("is-off");
  if (loading) {
    // A long load waits for the player (S9.6); a quick one walks straight in. Automated runs never wait.
    // Screenshot runs drop it at once (the eased figure takes dozens of frames under software WebGL).
    if (!shot) await loading.finish(!navigator.webdriver);
    loading.close();
  }
  audio.close();
  // 300 ms up from black into first person, then the area title.
  fade.style.setProperty("--fade-ms", "300ms");
  fade.classList.remove("is-black");
  if (fresh && (!shot || params.has("opener"))) void playDistrictOpener(district);
  else showAreaTitle(district);
  // Plan item 14: `?talk` opens the district's talk once she is in the street (tests and shots).
  if (new URLSearchParams(location.search).has("talk") && !shot) setTimeout(() => window.cathode?.talk?.(), 1500);
}

/** Whether this page load is a travel from the district map (C14: the loading screen's motif). Read once. */
function takeTravel(): boolean {
  try {
    const t = sessionStorage.getItem("cathode.travel") === "1";
    sessionStorage.removeItem("cathode.travel");
    return t;
  } catch {
    return false;
  }
}

/** Plan item 192: the opener in place of the area title; the HUD waits under it and fades in after. */
async function playDistrictOpener(district: string | undefined): Promise<void> {
  const jobsDone = Progress.load()?.jobsDone ?? [];
  const a = areaTitle(district, jobsDone);
  const next = THE_LIST.find((n) => !jobsDone.includes(n.job));
  const root = document.documentElement;
  root.classList.add("hud-banner-on", "area-arriving");
  // The first frames of a fresh street can block the page for seconds (texture upload, and far longer under
  // software WebGL): the opener's clock starts once the street draws, so its card isn't eaten by a stall.
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const wait = () => ((window.cathode?.stats.frames ?? 0) >= 3 || performance.now() - t0 > 8000 ? resolve() : requestAnimationFrame(wait));
    wait();
  });
  const h = playOpener(document.body, { place: a.title, time: `${openerHour(district)} \u00b7 ${a.sub}`, target: next?.name ?? null }, { still: still() });
  (window as unknown as { cathodeOpener?: typeof h }).cathodeOpener = h;
  // The lens trails her out of the alley while the card types, then cuts to her eyes as the bars open and her gun
  // comes up last (none under reduced motion: the card alone fades).
  if (!still()) window.cathode?.openerShot?.(OPENER_MS - 1000);
  await h.done;
  window.cathode?.openerEnd?.();
  root.classList.remove("hud-banner-on", "area-arriving");
  dispatchEvent(new Event("cathode:arrived"));
}

function showAreaTitle(district: string | undefined): void {
  const a = areaTitle(district, Progress.load()?.jobsDone ?? []);
  const box = $("area-title");
  $("area-name").textContent = a.title;
  $("area-sub").textContent = a.sub;
  box.hidden = false;
  // One instruction at a time: the touch coach chips step aside while the area is named (hud.css).
  const root = document.documentElement;
  root.classList.add("hud-banner-on");
  box.classList.toggle("is-held", frontStage === "areatitle" && shot);
  // The area title plays alone: the HUD, touch controls and Cath's first line wait for it (hud.css, Hud.hold).
  root.classList.add("area-arriving");
  if (!(frontStage === "areatitle" && shot))
    setTimeout(() => {
      box.hidden = true;
      root.classList.remove("hud-banner-on", "area-arriving");
    }, 3300);
}

// AAA UI M1: give the UI and voice faces up to 600 ms before the first screen, so the wordmark doesn't
// visibly swap from the fallback. Never blocks longer than that.
function fontsReady(ms = 600): Promise<void> {
  const fonts = document.fonts;
  if (!fonts?.load) return Promise.resolve();
  const loads = Promise.all([
    fonts.load('700 16px "Cathode UI"'),
    fonts.load('italic 400 32px "Cathode Voice"'),
  ]).then(
    () => undefined,
    () => undefined,
  );
  return Promise.race([loads, new Promise<void>((resolve) => setTimeout(resolve, ms))]);
}

void fetch(`${import.meta.env.BASE_URL}../version.json`)
  .then((r) => (r.ok ? r.json() : null))
  .then((v: { commit?: string } | null) => {
    $("build-ver").textContent = v?.commit && v.commit !== "unknown" ? `Build ${v.commit.slice(0, 7)}` : "Build dev";
  })
  .catch(() => ($("build-ver").textContent = "Build dev"));

/**
 * C14 stages: the case file 40% in (`loading`, `loading-fishmarket`, `loading-office`) and a travel into a reached district
 * (`loading-travel`, the clinic after Crisp), over the district's key art (screenshot runs only).
 */
function stageLoading(name: string): void {
  show("screen-game");
  $("hud").hidden = true;
  $("front-bars").classList.add("is-gone");
  $("front-grain").classList.add("is-off");
  const travel = name === "loading-travel";
  const done = travel ? ["fishMarket", "crispLead", "quayContracts", "candorManifest", "crispBoss"] : [];
  const card = loadingCard(done, travel ? "clinic" : name === "loading-office" ? "office" : "market", { seen: travel ? 0 : undefined, travel });
  const v = openLoading($("loading"), card, { still: true, held: travel ? 0.62 : 0.4 });
  (hook as { loadTrace?: number[] }).loadTrace = v.trace;
  // The percentage trace for the 4% rule: a real ease over a load that jumps (0, 40%, 90%, 100%) in its own view.
  const probe = openLoading(document.createElement("div"), card, { still: true });
  const jumps = [0.4, 0.9, 1];
  let i = 0;
  const step = () => {
    probe.set(jumps[Math.min(i++ >> 3, jumps.length - 1)]!);
    if (i < 120) requestAnimationFrame(step);
    else {
      (hook as { loadTrace?: number[] }).loadTrace = probe.trace.slice();
      probe.close();
    }
  };
  requestAnimationFrame(step);
}

// The screenshot hook: the stages wait on `ready`.
const hook = {
  ready: false,
  ticks: 0,
  scene: () => scene,
  stage: frontStage,
  /** Plan item 129: the class pick's weapon-rack stinger rendered offline (the audio check). */
  rack: (cls: string) => renderRack(cls),
  begin: () => begin(true),
  /** Screenshot runs only: a save with these jobs done, written by the game's own serializer. */
  demoSave: (done: string[]) => {
    if (!shot) return;
    const p = new Progress("ghost");
    p.jobsDone = done;
    p.set(newCharacter("ghost"));
  },
};
(window as unknown as { cathodeFront: typeof hook }).cathodeFront = hook;

// ?play&shot is for screenshots: skip the gate for this visit only, without saving the 18+ answer.
const shotBypass = params.has("play") && shot;
// C10: ?shot&arch=<id> is the enemy review turntable (game/turntable.ts), not the game.
const turntable = shot && params.has("arch");
async function boot(): Promise<void> {
  // The boot card and line are painted by the HTML; the paths below that skip the cold open take them down.
  const skipBoot = () => {
    $("coldopen").hidden = true;
    $("coldopen").classList.remove("is-boot");
    built();
  };
  if (shot && params.has("bakeface")) {
    skipBoot();
    $("hud").hidden = true;
    const { openFaceBake } = await import("./game/facebake");
    openFaceBake($<HTMLCanvasElement>("view"));
    return;
  }
  if (turntable) {
    skipBoot();
    show("screen-game");
    $("hud").hidden = true;
    $("front-bars").classList.add("is-gone");
    $("front-grain").classList.add("is-off");
    // The no-WebGL fallback sky would sit over the studio (C14: the portrait plates came out as its gradient).
    $("front-fallback").hidden = true;
    const { openTurntable } = await import("./game/turntable");
    openTurntable($<HTMLCanvasElement>("view"));
    return;
  }
  if (params.has("play") && (prefs.adult || shotBypass)) {
    skipBoot();
    $("front-bars").classList.add("is-gone");
    return begin(false);
  }
  show("none");
  // A first visit: the age gate is a question, so it never waits on the street. The cold open plays over black,
  // the gate paints, and only then does the street start building behind it (a slow GPU or software WebGL can
  // hold the main thread for a long time while it builds). A returning player's street builds at once.
  const firstVisit = !prefs.adult && !(frontStage && shot);
  // Plan item 24: the street starts building at once on a first visit too, so the cold-open line fades up over
  // the rain and the gate asks its question in front of Cath under her umbrella. Shaders now compile in the
  // background (render/warm.ts), so the gate stays responsive while it builds. Automated runs keep the old order:
  // software WebGL there still holds the main thread for seconds, and the gate's keys would wait behind it.
  if (!firstVisit || !navigator.webdriver) startScene();
  await fontsReady();
  if (firstVisit) {
    await coldOpen(true);
    const gate = openGate();
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 120))));
    // Plan item 40: the front door is ready once the gate has painted (it waited on the answer, so a run on a
    // fresh profile never saw it); it stays true through the title that follows.
    hook.ready = true;
    startScene();
    void sceneReady.then((s) => {
      if (!$("screen-gate").hidden) {
        s?.setFraming(gateFraming());
        s?.setLift(1);
      }
    });
    await gate;
    openTitle(true);
    hook.ready = true;
    return;
  }
  if (frontStage && shot) {
    // A stage: the scene at a fixed time, no cold open.
    const s = await sceneReady;
    skipBoot();
    const t = Number(params.get("t") ?? 8);
    if (frontStage === "gate") {
      void openGate();
      $("screen-gate").classList.add("is-in");
    } else openTitle(false);
    s?.setTime(t);
    if (frontStage === "credits") await openCredits();
    if (frontStage === "settings") openSettings();
    if (frontStage?.startsWith("loading")) stageLoading(frontStage);
    if (frontStage === "areatitle") await begin(true);
    if (frontStage === "classpick") {
      // A still: the title is gone at once (its 'is-leaving' fade showed the menu under the list in a shot).
      $("screen-title").classList.add("is-leaving");
      $("screen-title").hidden = true;
      const cls = (params.get("class") as ClassId | null) ?? "ghost";
      s?.wardrobe(cls, true);
      // (the previews and the test fire play on this still's street too, so a shot of a tree's look is the real one)
      // Plan item 781: with &live the staged pick's sheet runs live (the costume change's phases), for its checks.
      openClassPick(document.body, () => undefined, cls, {
        still: !(params.has("live") && !still()),
        gunReel: pickGunReel,
        gunIcon: pickGunIcon,
        bookingPhoto: pickBookingPhoto,
        onTestFire: (c) => s?.testFire(c),
        onSkillPreview: (tr) => s?.skillPreview(tr),
      });
      stagePick();
      s?.wardrobe(cls, true);
    }
    hook.ready = true;
    return;
  }
  await coldOpen(false);
  openTitle(true);
  hook.ready = true;
}
void boot();
