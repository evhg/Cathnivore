// Cath hosts Runnel (VISION.md: she is the face of every game). She greets each day's puzzle with a line
// that changes daily, reacts as the water spreads, and celebrates the win. Lines follow SPEC 3.2's voice:
// short, specific, dry, warm, with at most the odd exclamation mark.

import { cathSvg, type CathExpression, type CathPoseId } from '../../../shared/cath/cath'
import { cathSceneSvg, type CathMoment } from '../../../shared/cath/scene'
import { chosenOutfit } from '../../../shared/cath/wardrobe'
import { chosenPin } from '../../../shared/cath/pins'

const GREETINGS = [
  "Right then. The spring's running and the fields are thirsty. Let's fix that.",
  "Bea drew today's field plan. I've kept the pipes. You keep the water moving.",
  'Market day. Nothing sells like a well-watered cabbage.',
  "Coffee's on. Channels are crooked. You know the drill.",
  "Somebody from Hollowell called this land 'underperforming'. Let's prove them wrong.",
  'Rain forecast: none. Your job: everything.',
  // (plan item 798: '{day}' is today's weekday; the line said Tuesday on every day it came round)
  'A tidy runnel is a happy farm. A happy farm is a quiet {day}.',
  "The carrots have been very patient. They'd like a drink now, please.",
  "I timed myself on this one. I'm not telling you my time.",
  'Every field, no spills. Easy to say. Lovely to do.',
]

// (each about the same length: a practice greeting that wrapped to a third line pushed a phone's board 11 px down,
// past runnel-practice's 260 px, on one load in three)
const PRACTICE = [
  "Practice round. I'm only counting a little.",
  'Warm-up field. Stretch those tapping fingers.',
  'A spare field. Treat it like the real thing.',
]

export interface HostView {
  /** `veteran` false (no daily solved yet): plan item 934, no 'You know the drill' before a first solved day. */
  greet(daily: boolean, dayNumber: number, veteran?: boolean): void
  /** After a tap: the share of the board that is wet, whether it is solved, and (plan item 122) how many
   *  fields are watered and whether any channel spills, so her face follows the water. */
  react(fraction: number, solved: boolean, fields?: number, spilling?: boolean): void
  /** A line of her own (the first-visit lesson). */
  say(expression: CathExpression, text: string): void
  /** Plan item 122: the angle (SVG degrees) from the valley figure's shoulder to the glowing tile; with
   *  `always`, she points at it whatever the water is doing (the lesson's target). */
  aim(degrees: number | null, always?: boolean): void
  /** Plan item 430: redraw the valley figure if the layout's framing changed (full length at D, half on a phone). */
  frame(): void
}

/** Plan item 188: the half-length figure ends flat at the hips, so in the valley something stands in front of that
 *  cut. Plan item 329: a wooden footbridge over the stream (it was a grey drystone wall in mid-field): she leans on its
 *  handrail (`vw-cope`, above the cut), its boarded parapet (`vw-wall`) on posts, the deck's edge, the stream running
 *  under it, and the verge down to the frame. Plan item 351: the parapet is a grained top board over the cut, then
 *  open spindles and a mid rail with the valley showing between (it read as a flat brown box). Plan item 369: the deck
 *  arches over the stream between stone abutments, so at a glance it reads as a bridge, not a crate front. */
const VALLEY_WALL = `<svg class="valley-wall" viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true" focusable="false">
<path class="vw-verge" d="M0 60 L0 47 Q18 38 46 40 L154 40 Q184 38 200 47 L200 60 Z"/>
<path class="vb-water" d="M0 51 Q40 47 90 50 T200 49 L200 57 Q150 54 100 56 T0 56 Z"/>
<path class="vb-ripple" d="M24 53 q6 -2 12 0 M118 52 q6 -2 12 0 M164 53 q5 -2 10 0"/>
<path class="vw-wall" d="M13 28 L14 12 L186 12 L187 28 Z"/>
<path class="vw-joint" d="M18 17 H60 M70 21 H120 M132 16 H182 M24 24 H92 M110 25 H176"/>
<path class="vb-rail" d="M12 34 H188 V38 H12 Z"/>
<path class="vb-spindle" d="M27 28 h4 v17.5 h-4 Z M44 28 h4 v16.2 h-4 Z M61 28 h4 v15.3 h-4 Z M78 28 h4 v14.7 h-4 Z M116 28 h4 v14.7 h-4 Z M133 28 h4 v15.2 h-4 Z M150 28 h4 v16.1 h-4 Z M167 28 h4 v17.3 h-4 Z"/>
<path class="vb-arch" d="M14 52 Q100 41 186 52 Q100 55 14 52 Z"/>
<path class="vb-deck" d="M4 47 Q100 36 196 47 L194 52 Q100 41 6 52 Z"/>
<path class="vb-stone" d="M0 45 L15 46 L17 58 L0 58 Z M200 45 L185 46 L183 58 L200 58 Z"/>
<path class="vb-course" d="M1 50 H15 M2 54 H16 M8 46 V50 M10 54 V58 M199 50 H185 M198 54 H184 M192 46 V50 M190 54 V58"/>
<path class="vb-post" d="M10 4 h8 v42 h-8 Z M96 4 h8 v34 h-8 Z M182 4 h8 v42 h-8 Z"/>
<path class="vw-cope" d="M8 10 Q8 5 14 5 L186 5 Q192 5 192 10 L192 12 L8 12 Z"/>
<path class="vw-tuft" d="M2 52 l3 -9 l2 9 l3 -10 l3 10 Z M192 52 l3 -10 l2 10 l3 -8 l2 8 Z"/>
</svg>`

