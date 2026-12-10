// Plan item 922: Cath's short barks on the play HUD, said beside her portrait chip (2 to 3 s each). Not the
// voiceover (game/voice.ts: her once-a-job lines as subtitles); these are the fight's small talk: a kill, a
// reload, a bad hit, a new gun. A pacer keeps her from chattering: one bark every 6 s at most, each kind on its
// own longer cooldown, and a kill only sometimes. Writing rules (docs/design/cathode.md 2): dry, plain, a mum's
// voice, never gloating.

export type CathBarkKind = "kill" | "headshot" | "reload" | "dry" | "hurt" | "pickup";

/** Her face in the chip while she says it (the shared art's expressions). */
export type CathBarkFace = "smirk" | "determined" | "worried" | "wink" | "delighted" | "wince";

export interface CathBarkDef {
  lines: readonly string[];
  face: CathBarkFace;
  /** The share of moments she says anything (1 = always, when the pacer allows). */
  chance: number;
  /** The least time between two barks of this kind (ms). */
  coolMs: number;
}

export const CATH_BARKS: Readonly<Record<CathBarkKind, CathBarkDef>> = {
  kill: { lines: ["Stay down.", "Next.", "That’s one.", "Sleep it off.", "Told you."], face: "smirk", chance: 0.4, coolMs: 14000 },
  headshot: { lines: ["Clean.", "Lights out.", "Mind your head."], face: "wink", chance: 0.6, coolMs: 16000 },
  reload: { lines: ["Reloading.", "Fresh mag.", "Topping up."], face: "determined", chance: 0.5, coolMs: 20000 },
  dry: { lines: ["Empty. Reload.", "Click. Reload, Cath."], face: "worried", chance: 1, coolMs: 12000 },
  hurt: { lines: ["That stung.", "Get to cover.", "Keep moving.", "Breathe, Cath."], face: "wince", chance: 1, coolMs: 15000 },
  pickup: { lines: ["Now we’re talking.", "I’ll take that.", "Finders keepers."], face: "delighted", chance: 1, coolMs: 4000 },
};

/** The least time between any two barks (ms). */
export const CATH_BARK_GAP_MS = 6000;

/** How long a bark stays up (ms): 2 s, plus a little per character, never past 3 s. */
export function cathBarkMs(line: string): number {
  return Math.min(3000, 2000 + line.length * 40);
}

export interface CathBark {
  kind: CathBarkKind;
  line: string;
  face: CathBarkFace;
  ms: number;
}

/** Decides when she speaks and what she says; the HUD shows it. Pure: time and dice come in. */
export class CathBarkPacer {
  private last = -Infinity;
  private lastOf = new Map<CathBarkKind, number>();
  private lastLine = new Map<CathBarkKind, number>();

  constructor(private readonly rand: () => number = Math.random) {}

  /** A moment happened at `nowMs`: what she says about it, or null when she keeps quiet. */
  say(kind: CathBarkKind, nowMs: number): CathBark | null {
    const def = CATH_BARKS[kind];
    if (nowMs - this.last < CATH_BARK_GAP_MS) return null;
    if (nowMs - (this.lastOf.get(kind) ?? -Infinity) < def.coolMs) return null;
    if (def.chance < 1 && this.rand() >= def.chance) return null;
    // Never the same line twice running.
    const n = def.lines.length;
    let i = Math.floor(this.rand() * n) % n;
    if (n > 1 && i === this.lastLine.get(kind)) i = (i + 1) % n;
    this.lastLine.set(kind, i);
    this.last = nowMs;
    this.lastOf.set(kind, nowMs);
    const line = def.lines[i]!;
    return { kind, line, face: def.face, ms: cathBarkMs(line) };
  }
}
