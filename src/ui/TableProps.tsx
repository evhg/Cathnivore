// Plan item 28: the market table's props. Bea's crayon drawing of her mum at the market, pinned at the top
// left corner of the cloth, and two crates of produce at the foot on the right. They sit under the board
// (the map paints over them wherever a layout reaches the corner) and never take a tap.

export function BeasDrawing() {
  return (
    <svg className="table-prop beas-drawing" viewBox="0 0 100 80" aria-hidden="true" focusable="false">
      <rect x="2" y="3" width="96" height="74" rx="2" fill="var(--paper-hi)" stroke="var(--ink-a35)" strokeWidth="1" />
      <path d="M2 70 Q50 66 98 71" fill="none" stroke="var(--pasture)" strokeWidth="3" strokeLinecap="round" opacity=".8" />
      {/* the sun */}
      <circle cx="84" cy="16" r="7" fill="var(--wheat)" opacity=".9" />
      <path d="M84 4 V7 M84 25 V28 M72 16 H75 M93 16 H96 M76 8 L78 10 M90 22 L92 24 M76 24 L78 22 M90 10 L92 8" stroke="var(--wheat)" strokeWidth="1.6" strokeLinecap="round" />
      {/* the stall */}
      <path d="M50 40 H76 V66 M50 40 V66" fill="none" stroke="var(--clay-deep)" strokeWidth="2" strokeLinecap="round" />
      <path d="M47 40 L52 32 H74 L79 40 Z" fill="var(--clay)" opacity=".85" />
      <path d="M52 52 H74" stroke="var(--clay-deep)" strokeWidth="2" strokeLinecap="round" />
      <circle cx="57" cy="49" r="2.4" fill="var(--clay)" /><circle cx="63" cy="49" r="2.4" fill="var(--pasture)" /><circle cx="69" cy="49" r="2.4" fill="var(--wheat)" />
      {/* Mum: long dark hair, a green coat, a big smile */}
      <path d="M22 26 C14 28 15 48 18 52 M34 26 C42 28 41 48 38 52" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="28" cy="28" r="7" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.4" />
      <path d="M25 30 Q28 33 31 30" fill="none" stroke="var(--clay-deep)" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="25.5" cy="27" r=".9" fill="var(--ink)" /><circle cx="30.5" cy="27" r=".9" fill="var(--ink)" />
      <path d="M28 35 L19 58 H37 Z" fill="var(--pasture)" stroke="var(--ink)" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M22 44 L13 38 M34 44 L44 40" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M24 58 V66 M32 58 V66" stroke="var(--ink)" strokeWidth="1.6" strokeLinecap="round" />
      {/* Bea, holding Mum's hand */}
      <circle cx="44" cy="46" r="4.4" fill="var(--paper)" stroke="var(--ink)" strokeWidth="1.2" />
      <path d="M44 51 L39 62 H49 Z" fill="var(--clay)" stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round" />
      <path d="M41 63 V67 M47 63 V67" stroke="var(--ink)" strokeWidth="1.4" strokeLinecap="round" />
      <text x="8" y="17" className="beas-drawing-word">MUM</text>
      {/* the pin */}
      <circle cx="50" cy="6" r="3.4" fill="var(--clay-deep)" stroke="var(--ink)" strokeWidth=".8" />
    </svg>
  )
}

export function ProduceCrates() {
  const crate = (x: number, y: number, fills: string[]) => (
    <g>
      {fills.map((f, i) => (
        <circle key={i} cx={x + 7 + i * 8.5} cy={y - 1 + (i % 2) * -2} r="5" fill={f} stroke="var(--ink)" strokeWidth=".8" />
      ))}
      <rect x={x} y={y} width="40" height="22" rx="1.5" fill="var(--wood)" stroke="var(--wood-lo)" strokeWidth="1.2" />
      <path d={`M${x} ${y + 7.5} H${x + 40} M${x} ${y + 14.5} H${x + 40}`} stroke="var(--wood-lo)" strokeWidth="1" />
      <path d={`M${x + 3} ${y + 2} V${y + 20} M${x + 37} ${y + 2} V${y + 20}`} stroke="var(--wood-lo)" strokeWidth="1.4" opacity=".7" />
    </g>
  )
  return (
    <svg className="table-prop produce-crates" viewBox="0 0 92 52" aria-hidden="true" focusable="false">
      <ellipse cx="46" cy="49" rx="44" ry="3" fill="var(--ink-a15)" />
      {crate(2, 26, ['var(--clay)', 'var(--clay)', 'var(--wheat)', 'var(--clay)'])}
      {crate(48, 26, ['var(--pasture)', 'var(--pasture)', 'var(--pasture)', 'var(--pasture)'])}
      {crate(26, 6, ['var(--wheat)', 'var(--clay-deep)', 'var(--wheat)', 'var(--wheat)'])}
    </svg>
  )
}

