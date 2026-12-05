import { useEffect, useRef, useState } from 'react'
import { playCues } from '../platform/sound'
import { ARRIVE_MS, ARRIVE_PHONE_MS, ARRIVE_STILL_MS, centreOf, figFlight, flipFrom, takeArrival, type ArrivalCapture } from './tableArrival'

// Plan item 865: the table's half of Quick Game's opening (tableArrival.ts). It renders a layer over the table that
// holds the flying portraits and takes a tap or a key to skip; `data-opening` reads 'wait' (the table still
// mounting), 'run' (moving), then 'done'. Every motion is a Web Animation on elements the table already drew (the
// board's frame, its pieces), so the game itself is untouched and a skip is `finish()` on each. SVG pieces animate the individual `scale` property, which composes
// with their `transform` attribute instead of replacing it. The table is its own lazy chunk, so the layer waits for
// its board to be in the DOM (a MutationObserver fires before that frame paints).

const EASE = 'cubic-bezier(0.3, 0.7, 0.3, 1)'
/** If the table hasn't drawn its board by then, the arrival gives up (the table simply shows). */
const WAIT_MS = 4000

interface Table {
  game: Element
  wrap: HTMLElement
  board: Element
}

function boxOf(el: Element): { left: number; top: number; width: number; height: number } {
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}

/** Every element beside the path from `el` up to `root`: the rest of the table, which fades in around the board. */
function around(el: Element, root: Element): Element[] {
  const out: Element[] = []
  for (let node: Element | null = el; node && node !== root && node.parentElement; node = node.parentElement) {
    for (const sib of node.parentElement.children) if (sib !== node) out.push(sib)
    if (node.parentElement === root) break
  }
  return out
}

function tableOf(): Table | null {
  const game = document.querySelector('.game-layout')
  const wrap = document.querySelector<HTMLElement>('.game-layout .map-wrap')
  const board = wrap?.querySelector('svg.map') ?? wrap?.querySelector('svg')
  return game && wrap && board ? { game, wrap, board } : null
}

