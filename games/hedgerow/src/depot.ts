// Plan item 157: Hollowell's depot at each gate. A glossy plastic shed with a roller door and the brand stripe, a
// departures board with the next round's count, and the rep on the balcony (a faceless shop mannequin since item 391): smug by default, gleeful when something
// got through last round, rattled when the round went clean. Pure picture and placement; main.ts positions it.

export type RepMood = "smug" | "gleeful" | "rattled";

/** The depot's picture in a 100 x 100 box, its door facing down (towards the lane). */
export function depotSvg(): string {
  const ribs = Array.from({ length: 6 }, (_, i) => `<path d="M30 ${62 + i * 5}h40" stroke="#9aa3ad" stroke-width="1.2"/>`).join("");
  // Plan item 295: a glossy megastore, not a shed: a lit white-and-chrome front under an orange canopy with a lit
  // logo, glass windows either side of the shutter, a chrome plinth. Door and board keep their boxes (main.ts and the
  // CSS place the count and roll the shutter by them).
  return (
    `<svg viewBox="0 0 100 100" aria-hidden="true">` +
    `<defs>` +
    `<linearGradient id="dp-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e6ebf0"/><stop offset="1" stop-color="#c3ccd5"/></linearGradient>` +
    `<linearGradient id="dp-canopy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset=".5" stop-color="#ef7a2a"/><stop offset="1" stop-color="#c85a14"/></linearGradient>` +
    `<linearGradient id="dp-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe6ff"/><stop offset=".5" stop-color="#5f9fc8"/><stop offset="1" stop-color="#2f5f80"/></linearGradient>` +
    `<linearGradient id="dp-chrome" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f7fa"/><stop offset=".5" stop-color="#9aa6b2"/><stop offset="1" stop-color="#dfe5ea"/></linearGradient>` +
    `</defs>` +
    `<ellipse cx="50" cy="96" rx="47" ry="4" fill="rgba(0,0,0,0.3)"/>` +
    // the block, lit from above, on a chrome plinth
    `<rect x="5" y="22" width="90" height="72" rx="3" fill="url(#dp-wall)"/>` +
    `<rect x="4" y="90" width="92" height="5" rx="1.5" fill="url(#dp-chrome)"/>` +
    // a flat roof's chrome cornice with a hard sheen
    `<rect x="3" y="18" width="94" height="6" rx="1.5" fill="url(#dp-chrome)"/>` +
    `<rect x="5" y="19" width="90" height="1.4" fill="#ffffff" opacity=".9"/>` +
    // Plan item 336: the LED departures board built into the front, between cornice and canopy (main.ts lays the
    // count over it; it used to sit over the sign and the shutter), and two floodlights on the cornice lighting the front.
    `<rect x="9" y="25" width="82" height="12" rx="1.5" fill="#0d1116" stroke="url(#dp-chrome)" stroke-width="1.4"/>` +
    `<rect x="11" y="26.5" width="78" height="9" rx="1" fill="#1a1208"/>` +
    `<path d="M8 18l-4 -5h8z M92 18l-4 -5h8z" fill="#3a4148"/>` +
    `<circle cx="8" cy="13.5" r="2.2" fill="#fff4cf"/><circle cx="92" cy="13.5" r="2.2" fill="#fff4cf"/>` +
    `<path class="depot-flood" d="M8 15L1 40H22Z M92 15L78 40H99Z" fill="#fff4cf" opacity=".16"/>` +
    // Plan items 160/281: the brand on the canopy at 14 units, now lit: a glow behind the letters.
    `<rect x="4" y="38" width="92" height="19" rx="2" fill="url(#dp-canopy)"/>` +
    `<rect x="6" y="39.2" width="88" height="2.2" rx="1" fill="#ffffff" opacity=".55"/>` +
    `<text x="40" y="53.2" text-anchor="middle" font-size="14" font-weight="800" fill="#fff6d6" stroke="#ffd59a" stroke-width="2.4" stroke-opacity=".45" paint-order="stroke" font-family="'Hedgerow UI', system-ui, sans-serif" letter-spacing="0.6" textLength="66" lengthAdjust="spacingAndGlyphs">HOLLOWELL</text>` +
    // glass shop windows either side of the shutter, with a diagonal glare
    `<rect x="74" y="60" width="18" height="26" rx="1" fill="url(#dp-glass)" stroke="#c3ccd5" stroke-width="1.2"/>` +
    `<path d="M76 84 90 62" stroke="#ffffff" stroke-width="2" opacity=".45"/>` +
    // the roller shutter in a chrome frame
    `<rect x="26.5" y="57" width="47" height="37" rx="1.5" fill="url(#dp-chrome)"/>` +
    `<rect x="28" y="58" width="44" height="36" fill="#1a1f25"/>` +
    `<rect x="31" y="80" width="38" height="14" fill="#ffd27a" opacity=".35"/>` +
    `<g class="depot-door"><rect x="28" y="58" width="44" height="36" rx="2" fill="#c9d0d7"/>${ribs}</g>` +
    // a second shop window on the left (the count moved up to the LED board)
    `<rect x="8" y="60" width="18" height="26" rx="1" fill="url(#dp-glass)" stroke="#c3ccd5" stroke-width="1.2"/>` +
    `<path d="M10 84 24 62" stroke="#ffffff" stroke-width="2" opacity=".45"/>` +
    // balcony rail on the right, chrome
    `<path d="M74 58h18" stroke="#c3ccd5" stroke-width="2"/>` +
    `</svg>`
  );
}

