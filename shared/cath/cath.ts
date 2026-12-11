// Cath, the face of every game on cathnivore.com (VISION.md "Cath: character bible"): a classy, cute,
// stylish mum. One framework-free renderer so the Cathnivore app (React), Runnel and the landing page all
// draw the same Cath. It returns SVG markup as a string. There are no inline style attributes (the site's
// CSP forbids them) and every gradient, clip, mask and pattern id is unique per call, so several Caths can
// share a page.
//
// Animation hooks (shared/cath/cath.css): .cath-lids (blink; hidden by default with opacity="0", so the
// art is right even without the CSS), .cath-hair-front (sway), .cath-body (breathing), .cath-head (tilt).
//
// Drawing style (owner feedback 2026-10-03, "the art is simplistic"): storybook cel shading. The key light
// comes from the viewer's right (she stands on the left of a story panel, facing the scene), so her shadow
// side is the viewer's left and a warm rim light catches her right-hand edges. Outlines are softer, darker
// tones of each material instead of one uniform ink, and the facial lines are tapered brush strokes
// (`brush`) rather than constant-width strokes. Hair detail is clipped to the hair shapes, so no strand can
// ever cross her skin.

import { pinSvg, type CathPin } from './pins'
import { watchCathLines } from './lines'

export type CathExpression = 'smirk' | 'delighted' | 'determined' | 'worried' | 'wink'
export type CathOutfit = 'field' | 'market' | 'wax' | 'pinny' | 'gown' | 'trench'
export type CathFraming = 'face' | 'bust' | 'half' | 'full'
/** Her arms (plan item 23). 'clasped' is the classic hands-at-the-waist pose; each screen picks its own. */
export type CathPoseId = 'clasped' | 'wave' | 'point' | 'basket' | 'cheer' | 'thinking' | 'crossed' | 'walk' | 'can' | 'flag' | 'hip' | 'packet' | 'present'
export const CATH_POSES: readonly CathPoseId[] = ['clasped', 'wave', 'point', 'basket', 'cheer', 'thinking', 'crossed', 'can', 'flag', 'hip', 'packet', 'present']

export interface CathOptions {
  expression?: CathExpression
  outfit?: CathOutfit
  /** A market pin from Marrow events (ROADMAP 238), worn on the left lapel-side of her hair. */
  pin?: CathPin
  framing?: CathFraming
  /** Arm pose (default 'clasped'). */
  pose?: CathPoseId
  /** Plan item 122: with pose 'point', the angle her pointing arm and finger aim at, in degrees in the SVG's
   *  own space (0 = the viewer's right, -90 = straight up), clamped to -85..15. Omitted, the classic raised
   *  finger. */
  pointAt?: number
  /** Plan item 778: with pose 'point' and pointAt, she holds a slim gallery pointer this long (SVG units, from her
   *  fist along the arm's line) and may aim down to 60 deg; the fist is `[data-cath-hand]`, the brass tip
   *  `[data-cath-tip]`. */
  wand?: number
  /** Accessible name. Omit for decorative use (the SVG is then aria-hidden). */
  title?: string
  className?: string
  /** Optional pixel size attributes; otherwise size the SVG with CSS. */
  width?: number
  height?: number
  /** Idle animation: blink, hair sway, breathing (needs shared/cath/cath.css). */
  animate?: boolean
  /** Plan item 761: the face drawn for 60 px and under (a field sprite, a HUD chip): bigger catch-lights, thicker
   *  liner, a clear smile curve and her brow lift halved, since at that size the arched brow read as a scowl. */
  small?: boolean
}

// OWNER.md sets her hair and skin colours.
const HAIR = '#2E211C'
const SKIN = '#F7DCCB'

/** Her skin tones, for props drawn outside the figure that she touches (plan item 367: her hand on the setup poster). */
export const CATH_SKIN = { base: SKIN, line: '#A0614F', shade: '#EDBBA6' } as const

const C = {
  ink: '#3A2A24',
  hairLine: '#170E0B',
  hairDeep: '#1A110E',
  hairMid: '#4A362D',
  hairShine: '#7E5D4D',
  hairGlint: '#B48C76',
  skinLine: '#A0614F',
  skinShade: '#EDBBA6',
  skinDeep: '#DC9C88',
  skinLight: '#FFF4EC',
  blush: '#F0908A',
  lip: '#C9566B',
  lipDeep: '#A63F55',
  lipLine: '#8A3447',
  /** Plan item 442: her nails, a rose lacquer a shade under her lips. */
  nail: '#B9506A',
  lipShine: '#F8CDD4',
  white: '#FFFFFF',
  eyeWhite: '#FFFDFB',
  liner: '#221613',
  brow: '#2A1D18',
  rim: '#FFE7C6',
  olive: '#6E7C4B',
  oliveShade: '#56623A',
  oliveDeep: '#414B2B',
  oliveLight: '#86955F',
  oliveLine: '#2E3520',
  blouse: '#F7F0E3',
  blouseShade: '#E4D8C2',
  pearl: '#FBF7F0',
  pearlShade: '#DCD3C6',
  gold: '#D4AE58',
  goldLight: '#F3DC98',
  goldDeep: '#A57E2E',
  leaf: '#5B7F3A',
  leafLight: '#86AC5B',
  leafDeep: '#3E5C26',
  camel: '#C99A61',
  camelShade: '#AA7D48',
  camelLight: '#DDB47F',
  camelLine: '#6B4A26',
  knit: '#F1E6D0',
  knitShade: '#DCCDB0',
  knitLine: '#8C7A5A',
  teeth: '#FFFDF8',
  wax: '#2F3A2C',
  waxLight: '#4A5A44',
  waxLine: '#141A12',
  cord: '#7A4E2E',
  claret: '#6E1F33',
  claretLight: '#A8435C',
  claretLine: '#36101A',
}

const LEG_K_VB = 1.18
const VIEWBOX: Record<CathFraming, string> = {
  face: '122 52 156 188',
  // Plan item 961: both start lower, since the head is drawn HEAD_SCALE about the collar (the crown at 80 and 84); the half
  // also closes in 0.85x (same 2:3), so her face keeps its size (the desk's Cath reads at 70 px+).
  // Plan item 979: the head down to 0.76 (crown at 108); both start at 78 and the bust closes in 0.94x, so her face loses
  // less size than the head did.
  bust: '87 78 226 271',
  half: '64 78 272 408',
  // Plan item 85: head to boots, standing on the ground (a contact shadow under her feet).
  // Plan item 292: longer legs (45%+ of her height, about 7.5 heads) standing with a weight shift.
  // Plan item 524: legs stretched by LEG_K; the top trimmed to 50, since the smaller head leaves only the flag above it.
  full: `20 50 360 ${Math.round(840 + (812 - 490) * (LEG_K_VB - 1))}`,
}

/** Plan item 85: what she wears below the jacket's hem (the waist-up framings never show it). Trousers and boots
 *  per outfit (the colours Hedgerow's 3D wardrobe uses), the gown's long skirt, the trench's knee-length skirt. */
const LOWER: Record<CathOutfit, { trousers: string; line: string; boots: string; skirt?: { fill: string; line: string; to: number } }> = {
  // Plan item 305: tailored cream trousers under the olive jacket (near-black legs read as a thin dark stalk at a
  // distance and pulled the eye away from her face).
  // Plan item 551: camel, a step darker than item 305's cream, so the trouser parts from her skin and the paper.
  field: { trousers: '#AE8A5C', line: '#5E4428', boots: '#5A3A28' },
  market: { trousers: '#E9CDBE', line: '#8A6A5A', boots: '#7A3A4A' },
  wax: { trousers: '#5B5446', line: '#2C2820', boots: '#2F6B3A' },
  pinny: { trousers: '#6E7C4B', line: '#2E3520', boots: '#6B4A2B' },
  gown: { trousers: '#5A1829', line: '#2A0A12', boots: '#2A1A1E', skirt: { fill: '#6E1F33', line: '#2A0A12', to: 798 } },
  trench: { trousers: '#2A2A30', line: '#0E0F12', boots: '#1C1D22' },
}

/** Plan item 305: her ground contact, a soft two-tone pool under her boots so she stands on whatever she's drawn
 *  over (map, header, stall) instead of floating. */
function groundShadow(cx: number, rx: number): string {
  return `<ellipse class="cath-ground" cx="${cx}" cy="878" rx="${rx + 34}" ry="14" fill="#120A0E" opacity="0.18"/><ellipse cx="${cx}" cy="878" rx="${rx}" ry="9" fill="#120A0E" opacity="0.4"/>`
}

/** Plan item 305: the shadow side (the viewer's left) of each trouser leg, a band where the leg, shifted right, is cut
 *  away, so pale cloth still reads as two round legs. */
function legShade(id: string, legs: readonly string[], fill: string): string {
  return legs
    .map(
      (d, i) =>
        `<mask id="${id}-leg${i}" maskUnits="userSpaceOnUse" x="80" y="480" width="240" height="420"><path fill="#fff" d="${d}"/><path fill="#000" transform="translate(9 0)" d="${d}"/></mask><path fill="${fill}" opacity="0.32" mask="url(#${id}-leg${i})" d="${d}"/>`,
    )
    .join('')
}

/**
 * Plan item 442: the standing boots made, not two flat blocks: a stacked heel under each, a sole edge a shade darker
 * than the leather along the foot, a turned cuff at the top of the shaft and a polish highlight on each toe.
 */
function bootFinish(leather: string, side: 'weight' | 'free'): string {
  // Plan item 808: a pointed toe and a separate block heel under each boot, the arch lifted off the ground between them.
  // Plan item 886: each boot's finish drawn with its own leg, which turns about its own hip.
  if (side === 'weight')
    return `<path fill="${C.ink}" opacity="0.85" d="M185 870 L196 870 L196 880 L185 880 Z"/>
<path fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round" opacity="0.7" d="M127 876 Q140 878 160 875"/>
<path fill="none" stroke="${C.ink}" stroke-width="1.3" opacity="0.55" d="M159 826 L192 826"/>
<path fill="none" stroke="${leather}" stroke-width="2" opacity="0.6" d="M159 823 L192 823"/>
<path fill="none" stroke="${C.ink}" stroke-width="1" opacity="0.35" d="M150 858 Q156 866 168 868"/>
<ellipse cx="136" cy="870" rx="7" ry="2.3" transform="rotate(-14 136 870)" fill="#ffffff" opacity="0.4"/>`
  return `<path fill="${C.ink}" opacity="0.85" d="M213 874 L225 874 L225 883 L213 883 Z"/>
<path fill="none" stroke="${C.ink}" stroke-width="2.6" stroke-linecap="round" opacity="0.7" d="M243 879 Q258 880 273 879"/>
<path fill="none" stroke="${C.ink}" stroke-width="1.3" opacity="0.55" d="M213 832 L246 832"/>
<path fill="none" stroke="${leather}" stroke-width="2" opacity="0.6" d="M213 829 L246 829"/>
<path fill="none" stroke="${C.ink}" stroke-width="1" opacity="0.35" d="M252 862 Q248 870 236 872"/>
<ellipse cx="266" cy="872" rx="7" ry="2.3" transform="rotate(14 266 872)" fill="#ffffff" opacity="0.4"/>`
}

/** Plan item 442: the walking pose's boots finished like the standing ones: heels and a polish highlight on each toe. */
function walkBootFinish(): string {
  return `<path fill="${C.ink}" opacity="0.85" d="M237 856 L249 859 L248 872 L239 870 Z M151 869 L165 869 L164 883 L153 883 Z"/>
<ellipse cx="275" cy="864" rx="6" ry="2.3" transform="rotate(28 275 864)" fill="#ffffff" opacity="0.38"/>
<ellipse cx="121" cy="870" rx="6.5" ry="2.4" transform="rotate(-10 121 870)" fill="#ffffff" opacity="0.38"/>`
}

/** Plan item 524: at full length her legs are drawn stretched by LEG_K below the hip line (490) down to the boot
 *  tops (812), and the boots and ground shadow move down by the same amount unstretched, so she stands about 7.5
 *  heads tall with the long field coat over the thigh (a smaller head alone made a pinhead on a short figure). */
export const LEG_K = LEG_K_VB
const LEG_DY = (812 - 490) * (LEG_K - 1)
/** Where her soles meet the ground at full length (the ground shadow's centre line). */
export const FULL_SOLES = 878 + LEG_DY
/** Plan item 886: her standing contrapposto at full length, in SVG degrees (positive turns clockwise). The hips tilt up
 *  on the weight leg's side (the viewer's left) and the shoulders down on it, about the waist at y `waist`; the weight
 *  leg slants in under her; the free leg bends, its thigh turned in (`freeThigh`) and its shin out (`freeShin`, both
 *  against the plumb), about the knee at FREE_KNEE. Not used by the walking pose, which has its own stride. */
export const STANCE = { hipTilt: 2, shoulderTilt: -2.5, weightLeg: -4.5, freeThigh: 3, freeShin: -3, waist: 470 } as const

/** Plan item 886: the free leg's knee (the viewer's right), at full length on screen. */
export const FREE_KNEE = [231, Math.round(490 + (688 - 490) * LEG_K_VB)] as const

const LEG_STRETCH = `matrix(1 0 0 ${LEG_K} 0 ${+(490 * (1 - LEG_K)).toFixed(2)})`
const LEG_SHIFT = `translate(0 ${+LEG_DY.toFixed(2)})`

