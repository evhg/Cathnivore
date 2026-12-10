import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GameState, RegionId } from "../engine/types";
import { REGIONS } from "../content/map";
import { RACE_W, RACE_XL, RACE_XR, beaGoods, beaPage, beaRace } from "./beaPage";

// Plan item 889: Bea's crayon page at the foot of the ledger (it replaces item 287's wireframe stall). Plan item 903:
// her chart became a chalk tally board. Plan item 964: the board is a live race. Trust and Land run as chalk lines
// from the opening balance toward the finish (the last round), each with a marker that moves to its new count each
// round (320 ms), a faint projection of its pace so far and a loss line at 0; a goal lane of stars above (the regions
// the game needs freed) and Hollowell's lane below, its van a round further on each round toward the deck's end, a
// cross on each round it took a field. Under it, Bea's line in chalk.

const W = RACE_W;
/** the slate's usual height; round 1's sketch grows it to fill the rail's spare room (plan item 960) */
const H0 = 80;
const H_MAX = 140;

const LAND_TOKEN: Partial<Record<RegionId, string>> = {
  shingleBay: "shingle",
  brindleHills: "brindle",
};
const landColour = (r: RegionId) =>
  r in REGIONS &&
  [
    "kingsmarket",
    "highmoor",
    "saltmarsh",
    "rivermead",
    "shingleBay",
    "oakvale",
    "brindleHills",
  ].includes(r)
    ? `var(--land-${LAND_TOKEN[r] ?? r})`
    : "var(--wheat)";
const STAR =
  "M0 -5l1.5 3.3 3.6.4-2.7 2.4.8 3.6L0 2.9l-3.2 1.8.8-3.6-2.7-2.4 3.6-.4z";
const LINES = [
  { key: "trust", label: "Trust", letter: "T" },
  { key: "land", label: "Land", letter: "L" },
] as const;