/** Plan item 86: a jar of Marrow jam with a gingham lid, for the title's market table. */
export function JamJar() {
  return (
    <svg className="table-prop jam-jar" viewBox="0 0 30 40" aria-hidden="true" focusable="false">
      <ellipse cx="15" cy="38" rx="13" ry="2" fill="var(--ink-a15)" />
      <path d="M5 12h20v22a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="var(--clay-deep)" stroke="var(--ink)" strokeWidth="1" />
      <path d="M8 15v16" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" opacity=".45" />
      <rect x="9" y="20" width="12" height="9" rx="1" fill="var(--paper)" stroke="var(--ink)" strokeWidth=".6" />
      <path d="M11 24.5h8" stroke="var(--clay-deep)" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M3 8c4-3 20-3 24 0l-1 5H4z" fill="var(--clay)" stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8 6.5v6M13 5.6v7M18 5.6v7M23 6.5v6" stroke="var(--paper)" strokeWidth="1.3" opacity=".8" />
      <path d="M4 13h22" stroke="var(--ink)" strokeWidth=".8" />
    </svg>
  )
}

/** Plan item 86: a few coins, one stood on its edge, beside the till. */
export function CoinPile() {
  const coin = (x: number, y: number) => (
    <g>
      <ellipse cx={x} cy={y + 2} rx="9" ry="3.4" fill="var(--wood-lo)" stroke="var(--ink)" strokeWidth=".8" />
      <ellipse cx={x} cy={y} rx="9" ry="3.4" fill="var(--wheat)" stroke="var(--ink)" strokeWidth=".8" />
    </g>
  )
  return (
    <svg className="table-prop coin-pile" viewBox="0 0 44 26" aria-hidden="true" focusable="false">
      <ellipse cx="22" cy="23" rx="20" ry="2.4" fill="var(--ink-a15)" />
      {coin(12, 19)}
      {coin(12, 16)}
      {coin(12, 13)}
      {coin(29, 20)}
      <ellipse cx="35" cy="12" rx="4" ry="9" fill="var(--wheat)" stroke="var(--ink)" strokeWidth=".8" />
      <ellipse cx="35" cy="12" rx="2" ry="5.5" fill="none" stroke="var(--wood-lo)" strokeWidth=".7" />
    </svg>
  )
}

/** Plan item 774: at a desktop table Cath's own counter, in front of her at the cloth's left edge (the producers have
 *  their crates opposite): a plank top and front, a jar of Marrow jam, a brass balance with a weight in one pan, and
 *  a punnet of apples. The week's event note is pinned to its front and Bea's drawing propped at its end (Game.tsx). */