function lowerBody(id: string, outfit: CathOutfit, pose: CathPoseId = 'clasped'): string {
  const o = LOWER[outfit]
  const leg = (d: string) => `<path fill="${o.trousers}" stroke="${o.line}" stroke-width="2" stroke-linejoin="round" d="${d}"/>`
  const boot = (d: string) => `<path fill="${o.boots}" stroke="${C.ink}" stroke-width="1.8" stroke-linejoin="round" d="${d}"/>`
  // Plan item 909 (critique: the gown's skirt a box wider than her bodice): an A-line skirt from under the bodice's hem
  // (its width there) flaring over the hips to a hem that sways (the back edge a shade behind), with satin folds
  // falling from the waist and a sheen down the lit side.
  const skirt = o.skirt
    ? ((to: number) => `<path fill="${o.skirt!.line}" opacity="0.55" d="M140 490 C126 560 108 660 98 ${to - 4} Q150 ${to + 4} 200 ${to - 2} Q250 ${to + 4} 302 ${to - 4} C292 660 274 560 260 490 Z"/>
<path fill="${o.skirt!.fill}" stroke="${o.skirt!.line}" stroke-width="2" stroke-linejoin="round" d="M134 490 C124 560 108 660 102 ${to - 6} Q101 ${to} 108 ${to + 1} Q154 ${to + 8} 200 ${to + 3} Q246 ${to + 8} 292 ${to + 1} Q299 ${to} 298 ${to - 6} C292 660 276 560 266 490 Z"/>
<path fill="#3A0E19" opacity="0.4" d="M134 490 C124 560 108 660 102 ${to - 6} Q101 ${to} 108 ${to + 1} Q130 ${to + 5} 150 ${to + 6} C148 660 146 560 152 490 Z"/>
${brush([168, 500], [160, 640], [150, to + 2], 0.3, 2.4, 0.3, o.skirt!.line, ' opacity="0.6"')}
${brush([200, 500], [198, 640], [196, to + 2], 0.3, 1.8, 0.3, o.skirt!.line, ' opacity="0.45"')}
${brush([234, 500], [244, 640], [252, to + 3], 0.3, 2.2, 0.3, o.skirt!.line, ' opacity="0.5"')}
${brush([254, 504], [270, 620], [280, to - 6], 0.3, 4, 0.3, C.claretLight, ' opacity="0.5"')}
${brush([214, 506], [222, 620], [226, to - 8], 0.3, 2.4, 0.3, '#C9667F', ' opacity="0.35"')}`)(o.skirt.to)
    : ''
  // Plan item 292: walking, mid-stride: the front leg reaches out to the viewer's left, the back one bends with its
  // heel lifted off the ground.
  if (pose === 'walk') {
    // Plan item 551: straight-leg trousers, wider than the leg under them, breaking over the boot.
    const front = 'M200 490 L252 490 C254 580 256 660 262 740 C266 780 268 800 270 826 Q254 832 236 828 C230 800 226 780 220 740 C212 660 204 580 200 490 Z'
    const back = 'M147 490 L200 490 C196 580 188 660 184 740 C180 780 175 810 172 834 Q153 838 134 834 C137 810 140 780 144 740 C146 660 147 580 147 490 Z'
    return `<g transform="${LEG_SHIFT}">${groundShadow(200, 96)}</g>
<g transform="${LEG_SHIFT}">${boot('M240 806 L266 802 L270 840 L284 858 Q288 871 276 870 L244 866 Q235 864 238 851 Z')}</g><g transform="${LEG_STRETCH}">${leg(front)}${legShade(id, [front], o.line)}</g>
<g transform="${LEG_SHIFT}">${boot('M137 812 L164 812 L165 862 Q165 878 151 878 L116 878 Q104 878 111 867 L137 850 Z')}
${walkBootFinish()}</g><g transform="${LEG_STRETCH}">${leg(back)}${legShade(id + 'b', [back], o.line)}</g>
<g transform="${LEG_STRETCH}">${skirt}</g>`
  }
  // Plan item 292: she stands with her weight on her right leg (the viewer's left), straight; the other knee bends
  // in and its foot steps a little forward, both in heeled ankle boots turned out. Legs taper, thigh to knee to ankle.
  // Plan item 442 (critique: 'stick legs'): each leg's calf swells below the knee and slims to the ankle, the outer
  // thigh rounds out from the hip.
  // Plan item 551 (critique: 'thin pale legs read as tights'): a straight-leg trouser, wider than the leg under it,
  // falling from the hip to a hem that breaks over the boot, a pressed crease down each leg's front.
  // Plan item 808 (critique: 'tube legs'): each trouser leg narrows from the hip to the knee and falls straight to a
  // hem that breaks over the boot; the legs part below the crotch, the relaxed leg's knee turns in with folds at the
  // bend, and each boot has a pointed toe and a block heel with the arch lifted between them.
  // Plan item 961 (critique: 'long tube legs'): a slim tailored trouser that narrows to the knee, eases over the calf
  // and narrows again to the hem, so no leg is one straight shape.
  const right = 'M143 490 L200 490 L200 512 C197 560 194 610 188 688 C192 730 192 790 192 826 Q183 833 174 830 Q163 834 155 828 C154 790 148 730 153 688 C147 610 143 560 143 490 Z'
  const left = 'M200 490 L257 490 C257 560 254 610 248 688 C252 730 250 790 248 832 Q239 839 230 836 Q219 840 210 834 C210 790 207 730 212 688 C208 610 205 560 200 512 Z'
  // Plan item 886 (critique: 'a mannequin, straight parallel legs'): a contrapposto. The weight leg (the viewer's left)
  // slants in from its raised hip so the foot stands under her head; the free leg relaxes, its knee bent in toward the
  // other and its foot out (STANCE). The free leg is drawn twice, thigh and shin, each clipped a little past the knee.
  const weight = `rotate(${STANCE.weightLeg} 172 490)`
  const [kx, ky] = FREE_KNEE
  const thigh = `rotate(${STANCE.freeThigh} 228 490)`
  const shin = `${thigh} rotate(${STANCE.freeShin - STANCE.freeThigh} ${kx} ${ky})`
  const freeLeg = (clips: string, art: string) =>
    `${clips}<g class="cath-leg-free"><g transform="${shin}"><g clip-path="url(#${id}-shin)">${art}</g></g><g transform="${thigh}"><g clip-path="url(#${id}-thigh)">${art.replace(/ id="[^"]*"/g, '')}</g></g></g>`
  return `<g transform="${LEG_SHIFT}">${groundShadow(203, 80)}</g>
<g class="cath-leg-weight" transform="${weight}"><g transform="${LEG_SHIFT}">${boot('M158 812 L192 812 C192 834 193 850 195 862 L196 880 L185 880 L184 870 Q172 869 160 875 L132 878 Q121 878 126 870 Q138 862 152 856 C156 842 158 828 158 812 Z')}
<path fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round" d="M165 830 L164 852"/>
${bootFinish(o.boots, 'weight')}</g>
<g transform="${LEG_STRETCH}">${leg(right)}${legShade(id, [right], o.line)}
<path class="cath-crease" fill="none" stroke="${o.line}" stroke-width="1.1" opacity="0.55" d="M171 506 C170 600 170 720 173 828"/>
<path fill="none" stroke="#ffffff" stroke-width="1" opacity="0.22" d="M174 510 C173 600 173 720 176 824"/>
<path class="cath-folds" fill="none" stroke="${o.line}" stroke-width="1.2" stroke-linecap="round" opacity="0.45" d="M153 688 Q160 692 166 690 M188 664 Q184 672 186 680"/>
<path fill="none" stroke="${o.line}" stroke-width="1.3" stroke-linecap="round" opacity="0.45" d="M154 812 Q164 819 175 815 M184 817 Q190 822 194 819"/></g></g>
${freeLeg(`<clipPath id="${id}-thigh" clipPathUnits="userSpaceOnUse"><rect x="-200" y="0" width="800" height="${ky + 3}"/></clipPath><clipPath id="${id}-shin" clipPathUnits="userSpaceOnUse"><rect x="-200" y="${ky - 3}" width="800" height="900"/></clipPath>`, `<g transform="${LEG_SHIFT}">${boot('M212 818 L246 818 C246 836 247 850 252 860 Q266 866 277 871 Q284 880 271 880 L242 880 Q232 876 225 874 L225 883 L213 883 L212 862 C211 848 212 834 212 818 Z')}
<path fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" stroke-linecap="round" d="M219 836 L219 858"/>
${bootFinish(o.boots, 'free')}</g>
<g transform="${LEG_STRETCH}">${leg(left)}${legShade(id + 'f', [left], o.line)}
<path class="cath-crease" fill="none" stroke="${o.line}" stroke-width="1.1" opacity="0.55" d="M229 508 C231 600 230 720 229 834"/>
<path fill="none" stroke="#ffffff" stroke-width="1" opacity="0.22" d="M232 512 C234 600 233 720 232 830"/>
<path class="cath-folds" fill="none" stroke="${o.line}" stroke-width="1.2" stroke-linecap="round" opacity="0.45" d="M212 676 Q222 684 232 682 M213 694 Q221 699 229 698"/>
<path fill="none" stroke="${o.line}" stroke-width="1.3" stroke-linecap="round" opacity="0.45" d="M209 818 Q219 825 230 821 M238 823 Q244 828 249 825"/></g>`)}
<g transform="${LEG_STRETCH}">${skirt}</g>`
}

let uid = 0

/** Plan item 442: the full-length figure's head scale (about the collar at 200, 262). Plan item 961: 0.72 -> 0.67, so
 *  she stands 7.2 heads tall (a head 13.9% of her height) with the waist and limbs drawn to carry it. */
export const FULL_HEAD = 0.67
/** Plan item 961: the head's scale about the collar per framing. The bust and half keep a larger face than the full
 *  figure's (they are read at 40-120 px), but no longer the chibi's 1:1 head on the shoulders. */
/** Plan item 979: 0.9/0.88 -> 0.76, so the bust's and half's shoulders (the jacket, 182 units) are 2.2x her face's
 *  width (108 units), the full figure's ratio (2.26x), not 1.87x. */
export const HEAD_SCALE: Record<CathFraming, number> = { face: 1, bust: 0.76, half: 0.76, full: FULL_HEAD }
/** Plan item 524: the full figure's coat and arms, narrowed about x 200. */
export const FULL_SLIM = 0.9


/** The x extent of an SVG path's absolute coordinates (every coordinate pair in it). */
function xExtent(d: string): [number, number] {
  const xs = [...d.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map((m) => +m[1]!)
  return [Math.min(...xs), Math.max(...xs)]
}

/** Plan item 909: the full figure's proportions in viewBox units, from the drawing's own constants: the head (hair crown
 *  to chin) and the figure (crown to soles), the face's and the shoulders' widths, the pointing hand (wrist to the
 *  fingertip), a pearl stud's diameter and the leaf pendant's width. */
export function fullProportions() {
  const crown = 262 - (262 - 60) * FULL_HEAD
  const chin = 262 - (262 - 228) * FULL_HEAD
  const [f0, f1] = xExtent(FACE)
  const [j0, j1] = xExtent(JACKET)
  return {
    head: chin - crown,
    figure: FULL_SOLES - crown,
    headWidth: (f1 - f0) * FULL_HEAD,
    shoulders: (j1 - j0) * FULL_SLIM,
    pointHand: (12 + 31) * FULL_HAND,
    pearl: 4.6 * 1.3 * 2 * FULL_HEAD,
    pendant: 10 * 1.3 * FULL_SLIM,
  }
}

export function cathSvg(options: CathOptions = {}): string {
  watchCathLines()
  const expression = options.expression ?? 'smirk'
  const outfit = options.outfit ?? 'field'
  const framing = options.framing ?? 'bust'
  const pose = options.pose ?? 'clasped'
  const id = `cath${++uid}`
  const a11y = options.title
    ? `role="img" aria-label="${escapeAttr(options.title)}"`
    : 'aria-hidden="true" focusable="false"'
  const cls = `cath cath-${expression} cath-${outfit} cath-pose-${pose}${options.small ? ' cath-small' : ''}${options.animate ? ' cath-animate' : ''}${options.className ? ` ${options.className}` : ''}`
  const size = `${options.width ? ` width="${options.width}"` : ''}${options.height ? ` height="${options.height}"` : ''}`
  // Plan items 442 and 524: at full length her head (and the hair round it) is drawn at FULL_HEAD about the collar, so
  // with the longer legs she stands about 7.5 heads tall (it was 1:4.9, a chibi's, then six heads); the bust and half framings keep the big,
  // readable face. An outer group, so the head's own CSS tilt and the hair's sway still apply.
  // Plan item 961: the bust and half framings draw her head a step smaller too (HEAD_SCALE), so the title's and the
  // setup's Cath share the full figure's proportions (a head that big on those shoulders read as another artist's chibi).
  const headK = HEAD_SCALE[framing]
  const headOpen = headK !== 1 ? `<g transform="translate(200 262) scale(${headK}) translate(-200 -262)">` : ''
  const headClose = headK !== 1 ? '</g>' : ''
  // Plan item 524: with the smaller head the bust's shoulders read as a linebacker's, so at full length the coat and
  // arms are drawn FULL_SLIM as wide about her centre line.
  const slimOpen = framing === 'full' ? `<g transform="matrix(${FULL_SLIM} 0 0 1 ${+(200 * (1 - FULL_SLIM)).toFixed(2)} 0)">` : ''
  const slimClose = framing === 'full' ? '</g>' : ''
  tailoredSleeves = framing === 'full' || framing === 'half'
  fullFigure = framing === 'full'
  // Plan item 886: standing at full length she holds a contrapposto: her shoulders, head and arms turn STANCE.shoulderTilt
  // about the waist, the coat below it STANCE.hipTilt the other way (the coat is cut in two at the waist, each half
  // clipped a few units past it so no gap opens at its sides).
  const stance = framing === 'full' && pose !== 'walk'
  const W = STANCE.waist
  const stanceOpen = stance ? `<g class="cath-shoulders" transform="rotate(${STANCE.shoulderTilt} 200 ${W})">` : ''
  const stanceClose = stance ? '</g>' : ''
  const body = `${slimOpen}<g class="cath-body">${framing === 'full' && outfit in LONG_OUTFITS ? LONG_OUTFITS[outfit as keyof typeof LONG_OUTFITS](id) : OUTFITS[outfit](id)}${poseLayer(pose, outfit, 'back', options.pointAt, options.wand)}</g>${slimClose}`
  // (both halves inside one 'cath-body' group, so her breathing moves the coat as one)
  const half = body.replace('<g class="cath-body">', '<g class="cath-coat">')
  const bodyLayer = stance
    ? `<g class="cath-body"><clipPath id="${id}-hips" clipPathUnits="userSpaceOnUse"><rect x="-200" y="${W - 4}" width="800" height="900"/></clipPath><clipPath id="${id}-chest" clipPathUnits="userSpaceOnUse"><rect x="-200" y="-200" width="800" height="${W + 204}"/></clipPath>
<g class="cath-hips" transform="rotate(${STANCE.hipTilt} 200 ${W})"><g clip-path="url(#${id}-hips)">${half}</g></g>
<g transform="rotate(${STANCE.shoulderTilt} 200 ${W})"><g clip-path="url(#${id}-chest)">${half.replace(/ id="[^"]*"/g, '')}</g></g></g>`
    : body

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX[framing]}"${size} class="${cls}" data-pose="${pose}" data-framing="${framing}"${framing === 'full' ? ` data-cath-legwear="${LOWER[outfit].skirt ? 'skirt' : 'trousers'}"` : ''} ${a11y}>
${defs(id)}
${framing === 'full' ? `<g class="cath-figure"><g class="cath-lower">${lowerBody(id, outfit, pose)}</g>` : ''}
${stanceOpen}${headOpen}<g class="cath-hair-back">${hairBack(id)}</g>${headClose}${stanceClose}
${bodyLayer}
${stanceOpen}${headOpen}<g class="cath-head">
${neck(id)}
${NECKWEAR[outfit](id)}
${face(id)}
${features(id, expression, options.small)}
${hairFront(id)}
${accessories(id, outfit)}
${options.pin ? `<g class="cath-pin" transform="translate(164 74) scale(1.5)">${pinSvg(options.pin)}</g>` : ''}
</g>${headClose}
${slimOpen}<g class="cath-arms">${poseLayer(pose, outfit, 'front')}</g>${slimClose}${stanceClose}${framing === 'full' ? '</g>' : ''}
</svg>`
}

function escapeAttr(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
}

// ---- drawing helpers ----------------------------------------------------------------------------------------

type Pt = readonly [number, number]
const n1 = (v: number) => String(Math.round(v * 10) / 10)

/** A tapered brush stroke along a quadratic curve, as a filled shape: width w0 at the start, wm in the
 *  middle and w1 at the end. This is what gives the line work its hand-inked weight. */
function brush(p0: Pt, c: Pt, p1: Pt, w0: number, wm: number, w1: number, fill: string, extra = ''): string {
  const steps = 10
  const left: string[] = []
  const right: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const u = 1 - t
    const x = u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0]
    const y = u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]
    let dx = 2 * u * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0])
    let dy = 2 * u * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1])
    const len = Math.hypot(dx, dy) || 1
    dx /= len
    dy /= len
    const w = Math.max(0.05, w0 * (1 - t) * (1 - 2 * t) + wm * 4 * t * (1 - t) + w1 * t * (2 * t - 1)) / 2
    left.push(`${n1(x - dy * w)} ${n1(y + dx * w)}`)
    right.push(`${n1(x + dy * w)} ${n1(y - dx * w)}`)
  }
  return `<path fill="${fill}"${extra} d="M${left.join(' L')} L${right.reverse().join(' L')} Z"/>`
}

/** A hair strand: a brush stroke that is thin at both ends. */
const strand = (p0: Pt, c: Pt, p1: Pt, w: number, fill: string, opacity: number) =>
  brush(p0, c, p1, 0.2, w, 0.1, fill, ` opacity="${opacity}"`)

/** The band of a shape left over when the shape, shifted by (dx, dy), is cut away: a cel-shaded shadow on
 *  the side the shift moves away from, or a rim light when the shift is a couple of pixels. */
function band(maskId: string, d: string, dx: number, dy: number, fill: string, opacity: number): string {
  return `<mask id="${maskId}" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="520"><path fill="#fff" d="${d}"/><path fill="#000" transform="translate(${dx} ${dy})" d="${d}"/></mask>
<path fill="${fill}" opacity="${opacity}" mask="url(#${maskId})" d="${d}"/>`
}

const mirror = (f: 1 | -1) => (v: number) => n1(200 + (v - 200) * f)

// ---- defs ----------------------------------------------------------------------------------------------------

function defs(id: string): string {
  return `<defs>
<linearGradient id="${id}-hair" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="440">
  <stop offset="0" stop-color="${HAIR}"/><stop offset="0.45" stop-color="#33251F"/><stop offset="1" stop-color="${C.hairDeep}"/>
</linearGradient>
<linearGradient id="${id}-hairback" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="320">
  <stop offset="0" stop-color="#261B17"/><stop offset="1" stop-color="#120B09"/>
</linearGradient>
<radialGradient id="${id}-shine" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.hairShine}" stop-opacity="0.7"/><stop offset="1" stop-color="${C.hairShine}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="${id}-face" cx="0.62" cy="0.36" r="0.72">
  <stop offset="0" stop-color="#FCE8DB"/><stop offset="0.5" stop-color="${SKIN}"/><stop offset="1" stop-color="#F1CDB9"/>
</radialGradient>
<linearGradient id="${id}-side" gradientUnits="userSpaceOnUse" x1="144" y1="0" x2="256" y2="0">
  <stop offset="0" stop-color="${C.skinDeep}" stop-opacity="0.75"/><stop offset="0.2" stop-color="${C.skinShade}" stop-opacity="0.5"/><stop offset="0.36" stop-color="${C.skinShade}" stop-opacity="0"/><stop offset="0.9" stop-color="${C.skinShade}" stop-opacity="0"/><stop offset="1" stop-color="${C.skinShade}" stop-opacity="0.5"/>