/** Starts every animation of the arrival on the drawn table; returns them and its length. */
function play(capture: ArrivalCapture, layer: HTMLElement | null, { game, wrap, board }: Table): { list: Animation[]; T: number } {
  const list: Animation[] = []
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('no-animations')
  const T = still ? ARRIVE_STILL_MS : matchMedia('(max-width: 599px)').matches ? ARRIVE_PHONE_MS : ARRIVE_MS
  if (still) {
    // Reduced motion: a crossfade only, no transform anywhere.
    list.push(game.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T, easing: 'linear', fill: 'backwards' }))
    return { list, T }
  }
  // Measure everything at rest before anything moves.
  const host = boxOf(wrap)
  const to = boxOf(board)
  const flip = capture.board ? flipFrom(capture.board, to, host) : { x: 0, y: Math.round(host.height * 0.04), scale: 0.94 }
  const token = Math.max(28, Math.min(56, to.width * 0.1))
  const figs = capture.figs.map((f) => {
    const home = board.querySelector(`[data-region="${f.home}"]`)
    // the portrait lands on their stall in that region (else the region's middle, else the board's)
    const stall = home?.querySelector('.piece-slot[data-piece="stall"]')
    return { f, home, target: centreOf(boxOf(stall ?? home ?? board)) }
  })
  const corp = [...wrap.querySelectorAll<SVGElement>('.piece-slot:not([data-piece="stall"])')]

  // The Setup's board lifts and settles into the table's; the rest of the table fades in around it.
  list.push(
    wrap.animate(
      [
        { transform: `translate(${flip.x}px, ${flip.y}px) scale(${flip.scale})`, transformOrigin: '0 0' },
        { transform: 'translate(0px, 0px) scale(1)', transformOrigin: '0 0' },
      ],
      { duration: T * 0.62, easing: EASE, fill: 'backwards' },
    ),
  )
  for (const el of around(wrap, game)) list.push(el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T * 0.5, delay: T * 0.3, easing: 'ease-out', fill: 'backwards' }))

  // Each picked producer's portrait shrinks onto their home region and lands with a small overshoot; their stall pops.
  for (const { f, home, target } of figs) {
    if (!layer) break
    const ghost = document.createElement('div')
    ghost.className = 'table-arrival-fig'
    ghost.dataset.producer = f.producer
    Object.assign(ghost.style, { left: `${f.box.left}px`, top: `${f.box.top}px`, width: `${f.box.width}px`, height: `${f.box.height}px` })
    ghost.appendChild(f.node)
    layer.appendChild(ghost)
    const fl = figFlight(f.box, target, token)
    const at = (s: number) => `translate(${fl.dx}px, ${fl.dy}px) scale(${Math.round(fl.scale * s * 1000) / 1000})`
    list.push(
      ghost.animate(
        [
          { transform: 'translate(0px, 0px) scale(1)', borderRadius: '18%', opacity: 1 },
          { transform: at(1.2), borderRadius: '50%', opacity: 1, offset: 0.7 },
          { transform: at(0.94), borderRadius: '50%', opacity: 1, offset: 0.84 },
          { transform: at(1), borderRadius: '50%', opacity: 0 },
        ],
        { duration: T, easing: EASE, fill: 'forwards' },
      ),
    )
    for (const stall of home?.querySelectorAll<SVGElement>('.piece-slot[data-piece="stall"]') ?? []) {
      Object.assign(stall.style, { transformBox: 'fill-box', transformOrigin: '50% 100%' })
      list.push(
        stall.animate(
          [
            { scale: '0.5', opacity: 0 },
            { scale: '1.18', opacity: 1, offset: 0.6 },
            { scale: '1', opacity: 1 },
          ],
          { duration: T * 0.3, delay: T * 0.68, easing: 'ease-out', fill: 'backwards' },
        ),
      )
    }
  }
  // Hollowell's first pieces snap in with no flight: short and hard, a few ms apart.
  corp.forEach((el, i) => {
    Object.assign(el.style, { transformBox: 'fill-box', transformOrigin: '50% 100%' })
    list.push(
      el.animate(
        [
          { scale: '1.3', opacity: 0 },
          { scale: '1', opacity: 1 },
        ],
        { duration: 130, delay: T * 0.55 + Math.min(i, 12) * 14, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'backwards' },
      ),
    )
  })
  playCues(['paperSlide'])
  return { list, T }
}

export default function TableArrival() {
  const [capture] = useState<ArrivalCapture | null>(() => takeArrival())
  const [phase, setPhase] = useState<'wait' | 'run' | 'done'>(capture ? 'wait' : 'done')
  const layer = useRef<HTMLDivElement>(null)
  const anims = useRef<Animation[]>([])

  useEffect(() => {
    if (!capture) return
    let timer = 0
    let live = true
    let obs: MutationObserver | null = null
    const go = (): boolean => {
      const table = tableOf()
      if (!table) return false
      obs?.disconnect()
      const { list } = play(capture, layer.current, table)
      anims.current = list
      window.clearTimeout(timer)
      // 'run' from the frame the motion starts (the table's first render can hold a slow device's main thread
      // first), done when every animation has (pausing them holds it); a skip finishes them all
      void Promise.allSettled(list.map((a) => a.ready)).then(() => live && setPhase((p) => (p === 'wait' ? 'run' : p)))
      void Promise.allSettled(list.map((a) => a.finished)).then(() => live && setPhase('done'))
      return true
    }
    if (!go()) {
      obs = new MutationObserver(() => void go())
      obs.observe(document.body, { childList: true, subtree: true })
      timer = window.setTimeout(() => setPhase('done'), WAIT_MS)
    }
    return () => {
      live = false
      obs?.disconnect()
      window.clearTimeout(timer)
    }
  }, [capture])

  useEffect(() => {
    if (phase === 'done') return
    const key = () => setPhase('done')
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [phase])

  useEffect(() => {
    if (phase !== 'done') return
    for (const a of anims.current) a.finish()
    anims.current = []
    layer.current?.replaceChildren()
  }, [phase])

  return <div ref={layer} className="table-arrival" data-opening={phase} aria-hidden="true" onPointerDown={phase !== 'done' ? () => setPhase('done') : undefined} />
}