/**
 * Plan item 391: the jetty under a depot that stands over water: a plank deck under its plinth and piles down into the
 * water, each with a ripple ring, in a 120 x 40 box laid under the depot's foot (the CSS places it).
 */
export function jettySvg(): string {
  const piles = [8, 30, 52, 74, 96, 112]
    .map((x) => `<rect x="${x - 2}" y="12" width="4" height="22" rx="1" fill="#5a4330"/><rect x="${x - 2}" y="12" width="1.3" height="22" fill="#8a6a4c"/><ellipse cx="${x}" cy="34" rx="6" ry="1.8" fill="none" stroke="#eaf6f6" stroke-width="1" opacity=".7"/>`)
    .join("");
  const planks = Array.from({ length: 15 }, (_, i) => `<path d="M${4 + i * 8} 4v10" stroke="#6e5238" stroke-width=".8"/>`).join("");
  return (
    `<svg class="depot-jetty" viewBox="0 0 120 40" aria-hidden="true">` +
    `<ellipse cx="60" cy="33" rx="58" ry="5" fill="rgba(20,50,70,0.35)"/>` +
    piles +
    `<rect x="2" y="3" width="116" height="11" rx="1.5" fill="#a78160"/>` +
    `<rect x="2" y="3" width="116" height="2" rx="1" fill="#d2b08a"/>` +
    planks +
    `<rect x="2" y="12.5" width="116" height="1.5" fill="#4a3626"/>` +
    `</svg>`
  );
}

/** The rep on the balcony (a small figure in a suit with an orange tie), in a 24 x 30 box. */
export function repSvg(mood: RepMood, hatch = false): string {
  // Plan item 391: no face. The rep is a glossy white shop mannequin in Hollowell's suit (smooth head, a hard
  // highlight, no features), so the joke is corporate rather than a cartoon head; the mood is in the pose:
  // smug arms folded, gleeful one arm punched up, rattled both hands clutching the head.
  const suit = "#3a4250";
  const arms =
    mood === "gleeful"
      ? `<path d="M18 21l4-9" stroke="${suit}" stroke-width="3" stroke-linecap="round"/><circle cx="22" cy="11.2" r="1.6" fill="url(#rep-gloss)"/>`
      : mood === "rattled"
        ? `<path d="M5.5 22l-1.5-8 3.2-4M18.5 22l1.5-8-3.2-4" fill="none" stroke="${suit}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7.2" cy="9.6" r="1.4" fill="url(#rep-gloss)"/><circle cx="16.8" cy="9.6" r="1.4" fill="url(#rep-gloss)"/>`
        : `<path d="M6.5 24.5q5.5 2.6 11 0" stroke="#2a303b" stroke-width="2.8" stroke-linecap="round"/>`;
  return (
    `<svg viewBox="0 0 24 30" aria-hidden="true">` +
    `<defs><radialGradient id="rep-gloss" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#e3e8ee"/><stop offset="1" stop-color="#9aa6b2"/></radialGradient></defs>` +
    // Plan item 228: in 3D he leans out of a roof hatch, its lid up behind him and its rim across his waist,
    // so he reads as a figure on the roof rather than a bust floating on it.
    (hatch ? `<path d="M2.5 25l2.5-11h14l2.5 11z" fill="#4b525d"/><path d="M5.6 15.5h12.8" stroke="#7b8490" stroke-width="0.8"/>` : "") +
    `<path d="M4 30v-9q8-5 16 0v9z" fill="${suit}"/>` +
    `<path d="M11.2 20h1.6l1 6-1.8 2-1.8-2z" fill="#ef7a2a"/>` +
    `<rect x="10.6" y="15" width="2.8" height="3.6" fill="#b8c2cc"/>` +
    `<ellipse cx="12" cy="10" rx="5.2" ry="6" fill="url(#rep-gloss)"/>` +
    `<path d="M9.4 6.4q1.4-1.6 3.4-1.4" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity=".9"/>` +
    arms +
    (hatch ? `<rect x="1" y="24" width="22" height="6" rx="1" fill="#6b7380"/><path d="M1.6 24.7h20.8" stroke="#a3acb6" stroke-width="0.9"/><path d="M1 28.6h22" stroke="#4b525d" stroke-width="0.8"/>` : "") +
    `</svg>`
  );
}