</linearGradient>
<linearGradient id="${id}-jaw" gradientUnits="userSpaceOnUse" x1="0" y1="186" x2="0" y2="228">
  <stop offset="0" stop-color="${C.skinShade}" stop-opacity="0"/><stop offset="1" stop-color="${C.skinShade}" stop-opacity="0.65"/>
</linearGradient>
<linearGradient id="${id}-neck" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.skinShade}"/><stop offset="0.45" stop-color="${SKIN}"/><stop offset="1" stop-color="#FBE6D9"/>
</linearGradient>
<radialGradient id="${id}-blush" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="${C.blush}" stop-opacity="0.75"/><stop offset="1" stop-color="${C.blush}" stop-opacity="0"/>
</radialGradient>
<radialGradient id="${id}-lid" cx="0.5" cy="0.62" r="0.5">
  <stop offset="0" stop-color="#C98A7C" stop-opacity="0.55"/><stop offset="1" stop-color="#C98A7C" stop-opacity="0"/>
</radialGradient>
<radialGradient id="${id}-iris" cx="0.5" cy="0.68" r="0.6">
  <stop offset="0" stop-color="#C08A58"/><stop offset="0.4" stop-color="#83532F"/><stop offset="0.78" stop-color="#4E2E1D"/><stop offset="1" stop-color="#2A1810"/>
</radialGradient>
<linearGradient id="${id}-white" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#E9D3CC"/><stop offset="0.5" stop-color="${C.eyeWhite}"/><stop offset="1" stop-color="#F6ECE8"/>
</linearGradient>
<linearGradient id="${id}-lip" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${C.lipDeep}"/><stop offset="0.5" stop-color="${C.lip}"/><stop offset="1" stop-color="#DB7486"/>
</linearGradient>
<linearGradient id="${id}-olive" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.oliveShade}"/><stop offset="0.5" stop-color="${C.olive}"/><stop offset="1" stop-color="${C.oliveLight}"/>
</linearGradient>
<linearGradient id="${id}-lapel" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.olive}"/><stop offset="1" stop-color="${C.oliveLight}"/>
</linearGradient>
<linearGradient id="${id}-camel" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.camelShade}"/><stop offset="0.5" stop-color="${C.camel}"/><stop offset="1" stop-color="${C.camelLight}"/>
</linearGradient>
<linearGradient id="${id}-blouse" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="${C.blouseShade}"/><stop offset="0.55" stop-color="${C.blouse}"/><stop offset="0.75" stop-color="#FFFDF8"/><stop offset="1" stop-color="${C.blouse}"/>
</linearGradient>
<linearGradient id="${id}-wax" x1="0" y1="0" x2="1" y2="0.6">
  <stop offset="0" stop-color="#232C21"/><stop offset="0.55" stop-color="${C.wax}"/><stop offset="0.8" stop-color="#3F4D3A"/><stop offset="1" stop-color="${C.wax}"/>
</linearGradient>
<linearGradient id="${id}-claret" x1="0" y1="0" x2="1" y2="0.4">
  <stop offset="0" stop-color="#4E1424"/><stop offset="0.5" stop-color="${C.claret}"/><stop offset="0.78" stop-color="#94324D"/><stop offset="1" stop-color="${C.claret}"/>
</linearGradient>
<linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.goldLight}"/><stop offset="0.5" stop-color="${C.gold}"/><stop offset="1" stop-color="${C.goldDeep}"/>
</linearGradient>
<linearGradient id="${id}-leaf" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="${C.leafLight}"/><stop offset="0.6" stop-color="${C.leaf}"/><stop offset="1" stop-color="${C.leafDeep}"/>
</linearGradient>
<radialGradient id="${id}-pearl" cx="0.35" cy="0.3" r="0.7">
  <stop offset="0" stop-color="${C.white}"/><stop offset="0.6" stop-color="${C.pearl}"/><stop offset="1" stop-color="${C.pearlShade}"/>
</radialGradient>
<pattern id="${id}-twill" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(38)">
  <path d="M0 0 V5" stroke="#1E2412" stroke-width="1.1" opacity="0.22"/>
</pattern>
<pattern id="${id}-gab" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(-40)">
  <path d="M0 0 V4" stroke="#6B4A26" stroke-width="0.9" opacity="0.2"/>
</pattern>
<pattern id="${id}-rib" patternUnits="userSpaceOnUse" width="6" height="7">
  <path d="M0 0 L3 3.5 L6 0 M0 3.5 L3 7 L6 3.5" fill="none" stroke="${C.knitLine}" stroke-width="0.9" opacity="0.45"/>
</pattern>
<pattern id="${id}-cord" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(-30)">
  <path d="M0 0 V3" stroke="#3E2412" stroke-width="1.2" opacity="0.4"/>
</pattern>
<pattern id="${id}-quilt" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(45)">
  <path d="M0 0 H12 M0 0 V12" stroke="#22323E" stroke-width="1.4" opacity="0.6"/>
</pattern>
<pattern id="${id}-stripe" patternUnits="userSpaceOnUse" width="10" height="10">
  <path d="M2.5 0 V10" stroke="#8FA9D2" stroke-width="2.6" opacity="0.85"/>
</pattern>
<clipPath id="${id}-faceclip"><path d="${FACE}"/></clipPath>
<clipPath id="${id}-hf"><path d="${lockD(1)}"/><path d="${lockD(-1)}"/><path d="${CROWN}"/></clipPath>
<clipPath id="${id}-below"><rect x="0" y="108" width="400" height="420"/></clipPath>
<clipPath id="${id}-hb"><path d="${HAIR_BACK}"/></clipPath>
</defs>`
}

// ---- hair ------------------------------------------------------------------------------------------------

// Plan item 442 (critique: a ruler-straight outer silhouette and a flat helmet): a little lift at the crown, and the
// sides fall in soft S-waves to the shoulders.
const HAIR_BACK = `M200 57
C152 55 125 88 123 144
C121 178 112 204 118 232
C124 258 112 284 128 314
L272 314
C288 284 276 258 282 232
C288 204 279 178 277 144
C275 88 248 55 200 57 Z`

const CROWN = 'M200 60 C174 60 156 70 148 86 C164 76 184 72 200 72 C216 72 236 76 252 86 C244 70 226 60 200 60 Z'

/** One of the two long front locks (f = 1: the viewer's left). The inner edge sweeps off the forehead as a
 *  curtain bang, then hugs the outside of the cheek, so the face stays clear. */
function lockD(f: 1 | -1): string {
  const x = mirror(f)
  return `M${x(200)} 66
C${x(182)} 64 ${x(160)} 72 ${x(148)} 90
C${x(136)} 108 ${x(133)} 132 ${x(134)} 156
C${x(135)} 180 ${x(131)} 200 ${x(129)} 222
C${x(121)} 252 ${x(153)} 266 ${x(146)} 296
C${x(139)} 324 ${x(163)} 340 ${x(154)} 368
C${x(145)} 392 ${x(165)} 408 ${x(156)} 430
C${x(172)} 420 ${x(181)} 402 ${x(172)} 382
C${x(163)} 360 ${x(183)} 340 ${x(170)} 314
C${x(157)} 290 ${x(171)} 270 ${x(157)} 244
C${x(151)} 226 ${x(150)} 198 ${x(150)} 174
C${x(149)} 150 ${x(154)} 128 ${x(165)} 114
C${x(180)} 106 ${x(193)} 94 ${x(200)} 78 Z`
}

function hairBack(id: string): string {
  // The mass behind her: it hugs the head, then falls behind the shoulders. A deeper tone than the front
  // locks so it reads as further back, an occlusion shadow behind the neck, a few strands and a rim light.
  const side = (f: 1 | -1) => {
    const x = (v: number) => 200 + (v - 200) * f
    const o = f === -1 ? 0.55 : 0.35
    return strand([x(140), 110], [x(128), 170], [x(134), 240], 2.4, C.hairShine, o * 0.7) +
      strand([x(132), 200], [x(126), 250], [x(134), 300], 2, C.hairMid, o) +
      brush([x(124), 236], [x(119), 252], [x(121), 270], 0.2, 1, 0.1, HAIR, ' opacity="0.7"')
  }
  return `<path fill="url(#${id}-hairback)" stroke="${C.hairLine}" stroke-width="2" stroke-linejoin="round" d="${HAIR_BACK}"/>
<g clip-path="url(#${id}-hb)">
<path fill="${C.hairDeep}" opacity="0.85" d="M158 214 C176 236 224 236 242 214 L250 320 L150 320 Z"/>
${band(`${id}-hbrim`, HAIR_BACK, -2, 0, C.hairGlint, 0.3)}
</g>
${side(1)}
${side(-1)}`
}

function hairFront(id: string): string {
  // Centre-parted curtain bangs and two long waved locks over the shoulders. Three tones (base, an
  // occluded inner edge, light strands), a broken shine band on the crown that follows the head's curve,
  // a rim light on the lit side and a few flyaways at the silhouette. Every detail is clipped to the hair.
  const L = lockD(1)
  const R = lockD(-1)
  const strands = (f: 1 | -1) => {
    const x = (v: number) => 200 + (v - 200) * f
    const lit = f === -1 ? 1 : 0.6
    return [
      strand([x(152), 96], [x(139), 128], [x(141), 168], 2.2, C.hairShine, 0.7 * lit),
      strand([x(146), 182], [x(138), 212], [x(142), 240], 2, C.hairShine, 0.55 * lit),
      // Plan item 442 (critique): soft S-waves below the shoulder: a crescent of light across each wave's bulge,
      // turning the way the lock turns, so the waves read as waves and not a wavy outline on a flat lock.
      strand([x(142), 254], [x(154), 268], [x(158), 296], 3.2, C.hairShine, 0.8 * lit),
      strand([x(161), 292], [x(156), 312], [x(161), 332], 1.8, C.hairDeep, 0.7),
      strand([x(151), 326], [x(164), 340], [x(166), 366], 3, C.hairShine, 0.75 * lit),
      strand([x(167), 364], [x(161), 380], [x(165), 398], 1.6, C.hairDeep, 0.6),
      strand([x(153), 396], [x(161), 406], [x(162), 424], 2.2, C.hairShine, 0.65 * lit),
      strand([x(156), 108], [x(146), 150], [x(144), 200], 1.4, C.hairDeep, 0.8),
      strand([x(136), 226], [x(148), 262], [x(150), 292], 1.6, C.hairDeep, 0.8),
      strand([x(150), 310], [x(160), 330], [x(156), 354], 1.4, C.hairDeep, 0.7),
      strand([x(176), 84], [x(160), 96], [x(152), 118], 1.6, C.hairShine, 0.5 * lit),
    ].join('')
  }
  // Plan item 442 (critique: 'a smear by the parting'): the bible's shine band as one crisp arc round the crown, broken
  // at the part, brightest on the lit side, over a softer sheen just under it.
  const shine = [
    // the band itself: one broad, soft lighter brown across the crown, under the crisp glints
    brush([148, 112], [200, 62], [253, 112], 0.4, 14, 0.4, C.hairShine, ' opacity="0.75"'),
    strand([160, 112], [168, 100], [180, 94], 2.2, C.hairShine, 0.45),
    strand([152, 106], [166, 86], [195, 84], 5, C.hairGlint, 0.85),
    strand([205, 84], [236, 86], [249, 108], 5.6, C.hairGlint, 0.95),
    strand([212, 92], [232, 96], [242, 112], 2.2, C.hairShine, 0.55),
    strand([214, 85], [228, 86], [238, 94], 1.1, C.white, 0.35),
  ].join('')
  const flyaways = [
    brush([190, 62], [180, 57], [170, 61], 0.2, 0.9, 0.1, HAIR, ' opacity="0.8"'),
    brush([212, 62], [224, 57], [234, 63], 0.2, 0.9, 0.1, HAIR, ' opacity="0.8"'),
  ].join('')
  return `<g class="cath-hair-front">
${flyaways}
<path fill="url(#${id}-hair)" stroke="${C.hairLine}" stroke-width="2" stroke-linejoin="round" d="${L}"/>
<path fill="url(#${id}-hair)" stroke="${C.hairLine}" stroke-width="2" stroke-linejoin="round" d="${R}"/>
<path fill="url(#${id}-hair)" d="${CROWN}"/>
<g clip-path="url(#${id}-hf)">
<g clip-path="url(#${id}-below)">
${band(`${id}-occL`, L, -7, 0, C.hairDeep, 0.85)}
${band(`${id}-occR`, R, 7, 0, C.hairDeep, 0.85)}
${band(`${id}-litR`, R, -9, 0, C.hairMid, 0.4)}
</g>
<ellipse cx="208" cy="88" rx="44" ry="11" fill="url(#${id}-shine)"/>
${shine}
${strands(1)}
${strands(-1)}
${band(`${id}-rimR`, R, -2, 0, C.hairGlint, 0.4)}
</g>
${brush([200, 62], [200, 72], [200, 84], 1.8, 1.4, 0.3, C.hairDeep)}
</g>`
}

// ---- face ------------------------------------------------------------------------------------------------

const FACE = `M200 228
C189 228 176 220 165 204
C153 187 146 166 146 138
C146 102 168 72 200 72
C232 72 254 102 254 138
C254 166 247 187 235 204
C224 220 211 228 200 228 Z`

// Plan item 442 (critique): tapered, slim under the jaw and flaring into the shoulders (a straight column read stiff).
const NECK = 'M190 206 C191.5 226 191 240 177 258 L223 258 C209 240 208.5 226 210 206 Z'

function neck(id: string): string {
  return `<path fill="url(#${id}-neck)" d="${NECK}"/>
<path fill="none" stroke="${C.skinLine}" stroke-width="1.8" stroke-linecap="round" d="M190 206 C191.5 226 191 240 177 258 M210 206 C208.5 226 209 240 223 258"/>
<path fill="${C.skinShade}" d="M190 212 C195 227 205 228 210 212 L209.5 236 C204 243 196 243 191 234 Z"/>
<path fill="${C.skinDeep}" opacity="0.55" d="M190.5 216 C195 227 205 228 209.5 216 L209.5 222 C204 230 196 230 190.5 224 Z"/>
${brush([209.5, 234], [210.5, 246], [219, 256], 0.2, 1.6, 0.2, C.rim, ' opacity="0.8"')}`
}

function face(id: string): string {
  // Base, then cel shadows clipped to the face: the shadow side and jaw, a soft shade under the lit
  // cheekbone, the bangs' cast shadow on the forehead, then highlights and the outline on top.
  return `<path fill="url(#${id}-face)" d="${FACE}"/>
<g clip-path="url(#${id}-faceclip)">
<rect x="140" y="60" width="120" height="180" fill="url(#${id}-side)"/>
<rect x="140" y="60" width="120" height="180" fill="url(#${id}-jaw)"/>
<path fill="${C.skinShade}" opacity="0.85" transform="translate(5 6)" d="${lockD(1)}"/>
<path fill="${C.skinShade}" opacity="0.7" transform="translate(-3 5)" d="${lockD(-1)}"/>
<ellipse cx="214" cy="100" rx="13" ry="6" fill="${C.skinLight}" opacity="0.6"/>
<ellipse cx="236" cy="166" rx="8" ry="4.5" fill="${C.skinLight}" opacity="0.35" transform="rotate(-20 236 166)"/>
</g>
<path fill="none" stroke="${C.skinLine}" stroke-width="1.8" stroke-linejoin="round" d="${FACE}"/>`
}

type EyeVariant = 'open' | 'closed-happy' | 'closed-wink' | 'narrow'

function eye(id: string, cx: number, flip: 1 | -1, variant: EyeVariant, small = false): string {
  // flip = -1 for her right eye (viewer's left) so the liner wing and lashes point outwards. Plan item 442 (critique):
  // one solid tapered wing past the outer corner, the bible's 'neat winged liner', and a single outer lash (three lash
  // ticks read as grey fur at title size); the lid crease fainter.
  const x = (dx: number) => cx + dx * flip
  const p = (dx: number, y: number): Pt => [x(dx), y]
  const y0 = 153
  if (variant === 'closed-happy' || variant === 'closed-wink') {
    const lift = variant === 'closed-happy' ? -7 : -5
    return `<ellipse cx="${x(0)}" cy="${y0 - 4}" rx="17" ry="7" fill="url(#${id}-lid)"/>