/** Plan item 430: at D she stands full length in the meadow by the stream (the footbridge over her hips read as a box
 *  however it was drawn: items 329, 351, 369). The valley's own grass is her ground: in front of her boots only a
 *  few tufts of uneven height, two seed heads and a poppy, so she stands in the grass, not on a ledge. The phone's
 *  half figure keeps the footbridge. */
const VALLEY_BANK = `<svg class="valley-bank" viewBox="0 0 120 24" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">
<ellipse class="vk-shade" cx="60" cy="20" rx="44" ry="3.4"/>
<path class="vk-stem" d="M14 22 q1 -9 -1 -15 M104 22 q-1 -8 2 -14 M97 22 q1 -6 -1 -10"/>
<path class="vk-head" d="M10.5 6 a2.6 2.1 0 1 0 5.2 0 a2.6 2.1 0 1 0 -5.2 0 M103.5 7 a2.6 2.1 0 1 0 5.2 0 a2.6 2.1 0 1 0 -5.2 0"/>
<path class="vk-bloom" d="M94.6 11 a1.8 1.8 0 1 0 3.6 0 a1.8 1.8 0 1 0 -3.6 0"/>
<path class="vw-tuft" d="M4 23 l3 -11 l2 11 l3 -13 l3 13 Z M20 23 l2 -7 l2 7 l2 -9 l2 9 Z M36 23 l2 -5 l2 5 l2 -7 l2 7 Z M48 23 l2 -6 l1.5 6 l2 -4 l1.5 4 Z M66 23 l1.5 -4 l1.5 4 l2 -6 l2 6 Z M78 23 l2 -7 l2 7 l2 -5 l2 5 Z M90 23 l2 -9 l2 9 l2 -6 l2 6 Z M106 23 l3 -12 l2 12 l3 -9 l2 9 Z"/>
</svg>`

