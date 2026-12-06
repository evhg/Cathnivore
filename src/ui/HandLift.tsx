import { useEffect, useRef, useState } from 'react'

// Plan item 895: on an upright phone a hand card held still for HOLD_MS is lifted out of the hand to read: a copy of it
// rises over the board, LIFT_W px wide (the row's cards are ~110), with a Play key that plays the real card and a
// Close key. A plain tap still plays at once (the tutorial teaches tap-to-play); a swipe or a drag cancels the hold.
// The copy is a snapshot: each node's computed style is copied onto it (CSSOM, CSP-safe), so it looks the same away
// from the hand's selectors. The 'i' key keeps its own job.
export const HOLD_MS = 380
export const LIFT_W = 176
const MOVE = 8

function snapshot(src: Element): Element {
  const out = src.cloneNode(true) as Element
  const a = [src, ...Array.from(src.querySelectorAll('*'))]
  const b = [out, ...Array.from(out.querySelectorAll('*'))]
  a.forEach((el, i) => {
    const to = b[i] as HTMLElement | SVGElement | undefined
    if (!to?.style) return
    const cs = getComputedStyle(el)
    for (let k = 0; k < cs.length; k++) {
      const p = cs[k]!
      if (p.startsWith('transition') || p.startsWith('animation')) continue
      to.style.setProperty(p, cs.getPropertyValue(p))
    }
    to.removeAttribute('id')
  })
  const top = out as HTMLElement
  for (const p of ['translate', 'rotate', 'scale', 'transform', 'transform-origin', 'box-shadow', 'filter', 'margin-left', 'margin-right', 'margin-inline-start', 'margin-inline-end', 'position', 'left', 'right', 'top', 'z-index']) top.style.removeProperty(p)
  top.style.setProperty('margin', '0')
  top.style.setProperty('position', 'relative')
  return out
}

export default function HandLift() {
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [held, setHeld] = useState<HTMLElement | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const veilDown = useRef(false)
  const [box, setBox] = useState<{ x: number; bottom: number; k: number; w: number; h: number } | null>(null)
  useEffect(() => {
    const row = host?.parentElement?.querySelector<HTMLElement>(':scope > .actions')
    if (!row) return
    let timer = 0
    let start: { x: number; y: number; card: HTMLElement } | null = null
    let swallowUntil = 0
    const clear = () => {
      clearTimeout(timer)
      timer = 0
      start = null
    }
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 || !matchMedia('(max-width: 599.98px) and (orientation: portrait)').matches) return
      const t = e.target as HTMLElement
      const card = t.closest<HTMLElement>('.action-item[data-hand-card]')
      if (!card || card.parentElement !== row || t.closest('.tooltip-trigger') || card.hasAttribute('data-cut-right')) return
      if (!card.querySelector('button:not([disabled])')) return
      start = { x: e.clientX, y: e.clientY, card }
      timer = window.setTimeout(() => {
        if (!start) return
        swallowUntil = performance.now() + 1500
        setHeld(start.card)
        start = null
      }, HOLD_MS)
    }
    const onMove = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE) clear()
    }
    // the release after a hold doesn't also play the card (nor end a drag that never moved)
    const onClick = (e: MouseEvent) => {
      // (the Play key's own click() is untrusted and passes)
      if (e.isTrusted && performance.now() < swallowUntil) {
        swallowUntil = 0
        e.preventDefault()
        e.stopPropagation()
      }
    }
    const onUp = (e: PointerEvent) => {
      clear()
      if (performance.now() < swallowUntil) {
        // keep the click swallow armed; the click follows the pointerup
        e.preventDefault()
      }
    }
    row.addEventListener('pointerdown', onDown, true)
    row.addEventListener('pointermove', onMove, true)
    row.addEventListener('pointerup', onUp, true)
    row.addEventListener('pointercancel', clear, true)
    row.addEventListener('scroll', clear, { passive: true })
    row.addEventListener('click', onClick, true)
    const noMenu = (e: Event) => start && e.preventDefault()
    row.addEventListener('contextmenu', noMenu)
    return () => {
      clear()
      row.removeEventListener('pointerdown', onDown, true)
      row.removeEventListener('pointermove', onMove, true)
      row.removeEventListener('pointerup', onUp, true)
      row.removeEventListener('pointercancel', clear, true)
      row.removeEventListener('scroll', clear)
      row.removeEventListener('click', onClick, true)
      row.removeEventListener('contextmenu', noMenu)
    }
  }, [host])
  useEffect(() => {
    const el = stage.current
    if (!held || !el) return
    const copy = snapshot(held)
    copy.setAttribute('inert', '')
    copy.setAttribute('aria-hidden', 'true')
    el.replaceChildren(copy)
    const r = held.getBoundingClientRect()
    const w = held.offsetWidth
    const h = held.offsetHeight
    const k = LIFT_W / w
    const row = held.parentElement!.getBoundingClientRect()
    setBox({ x: Math.min(Math.max(8, r.left + r.width / 2 - LIFT_W / 2), innerWidth - 8 - LIFT_W), bottom: innerHeight - row.top + 6, k, w, h })
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setHeld(null)
    // any new press outside the lifted card (another card, the board, the bar) puts it back
    const away = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest?.('.hand-lift')) setHeld(null)
    }
    document.addEventListener('keydown', esc)
    document.addEventListener('pointerdown', away, true)
    return () => {
      document.removeEventListener('keydown', esc)
      document.removeEventListener('pointerdown', away, true)
      el.replaceChildren()
    }
  }, [held])
  // the card left the hand (played by someone else, the turn ended): the lift goes with it
  useEffect(() => {
    if (!held) return
    const t = window.setInterval(() => !held.isConnected && setHeld(null), 250)
    return () => clearInterval(t)
  }, [held])
  const name = held ? (held.querySelector('.action-label')?.textContent ?? '').replace(/\s+/g, ' ').trim() : ''
  const style = (s: HTMLElement | null) => {
    if (!s || !box) return
    s.style.setProperty('--lift-x', `${box.x}px`)
    s.style.setProperty('--lift-bottom', `${box.bottom}px`)
    s.style.setProperty('--lift-k', String(box.k))
    s.style.setProperty('--lift-w', `${box.w}px`)
    s.style.setProperty('--lift-h', `${box.h}px`)
  }
  return (
    <div ref={setHost} className="hand-lift-host">
      {held && (
        // (the hold's own release lands here as a click: only a press that starts on the veil closes it)
        <div
          className="hand-lift-veil"
          data-testid="hand-lift-veil"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) veilDown.current = true
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && veilDown.current) setHeld(null)
            veilDown.current = false
          }}
        >
          <div ref={style} className="hand-lift" data-testid="hand-lift" role="dialog" aria-label={`${name}, held up`} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()} data-ready={box ? '' : undefined}>
            <div className="hand-lift-card" ref={stage} />
            <div className="hand-lift-keys">
              <button type="button" className="hand-lift-close" onClick={() => setHeld(null)}>
                Close
              </button>
              <button
                type="button"
                className="primary hand-lift-play"
                autoFocus
                onClick={() => {
                  const b = held.querySelector<HTMLButtonElement>('button:not([disabled])')
                  setHeld(null)
                  b?.click()
                }}
              >
                Play
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