${brush(p(-13, y0), p(0, y0 + lift), p(13.5, y0), 1, small ? 5.6 : 3.8, small ? 3.6 : 2.4, C.liner)}
${brush(p(12.5, y0 - 0.5), p(16, y0 - 2.5), p(19, y0 - 5.5), 2.2, 1.4, 0.2, C.liner)}
${brush(p(8, y0 - 3), p(9.5, y0 - 6), p(12, y0 - 8.5), 1.6, 1, 0.2, C.liner)}
${brush(p(-9, y0 + 3), p(0, y0 + 6), p(9, y0 + 3), 0.2, 1, 0.2, C.skinDeep, ' opacity="0.8"')}`
  }
  const top = variant === 'narrow' ? y0 - 4 : y0 - 11
  const white = `M${n1(x(-13.5))} ${y0} Q${n1(x(-1))} ${top} ${n1(x(14))} ${y0 - 1} Q${n1(x(1))} ${y0 + 10} ${n1(x(-13.5))} ${y0} Z`
  const clip = `${id}-eye${flip === 1 ? 'r' : 'l'}`
  // Plan item 442 (critique): drawn 1.12x about the eye's centre (about 25% more area): at a phone's 60 px face the
  // eye was a grey smudge of liner and lid shade.
  return `<g class="cath-eye" transform="translate(${n1(x(1))} ${y0}) scale(1.12) translate(${n1(-x(1))} ${-y0})">
<ellipse cx="${x(1)}" cy="${y0 - 5}" rx="18" ry="${variant === 'narrow' ? 6 : 9}" fill="url(#${id}-lid)"/>
${brush(p(-11, top - 1), p(0, top - 7), p(13, y0 - 9), 0.2, 1.1, 0.2, C.skinLine, ' opacity="0.35"')}
<clipPath id="${clip}"><path d="${white}"/></clipPath>
<path fill="url(#${id}-white)" d="${white}"/>
<g clip-path="url(#${clip})">
<circle cx="${x(1)}" cy="${y0 + 0.5}" r="8.6" fill="url(#${id}-iris)"/>
<circle cx="${x(1)}" cy="${y0 + 0.5}" r="8.6" fill="none" stroke="#24140D" stroke-width="1" opacity="0.8"/>
<circle cx="${x(1)}" cy="${y0 + 0.5}" r="4" fill="${C.liner}"/>
<ellipse cx="${x(1)}" cy="${top + 1}" rx="15" ry="6" fill="#3A2018" opacity="0.4"/>
<circle cx="${x(-2.4)}" cy="${y0 - 3.2}" r="${small ? 4.2 : 2.9}" fill="${C.white}"/>
<circle cx="${x(4.4)}" cy="${y0 + 3.8}" r="${small ? 2.4 : 1.7}" fill="${C.white}" opacity="0.95"/>
</g>
${small ? brush(p(-15, y0 - 0.4), p(-1, top - 3.6), p(15, y0 - 1.8), 2, 5.2, 5.4, C.liner) : brush(p(-14.5, y0 - 0.2), p(-1, top - 3), p(14.5, y0 - 1.5), 1.2, 3.4, 3.8, C.liner)}
${small ? brush(p(12.5, y0 - 1.6), p(18.5, y0 - 4.8), p(25, y0 - 9.6), 5.4, 3.2, 0.3, C.liner) : brush(p(12.5, y0 - 1.6), p(17.5, y0 - 4.2), p(23, y0 - 8.6), 3.8, 2.2, 0.2, C.liner)}
${brush(p(11, y0 - 6.5), p(13, y0 - 9.2), p(15.5, y0 - 11.2), 1.6, 1, 0.2, C.liner)}
${brush(p(6, y0 + 7), p(11, y0 + 5.6), p(14, y0 + 1.6), 0.2, 0.9, 0.3, C.liner, ' opacity="0.45"')}
<path class="cath-lids" opacity="0" fill="${C.skinShade}" stroke="${C.liner}" stroke-width="2.4" d="M${n1(x(-15))} ${y0} Q${n1(x(-1))} ${top - 3} ${n1(x(15))} ${y0 - 1} Q${n1(x(1))} ${y0 + 10.5} ${n1(x(-15))} ${y0} Z"/>
</g>`
}

function brows(expression: CathExpression, small = false): string {
  // Viewer's left then right. Her viewer-right brow sits a touch higher by default (she's sharp, not just
  // sweet). Determined and worried push their control points well away from smirk's baseline, so the two
  // stay readable at companion/portrait scale (a gate-8 finding). Each brow is a filled brush stroke: full
  // at the inner head, tapering to a fine tail.
  const shapes: Record<CathExpression, [Pt, Pt, Pt, Pt, Pt, Pt]> = {
    // Plan item 442 (critique: the raised brow didn't read at title size): her viewer-right brow arches 4 units higher,
    // then 6 more (a second critique still read it as plain asymmetry), and both brows a touch slimmer.
    smirk: [[159, 131], [172, 124], [186, 129], [214, 123], [228, 107], [243, 118]],
    wink: [[159, 133], [172, 127], [186, 131], [214, 125], [228, 116], [242, 122]],
    delighted: [[159, 128], [172, 120], [186, 125], [214, 125], [228, 120], [241, 128]],
    determined: [[159, 124], [173, 130], [187, 140], [213, 140], [227, 130], [241, 124]],
    worried: [[160, 138], [172, 130], [186, 120], [214, 120], [228, 130], [240, 138]],
  }
  const [a, b, c] = shapes[expression]
  let [, , , d, e, f] = shapes[expression]
  // Plan item 761: at 60 px and under the right brow's lift is halved toward the left one's mirror, so the arch reads
  // as a raised brow, not as a frown on one side.
  if (small) {
    const half = (q: Pt, m: Pt): Pt => [q[0], (q[1] + m[1]) / 2]
    ;[d, e, f] = [half(d, c), half(e, b), half(f, a)]
  }
  return `${brush(a, b, c, 0.8, 3, 3.2, C.brow, ' opacity="0.95"')}
${brush(d, e, f, 3.2, 3, 0.8, C.brow, ' opacity="0.95"')}
${brush([c[0] - 9, c[1] - 1], [c[0] - 4, c[1] - 2], [c[0], c[1]], 0.4, 1.4, 0.4, '#6A4A3C', ' opacity="0.5"')}`
}

function mouth(id: string, expression: CathExpression, small = false): string {
  const lips = `fill="url(#${id}-lip)" stroke="${C.lipLine}" stroke-width="1.1" stroke-linejoin="round"`
  const philtrum = `<path fill="${C.skinShade}" opacity="0.6" d="M197 186 Q200 189 203 186 L202 191 Q200 192 198 191 Z"/>`
  switch (expression) {
    case 'delighted':
      return `${philtrum}<path fill="#7A2A3A" stroke="${C.lipLine}" stroke-width="1.2" stroke-linejoin="round" d="M184 192 Q200 196 216 192 Q212 210 200 210 Q188 210 184 192 Z"/>
<path fill="${C.teeth}" d="M187 193.5 Q200 197 213 193.5 Q212 199 200 199.5 Q188 199 187 193.5 Z"/>
<path fill="#E07A8C" d="M192 205.5 Q200 202 208 205.5 Q205 209.5 200 209.8 Q195 209.5 192 205.5 Z"/>
<path fill="${C.lip}" d="M190 204.5 Q200 211.5 210 204.5 Q206 210 200 210.2 Q194 210 190 204.5 Z"/>
<ellipse cx="203" cy="208" rx="3" ry="0.9" fill="${C.lipShine}" opacity="0.8"/>
${brush([181, 190], [182, 193], [184, 195], 0.2, 1.1, 0.2, C.skinDeep)}${brush([219, 190], [218, 193], [216, 195], 0.2, 1.1, 0.2, C.skinDeep)}`
    case 'worried':
      // A deeper frown than before, so it reads at a glance rather than blending into determined's line.
      return `${philtrum}<path ${lips} d="M190 200 Q200 191 210 200 Q200 204.5 190 200 Z"/>
${brush([191, 199.6], [200, 196], [209, 199.6], 0.3, 1.2, 0.3, C.lipLine)}
<ellipse cx="200" cy="201.6" rx="3" ry="0.9" fill="${C.lipShine}"/>
<ellipse cx="200" cy="207" rx="5" ry="1.6" fill="${C.skinShade}" opacity="0.7"/>`
    case 'determined':
      // A flatter, firmer press than the default smirk: set-jaw resolve rather than ease.
      return `${philtrum}<path ${lips} d="M186 197.5 Q193 194.5 200 196 Q207 194.5 214 197.5 Q207 201 200 201 Q193 201 186 197.5 Z"/>
${brush([186.5, 197.6], [200, 198.6], [213.5, 197.6], 0.3, 1.3, 0.3, C.lipLine)}
<ellipse cx="202" cy="199.6" rx="3.6" ry="0.9" fill="${C.lipShine}"/>
<ellipse cx="200" cy="206" rx="6" ry="1.8" fill="${C.skinShade}" opacity="0.7"/>`
    default:
      // Plan item 761: at 60 px and under a clear smile curve, both corners up (the right still higher) and tucked in.
      if (small)
        return `${philtrum}<path ${lips} d="M186 194.5 Q193 193 200 195 Q207 192 216 191.5 Q210 205 200 204.5 Q191 204 186 194.5 Z"/>
${brush([186, 194.2], [200, 202], [215.8, 191.4], 0.6, 2.2, 0.6, C.lipLine)}
<ellipse cx="203" cy="200.8" rx="4" ry="1.3" fill="${C.lipShine}"/>
${brush([183.5, 192], [184, 194.5], [186.5, 196.5], 0.3, 1.6, 0.2, C.skinDeep)}${brush([216, 189.5], [220, 190.5], [219, 195], 0.3, 1.6, 0.2, C.skinDeep)}`
      // A warm smirk: the viewer-right corner lifts.
      return `${philtrum}<path ${lips} d="M187 197 Q194 192.5 200 195 Q207 191.5 215.5 192.5 Q209 203.5 200 203 Q192 203 187 197 Z"/>
${brush([187.5, 197], [200, 199.4], [215, 193], 0.3, 1.3, 0.4, C.lipLine)}
<ellipse cx="203" cy="200.6" rx="4" ry="1.2" fill="${C.lipShine}"/>
<ellipse cx="201" cy="207" rx="4.5" ry="1.3" fill="${C.skinShade}" opacity="0.4"/>
${brush([215.5, 191.5], [219.5, 192], [218.5, 196], 0.3, 1.3, 0.2, C.skinDeep)}`
  }
}

function nose(): string {
  return `${brush([196.5, 158], [193, 170], [195, 177], 0.2, 2, 0.6, C.skinShade)}
<path fill="${C.skinShade}" opacity="0.8" d="M193 177 Q200 185 207 177 Q204 181.5 200 182 Q196 181.5 193 177 Z"/>
${brush([194, 178.5], [200, 182.5], [206, 178], 0.3, 1.5, 0.3, C.skinLine)}
<ellipse cx="196.4" cy="179.2" rx="1.4" ry="0.8" fill="${C.skinDeep}"/>
<ellipse cx="203.6" cy="179.2" rx="1.4" ry="0.8" fill="${C.skinDeep}"/>
<ellipse cx="202" cy="175" rx="2.2" ry="1.4" fill="${C.white}" opacity="0.4"/>
<ellipse cx="201.4" cy="160" rx="1" ry="5" fill="${C.white}" opacity="0.35"/>`
}

function features(id: string, expression: CathExpression, small = false): string {
  const leftEye: EyeVariant = expression === 'delighted' ? 'closed-happy' : expression === 'determined' ? 'narrow' : 'open'
  const rightEye: EyeVariant =
    expression === 'delighted' ? 'closed-happy' : expression === 'wink' ? 'closed-wink' : expression === 'determined' ? 'narrow' : 'open'
  const blushOpacity = expression === 'delighted' || expression === 'wink' ? 0.95 : small ? 0.85 : 0.65
  return `<g class="cath-features">
<ellipse cx="165" cy="181" rx="15" ry="8.5" fill="url(#${id}-blush)" opacity="${blushOpacity}"/>
<ellipse cx="235" cy="181" rx="15" ry="8.5" fill="url(#${id}-blush)" opacity="${blushOpacity}"/>
${eye(id, 171, -1, leftEye, small)}
${eye(id, 229, 1, rightEye, small)}
${brows(expression, small)}
${nose()}
${mouth(id, expression, small)}
</g>`
}

// ---- outfits and accessories -------------------------------------------------------------------------------

// Shared tailored silhouette: sloped shoulders, a nipped waist and a slight flare at the hip (plan item 442: the waist
// taken in 7 px a side, since at full length it read as a box; then 4 more and the hip's flare halved, the hem's corners
// rounded: the critique still read it as boxy).
const JACKET = `M183 250
C160 256 134 262 121 280
C111 296 109 322 111 350
C112 372 120 390 138 406
C132 440 125 472 123 495
Q122 501 129 501
L271 501
Q278 501 277 495
C275 472 268 440 262 406
C280 390 288 372 289 350
C291 322 289 296 279 280
C266 262 240 256 217 250
L200 404
L183 250 Z`

/** Plan item 524: at full length the field blazer carries on to mid-thigh (it stopped at the waist, which left her
 *  legs 60% of her height, a paper doll's): the same body flaring gently past the hips to a hem at 606, split up the
 *  front below the button so the trousers show as she stands. */
const JACKET_WAIST = 462
/** Plan item 961: at full length the coat's sides over the upper arm are cut 3-5 units closer (it bowed out past the
 *  shoulder like a puffed sleeve; the waist-up framings keep the fuller cut, read at icon size). */
function slimSides(d: string): string {
  return d
    .replace('C160 256 134 262 121 280\nC111 296 109 322 111 350\nC112 372 120 390 138 406', 'C160 256 136 262 124 280\nC116 296 114 322 116 350\nC118 372 124 390 138 406')
    .replace('C280 390 288 372 289 350\nC291 322 289 296 279 280\nC266 262 240 256 217 250', 'C276 390 282 372 284 350\nC286 322 284 296 276 280\nC264 262 240 256 217 250')
}
const JACKET_LONG = slimSides(JACKET).replace(
  `${'C132 440 125 472 123 495'}
Q122 501 129 501
L271 501
Q278 501 277 495
C275 472 268 440 262 406`,
  // Plan item 909 (critique: 'a jacket with no shape'): fitted, nipped in to a waist seam at JACKET_WAIST and
  // flaring over the hips to the hem (it fell straight from the arm to the hem, a box).
  `C136 426 140 446 140 ${JACKET_WAIST}
C140 500 116 556 108 598
Q107 606 115 606
L192 606
L200 566
L208 606
L285 606
Q293 606 292 598
C284 556 260 500 260 ${JACKET_WAIST}
C260 446 264 426 262 406`,
)

/** Plan item 808: at full length the market and noir trenches are real trench coats, flaring from the belted waist
 *  to a hem just above the knee, the front panel lapped over from the belt down and kicked open at the hem (they were
 *  a waist jacket over a boxed skirt; an opening from the belt read as culottes). */
const TRENCH_HEM = 688
const TRENCH_LONG = slimSides(JACKET).replace(
  `${'C132 440 125 472 123 495'}
Q122 501 129 501
L271 501
Q278 501 277 495
C275 472 268 440 262 406`,
  `C128 444 120 494 114 550
C109 600 104 650 102 ${TRENCH_HEM - 10}
Q101 ${TRENCH_HEM} 110 ${TRENCH_HEM}
L188 ${TRENCH_HEM}
L199 ${TRENCH_HEM - 46}
L212 ${TRENCH_HEM}
L290 ${TRENCH_HEM}
Q299 ${TRENCH_HEM} 298 ${TRENCH_HEM - 10}
C296 650 291 600 286 550
C280 494 272 444 262 406`,
)

/** Plan item 808: the long trench's skirt: drape folds from the belt, slanted pocket welts, a stitched hem. */
function trenchSkirt(line: string, shade: string, light: string): string {
  return `${brush([150, 440], [140, 560], [128, 680], 0.3, 2.6, 0.3, shade, ' opacity="0.7"')}
${brush([176, 446], [174, 560], [170, 684], 0.3, 1.8, 0.3, shade, ' opacity="0.5"')}
${brush([250, 440], [262, 560], [272, 680], 0.3, 2.2, 0.3, shade, ' opacity="0.5"')}
${brush([226, 446], [228, 560], [232, 684], 0.3, 1.6, 0.3, light, ' opacity="0.45"')}
<path fill="none" stroke="${line}" stroke-width="1.6" stroke-linecap="round" d="M134 470 L156 492 M266 470 L244 492"/>
<path fill="none" stroke="${light}" stroke-width="0.9" stroke-dasharray="2.2 2" opacity="0.7" d="M108 ${TRENCH_HEM - 7} L187 ${TRENCH_HEM - 7} M213 ${TRENCH_HEM - 7} L292 ${TRENCH_HEM - 7} M210 438 L203 ${TRENCH_HEM - 50}"/>
<path fill="none" stroke="${line}" stroke-width="1.5" stroke-linecap="round" d="M206 434 L199 ${TRENCH_HEM - 46}"/>`
}

/** A garment body with its cel shading: fill, an optional texture, the shadow side, the shadow the locks
 *  cast on it, and a rim light along the lit edge. */
function garment(id: string, key: string, d: string, fill: string, line: string, shadow: string, texture = ''): string {
  return `<path fill="${fill}" stroke="${line}" stroke-width="2" stroke-linejoin="round" d="${d}"/>