export function createHost(face: HTMLElement, line: HTMLElement, stage?: HTMLElement | null, onLine?: () => void): HostView {
  let current: CathExpression | null = null
  let fieldsWet = 0
  let milestone = 0
  let shown = ''
  let wet = 0
  let pose: CathPoseId = 'clasped'
  let aimAt: number | null = null
  let aimAlways = false
  // Plan item 70: Cath stands in the valley too, half length by the stream. She looks round when the water
  // reaches a new field, and waves at a solve.
  // (Plan item 694: not where she hosts from the rail's foot at half length.)
  const fullAtD = () => matchMedia('(min-width: 1100px) and (min-height: 640px)').matches && document.querySelector('.app[data-rail-cath]') === null
  let framed: 'full' | 'half' | '' = ''
  // Plan item 458: on an upright phone the dock's portrait is her half figure (waist up, in the pose the valley figure
  // would take: pointing as the water runs, a cheer, a wave at the solve), standing at the board's foot-left over its
  // frame (styles.css), not a 52 px face in a tile.
  const phoneDock = () => matchMedia('(max-width: 600px) and (orientation: portrait) and (min-height: 700px)').matches
  const drawFace = (expression: CathExpression) => {
    const dock = phoneDock()
    const p: CathPoseId = aimAlways && pose !== 'wave' ? 'point' : pose
    face.dataset.framing = dock ? 'half' : 'face'
    face.dataset.pose = dock ? p : ''
    face.innerHTML = dock
      ? cathSvg({ framing: 'half', expression, pose: p, pointAt: p === 'point' ? -40 : undefined, outfit: chosenOutfit(), pin: chosenPin(), animate: true })
      : cathSvg({ framing: 'face', expression, outfit: chosenOutfit(), pin: chosenPin(), animate: true })
    face.dataset.expression = expression
  }
  const drawStage = (expression: CathExpression) => {
    if (phoneDock() || face.dataset.framing === 'half') drawFace(expression)
    if (!stage) return
    const framing = fullAtD() ? 'full' : 'half'
    framed = framing
    stage.dataset.framing = framing
    const p: CathPoseId = aimAlways && aimAt !== null && pose !== 'wave' ? 'point' : pose
    stage.dataset.expression = expression
    // Plan item 268: her mood as a word a test (and the CSS) can read: delighted, worried, wink or calm.
    stage.dataset.mood = expression === 'delighted' || expression === 'worried' || expression === 'wink' ? expression : 'calm'
    stage.dataset.pose = p
    const pointAt = p === 'point' && aimAt !== null ? aimAt : undefined
    // What the art draws (cath.ts clamps the arm to -85..15 degrees), so a test reads the real aim.
    stage.dataset.aim = pointAt === undefined ? '' : Math.min(Math.max(pointAt, -85), 15).toFixed(1)
    stage.innerHTML =
      cathSvg({ framing, expression, pose: p, pointAt, outfit: chosenOutfit(), pin: chosenPin(), animate: true }) +
      (framing === 'full' ? VALLEY_BANK : stage.closest?.('.rail-host') ? '' : VALLEY_WALL)
  }
  const look = () => {
    if (!stage) return
    stage.classList.remove('look')
    void stage.offsetWidth
    stage.classList.add('look')
  }
  const show = (expression: CathExpression, text: string) => {
    if (expression !== current) {
      // (on a phone drawStage draws the dock's figure)
      if (!phoneDock()) drawFace(expression)
      current = expression
      drawStage(expression)
    }
    line.textContent = text
    // Plan item 835: a line tapped away on a phone (it docks over the valley's foot) comes back with her next one.
    if (text !== shown) delete line.parentElement?.dataset.hushed
    if (text !== shown && shown) {
      face.classList.remove('perk')
      void face.offsetWidth
      face.classList.add('perk')
    }
    shown = text
    onLine?.()
  }
  // Plan item 122: the valley figure's face follows the water between her lines: a smirk on a tap, delight as
  // the front reaches a new field, worry while a channel spills, delight on the solve.
  const mood = (expression: CathExpression) => {
    if (expression === current) return
    current = expression
    if (!phoneDock()) drawFace(expression)
    drawStage(expression)
  }
  return {
    greet(daily, dayNumber, veteran = true) {
      milestone = 0
      wet = 0
      fieldsWet = 0
      pose = 'clasped'
      current = null
      const pool = daily ? GREETINGS : PRACTICE
      const day = new Date().toLocaleDateString('en-GB', { weekday: 'long' })
      let at = (dayNumber - 1 + pool.length * 10) % pool.length
      if (!veteran && pool[at]!.includes('You know the drill')) at = (at + 1) % pool.length
      show('smirk', pool[at]!.replace('{day}', day))
    },
    say(expression, text) {
      show(expression, text)
    },
    frame() {
      if (framed && framed !== (fullAtD() ? 'full' : 'half')) drawStage(current ?? 'smirk')
      else if (current && (face.dataset.framing === 'half') !== phoneDock()) drawFace(current)
    },
    aim(degrees, always = false) {
      const moved = degrees === null || aimAt === null ? degrees !== aimAt : Math.abs(degrees - aimAt) > 3
      if (!moved && always === aimAlways) return
      aimAt = degrees
      aimAlways = always
      if (pose === 'point' || always) drawStage(current ?? 'smirk')
    },
    react(fraction, solved, fields = 0, spilling = false) {
      if (fraction > wet && !solved) look()
      wet = fraction
      const reached = fields > fieldsWet
      fieldsWet = fields
      // Plan item 268: her body reacts with her face: a hand to her chin while a channel spills, a cheer as the water
      // reaches a new field, a wave on the solve; otherwise pointing along the flow once it's under way.
      const nextPose: CathPoseId = solved ? 'wave' : spilling ? 'thinking' : reached ? 'cheer' : fraction >= 0.4 ? 'point' : 'clasped'
      if (nextPose !== pose) {
        pose = nextPose
        drawStage(current ?? 'smirk')
      }
      if (solved) {
        // Plan item 411: delighted, and the water on its way down the ditch to Bea's garden.
        show('delighted', "Every field watered, not a drop spilled. There it goes, down to Bea's beds.")
        milestone = 3
      } else if (fraction >= 0.75 && milestone < 2) {
        show(spilling ? 'worried' : 'delighted', "Nearly there. I can hear the lettuces cheering.")
        milestone = 2
      } else if (fraction >= 0.4 && milestone < 1) {
        show(spilling ? 'worried' : 'determined', "That's the idea. Keep it flowing.")
        milestone = 1
      } else {
        mood(spilling ? 'worried' : reached ? 'delighted' : 'smirk')
      }
    },
  }
}

export function cathMarkup(expression: CathExpression, framing: 'face' | 'bust' | 'half' = 'bust'): string {
  return cathSvg({ framing, expression, outfit: chosenOutfit(), pin: chosenPin(), animate: true })
}

/** Cath posed for a moment (win card hop, etc.) in the player's chosen outfit. */
export function cathMoment(moment: CathMoment, framing: 'face' | 'bust' | 'half' = 'bust'): string {
  return cathSceneSvg(moment, { framing, outfit: chosenOutfit() })
}

/** Plan item 906: the valley's small walking Cath, full length, in the player's outfit. */
export function cathWalker(pose: CathPoseId, expression: CathExpression = 'smirk'): string {
  return cathSvg({ framing: 'full', expression, pose, outfit: chosenOutfit(), pin: chosenPin() })
}