export function CathCounterArt() {
  return (
    <svg className="cath-counter-art" viewBox="0 0 270 132" preserveAspectRatio="xMinYMax meet" aria-hidden="true" focusable="false">
      {/* the jar of jam, left of centre on the top */}
      <g transform="translate(8 -4) scale(1.4)">
        <path d="M5 16h22v20a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" fill="var(--clay-deep)" stroke="var(--ink)" strokeWidth="1" />
        <path d="M8.5 19v14" stroke="var(--paper)" strokeWidth="2" strokeLinecap="round" opacity=".45" />
        <rect x="10" y="23" width="12" height="9" rx="1" fill="var(--paper)" stroke="var(--ink)" strokeWidth=".6" />
        <path d="M12 27.5h8" stroke="var(--clay-deep)" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M3 12c4-3 22-3 26 0l-1 5H4z" fill="var(--clay)" stroke="var(--ink)" strokeWidth="1" strokeLinejoin="round" />
        <path d="M8 10.5v6M13 9.6v7M18 9.6v7M23 10.5v6" stroke="var(--paper)" strokeWidth="1.3" opacity=".8" />
      </g>
      {/* a punnet of apples */}
      <g transform="translate(170 17) scale(1.35)">
        <circle cx="9" cy="10" r="6" fill="var(--clay)" stroke="var(--ink)" strokeWidth=".8" />
        <circle cx="20" cy="9" r="6" fill="var(--pasture)" stroke="var(--ink)" strokeWidth=".8" />
        <circle cx="31" cy="10" r="6" fill="var(--clay)" stroke="var(--ink)" strokeWidth=".8" />
        <path d="M9 4.5l1-2.5M20 3.5l1-2.5M31 4.5l1-2.5" stroke="var(--wood-lo)" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M1 12h38l-3 14H4z" fill="var(--wheat)" stroke="var(--wood-lo)" strokeWidth="1" strokeLinejoin="round" />
        <path d="M6 16l2 10M14 16l1 10M22 16v10M30 16l-1 10M36 16l-2 10" stroke="var(--wood-lo)" strokeWidth=".8" opacity=".7" />
      </g>
      {/* the brass balance: a post, a beam, two pans, a weight in one */}
      <g transform="translate(92 -3) scale(1.4)">
        <path d="M24 38V10" stroke="var(--wood-lo)" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M14 39h20" stroke="var(--wood-lo)" strokeWidth="3" strokeLinecap="round" />
        <path d="M6 12L42 8" stroke="var(--wheat)" strokeWidth="2.4" strokeLinecap="round" />
        <circle cx="24" cy="10" r="2.6" fill="var(--wheat)" stroke="var(--ink)" strokeWidth=".7" />
        <path d="M6 12L1 25M6 12l5 13M42 8l-5 13M42 8l5 13" stroke="var(--ink-a60)" strokeWidth=".7" />
        <path d="M-1 25h14a7 4 0 0 1-14 0z" fill="var(--wheat)" stroke="var(--ink)" strokeWidth=".8" />
        <path d="M35 21h14a7 4 0 0 1-14 0z" fill="var(--wheat)" stroke="var(--ink)" strokeWidth=".8" />
        <rect x="39" y="15" width="6" height="6" rx="1" fill="var(--wood-lo)" stroke="var(--ink)" strokeWidth=".6" />
      </g>
      {/* the counter: a shadow on the cloth, the front's planks, the top's lit edge */}
      <ellipse cx="135" cy="129" rx="134" ry="3.5" fill="var(--ink-a15)" />
      <rect x="4" y="56" width="262" height="72" rx="2" fill="var(--wood)" stroke="var(--wood-lo)" strokeWidth="1.4" />
      <path d="M48 58v68M92 58v68M136 58v68M180 58v68M224 58v68" stroke="var(--wood-lo)" strokeWidth="1.2" opacity=".55" />
      <path d="M10 72c20 1.5 40-1 60 .5M120 96c24 1.4 50-1 74 .4M30 112c18 1 36-.8 54 .3M200 76c16 1 34-.6 50 .4" fill="none" stroke="var(--wood-lo)" strokeWidth=".8" opacity=".4" />
      <rect x="0" y="48" width="270" height="10" rx="2.5" fill="var(--wood)" stroke="var(--wood-lo)" strokeWidth="1.4" />
      <path d="M3 50.5h264" stroke="var(--paper)" strokeWidth="1.4" strokeLinecap="round" opacity=".35" />
      <path d="M4 58h262" stroke="var(--wood-lo)" strokeWidth="2" opacity=".6" />
      {/* a gingham runner over the top's edge, and her painted roundel at the front's right end (the event note,
          when there is one, pins over the left) */}
      <path d="M150 57h104v13l-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-6 3-6-3-4 2z" fill="var(--clay)" opacity=".9" />
      <path d="M156 57v15M168 57v15M180 57v15M192 57v15M204 57v15M216 57v15M228 57v15M240 57v15M252 57v14M150 63h104" stroke="var(--paper)" strokeWidth="3" opacity=".45" />
      <circle cx="226" cy="100" r="22" fill="var(--paper-hi)" stroke="var(--wood-lo)" strokeWidth="2" />
      <circle cx="226" cy="100" r="18.5" fill="none" stroke="var(--pasture)" strokeWidth="1" opacity=".7" />
      <text x="226" y="104" textAnchor="middle" fontSize="12" className="cath-counter-word">Cath{"\u2019"}s</text>
      <path d="M220 87c3-5 9-5 12 0-3 3-9 3-12 0z" fill="var(--pasture)" />
      <path d="M216 111h20" stroke="var(--clay)" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  )
}