${texture ? `<path fill="url(#${id}-${texture})" d="${d}"/>` : ''}
${band(`${id}-${key}sh`, d, 34, 0, shadow, 0.5)}
<clipPath id="${id}-${key}clip"><path d="${d}"/></clipPath>
<g clip-path="url(#${id}-${key}clip)" opacity="0.28">
<path fill="#160C08" transform="translate(-4 6)" d="${lockD(1)}"/>
<path fill="#160C08" transform="translate(-4 6)" d="${lockD(-1)}"/>
<path fill="#160C08" d="M178 252 C186 266 214 266 222 252 L222 262 C212 276 188 276 178 262 Z"/>
</g>
${band(`${id}-${key}rim`, d, -3, 2, C.rim, 0.55)}`
}

/** Plan item 961 (critique: 'a coat with no waist'): at full length the field coat ties at the waist with a belt of its
 *  own cloth, knotted on her free side with two tails, so the waist reads at a glance over the coat's flare. */
function fieldBelt(): string {
  const W = JACKET_WAIST
  return `<path class="cath-belt" fill="${C.olive}" stroke="${C.oliveLine}" stroke-width="1.4" stroke-linejoin="round" d="M140 ${W - 5} Q170 ${W + 1} 200 ${W - 1} Q230 ${W + 1} 260 ${W - 5} L260 ${W + 7} Q230 ${W + 13} 200 ${W + 11} Q170 ${W + 13} 140 ${W + 7} Z"/>
<path fill="${C.oliveDeep}" opacity="0.5" d="M140 ${W + 3} Q170 ${W + 9} 200 ${W + 7} Q230 ${W + 9} 260 ${W + 3} L260 ${W + 7} Q230 ${W + 13} 200 ${W + 11} Q170 ${W + 13} 140 ${W + 7} Z"/>
<path fill="${C.olive}" stroke="${C.oliveLine}" stroke-width="1.3" stroke-linejoin="round" d="M226 ${W + 6} C224 ${W + 22} 222 ${W + 38} 219 ${W + 52} L227 ${W + 53} C230 ${W + 38} 232 ${W + 22} 233 ${W + 6} Z"/>
<path fill="${C.oliveShade}" stroke="${C.oliveLine}" stroke-width="1.3" stroke-linejoin="round" d="M234 ${W + 6} C238 ${W + 20} 242 ${W + 32} 247 ${W + 44} L240 ${W + 47} C236 ${W + 34} 232 ${W + 22} 229 ${W + 8} Z"/>
<path fill="${C.olive}" stroke="${C.oliveLine}" stroke-width="1.4" stroke-linejoin="round" d="M222 ${W - 3} Q231 ${W - 6} 239 ${W - 2} Q241 ${W + 4} 238 ${W + 10} Q229 ${W + 13} 222 ${W + 9} Q220 ${W + 3} 222 ${W - 3} Z"/>
<path fill="none" stroke="${C.oliveLine}" stroke-width="1" stroke-linecap="round" opacity="0.7" d="M226 ${W - 1} Q229 ${W + 4} 226 ${W + 9} M235 ${W - 1} Q233 ${W + 4} 235 ${W + 9}"/>
<path fill="none" stroke="${C.oliveLight}" stroke-width="0.9" stroke-dasharray="2.2 2" opacity="0.7" d="M142 ${W - 2} Q170 ${W + 4} 200 ${W + 2} Q214 ${W + 3} 220 ${W + 1}"/>
<path fill="none" stroke="${C.rim}" stroke-width="1.2" stroke-linecap="round" opacity="0.35" d="M242 ${W - 3} Q251 ${W - 3} 258 ${W - 5}"/>`
}

function fieldOutfit(id: string, long = false): string {
  // A tailored olive blazer (sloped shoulders, nipped waist, notched lapels, one button) over a cream silk
  // blouse, with a fine gold chain and a small leaf pendant. The collar stands up behind her neck.
  const lapel = (f: 1 | -1) => {
    const x = mirror(f)
    return `M${x(183)} 250 L${x(160)} 268 L${x(168)} 282 L${x(158)} 290 L200 404 Z`
  }
  const stitch = `fill="none" stroke="${C.oliveLight}" stroke-width="0.9" stroke-dasharray="2.2 2" opacity="0.8"`
  // Plan item 909 (the bible's 'collar up'): at full length the collar stands high round her neck, its points flared
  // out (the bust's low stand hid behind her smaller head's neck).
  const collar = long
    ? `<path class="cath-collar-up" fill="url(#${id}-olive)" stroke="${C.oliveLine}" stroke-width="2" stroke-linejoin="round" d="M172 262 C169 250 166 236 166 222 C178 232 190 236 200 236 C210 236 222 232 234 222 C234 236 231 250 228 262 Z"/>
<path fill="${C.oliveDeep}" opacity="0.6" d="M168 228 C180 236 190 240 200 240 C210 240 220 236 232 228 L230 240 C220 248 210 250 200 250 C190 250 180 248 170 240 Z"/>
<path fill="none" stroke="${C.oliveLight}" stroke-width="0.9" stroke-dasharray="2.2 2" opacity="0.8" d="M169 227 C180 237 190 240 200 240 C210 240 220 237 231 227"/>`
    : `<path fill="url(#${id}-olive)" stroke="${C.oliveLine}" stroke-width="2" stroke-linejoin="round" d="M174 258 C173 250 174 243 177 238 C186 245 214 245 223 238 C226 243 227 250 226 258 Z"/>
<path fill="${C.oliveDeep}" opacity="0.6" d="M177 238 C186 245 214 245 223 238 L224 246 C214 252 186 252 176 246 Z"/>`
  // Plan item 909: at full length the leaf pendant drawn 1.3x about its bail, so it reads 4 px+ at 1440x900.
  const pend = long ? '<g transform="translate(200 274) scale(1.3) translate(-200 -274)">' : '<g>'
  return `${collar}
<path fill="url(#${id}-blouse)" stroke="${C.ink}" stroke-width="1.6" stroke-linejoin="round" d="M182 250 C194 256 206 256 218 250 L222 420 L178 420 Z"/>
${brush([208, 268], [212, 300], [206, 336], 0.3, 2.6, 0.3, C.white, ' opacity="0.7"')}
<path fill="${SKIN}" stroke="${C.skinShade}" stroke-width="1" stroke-linejoin="round" d="M181 250 C192 256 208 256 219 250 L200 300 Z"/>
<path fill="${C.skinShade}" d="M182 251 C192 258 208 258 218 251 L215 259 C206 266 194 266 185 259 Z"/>
<path fill="${C.skinShade}" opacity="0.7" d="M182 251 L200 300 L190 268 Z"/>
${brush([187, 263], [192, 265], [197, 267], 0.2, 1, 0.2, C.skinDeep, ' opacity="0.7"')}${brush([203, 267], [208, 265], [213, 263], 0.2, 1, 0.2, C.skinDeep, ' opacity="0.7"')}
<path fill="none" stroke="url(#${id}-gold)" stroke-width="1.3" d="M183 254 Q200 296 217 254"/>
${pend}<circle cx="200" cy="274.6" r="1.6" fill="none" stroke="url(#${id}-gold)" stroke-width="1"/>
<path fill="url(#${id}-leaf)" stroke="${C.leafDeep}" stroke-width="0.9" d="M200 274 C195 279 196 286 200 289 C204 286 205 279 200 274 Z"/>
<path fill="none" stroke="${C.leafLight}" stroke-width="0.6" d="M200 276 L200 287"/>
<circle cx="201.6" cy="279" r="0.9" fill="${C.white}" opacity="0.8"/></g>
${garment(id, 'jk', long ? JACKET_LONG : JACKET, `url(#${id}-olive)`, C.oliveLine, C.oliveDeep, 'twill')}
${brush([140, 300], [146, 360], [134, 500], 0.4, 2.4, 0.4, C.oliveDeep, ' opacity="0.8"')}
${brush([260, 300], [254, 360], [266, 500], 0.4, 2.2, 0.4, C.oliveDeep, ' opacity="0.6"')}
<path ${stitch} d="M132 272 C122 292 120 318 124 344 M268 272 C278 292 280 318 276 344"/>
${brush([148, 344], [136, 356], [140, 374], 0.3, 2.2, 0.3, C.oliveDeep, ' opacity="0.7"')}
${brush([252, 344], [264, 356], [260, 374], 0.3, 2, 0.3, C.oliveDeep, ' opacity="0.5"')}
${brush([176, 424], [172, 460], [178, 500], 0.3, 1.8, 0.3, C.oliveDeep, ' opacity="0.7"')}
${brush([224, 424], [228, 460], [222, 500], 0.3, 1.8, 0.3, C.oliveDeep, ' opacity="0.6"')}
${long
    ? `<path fill="${C.oliveShade}" stroke="${C.oliveLine}" stroke-width="1.3" stroke-linejoin="round" d="M128 520 L170 523 L169 534 L127 531 Z M272 520 L230 523 L231 534 L273 531 Z"/>
<path fill="none" stroke="${C.oliveLine}" stroke-width="1.4" stroke-linecap="round" d="M200 423 L200 566"/>
<path class="cath-waist-seam" fill="none" stroke="${C.oliveLine}" stroke-width="1.3" stroke-linecap="round" opacity="0.8" d="M141 ${JACKET_WAIST} Q170 ${JACKET_WAIST + 6} 198 ${JACKET_WAIST + 4} M202 ${JACKET_WAIST + 4} Q230 ${JACKET_WAIST + 6} 259 ${JACKET_WAIST}"/>
${fieldBelt()}
<path fill="none" stroke="${C.oliveDeep}" stroke-width="1.2" stroke-linecap="round" opacity="0.55" d="M160 380 Q163 ${JACKET_WAIST - 30} 162 ${JACKET_WAIST + 6} M240 380 Q237 ${JACKET_WAIST - 30} 238 ${JACKET_WAIST + 6}"/>
<path ${stitch} d="M114 598 L190 598 M210 598 L286 598"/>
${brush([200, 470], [199, 520], [200, 560], 0.3, 1.4, 0.3, C.rim, ' opacity="0.4"')}`
    : `<path fill="${C.oliveShade}" stroke="${C.oliveLine}" stroke-width="1.3" stroke-linejoin="round" d="M134 448 L168 452 L167 462 L135 458 Z M266 448 L232 452 L233 462 L265 458 Z"/>`}
<path fill="${C.oliveDeep}" opacity="0.8" transform="translate(-3 4)" d="${lapel(1)}"/>
<path fill="${C.oliveDeep}" opacity="0.6" transform="translate(-3 4)" d="${lapel(-1)}"/>
<path fill="url(#${id}-lapel)" stroke="${C.oliveLine}" stroke-width="1.6" stroke-linejoin="round" d="${lapel(1)}"/>
<path fill="url(#${id}-lapel)" stroke="${C.oliveLine}" stroke-width="1.6" stroke-linejoin="round" d="${lapel(-1)}"/>
<path ${stitch} d="M184 255 L164 269 M216 255 L236 269"/>
${brush([218, 254], [232, 262], [238, 268], 0.3, 1.6, 0.3, C.rim, ' opacity="0.7"')}
${brush([222, 292], [212, 340], [203, 392], 0.3, 1.6, 0.3, C.rim, ' opacity="0.45"')}
<circle cx="200" cy="418" r="4.6" fill="${C.oliveShade}" stroke="${C.oliveLine}" stroke-width="1.3"/>
<circle cx="201.4" cy="416.6" r="1.4" fill="${C.oliveLight}"/>`
}

function waxOutfit(id: string): string {
  // A waxed country jacket in deep green (with the wax's crumpled sheen), a brown corduroy collar turned
  // up, brass poppers, a quilted navy gilet at the front and a cream roll-neck: the farm in October.
  const coat = JACKET.replace('L200 404', 'L200 300')
  const collar = 'M181 246 L154 262 L162 284 L184 270 Z M219 246 L246 262 L238 284 L216 270 Z'
  return `${garment(id, 'wx', coat, `url(#${id}-wax)`, C.waxLine, '#141A12')}
${brush([124, 300], [118, 350], [124, 400], 0.3, 2.4, 0.3, C.waxLight, ' opacity="0.6"')}
${brush([278, 296], [284, 340], [278, 392], 0.3, 3, 0.3, '#6E8264', ' opacity="0.6"')}
${brush([262, 304], [270, 318], [266, 334], 0.3, 2, 0.3, '#6E8264', ' opacity="0.5"')}
${brush([244, 340], [258, 350], [262, 364], 0.3, 1.8, 0.3, '#6E8264', ' opacity="0.45"')}
${brush([142, 330], [150, 346], [146, 362], 0.3, 1.6, 0.3, C.waxLight, ' opacity="0.4"')}
<path fill="#3E5A6E" stroke="#1E2C36" stroke-width="1.8" stroke-linejoin="round" d="M186 296 L200 300 L214 296 L216 420 L184 420 Z"/>
<path fill="url(#${id}-quilt)" d="M186 296 L200 300 L214 296 L216 420 L184 420 Z"/>
<path fill="#5C7C92" opacity="0.5" d="M206 298 L214 296 L216 420 L208 420 Z"/>
<path fill="none" stroke="#1F281E" stroke-width="2" stroke-linecap="round" d="M182 300 L182 500 M218 300 L218 500"/>
<path fill="none" stroke="#5C6E55" stroke-width="0.8" stroke-dasharray="2 2" d="M178 302 L178 500 M222 302 L222 500"/>
${[318, 352, 386].map((y) => `<circle cx="180" cy="${y}" r="3.2" fill="url(#${id}-gold)" stroke="${C.waxLine}" stroke-width="1"/>`).join('')}
<path fill="#25301F" stroke="${C.waxLine}" stroke-width="1.6" d="M136 360 L166 356 L168 384 L138 388 Z M264 360 L234 356 L232 384 L262 388 Z"/>
<path fill="#4A2E18" opacity="0.8" transform="translate(-2 4)" d="${collar}"/>
<path fill="${C.cord}" stroke="#3A2210" stroke-width="1.6" stroke-linejoin="round" d="${collar}"/>
<path fill="url(#${id}-cord)" d="${collar}"/>
${brush([222, 249], [236, 256], [244, 263], 0.3, 1.6, 0.3, '#C08A5E', ' opacity="0.8"')}`
}

function pinnyOutfit(id: string): string {
  // Market-day baking: a striped cotton blouse with rolled sleeves under a rose-print pinafore, a little
  // ruffle at the bib, and a dusting of flour on the apron.
  const blouse = JACKET.replace('L200 404', 'L200 268')
  const apron = 'M164 300 C176 292 224 292 236 300 L240 420 C246 452 252 478 256 500 L144 500 C148 478 154 452 160 420 Z'
  return `${garment(id, 'pn', blouse, '#F7F2F5', '#5A4A55', '#B9AFC4', 'stripe')}
<path fill="#FFFDF8" stroke="#8C7A80" stroke-width="1.2" stroke-linejoin="round" d="M181 250 C192 256 208 256 219 250 C225 259 214 271 200 262 C186 271 175 259 181 250 Z"/>
<path fill="none" stroke="#E7A9B6" stroke-width="0.8" stroke-dasharray="1.6 1.4" d="M184 253 C180 260 190 266 199 260 M216 253 C220 260 210 266 201 260"/>
<path fill="none" stroke="#E7A9B6" stroke-width="2.2" d="M164 300 L150 262 M236 300 L250 262"/>
<path fill="#B9707E" opacity="0.5" transform="translate(-2 4)" d="${apron}"/>
<path fill="#F2C6CF" stroke="#7A3A48" stroke-width="1.8" stroke-linejoin="round" d="${apron}"/>
${band(`${id}-apsh`, apron, 26, 0, '#D898A6', 0.6)}
<path fill="none" stroke="${C.white}" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="3 2.4" d="M166 300 Q200 288 234 300"/>
<path fill="none" stroke="#E7A9B6" stroke-width="0.9" stroke-dasharray="2 2" d="M164 310 Q200 300 236 310"/>
${[[176, 330], [214, 346], [190, 380], [226, 402], [172, 424], [206, 452], [236, 468], [180, 478]]
  .map(([x = 0, y = 0]) => `<circle cx="${x}" cy="${y}" r="5" fill="#C9566B"/><circle cx="${x - 1.4}" cy="${y - 1.4}" r="1.8" fill="#E88A9B"/><path fill="${C.leafLight}" d="M${x + 4} ${y + 2} q5 -1 6 3 q-5 1 -6 -3Z"/>`)
  .join('')}