export default function BeaPage({
  state,
  seed,
}: {
  state: GameState;
  seed: number;
}) {
  const latest = useRef(state);
  latest.current = state;
  // Replayed once a round (and when the game ends or a new one starts), never once a move.
  const model = useMemo(
    () => beaPage(latest.current, seed),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the replay keys on the round, not on every move's state
    [seed, state.config, state.round, state.result],
  );
  const played = model.points.length - 1;
  // Plan item 960 (line 8): on round 1 the page has the rail's spare room; the board takes the art box's own shape
  // (80 to 140 units tall) rather than letterboxing a 200x80 slate in it. From round 2 it is 80.
  const art = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(H0);
  const sketch = played === 0 && !state.result;
  useLayoutEffect(() => {
    const el = art.current;
    if (!sketch || !el || typeof ResizeObserver === "undefined") return setTall(H0);
    const fit = () => {
      const r = el.getBoundingClientRect();
      setTall(r.width > 0 && r.height > 0 ? Math.round(Math.max(H0, Math.min(H_MAX, (W * r.height) / r.width))) : H0);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sketch]);
  const H = sketch ? tall : H0;
  const race = beaRace(model, H);
  const { x, y } = race;
  const last = model.points.at(-1)!;
  const goods = beaGoods(state);
  // the count's chalk rules: every 2 up to 12, else five steps
  const step = model.top <= 12 ? 2 : Math.ceil(model.top / 5);
  const rules = Array.from({ length: Math.floor(model.top / step) }, (_, i) => (i + 1) * step);
  const slotW = 13;
  const freed = model.freed;
  const stamped = new Map(model.stamps.map((s) => [s.region, s.round]));
  const ended = !!state.result;
  return (
    <figure className="bea-page" data-bea-page="" data-rounds={played}>
      <div className="bea-page-art" ref={art} data-slate-h={H}>
        <svg
          className="bea-chart"
          data-board=""
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Bea's race board: Trust ${last.trust}, Land ${last.land}, ${freed.length} of ${model.goal} regions freed, after ${played} of ${model.rounds} rounds`}
        >
          <rect className="bea-slate" x={1.5} y={1.5} width={W - 3} height={H - 3} rx={3} />
          {/* the goal lane: a star slot per region the game needs freed, filled in that land's colour */}
          <g className="bea-goal" data-freed={freed.length} data-goal={model.goal}>
            <text className="bea-lane-label" x={RACE_XL - 7} y={race.goalY + 2.4} textAnchor="end">
              WIN
            </text>
            {Array.from({ length: model.goal }, (_, i) => {
              const r = freed[i];
              const cx = RACE_XL + 5 + i * slotW;
              return r ? (
                <g
                  key={r}
                  className="bea-stamp"
                  data-region={r}
                  transform={`translate(${cx} ${race.goalY}) scale(1.05)`}
                >
                  <title>{`${REGIONS[r]?.name ?? r} freed${stamped.has(r) ? `, round ${stamped.get(r)}` : ""}`}</title>
                  <path d={STAR} style={{ fill: landColour(r) }} />
                </g>
              ) : (
                <path
                  key={`slot-${i}`}
                  className="bea-slot"
                  transform={`translate(${cx} ${race.goalY}) scale(1.05)`}
                  d={STAR}
                />
              );
            })}
            <text
              className="bea-chalk bea-goal-words"
              x={RACE_XL + 5 + model.goal * slotW - 3}
              y={race.goalY + 2.6}
            >
              {freed.length >= model.goal ? "all freed!" : `free ${model.goal} to win`}
            </text>
          </g>
          {/* the count's rules, the danger band over the loss line, and the line itself */}
          {rules.map((v) => (
            <path key={v} className="bea-grid" d={`M${RACE_XL} ${y(v)}H${RACE_XR}`} />
          ))}
          {/* (a short slate numbers only its top: its rules are too close for a label each) */}
          {rules.filter((v) => v === model.top || y(v - step) - y(v) >= 8).map((v) => (
            <text key={v} className="bea-axis" x={RACE_XL - 7} y={y(v) + 2.2} textAnchor="end">
              {v}
            </text>
          ))}
          <rect
            className="bea-danger"
            x={RACE_XL}
            y={y(Math.min(2, model.top))}
            width={RACE_XR - RACE_XL}
            height={race.zero - y(Math.min(2, model.top))}
          />
          <path className="bea-loss" data-loss="" d={`M${RACE_XL} ${race.zero}H${RACE_XR}`} />
          <text className="bea-axis bea-axis-loss" x={RACE_XL - 7} y={race.zero + 2.2} textAnchor="end">
            0
          </text>
          {/* a faint chalk column per round, and the finish: the last round's post under a chalk flag */}
          {Array.from({ length: model.rounds - 1 }, (_, i) => (
            <path key={i} className="bea-grid bea-grid-round" d={`M${x(i + 1)} ${race.top - 2}V${race.zero}`} />
          ))}
          <path className="bea-finish" d={`M${RACE_XR} ${race.top - 6}V${race.laneY + 3}`} />
          <path className="bea-flag" d={`M${RACE_XR} ${race.top - 12}h7l-2 2.5 2 2.5h-7z`} />
          {/* each line's pace so far, carried faintly on to the finish (or to 0, crossed, if it gets there first) */}
          {race.projection.map((p) => (
            <g key={p.line} className="bea-proj" data-line={p.line} data-fails={p.fails || undefined}>
              {!ended && <path d={`M${p.x1} ${p.y1}L${p.x2} ${p.y2}`} />}
              {!ended && p.fails && (
                <path className="bea-fail" d={`M${p.x2 - 2.5} ${p.y2 - 2.5}l5 5M${p.x2 + 2.5} ${p.y2 - 2.5}l-5 5`} />
              )}
            </g>
          ))}
          {/* the lines so far: a segment per round, chalked on as its round ends */}
          {LINES.map((l) =>
            model.points.slice(1).map((p, i) => {
              const a = model.points[i]!;
              return (
                <path
                  key={`${l.key}-${p.round}`}
                  className="bea-seg"
                  data-line={l.key}
                  data-round={p.round}
                  pathLength={1}
                  d={`M${x(a.round)} ${y(a[l.key])}L${x(p.round)} ${y(p[l.key])}`}
                />
              );
            }),
          )}
          {/* the markers: where each count stands now; they move to the new count as a round ends */}
          {race.markers.map((m) => (
            <g
              key={m.line}
              className="bea-marker"
              data-line={m.line}
              data-value={m.value}
              // (custom properties, not a transform: the CSP suite allows only those in a style attribute)
              style={{ '--mx': `${m.x}px`, '--my': `${m.y}px` } as React.CSSProperties}
            >
              <circle r={4.8} />
              <text y={2.1} textAnchor="middle">
                {LINES.find((l) => l.key === m.line)!.letter}
              </text>
            </g>
          ))}
          {/* Hollowell's lane: a tick per round of the game (played, in play, to come), a cross on each round it took
              a field, and its van at the round in play, reaching the finish as its deck runs out */}
          <g className="bea-hw" transform={`translate(${RACE_XL - 12} ${race.laneY})`}>
            <rect x={-4.5} y={-4.5} width={9} height={9} rx={2} />
            <text y={2.6} textAnchor="middle">
              H
            </text>
          </g>
          <path className="bea-lane" d={`M${RACE_XL} ${race.laneY}H${RACE_XR}`} />
          {Array.from({ length: model.rounds }, (_, i) => {
            const round = i + 1;
            const a = x(round - 1);
            const b = x(round);
            const st = round <= played ? "played" : round === played + 1 && !ended ? "now" : "todo";
            return (
              <g key={round} className="bea-col" data-round={round} data-state={st}>
                {st === "now" ? (
                  <rect className="bea-now" x={a + 0.8} y={race.laneY - 4} width={b - a - 1.6} height={8} rx={1.5} />
                ) : (
                  <path className={st === "played" ? "bea-tick" : "bea-todo"} d={`M${b} ${race.laneY - (st === "played" ? 2.5 : 1)}v${st === "played" ? 5 : 2}`} />
                )}
                {model.lostRounds.includes(round) && (
                  <path
                    className="bea-cross"
                    d={`M${(a + b) / 2 - 2} ${race.laneY - 2}l4 4M${(a + b) / 2 + 2} ${race.laneY - 2}l-4 4`}
                  />
                )}
              </g>
            );
          })}
          <g className="bea-van" style={{ '--mx': `${race.hollowellX}px`, '--my': `${race.laneY}px` } as React.CSSProperties}>
            <title>{`Hollowell: round ${Math.min(model.rounds, played + 1)} of ${model.rounds}`}</title>
            <path d="M-5.5 -4.5h7.5l3 3v3.5h-10.5z" />
            <circle cx={-3} cy={2} r={1.4} />
            <circle cx={2.5} cy={2} r={1.4} />
          </g>
          {race.numbersY != null &&
            Array.from({ length: model.rounds }, (_, i) => (
              <text
                key={i}
                className="bea-chalk bea-round-no"
                data-sketch="round"
                x={(x(i) + x(i + 1)) / 2}
                y={race.numbersY!}
                textAnchor="middle"
              >
                {i + 1}
              </text>
            ))}
          {/* Round 1: Bea's chalk how-to sits over the empty stretch of the race */}
          {sketch && (
            <g className="bea-sketch" data-sketch="">
              <text
                className="bea-note"
                data-sketch="note"
                x={(x(1) + x(model.rounds)) / 2 + 6}
                y={(race.top + race.zero) / 2 + 1}
                textAnchor="middle"
              >
                keep both off 0 for {model.rounds} rounds
              </text>
              {H >= 104 && (
                <text
                  className="bea-chalk bea-chalk-how"
                  data-sketch="how"
                  x={(x(1) + x(model.rounds)) / 2 + 6}
                  y={(race.top + race.zero) / 2 + 12}
                  textAnchor="middle"
                >
                  dashes: the pace so far
                </text>
              )}
            </g>
          )}
        </svg>
      </div>
      <div className="bea-foot">
        <svg
          className="bea-stall"
          viewBox="0 0 64 60"
          aria-label={`Bea's stall: ${goods} goods`}
          role="img"
          data-goods={goods}
        >
          <path
            className="bea-awning"
            d="M6 14h52l-4-9H10zM6 14q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0q3.25 4 6.5 0"
          />
          <path d="M10 15v40M54 15v40M3 55h58M12 40h40v15" />
          {Array.from({ length: goods }, (_, i) => (
            <circle
              key={i}
              className="bea-good"
              data-good={i}
              cx={17 + (i % 3) * 15}
              cy={i < 3 ? 34 : 25}
              r={5}
            />
          ))}
        </svg>
        <div className="bea-words">
          {/* the lines' key, in type (the chart's own text would shrink with it in a short rail) */}
          <p className="bea-key">
            {LINES.map((l) => (
              <span key={l.key} className="bea-end" data-line={l.key}>
                {last[l.key]} {l.label}
              </span>
            ))}
          </p>
          <figcaption className="bea-caption" key={model.caption}>
            {model.caption}
          </figcaption>
        </div>
      </div>
    </figure>
  );
}
