import { useEffect, useState } from 'react'
import { handView, handViewLabel, type HandView } from './handCount'

// Plan item 895: the phone hand's count plate, docked on the hand's top edge: '‹ 3-5 of 6 · 9 saving ›'. The arrows
// page the row by about a hand's width (the row's snap settles the cards); the plate hides when the hand fits.
// It reads the row it sits beside (`.actions` in the same `.actions-well`), on scroll, resize and DOM change.
export default function HandCount() {
  const [host, setHost] = useState<HTMLElement | null>(null)
  const [view, setView] = useState<HandView | null>(null)
  useEffect(() => {
    const row = host?.parentElement?.querySelector<HTMLElement>(':scope > .actions')
    if (!row) return
    let frame = 0
    const read = () => {
      frame = 0
      // Plan item 978: a whole fan at rest needs no plate (its not-yet stub is at its end); it shows in the pile
      if (row.scrollWidth - row.clientWidth <= 2 || (row.dataset.fanWhole !== undefined && row.scrollLeft < 8)) {
        setView(null)
        return
      }
      const box = row.getBoundingClientRect()
      const spans = []
      let later = false
      for (const c of Array.from(row.children) as HTMLElement[]) {
        if (c.matches('.action-head-later')) later = true
        if (!c.matches('.action-item')) continue
        const r = c.getBoundingClientRect()
        if (r.width === 0) continue
        spans.push({ left: r.left, right: r.right, later: later || !c.matches('[data-hand-card]') })
      }
      const v = handView(spans, box.left, box.right)
      setView((old) => (old && JSON.stringify(old) === JSON.stringify(v) ? old : v))
    }
    const later = () => {
      if (!frame) frame = requestAnimationFrame(read)
    }
    read()
    row.addEventListener('scroll', later, { passive: true })
    const ro = new ResizeObserver(later)
    ro.observe(row)
    const mo = new MutationObserver(later)
    mo.observe(row, { childList: true, attributes: true, attributeFilter: ['data-fan-whole'] })
    return () => {
      cancelAnimationFrame(frame)
      row.removeEventListener('scroll', later)
      ro.disconnect()
      mo.disconnect()
    }
  }, [host])
  const page = (dir: 1 | -1) => {
    const row = host?.parentElement?.querySelector<HTMLElement>(':scope > .actions')
    if (!row) return
    const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.classList.contains('no-animations')
    row.scrollBy({ left: dir * Math.max(80, row.clientWidth - 90), behavior: smooth ? 'smooth' : 'auto' })
  }
  const words = view && view.total + view.later > 0 ? handViewLabel(view) : null
  return (
    <div ref={setHost} className="hand-count" data-testid="hand-count" hidden={!words} data-in-deck={view && view.first === 0 && view.laterShown > 0 ? '' : undefined}>
      {words && (
        <>
          <button type="button" className="hand-count-step" aria-label="Earlier cards" disabled={!view!.canBack} onClick={() => page(-1)}>
            {'‹'}
          </button>
          <span className="hand-count-words">
            <span className="hand-count-hand">{words.hand}</span>
            {words.deck && <span className="hand-count-deck">{words.deck}</span>}
          </span>
          <button type="button" className="hand-count-step" aria-label="More cards" disabled={!view!.canOn} onClick={() => page(1)}>
            {'›'}
          </button>
        </>
      )}
    </div>
  )
}