<path fill="#E7A9B6" stroke="#7A3A48" stroke-width="1.4" d="M184 404 L216 404 L218 430 L182 430 Z"/>
<ellipse cx="226" cy="440" rx="10" ry="6" fill="${C.white}" opacity="0.55"/><ellipse cx="232" cy="446" rx="4" ry="2.4" fill="${C.white}" opacity="0.5"/>
${band(`${id}-aprim`, apron, -2.5, 1.5, C.white, 0.6)}`
}

function gownOutfit(id: string): string {
  // Kingsmarket, the night it's won: a deep claret satin wrap gown with a modest crossover neckline, a fine
  // gold brooch at the waist and a sheer champagne wrap over her shoulders. Elegant, never showy.
  const gown = JACKET.replace('L200 404', 'L200 292')
  return `${garment(id, 'gw', gown, `url(#${id}-claret)`, C.claretLine, '#3A0E19')}
<path fill="${SKIN}" stroke="${C.skinLine}" stroke-width="1.4" stroke-linejoin="round" d="M181 250 C192 256 208 256 219 250 L200 292 Z"/>
<path fill="${C.skinShade}" d="M182 251 C192 258 208 258 218 251 L214 259 C206 266 194 266 186 259 Z"/>
<path fill="#3A0E19" opacity="0.6" transform="translate(-2 4)" d="M181 250 L200 292 L238 380 L214 384 Z"/>
<path fill="#8E2C45" stroke="${C.claretLine}" stroke-width="1.6" stroke-linejoin="round" d="M181 250 L200 292 L238 380 L214 384 Z"/>
${brush([190, 268], [208, 320], [224, 368], 0.3, 3, 0.3, '#C9667F', ' opacity="0.7"')}
${brush([140, 318], [146, 380], [134, 500], 0.4, 3, 0.4, '#3A0E19', ' opacity="0.6"')}
${brush([262, 316], [256, 380], [266, 500], 0.4, 4, 0.4, C.claretLight, ' opacity="0.55"')}
${brush([246, 420], [252, 456], [248, 496], 0.3, 2.4, 0.3, '#C9667F', ' opacity="0.45"')}
<path fill="none" stroke="url(#${id}-gold)" stroke-width="1.2" d="M186 254 Q200 276 214 254"/>
<circle cx="200" cy="270" r="3" fill="url(#${id}-pearl)" stroke="${C.ink}" stroke-width="0.8"/>
<g transform="translate(226 388)"><circle r="7" fill="url(#${id}-gold)" stroke="${C.claretLine}" stroke-width="1.2"/><circle r="3.2" fill="#F6E7B8"/><circle cx="-1" cy="-1" r="1.2" fill="${C.white}"/></g>
<path fill="#F3E3C8" fill-opacity="0.5" stroke="#D9C39C" stroke-width="1.2" d="M118 280 C140 258 168 254 183 252 C170 300 150 360 132 430 C122 400 112 330 118 280 Z M282 280 C260 258 232 254 217 252 C230 300 250 360 268 430 C278 400 288 330 282 280 Z"/>
<path fill="none" stroke="#FFF6E6" stroke-width="1" opacity="0.6" d="M128 290 C140 330 140 380 134 420 M272 290 C262 330 260 380 266 420"/>`
}

function marketOutfit(id: string, long = false): string {
  // A camel trench (gabardine twill) with wide lapels and a belted waist; the knit scarf is drawn in
  // NECKWEAR so it wraps over the neck.
  const coat = (long ? TRENCH_LONG : JACKET).replace('L200 404', 'L200 380')
  const lapel = (f: 1 | -1) => {
    const x = mirror(f)
    return `M${x(183)} 250 L${x(150)} 276 L${x(162)} 292 L${x(148)} 304 L200 380 Z`
  }
  return `<path fill="url(#${id}-blouse)" stroke="${C.ink}" stroke-width="1.6" d="M182 254 L218 254 L222 420 L178 420 Z"/>
${garment(id, 'tr', coat, `url(#${id}-camel)`, C.camelLine, '#7E5A2E', 'gab')}
${long ? trenchSkirt(C.camelLine, '#7E5A2E', C.camelLight) : ''}
<path fill="#7E5A2E" opacity="0.6" transform="translate(-3 4)" d="${lapel(1)}"/>
<path fill="#7E5A2E" opacity="0.45" transform="translate(-3 4)" d="${lapel(-1)}"/>
<path fill="${C.camel}" stroke="${C.camelLine}" stroke-width="1.6" stroke-linejoin="round" d="${lapel(1)}"/>
<path fill="${C.camelLight}" stroke="${C.camelLine}" stroke-width="1.6" stroke-linejoin="round" d="${lapel(-1)}"/>
<path fill="none" stroke="${C.camelShade}" stroke-width="0.9" stroke-dasharray="2.2 2" d="M178 258 L156 276 M222 258 L244 276 M120 300 C116 336 120 372 134 400 M280 300 C284 336 280 372 266 400"/>
<path fill="${C.camelShade}" stroke="${C.camelLine}" stroke-width="1.6" d="M135 412 C176 420 224 420 265 412 L266 428 C224 436 176 436 134 428 Z"/>
<path fill="none" stroke="${C.camelLight}" stroke-width="1.2" stroke-linecap="round" opacity="0.6" d="M140 414 Q200 421 260 414"/>
<rect x="191" y="410" width="18" height="24" rx="3" fill="none" stroke="url(#${id}-gold)" stroke-width="2.4"/>
${brush([136, 318], [142, 370], [138, 412], 0.3, 2.2, 0.3, '#7E5A2E', ' opacity="0.7"')}
${brush([264, 318], [258, 370], [262, 412], 0.3, 2, 0.3, '#7E5A2E', ' opacity="0.5"')}
${brush([148, 340], [138, 352], [142, 366], 0.3, 1.8, 0.3, '#7E5A2E', ' opacity="0.6"')}
${brush([252, 340], [262, 352], [258, 366], 0.3, 1.6, 0.3, '#7E5A2E', ' opacity="0.5"')}
<circle cx="168" cy="330" r="3.2" fill="${C.camelShade}" stroke="${C.camelLine}" stroke-width="1"/><circle cx="232" cy="330" r="3.2" fill="${C.camelShade}" stroke="${C.camelLine}" stroke-width="1"/>`
}

function trenchOutfit(id: string, long = false): string {
  // CATHODE's noir edition: a charcoal gabardine trench, collar up, belted, over a cream silk blouse, with
  // a single strand of pearls. Black leather gloves at her clasped hands.
  const coat = (long ? TRENCH_LONG : JACKET).replace('L200 404', 'L200 380')
  const lapel = (f: 1 | -1) => {
    const x = mirror(f)
    return `M${x(183)} 250 L${x(146)} 272 L${x(160)} 292 L${x(146)} 306 L200 380 Z`
  }
  const collar = 'M181 244 L150 258 L156 282 L184 268 Z M219 244 L250 258 L244 282 L216 268 Z'
  return `<path fill="url(#${id}-blouse)" stroke="${C.ink}" stroke-width="1.6" d="M182 254 L218 254 L222 420 L178 420 Z"/>
<path fill="none" stroke="#F4EFE6" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="0.1 4.4" d="M184 258 Q200 290 216 258"/>
${garment(id, 'tn', coat, '#2C2D33', '#0E0F12', '#131418', 'gab')}
${long ? trenchSkirt('#0E0F12', '#131418', '#5A5D66') : ''}
<path fill="#0E0F12" opacity="0.6" transform="translate(-3 4)" d="${lapel(1)}"/>
<path fill="#0E0F12" opacity="0.45" transform="translate(-3 4)" d="${lapel(-1)}"/>
<path fill="#33353C" stroke="#0E0F12" stroke-width="1.6" stroke-linejoin="round" d="${lapel(1)}"/>
<path fill="#41434B" stroke="#0E0F12" stroke-width="1.6" stroke-linejoin="round" d="${lapel(-1)}"/>
<path fill="#2A2B31" stroke="#0E0F12" stroke-width="1.6" stroke-linejoin="round" d="${collar}"/>
${brush([222, 248], [238, 256], [246, 264], 0.3, 1.6, 0.3, '#6A6D78', ' opacity="0.8"')}
<path fill="none" stroke="#4A4C55" stroke-width="0.9" stroke-dasharray="2.2 2" d="M178 258 L154 274 M222 258 L246 274 M120 300 C116 336 120 372 134 400 M280 300 C284 336 280 372 266 400"/>
<path fill="#1C1D22" stroke="#0E0F12" stroke-width="1.6" d="M135 412 C176 420 224 420 265 412 L266 428 C224 436 176 436 134 428 Z"/>
<rect x="191" y="410" width="18" height="24" rx="3" fill="none" stroke="#8A8F96" stroke-width="2.4"/>
${brush([136, 318], [142, 370], [138, 412], 0.3, 2.2, 0.3, '#0E0F12', ' opacity="0.7"')}
${brush([264, 318], [258, 370], [262, 412], 0.3, 2, 0.3, '#5A5D66', ' opacity="0.5"')}
<circle cx="168" cy="330" r="3.2" fill="#1C1D22" stroke="#0E0F12" stroke-width="1"/><circle cx="232" cy="330" r="3.2" fill="#1C1D22" stroke="#0E0F12" stroke-width="1"/>`
}

const OUTFITS: Record<CathOutfit, (id: string) => string> = {
  trench: trenchOutfit,
  field: fieldOutfit,
  market: marketOutfit,
  wax: waxOutfit,
  pinny: pinnyOutfit,
  gown: gownOutfit,
}

/** Plan items 524 and 808: the coats that carry on past the waist at full length. */
const LONG_OUTFITS = {
  field: (id: string) => fieldOutfit(id, true),
  market: (id: string) => marketOutfit(id, true),
  trench: (id: string) => trenchOutfit(id, true),
} as const

// Pieces that sit over the neck (drawn in the head group, beneath the chin).
const NECKWEAR: Record<CathOutfit, (id: string) => string> = {
  field: () => '',
  trench: () => '',
  pinny: () => '',
  gown: () => '',
  wax: (id) => {
    const roll = 'M182 232 C192 238 208 238 218 232 C224 240 226 252 222 262 C208 270 192 270 178 262 C174 252 176 240 182 232 Z'
    return `<path fill="${C.knit}" stroke="${C.knitLine}" stroke-width="1.6" stroke-linejoin="round" d="${roll}"/>
<path fill="url(#${id}-rib)" d="${roll}"/>
${band(`${id}-rollsh`, roll, 16, 0, C.knitShade, 0.8)}
<path fill="none" stroke="${C.knitShade}" stroke-width="1.4" stroke-linecap="round" d="M182 244 Q200 252 218 244"/>`
  },
  market: (id) => {
    const wrap = 'M176 232 C188 244 212 244 224 232 C236 242 236 258 228 268 C212 280 188 280 172 268 C164 258 164 242 176 232 Z'
    const tail = 'M208 266 C214 296 212 322 206 344 L224 348 C230 322 230 294 222 264 Z'
    return `<path fill="#8C7A5A" opacity="0.35" transform="translate(-3 5)" d="${wrap}"/>
<path fill="${C.knit}" stroke="${C.knitLine}" stroke-width="1.6" stroke-linejoin="round" d="${tail}"/>
<path fill="url(#${id}-rib)" d="${tail}"/>
<path fill="none" stroke="${C.knitLine}" stroke-width="1" opacity="0.6" d="M207 344 l-1 6 M211 345 l-0.5 6 M215 346 l0 6 M219 347 l0.5 6 M223 348 l1 6"/>
<path fill="${C.knit}" stroke="${C.knitLine}" stroke-width="1.6" stroke-linejoin="round" d="${wrap}"/>
<path fill="url(#${id}-rib)" d="${wrap}"/>
${band(`${id}-scsh`, wrap, 22, 0, C.knitShade, 0.85)}
<path fill="none" stroke="${C.knitShade}" stroke-width="2" stroke-linecap="round" d="M180 246 Q200 258 220 246 M178 258 Q200 270 222 258"/>
${band(`${id}-scrim`, wrap, -2.5, 1.5, C.white, 0.7)}`
  },
}

function accessories(id: string, outfit: CathOutfit): string {
  // Pearl studs, and a pasture-green leaf clip in her hair (VISION: "a cute touch").
  // Plan item 909: at full length (her head drawn at FULL_HEAD) a pearl is drawn 1.3x, so it still reads 4 px+ at 1440x900.
  const k = fullFigure ? 1.3 : 1
  const pearl = (cx: number) => `<circle cx="${cx + 0.8}" cy="181.4" r="${n1(4.8 * k)}" fill="#000" opacity="0.25"/>
<circle cx="${cx}" cy="180" r="${n1(4.6 * k)}" fill="url(#${id}-pearl)" stroke="#8C7F70" stroke-width="0.9"/>
<circle cx="${cx - 1.4 * k}" cy="${180 - 1.6 * k}" r="${n1(1.4 * k)}" fill="${C.white}"/>`
  const clip = `<g transform="translate(236 92) rotate(28)">