export type Side = "left" | "right" | "top" | "bottom";
/** Which field edge a lane enters from, by its first cell. */
export function entrySide(start: readonly [number, number], cols: number, rows: number): Side[] {
  const [c, r] = start;
  const out: Side[] = [];
  if (c <= 0) out.push("left");
  if (c >= cols - 1) out.push("right");
  if (r <= 0) out.push("top");
  if (r >= rows - 1) out.push("bottom");
  return out;
}

/** The other field edges within two cells of a gate (not those it enters from): a fallback home for its depot. */
export function nearSides(start: readonly [number, number], cols: number, rows: number): Side[] {
  const [c, r] = start;
  const enter = entrySide(start, cols, rows);
  const near: Side[] = [];
  if (c <= 2) near.push("left");
  if (c >= cols - 3) near.push("right");
  if (r <= 2) near.push("top");
  if (r >= rows - 3) near.push("bottom");
  return near.filter((s) => !enter.includes(s));
}

/** The rep's mood once a round is over: gleeful if anything got through it, rattled if it went clean. */
export function repMood(leaksAtStart: number, leaksAtEnd: number): RepMood {
  return leaksAtEnd > leaksAtStart ? "gleeful" : "rattled";
}

/** Plan item 955: Pell's lectern, glossy white plastic with Hollowell's orange band, in a 60 x 40 box (it hides his
 *  half-length figure's waist). */
export function lecternSvg(): string {
  return (
    `<svg class="field-pell-lectern" viewBox="0 0 60 40" aria-hidden="true">` +
    `<ellipse cx="30" cy="38.5" rx="26" ry="2" fill="rgba(30,30,40,0.28)"/>` +
    `<path d="M8 4h44l-4 34H12z" fill="#f4f6f8" stroke="#2b2f36" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M9.6 12h40.8l-.6 6H10.2z" fill="#f26a1b"/>` +
    `<path d="M12 6h6l-3 30h-2z" fill="#fff" opacity=".85"/>` +
    `<path d="M4 4h52" stroke="#2b2f36" stroke-width="3" stroke-linecap="round"/>` +
    `</svg>`
  );
}

/** Plan item 955: Pell's props over his figure, shown by pose: a chrome megaphone (the round call) and a gold watch held
 *  up (the build), in a 60 x 96 box matching his figure's. */
export function pellPropsSvg(who: "pell" | "crisp" | "vane" = "pell"): string {
  // (his sleeve in his own cloth: Pell's navy pinstripe, Crisp's camel coat, Vane's white)
  const sleeve = { pell: "#1f2a44", crisp: "#8a6a44", vane: "#e8ecf0" }[who];
  return (
    `<svg class="field-pell-props" viewBox="0 0 60 96" aria-hidden="true">` +
    `<g class="pell-megaphone"><path d="M40 30l14-8v22l-14-8z" fill="#e9eef3" stroke="#2b2f36" stroke-width="1.4" stroke-linejoin="round"/>` +
    `<rect x="35" y="31" width="6" height="8" rx="1.5" fill="#f26a1b" stroke="#2b2f36" stroke-width="1.2"/>` +
    `<path d="M57 26q4 7 0 14M60 22q6 11 0 22" fill="none" stroke="#f26a1b" stroke-width="1.4" stroke-linecap="round"/></g>` +
    `<g class="pell-watch"><path d="M14 54 20 38" stroke="#2b2f36" stroke-width="6.4" stroke-linecap="round"/><path d="M14 54 20 38" stroke="${sleeve}" stroke-width="4.6" stroke-linecap="round"/>` +
    `<circle cx="20.5" cy="36.5" r="4" fill="#f4e2a0" stroke="#8a6a1c" stroke-width="1.3"/><path d="M20.5 34.5v2l1.4 1" stroke="#2b2f36" stroke-width=".9" fill="none"/></g>` +
    `</svg>`
  );
}
