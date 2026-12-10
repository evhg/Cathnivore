import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GameState, RegionId } from "../engine/types";
import { REGIONS } from "../content/map";
import { beaGoods, beaPage } from "./beaPage";

// Plan item 889: Bea's crayon page at the foot of the ledger (it replaces item 287's wireframe stall). Plan item 903:
// her chart is a chalk tally board, a column per round (a Trust bar and a Land bar per round played), a star stamp on the round a region was liberated, her stall gaining goods
// as the producers' Stalls fill the map, and her caption for the newest round. Each column and stamp is its own element
// keyed by round, so only a round's new bars chalk in (360 ms; a fade under reduced motion).

const W = 200;
/** the slate's usual height; round 1's sketch grows it to fill the rail's spare room (plan item 960) */
const H0 = 80;
const H_MAX = 140;
const X0 = 8;
const X1 = 192;
const Y0 = 16;
/** each bar's width (two a column; 10 columns fit the 184-unit board) */
const BAR = 6;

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
  // a column per round of the game, centred in its slot
  const col = (round: number) =>
    X0 + ((round - 0.5) / Math.max(1, model.rounds)) * (X1 - X0);
  const played = model.points.length - 1;
  // Plan item 960 (line 8): on round 1 the page has the rail's spare room, and a 200x80 slate in it was a band of
  // blank rail over a letterboxed board. The empty board takes the art box's own shape instead (80 to 140 units
  // tall): its ghost bars, the round-in-play box and the rounds-to-come dots stand taller; from round 2 it is 80.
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
  // (a tall slate lifts its rule for the rounds' numbers under it)
  const Y1 = H >= 110 ? H - 15 : H - 10;
  // bars stand on the board's rule from 0, so a slipped count is a shorter bar beside last round's
  const y = (v: number) =>
    Y1 - (Math.max(0, v) / Math.max(1, model.top)) * (Y1 - Y0);
  const lines = [
    {
      key: "trust",
      label: "Trust",
      value: (p: (typeof model.points)[number]) => p.trust,
    },
    {
      key: "land",
      label: "Land",
      value: (p: (typeof model.points)[number]) => p.land,
    },
  ] as const;
  const last = model.points.at(-1)!;
  const goods = beaGoods(state);
  return (
    <figure className="bea-page" data-bea-page="" data-rounds={played}>
      <div className="bea-page-art" ref={art} data-slate-h={H}>
        <svg
          className="bea-chart"
          data-board=""
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`Bea's tally board: Trust ${last.trust}, Land ${last.land}, after ${played} rounds`}
        >
          {/* Plan item 903: a slate in its wooden frame, a chalk column per round of the game: the rounds played carry a
              Trust bar and a Land bar (their height the count), the round in play is a dashed box with a chalk arrow,
              the rounds to come a chalk dot each, so round 1 is a board ready to fill, not bare axes. */}
          <rect
            className="bea-slate"
            x={1.5}
            y={1.5}
            width={W - 3}
            height={H - 3}
            rx={3}
          />
          <path className="bea-rule" d={`M${X0} ${Y1 + 0.5}H${X1}`} />
          {/* the opening balance, chalked faintly across the board: where each bar started */}
          <path
            className="bea-start"
            d={`M${X0} ${y(model.points[0]!.trust)}H${X1}`}
          />
          {Array.from({ length: model.rounds }, (_, i) => {
            const round = i + 1;
            const p = model.points.find((q) => q.round === round);
            const cx = col(round);
            if (p)
              return (
                <g
                  key={round}
                  className="bea-col"
                  data-round={round}
                  data-state="played"
                >
                  {lines.map((l, k) => {
                    const v = Math.max(0, l.value(p));
                    const top = y(v);
                    return (
                      <rect
                        key={l.key}
                        className="bea-bar"
                        data-line={l.key}
                        x={cx - BAR - 0.5 + k * (BAR + 1)}
                        y={top}
                        width={BAR}
                        height={Math.max(1, Y1 - top)}
                        rx={0.8}
                      />
                    );
                  })}
                </g>
              );
            if (round === played + 1 && !state.result)
              return (
                <g
                  key={round}
                  className="bea-col"
                  data-round={round}
                  data-state="now"
                >
                  <rect
                    className="bea-now"
                    x={cx - BAR - 1.5}
                    y={Y0}
                    width={BAR * 2 + 3}
                    height={Y1 - Y0 - 1.5}
                    rx={1.5}
                  />
                  <path
                    className="bea-arrow"
                    d={`M${cx} ${Y0 - 9}v6M${cx - 2.5} ${Y0 - 5.5}l2.5 2.5 2.5-2.5`}
                  />
                </g>
              );
            return (
              <circle
                key={round}
                className="bea-col bea-todo"
                data-round={round}
                data-state="todo"
                cx={cx}
                cy={Y1 - 3}
                r={1.1}
              />
            );
          })}
          {/* Plan item 918: round 1's board is a sketch, not an empty slate: the opening balance as two dashed ghost
              bars in the round in play's box (where its bars will stand), Bea's chalk note of the rounds ahead, and her
              doodle of a stall in the board's far corner. Gone once a round is chalked. */}
          {sketch && (
            <g className="bea-sketch" data-sketch="">
              {lines.map((l, k) => {
                const top = y(Math.max(0, l.value(model.points[0]!)));
                return (
                  <rect
                    key={l.key}
                    className="bea-ghost"
                    data-sketch={l.key}
                    data-line={l.key}
                    x={col(1) - BAR - 0.5 + k * (BAR + 1)}
                    y={top}
                    width={BAR}
                    height={Math.max(1, Y1 - top)}
                    rx={0.8}
                  />
                );
              })}
              <text
                className="bea-note"
                data-sketch="note"
                x={(col(2) + col(Math.max(2, model.rounds - 2))) / 2}
                y={(Y0 + Y1) / 2 - 2}
                textAnchor="middle"
              >
                {model.rounds} rounds to tally →
              </text>
              {/* a tall slate (the rail's spare room, item 960) has room for her how-to and the rounds' numbers */}
              {H >= 110 && (
                <>
                  <text
                    className="bea-chalk bea-chalk-how"
                    data-sketch="how"
                    x={(col(2) + col(Math.max(2, model.rounds - 2))) / 2}
                    y={(Y0 + Y1) / 2 + 10}
                    textAnchor="middle"
                  >
                    a Trust and a Land bar each
                  </text>
                  {[1, model.rounds].map((r) => (
                    <text
                      key={r}
                      className="bea-chalk bea-round-no"
                      data-sketch="round"
                      x={col(r)}
                      y={H - 6}
                      textAnchor="middle"
                    >
                      {r}
                    </text>
                  ))}
                </>
              )}
              <path
                className="bea-doodle"
                data-sketch="doodle"
                d={`M${X1 - 22} ${Y1 - 12}l5-7h14l5 7zM${X1 - 21} ${Y1 - 12}v10M${X1 - 1} ${Y1 - 12}v10M${X1 - 18} ${Y1 - 7}h14M${X1 - 17} ${Y1 - 19}v-3M${X1 - 6} ${Y1 - 19}v-3`}
              />
            </g>
          )}
          {model.stamps.map((s) => (
            <g
              key={s.region}
              className="bea-stamp"
              data-region={s.region}
              transform={`translate(${col(s.round)} 8) rotate(${((s.round * 37) % 24) - 12}) scale(1.2)`}
            >
              <title>{`${REGIONS[s.region]?.name ?? s.region} liberated, round ${s.round}`}</title>
              <path d={STAR} style={{ fill: landColour(s.region) }} />
            </g>
          ))}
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
            {lines.map((l) => (
              <span key={l.key} className="bea-end" data-line={l.key}>
                {l.value(last)} {l.label}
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