<path fill="#000" opacity="0.3" transform="translate(-1.5 2)" d="M0 -12 C-8 -6 -8 6 0 12 C8 6 8 -6 0 -12 Z"/>
<path fill="url(#${id}-leaf)" stroke="${C.leafDeep}" stroke-width="1.2" d="M0 -12 C-8 -6 -8 6 0 12 C8 6 8 -6 0 -12 Z"/>
<path fill="none" stroke="${C.leafLight}" stroke-width="1.1" stroke-linecap="round" d="M0 -9 L0 9 M0 -2 L-3.5 -5 M0 3 L3.5 0 M0 -6 L3 -8.5"/>
<path fill="${C.white}" opacity="0.55" d="M2 -9 C5 -5 5 -1 3 2 C3.5 -2 3 -6 2 -9 Z"/>
<rect x="-1.6" y="9" width="3.2" height="5" rx="1" fill="url(#${id}-gold)"/>
</g>`
  const ribbon =
    outfit === 'market'
      ? `<g transform="translate(166 90) rotate(-24)"><path fill="#C9566B" stroke="#7A2A3A" stroke-width="1.2" d="M0 0 L-12 -7 L-12 7 Z M0 0 L12 -7 L12 7 Z"/><path fill="#A63F55" d="M0 0 L-12 3 L-12 7 Z M0 0 L12 3 L12 7 Z"/><path fill="none" stroke="#F4D9DE" stroke-width="0.8" stroke-dasharray="1.6 1.6" d="M-10 -4 L-10 4 M10 -4 L10 4"/><circle r="3" fill="#A63F55" stroke="#7A2A3A" stroke-width="1"/></g>`
      : ''
  // Plan item 442 (critique): up on the lobes (at the jaw they floated), just outside the cheek's edge.
  return pearl(146) + pearl(254) + clip + ribbon
}

// ---- poses (plan item 23) -----------------------------------------------------------------------------------
// Arms are drawn as tapered sleeves over the coat in the outfit's own cloth, with a cuff and a hand. A pose
// has a back layer (inside the body group, so it breathes with her and the hair falls over it) and a front
// layer drawn after her hair (arms brought forward across her body, or a hand at her chin).

interface Cloth {
  fill: string
  line: string
  shade: string
  cuff: string
  /** Glove colour, for outfits that wear them (the trench). */
  glove?: string
}

const CLOTH: Record<CathOutfit, Cloth> = {
  field: { fill: C.olive, line: C.oliveLine, shade: C.oliveDeep, cuff: C.oliveShade },
  market: { fill: C.camel, line: C.camelLine, shade: '#7E5A2E', cuff: C.camelShade },
  wax: { fill: C.wax, line: C.waxLine, shade: '#141A12', cuff: C.cord },
  pinny: { fill: '#F7F2F5', line: '#5A4A55', shade: '#B9AFC4', cuff: '#E7A9B6' },
  gown: { fill: C.claret, line: C.claretLine, shade: '#3A0E19', cuff: '#F3E3C8' },
  trench: { fill: '#2C2D33', line: '#0E0F12', shade: '#131418', cuff: '#1C1D22', glove: '#1D1E23' },
}

/** Plan item 808: set while a full-length figure draws, so its sleeves taper (cathSvg is synchronous). */
let tailoredSleeves = false
/** Plan item 909: set while drawing the full-length figure (hands and pearls drawn larger, the jacket nipped). */
let fullFigure = false
/** Plan item 909 (critique: 'tiny hands'): at full length her hands are drawn FULL_HAND as large about the wrist, so a
 *  hand runs about three-quarters of her face's length (at the bust's scale they were half a real hand's). */
export const FULL_HAND = 1.4

/** Points along an 'M x y (Q cx cy x y | L x y)+' path, with the indices where each segment ends. */
function samplePath(d: string, steps = 10): { pts: [number, number][]; joints: number[] } {
  const t = d.match(/[MQL]|-?[\d.]+/g) ?? []
  const pts: [number, number][] = []
  const joints: number[] = []
  let i = 0, cmd = 'M', x = 0, y = 0
  while (i < t.length) {
    if (/[MQL]/.test(t[i]!)) cmd = t[i++]!
    const num = () => Number(t[i++])
    if (cmd === 'M') { x = num(); y = num(); pts.push([x, y]) }
    else if (cmd === 'L') {
      const x1 = num(), y1 = num()
      for (let k = 1; k <= steps; k++) pts.push([x + ((x1 - x) * k) / steps, y + ((y1 - y) * k) / steps])
      ;[x, y] = [x1, y1]; joints.push(pts.length - 1)
    } else {
      const cx = num(), cy = num(), x1 = num(), y1 = num()
      for (let k = 1; k <= steps; k++) {
        const u = k / steps, v = 1 - u
        pts.push([v * v * x + 2 * u * v * cx + u * u * x1, v * v * y + 2 * u * v * cy + u * u * y1])
      }
      ;[x, y] = [x1, y1]; joints.push(pts.length - 1)
    }
  }
  return { pts, joints }
}

/** Plan item 961: a sleeve's width along its path, as a fraction of its shoulder width `w0` at index k of n: full over
 *  the upper arm, taken in at the elbow (index `elbow`), easing out over the forearm and narrowing to the wrist (`w1`
 *  as a fraction). With no elbow (a one-segment sleeve) it narrows straight from shoulder to wrist. */
export function sleeveProfile(k: number, n: number, elbow: number | undefined, w1: number): number {
  const t = k / Math.max(1, n - 1)
  if (elbow === undefined || elbow <= 0 || elbow >= n - 1) return 1 + (w1 - 1) * t
  const e = elbow / (n - 1)
  const atElbow = 0.74, forearm = Math.max(w1, 0.8)
  if (t <= e) {
    const u = t / e // the upper arm: full, a slight swell, then in to the elbow
    return 1 + 0.06 * Math.sin(Math.PI * u * 0.8) + (atElbow - 1) * u * u
  }
  const u = (t - e) / (1 - e) // the forearm: out from the elbow, then down to the wrist
  return u < 0.35 ? atElbow + (forearm - atElbow) * (u / 0.35) : forearm + (w1 - forearm) * ((u - 0.35) / 0.65)
}

/** Plan item 808: a sleeve's outline as a filled shape, `w0` wide at the shoulder narrowing to `w1` at the wrist. Plan
 *  item 961: taken in at the elbow (`elbow`, a point index) and easing out over the forearm. */
function taperOutline(pts: readonly [number, number][], w0: number, w1: number, dx = 0, dy = 0, elbow?: number): string {
  const n = pts.length
  const side = (sgn: number) => pts.map(([px, py], k) => {
    const [ax, ay] = pts[Math.max(0, k - 1)]!, [bx, by] = pts[Math.min(n - 1, k + 1)]!
    const len = Math.hypot(bx - ax, by - ay) || 1
    const hw = (w0 * sleeveProfile(k, n, elbow, w1 / w0)) / 2
    return `${n1(px + dx - ((by - ay) / len) * hw * sgn)} ${n1(py + dy + ((bx - ax) / len) * hw * sgn)}`
  })
  const a = side(1), b = side(-1).reverse()
  return `M${a.join(' L')} A${n1(w1 / 2)} ${n1(w1 / 2)} 0 0 1 ${b[0]} L${b.join(' L')} A${n1(w0 / 2)} ${n1(w0 / 2)} 0 0 1 ${a[0]} Z`
}

/** A sleeve along a path: outline, cloth, a shade down its far side and a soft sheen. `cuff` is the last bit of path. */
function sleeve(d: string, w: number, cloth: Cloth, cuff: string): string {
  const cap = 'fill="none" stroke-linecap="round" stroke-linejoin="round"'
  if (tailoredSleeves) {
    // Plan item 808 (critique: 'a stick pointing arm', tube arms): at full length a sleeve is cut, not a tube: full
    // at the shoulder, narrowing to the wrist, with drag folds across the elbow's bend and a cuff fitted to the wrist.
    const { pts, joints } = samplePath(d)
    // Plan item 961: at full length the shoulder end is cut closer (1.0 not 1.12): with the slimmer coat the fuller
    // sleeve read as a puffed upper arm.
    const w0 = w * (fullFigure ? 1 : 1.12), w1 = w * 0.8
    const elbow = joints.length > 1 ? joints[0] : undefined
    const outline = taperOutline(pts, w0, w1, 0, 0, elbow)
    const folds = joints.slice(0, -1).map((j) => {
      const [px, py] = pts[j]!, [ax, ay] = pts[Math.max(0, j - 2)]!, [bx, by] = pts[Math.min(pts.length - 1, j + 2)]!
      const len = Math.hypot(bx - ax, by - ay) || 1
      const [ux, uy] = [(bx - ax) / len, (by - ay) / len], [nx, ny] = [-uy, ux]
      const hw = (w0 * sleeveProfile(j, pts.length, elbow, w1 / w0)) / 2 - 2
      const arc = (o: number) => `M${n1(px + ux * o + nx * hw)} ${n1(py + uy * o + ny * hw)} Q${n1(px + ux * (o + 4))} ${n1(py + uy * (o + 4))} ${n1(px + ux * o - nx * hw * 0.5)} ${n1(py + uy * o - ny * hw * 0.5)}`
      return `<path class="cath-sleeve-fold" fill="none" stroke="${cloth.line}" stroke-width="1.2" stroke-linecap="round" opacity="0.5" d="${arc(-3)} ${arc(4)}"/>`
    }).join('')
    // Outline first, then the cloth over it, so the inside of a sharp elbow (where the outline folds over itself)
    // shows no stray seam.
    return `<path fill="${cloth.line}" stroke="${cloth.line}" stroke-width="4" stroke-linejoin="round" d="${outline}"/><path fill="${cloth.fill}" d="${outline}"/>
<path fill="${cloth.shade}" opacity="0.45" d="${taperOutline(pts, w0 * 0.42, w1 * 0.42, -w * 0.22, w * 0.12, elbow)}"/>
<path ${cap} stroke="${C.rim}" stroke-width="${n1(w * 0.1)}" opacity="0.16" transform="translate(${n1(w * 0.26)} ${n1(-w * 0.12)})" d="${d}"/>${folds}
<path ${cap} stroke="${cloth.line}" stroke-width="${n1(w1 + 5)}" d="${cuff}"/>
<path ${cap} stroke="${cloth.cuff}" stroke-width="${n1(w1 + 1)}" d="${cuff}"/>`
  }
  return `<path ${cap} stroke="${cloth.line}" stroke-width="${w + 4}" d="${d}"/>
<path ${cap} stroke="${cloth.fill}" stroke-width="${w}" d="${d}"/>
<path ${cap} stroke="${cloth.shade}" stroke-width="${n1(w * 0.42)}" opacity="0.45" transform="translate(${n1(-w * 0.22)} ${n1(w * 0.12)})" d="${d}"/>
<path ${cap} stroke="${C.rim}" stroke-width="${n1(w * 0.1)}" opacity="0.16" transform="translate(${n1(w * 0.26)} ${n1(-w * 0.12)})" d="${d}"/>
<path ${cap} stroke="${cloth.line}" stroke-width="${w + 6}" d="${cuff}"/>
<path ${cap} stroke="${cloth.cuff}" stroke-width="${w + 2}" d="${cuff}"/>`
}

/** One finger as a rounded capsule from (x0,y0) to (x1,y1). Plan item 442: a bare finger ends in a lacquered nail
 * (her lip's rose, with a glint), so a pointing hand reads as a groomed woman's hand, not a mitt. */
function finger(x0: number, y0: number, x1: number, y1: number, skin: string, line: string, w = 6.4, nail = true): string {
  const d = `M${n1(x0)} ${n1(y0)} L${n1(x1)} ${n1(y1)}`
  const caps = `<path fill="none" stroke="${line}" stroke-width="${w + 2.6}" stroke-linecap="round" d="${d}"/><path fill="none" stroke="${skin}" stroke-width="${w}" stroke-linecap="round" d="${d}"/>`
  if (!nail) return caps
  const len = Math.hypot(x1 - x0, y1 - y0) || 1
  const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len]
  const back = w * 0.3
  const [cx, cy] = [x1 - ux * back, y1 - uy * back]
  const deg = n1((Math.atan2(uy, ux) * 180) / Math.PI)
  return `${caps}<g class="cath-nail" transform="translate(${n1(cx)} ${n1(cy)}) rotate(${deg})"><ellipse rx="${n1(w * 0.36)}" ry="${n1(w * 0.3)}" fill="${C.nail}" stroke="${C.lipLine}" stroke-width="0.6"/><ellipse cx="${n1(w * 0.08)}" cy="${n1(-w * 0.1)}" rx="${n1(w * 0.14)}" ry="${n1(w * 0.07)}" fill="#ffffff" opacity="0.55"/></g>`
}

type HandKind = 'open' | 'fist' | 'point' | 'chin' | 'grip' | 'rest'

/** A hand drawn around its own origin (wrist at 0,12; fingers towards -y), placed with translate/rotate. */
function hand(kind: HandKind, x: number, y: number, rot: number, cloth: Cloth): string {
  const skin = cloth.glove ?? SKIN
  const shade = cloth.glove ? '#0E0F12' : C.skinShade
  const line = cloth.glove ? '#050506' : C.skinLine
  const crease = cloth.glove ? '#3A3C44' : C.skinDeep
  const bare = !cloth.glove // the open hand shows its palm (no nails); the pointing hand its back
  const palm = 'M-11 10 C-13 2 -12 -6 -9 -9 C-4 -12 4 -12 9 -9 C12 -6 13 2 11 10 C6 14 -6 14 -11 10 Z'
  const fistD = 'M-12 8 C-14 0 -13 -8 -9 -11 C-3 -14 4 -14 9 -11 C13 -8 14 0 12 8 C6 13 -6 13 -12 8 Z'
  let body = ''
  if (kind === 'open') {
    body = [
      finger(-7.5, -6, -11, -21, skin, line, 6.4, false),
      finger(-2.5, -8, -3.5, -26, skin, line, 6.4, false),
      finger(2.5, -8, 4, -25, skin, line, 6.4, false),
      finger(7, -6, 10, -19, skin, line, 5.8, false),
      `<path fill="${skin}" stroke="${line}" stroke-width="1.5" stroke-linejoin="round" d="${palm}"/>`,
      finger(-10, 2, -19, -6, skin, line, 6.2, false),
      `<path fill="${shade}" opacity="0.6" d="M-11 10 C-13 2 -12 -4 -10 -7 C-8 0 -6 6 -2 12 C-6 13 -9 12 -11 10 Z"/>`,
      brush([-4, 0], [0, 4], [5, 2], 0.2, 0.9, 0.2, crease, ' opacity="0.7"'),
    ].join('')
  } else if (kind === 'fist' || kind === 'point' || kind === 'grip') {
    body = [
      // Plan item 442 (critique, twice: a lone finger off a round fist read as a rude sign, and so did the 'L'): the
      // index rises from the fist's outer edge, leaning out, the thumb lies across the curled fingers' front (the way
      // a real pointing hand holds them), and the curled fingers step down beside the index as three knuckles.
      kind === 'point' ? finger(-9.5, -9, -13, -31, skin, line, 6, bare) : '',
      `<path fill="${skin}" stroke="${line}" stroke-width="1.5" stroke-linejoin="round" d="${fistD}"/>`,
      `<path fill="${shade}" opacity="0.6" d="M-12 8 C-14 0 -13 -6 -11 -9 C-9 -2 -7 4 -3 11 C-7 12 -10 11 -12 8 Z"/>`,
      kind === 'point' ? '' : brush([-8, -11], [-6, -6], [-7, -2], 0.2, 1, 0.2, crease),
      kind === 'point'
        ? `<path fill="${skin}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round" d="M-5.5 -9 C-5 -14 0 -14.5 1 -10 C1.5 -14 6.5 -14 7 -9.5 C8 -12.5 12.5 -11.5 12 -6 L11 -1 L-5 -1 Z"/>` +
          brush([1, -10], [1.2, -6], [0.8, -2], 0.2, 0.9, 0.2, crease, ' opacity="0.8"') +
          brush([7, -9.5], [7.4, -6], [7, -2], 0.2, 0.9, 0.2, crease, ' opacity="0.8"') +
          `<path fill="${skin}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round" d="M-12.5 0 C-7 -3.5 3 -3 9 0.5 C8 4.5 -3 5.5 -11.5 4.5 Z"/>` +
          brush([-9, -1], [-1, -1.5], [6, 0.5], 0.2, 0.7, 0.2, crease, ' opacity="0.45"')
        : brush([-2, -12], [0, -7], [-1, -2], 0.2, 1, 0.2, crease) +
          brush([4, -12], [6, -7], [5, -2], 0.2, 1, 0.2, crease) +
          `<path fill="${skin}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round" d="M-12 2 C-6 -1 2 0 6 3 C4 7 -4 8 -11 6 Z"/>`,
    ].join('')
  } else if (kind === 'chin') {
    // A loose fist under her chin, knuckles towards her (no lone finger: a raised one reads as a rude sign).
    body = [
      `<path fill="${skin}" stroke="${line}" stroke-width="1.5" stroke-linejoin="round" d="${fistD}"/>`,
      `<path fill="${shade}" opacity="0.6" d="M-12 8 C-14 0 -13 -6 -11 -9 C-9 -2 -7 4 -3 11 C-7 12 -10 11 -12 8 Z"/>`,
      brush([-8, -11], [-6, -6], [-7, -2], 0.2, 1, 0.2, crease),
      brush([-2, -12], [0, -7], [-1, -2], 0.2, 1, 0.2, crease),
      brush([4, -12], [6, -7], [5, -2], 0.2, 1, 0.2, crease),
      `<path fill="${skin}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round" d="M6 -8 C10 -4 12 2 10 8 C7 6 5 0 6 -8 Z"/>`,
    ].join('')
  } else {
    // A relaxed hand peeking out of a cuff, fingers softly together. Plan item 442 (critique: still a mitt): the back
    // of the hand with four separate, slim fingers in a soft fan (lacquered nails on a bare hand) and the thumb along
    // its side, the fingers' ends staggered like a real hanging hand.
    // A hanging hand passes its rotation plus 180 deg, so the fingers fall from the wrist under the cuff.
    body = [
      finger(-6, -4, -7.4, -17, skin, line, 4.6, bare),
      finger(-2, -5, -2.4, -20.5, skin, line, 4.8, bare),
      finger(2, -5, 2.6, -20, skin, line, 4.8, bare),
      finger(5.8, -4, 7, -16, skin, line, 4.4, bare),
      `<path fill="${skin}" stroke="${line}" stroke-width="1.4" stroke-linejoin="round" d="M-8.5 12 C-10.5 5 -10 -2 -8.5 -6 C-4 -8 4 -8 8.5 -6 C10 -1 10 5 8 11 C4 14.5 -4 15 -8.5 12 Z"/>`,
      `<path fill="${shade}" opacity="0.5" d="M-8.5 -6 C-10 0 -9.6 7 -7 12 C-5 6 -5.6 0 -6 -6.5 Z"/>`,
      brush([-4, -6], [-4.2, -3], [-4.4, 0], 0.2, 0.8, 0.2, crease, ' opacity="0.6"'),
      brush([0.2, -6.5], [0.2, -3.5], [0.2, -0.5], 0.2, 0.8, 0.2, crease, ' opacity="0.6"'),
      brush([4.4, -6], [4.6, -3], [4.8, 0], 0.2, 0.8, 0.2, crease, ' opacity="0.6"'),
      `<path fill="${skin}" stroke="${line}" stroke-width="1.3" stroke-linejoin="round" d="M-9 1 C-12.6 1.5 -13.4 6 -11.2 9.6 C-9.6 9 -8.6 6 -8.4 3 Z"/>`,
    ].join('')
  }
  const grow = fullFigure ? ` translate(0 12) scale(${kind === 'chin' ? 1.15 : FULL_HAND}) translate(0 -12)` : ''
  return `<g transform="translate(${x} ${y}) rotate(${rot})${grow}">${body}</g>`
}

/** Plan item 778: a gallery host's pointer through her fist at (x, y): an ebony rod a little behind the fist and `len`
 *  units ahead along angle `a` (radians), a gold ferrule at her grip and a brass tip (`[data-cath-tip]`). */
function galleryWand(x: number, y: number, a: number, len: number): string {
  const f = (n: number) => n.toFixed(1)
  const c = Math.cos(a), s = Math.sin(a)
  const bx = x - c * 10, by = y - s * 10
  const tx = x + c * len, ty = y + s * len
  return (
    `<g class="cath-wand">` +
    `<path fill="none" stroke="#14110E" stroke-width="7" stroke-linecap="round" d="M${f(bx)} ${f(by)} L${f(tx)} ${f(ty)}"/>` +
    `<path fill="none" stroke="#D9AE55" stroke-width="1.8" stroke-linecap="round" d="M${f(bx - s * 1.6)} ${f(by + c * 1.6)} L${f(tx - s * 1.6)} ${f(ty + c * 1.6)}" opacity="0.85"/>` +
    `<path fill="none" stroke="#C99A3E" stroke-width="6" stroke-linecap="butt" d="M${f(x + c * 11)} ${f(y + s * 11)} L${f(x + c * 15)} ${f(y + s * 15)}"/>` +
    `<circle data-cath-tip="" cx="${f(tx)}" cy="${f(ty)}" r="6" fill="#E2B85A" stroke="#6B4A1C" stroke-width="1.4"/>` +
    `<circle cx="${f(tx - c * 1.2 - s * 1.2)}" cy="${f(ty - s * 1.2 + c * 1.2)}" r="1.4" fill="#FFF3CF" opacity="0.85"/>` +
    `</g>`
  )
}

/** A wicker market basket with the week's produce: apples, greens and a loaf. Handle top at about y 396. */
function basket(): string {
  const body = 'M126 428 C160 420 240 420 274 428 L262 494 C228 502 172 502 138 494 Z'
  const weave = [436, 452, 468, 484].map((y) => `M${130 + (y - 428) * 0.18} ${y} Q200 ${y - 6} ${270 - (y - 428) * 0.18} ${y}`).join(' ')
  const ribs = [146, 166, 186, 206, 226, 246].map((x) => `M${x + 4} 426 Q${x + 2} 460 ${x + (x < 200 ? 6 : -2)} 498`).join(' ')
  const apple = (x: number, y: number, r: number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="#C9403F" stroke="#6E1E22" stroke-width="1.3"/><circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#F08A80" opacity="0.8"/><path fill="none" stroke="#4A2E18" stroke-width="1.4" stroke-linecap="round" d="M${x} ${y - r + 1} q1 -4 3 -5"/>`
  return `<path fill="none" stroke="#6B4A26" stroke-width="7" stroke-linecap="round" d="M146 428 C146 372 254 372 254 428"/>
<path fill="none" stroke="#C99A61" stroke-width="4" stroke-linecap="round" d="M146 428 C146 372 254 372 254 428"/>
<path fill="${C.leaf}" stroke="${C.leafDeep}" stroke-width="1.3" d="M150 426 C146 404 160 392 172 398 C170 410 166 420 150 426 Z M232 426 C238 400 256 396 262 404 C256 416 246 424 232 426 Z"/>
<path fill="#D9A55F" stroke="#7A5226" stroke-width="1.4" d="M196 426 C192 404 204 386 222 380 C232 378 236 386 232 394 C226 408 216 420 210 428 Z"/>
<path fill="none" stroke="#A8743A" stroke-width="1.2" stroke-linecap="round" d="M208 396 l8 4 M214 388 l7 4 M203 405 l7 4"/>
${apple(178, 418, 11)}${apple(160, 424, 9)}${apple(242, 420, 10)}
<path fill="#B98A4E" stroke="#5C3E1E" stroke-width="2" stroke-linejoin="round" d="${body}"/>
<path fill="none" stroke="#8A6234" stroke-width="2.2" d="${weave}"/>
<path fill="none" stroke="#8A6234" stroke-width="1.4" opacity="0.7" d="${ribs}"/>
<path fill="#D9AE72" stroke="#5C3E1E" stroke-width="1.8" d="M122 424 C160 414 240 414 278 424 L276 434 C240 426 160 426 124 434 Z"/>
<path fill="#5C3E1E" opacity="0.25" d="M138 494 C172 502 228 502 262 494 L264 484 C228 492 172 492 136 484 Z"/>`
}

/** Plan item 272: Runnel's galvanised watering can, held at her side by its top handle, the spout and rose to the
 *  viewer's right. Handle top at about (250, 396). */
function wateringCan(): string {
  const body = 'M206 418 C206 410 214 406 226 406 L270 406 C282 406 290 410 290 418 L292 486 C292 494 284 498 272 498 L224 498 C212 498 204 494 204 486 Z'
  return `<path fill="none" stroke="#3E4E52" stroke-width="6" stroke-linecap="round" d="M222 408 C222 384 278 384 278 408"/>
<path fill="none" stroke="#B9C9CC" stroke-width="3" stroke-linecap="round" d="M222 408 C222 384 278 384 278 408"/>
<path fill="#8FA4A8" stroke="#3E4E52" stroke-width="2" stroke-linejoin="round" d="M288 470 L340 420 L346 426 L294 482 Z"/>
<ellipse cx="344" cy="420" rx="8" ry="11" transform="rotate(-42 344 420)" fill="#B9C9CC" stroke="#3E4E52" stroke-width="1.8"/>
<path fill="none" stroke="#3E4E52" stroke-width="1" d="M340 418 l2 2 M345 415 l2 2 M346 422 l2 2"/>
<path fill="#9FB4B8" stroke="#3E4E52" stroke-width="2" stroke-linejoin="round" d="${body}"/>
<path fill="#D6E3E4" opacity="0.7" d="M214 418 C214 414 218 412 222 412 L226 412 L226 490 L222 490 C218 490 214 488 214 484 Z"/>
<path fill="none" stroke="#6E8488" stroke-width="2" d="M205 432 L291 432 M204 476 L292 476"/>
<ellipse cx="248" cy="407" rx="40" ry="4" fill="#6E8488" opacity="0.6"/>`
}

/** Plan item 272: Hedgerow's lane pennant, a swallowtail flag in hedge green with a gold leaf, on a pole held aloft. */
function lanePennant(): string {
  return `<path fill="none" stroke="#5C3E1E" stroke-width="4" stroke-linecap="round" d="M310 62 L310 300"/>
<circle cx="310" cy="60" r="4" fill="#E2B04A" stroke="#7A5226" stroke-width="1.2"/>
<path fill="${C.leaf}" stroke="${C.leafDeep}" stroke-width="1.8" stroke-linejoin="round" d="M312 68 C326 64 342 70 356 66 L346 88 L356 110 C342 114 326 108 312 112 Z"/>
<path fill="#E2B04A" stroke="#7A5226" stroke-width="1" d="M326 90 C328 80 336 76 340 78 C340 86 334 92 326 90 Z"/>`
}

/** Plan item 530: Hedgerow's seed packet, held up to show you: kraft paper with a crimped top, a printed panel of
 * a pea pod on its leaf and a hand-lettered band, tilted a little in her raised hand. */
function seedPacket(): string {
  return `<g transform="rotate(8 324 214)">
<path fill="#D9B27A" stroke="#7A5226" stroke-width="1.8" stroke-linejoin="round" d="M300 182 L348 182 L348 248 L300 248 Z"/>
<path fill="none" stroke="#7A5226" stroke-width="1.2" d="M300 188 L304 184 L308 188 L312 184 L316 188 L320 184 L324 188 L328 184 L332 188 L336 184 L340 188 L344 184 L348 188"/>
<rect x="305" y="194" width="38" height="34" rx="3" fill="#F3E6C8" stroke="#7A5226" stroke-width="1"/>
<path fill="${C.leaf}" stroke="${C.leafDeep}" stroke-width="1.2" d="M310 222 C312 208 324 202 336 204 C332 216 322 222 310 222 Z"/>
<path fill="#8DBA5A" stroke="${C.leafDeep}" stroke-width="1.2" d="M316 214 C322 204 334 200 340 202 C338 210 328 216 316 214 Z"/>
<circle cx="326" cy="207" r="2.4" fill="#B9DB86"/><circle cx="332" cy="205" r="2.4" fill="#B9DB86"/>
<path fill="none" stroke="#7A2E1E" stroke-width="2" stroke-linecap="round" d="M307 236 L341 236 M311 242 L335 242"/>
</g>`
}

function poseLayer(pose: CathPoseId, outfit: CathOutfit, layer: 'back' | 'front', pointAt?: number, wand?: number): string {
  const cl = CLOTH[outfit]
  // Plan item 442 (critique: the hanging hand read as a limp claw): her free hand in her jacket pocket, the forearm
  // angling in to it and the cuff disappearing under the pocket's flap (redrawn over it in the outfit's cloth).
  // The gown and the pinafore have no jacket pocket: her hand hangs at her side there.
  const restLeft = outfit === 'gown' || outfit === 'pinny'
    ? sleeve('M133 386 Q130 412 132 430', 22, cl, 'M131 424 Q132 428 132 431') + hand('rest', 133, 446, 188, cl)
    : sleeve('M133 386 Q122 418 146 445', 22, cl, '') +
    `<path fill="${cl.cuff}" stroke="${cl.line}" stroke-width="1.4" stroke-linejoin="round" d="M126 446 L169 451 L168 464 L127 459 Z"/>` +
    `<path fill="${cl.shade}" opacity="0.35" d="M127 459 L168 464 L168 467 L127 462 Z"/>` +
    // her thumb hooked over the pocket's edge
    (cl.glove ? '' : finger(150, 447, 160.5, 450.5, SKIN, C.skinLine, 6, false))
  switch (pose) {
    case 'clasped': {
      // Plan item 33: her hands folded at her waist, each on the end of its own sleeve: her right hand
      // (viewer's left) lies over her left, fingers across it. They used to be one skin oval with no
      // arms, which read as a blob in the half-length story frame.
      if (layer !== 'front') return ''
      const y = outfit === 'market' || outfit === 'trench' ? 380 : 404
      return (
        sleeve(`M128 306 Q120 ${y - 40} 158 ${y - 6} Q170 ${y + 2} 178 ${y + 5}`, 24, cl, `M171 ${y + 1} Q175 ${y + 3} 179 ${y + 5}`) +
        sleeve(`M272 306 Q280 ${y - 40} 242 ${y - 6} Q230 ${y + 2} 222 ${y + 5}`, 24, cl, `M229 ${y + 1} Q225 ${y + 3} 221 ${y + 5}`) +
        hand('rest', 207, y + 7, -84, cl) +
        hand('rest', 193, y + 9, 80, cl)
      )
    }
    case 'present':
      // Plan item 961: presenting, a host's gesture: her left arm (the viewer's right) opens out from the elbow at her
      // waist, palm up and fingers out toward the thing she shows; the other hand in her pocket.
      return layer === 'back'
        ? restLeft + sleeve('M266 300 Q292 352 316 370', 24, cl, 'M309 366 Q313 368 317 371') + hand('open', 331, 372, 70, cl)
        : ''
    case 'wave':
      // Her left hand (viewer's right) raised in a hello, palm out; the other hand relaxed at her side.
      return layer === 'back'
        ? restLeft + sleeve('M266 300 Q296 322 308 336 Q318 300 320 262', 24, cl, 'M319 272 Q320 266 320 260') + hand('open', 322, 238, 10, cl)
        : ''
    case 'point':
      if (layer === 'back' && pointAt !== undefined && Number.isFinite(pointAt)) {
        // Plan item 122: the arm reaches from her shoulder toward a thing on screen, the finger along it.
        const held = wand !== undefined && Number.isFinite(wand) && wand > 0
        const a = (Math.min(Math.max(pointAt, -85), held ? 60 : 15) * Math.PI) / 180
        const sx = 266, sy = 300, len = 58
        const ex = sx + Math.cos(a) * len, ey = sy + Math.sin(a) * len
        // A soft elbow, bent below the straight line.
        const qx = sx + Math.cos(a) * len * 0.5 - Math.sin(a) * 10, qy = sy + Math.sin(a) * len * 0.5 + Math.cos(a) * 10
        const cx = ex - Math.cos(a) * 8, cy = ey - Math.sin(a) * 8
        const f = (n: number) => n.toFixed(1)
        return (
          restLeft +
          sleeve(`M${sx} ${sy} Q${f(qx)} ${f(qy)} ${f(ex)} ${f(ey)}`, 24, cl, `M${f(cx)} ${f(cy)} L${f(ex)} ${f(ey)}`) +
          (held
            ? galleryWand(ex + Math.cos(a) * 16, ey + Math.sin(a) * 16, a, wand!) +
              `<g data-cath-hand="">${hand('grip', +f(ex + Math.cos(a) * 16), +f(ey + Math.sin(a) * 16), +f((a * 180) / Math.PI + 90), cl)}</g>`
            : `<g data-cath-hand="">${hand('point', +f(ex + Math.cos(a) * 16), +f(ey + Math.sin(a) * 16), +f((a * 180) / Math.PI + 90), cl)}</g>`)
        )
      }
      // A raised finger up and out to the viewer's right ("here's the thing"), kept inside the bust frame.
      return layer === 'back'
        ? restLeft + sleeve('M266 300 Q294 322 304 330 Q304 302 298 280', 24, cl, 'M300 288 Q299 284 298 279') + hand('point', 303, 264, 24, cl)
        : ''
    case 'walk':
      // Plan item 292: arms swinging with the stride, her right (viewer's left) forward, her left back.
      return layer === 'back'
        ? sleeve('M134 300 Q118 350 116 400 Q116 418 118 428', 22, cl, 'M117 420 Q118 426 118 432') +
            hand('rest', 119, 446, 194, cl) +
            sleeve('M266 300 Q286 348 296 392 Q300 406 302 414', 22, cl, 'M300 406 Q302 412 303 418') +
            hand('rest', 305, 432, 158, cl)
        : ''
    case 'cheer':
      // Both fists up in a V.
      return layer === 'back'
        ? sleeve('M136 298 Q108 278 102 248 Q96 216 92 192', 24, cl, 'M93 200 Q92 194 92 188') +
            sleeve('M264 298 Q292 278 298 248 Q304 216 308 192', 24, cl, 'M307 200 Q308 194 308 188') +
            hand('fist', 90, 172, -12, cl) +
            hand('fist', 310, 172, 12, cl)
        : ''
    case 'basket':
      // Market day: both hands on the handle of a laden basket in front of her.
      return layer === 'front'
        ? sleeve('M128 306 Q118 360 148 392 Q158 400 164 404', 24, cl, 'M158 400 Q162 403 165 405') +
            sleeve('M272 306 Q282 360 252 392 Q242 400 236 404', 24, cl, 'M242 400 Q238 403 235 405') +
            basket() +
            hand('grip', 168, 392, -70, cl) +
            hand('grip', 232, 392, 70, cl)
        : ''
    case 'thinking':
      // One arm across her waist, the other elbow resting on it, a hand at her chin.
      return layer === 'front'
        ? sleeve('M128 322 Q140 398 190 400 Q220 400 244 392', 24, cl, 'M236 395 Q241 393 246 391') +
            hand('rest', 254, 390, -88, cl) +
            sleeve('M272 304 Q282 362 252 392 Q244 316 234 258', 22, cl, 'M236 266 Q235 262 234 256') +
            hand('chin', 224, 236, -64, cl)
        : ''
    case 'can':
      // Plan item 272: Runnel's morning round: the watering can at her side in her left hand, the other at rest.
      return layer === 'back'
        ? restLeft
        : sleeve('M272 306 Q286 350 262 384 Q256 392 252 396', 24, cl, 'M256 391 Q254 394 252 397') + wateringCan() + hand('grip', 250, 394, 20, cl)
    case 'flag':
      // Plan item 272: Hedgerow's lane: a pennant held up on its pole, the other hand at rest.
      return layer === 'back'
        ? restLeft + lanePennant() + sleeve('M264 298 Q292 278 298 248 Q304 216 308 192', 24, cl, 'M307 200 Q308 194 308 188') + hand('fist', 310, 172, 12, cl)
        : ''
    case 'packet':
      // Plan item 530: Hedgerow's planting: her left hand raised with a seed packet held up to show you, the other at rest.
      return layer === 'back'
        ? restLeft + sleeve('M266 300 Q296 322 308 336 Q318 300 320 266', 24, cl, 'M319 274 Q320 268 320 262') + seedPacket() + hand('grip', 320, 252, 6, cl)
        : ''
    case 'hip':
      // Plan item 524: a hand on her hip, the elbow out in a triangle (the stance a full-length figure reads as
      // confident in), the other hand in her pocket.
      return layer === 'back'
        ? restLeft +
            sleeve('M266 300 Q306 326 320 366 Q308 398 274 420', 24, cl, 'M282 414 Q278 417 273 421') +
            hand('rest', 264, 426, -112, cl)
        : ''
    case 'crossed':
      // Arms folded: the far forearm tucked under, the near one on top with its hand on her other arm.
      return layer === 'front'
        ? sleeve('M272 312 Q272 372 236 386 Q194 398 154 384', 24, cl, 'M162 387 Q158 386 154 384') +
            sleeve('M128 312 Q128 368 164 380 Q206 392 246 374', 24, cl, 'M238 378 Q242 376 246 374') +
            hand('fist', 254, 366, 70, cl)
        : ''
  }
}
