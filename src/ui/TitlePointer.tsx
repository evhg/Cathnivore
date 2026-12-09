import { useEffect, useRef, useState } from 'react'
import { pointerPath, type Box, type PointerPath } from './pointerPath'

// Plan item 938: on a first visit Cath's bubble grows a second tail, a chalked dashed line from her bubble to the
// Campaign sign, ending in an arrowhead at it. Measured from the live layout (the bubble and the menu move between P
// and D and while the title rises), drawn in the title screen's own box, decorative only (the sign's own words say
// it to a screen reader).

export default function TitlePointer() {
  const ref = useRef<SVGSVGElement>(null)
  const [path, setPath] = useState<PointerPath | null>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const svg = ref.current
    const screen = svg?.parentElement
    if (!svg || !screen) return
    let last = ''
    const measure = () => {
      const bubble = screen.querySelector('.title-cath-line')
      const sign = screen.querySelector('.title-menu > .title-cta.primary')
      if (!bubble || !sign) return
      const o = screen.getBoundingClientRect()
      const rel = (el: Element): Box => {
        const q = el.getBoundingClientRect()
        return { left: q.left - o.left, top: q.top - o.top, right: q.right - o.left, bottom: q.bottom - o.top }
      }
      const next = pointerPath(rel(bubble), rel(sign), o.width)
      const key = `${next.d}|${o.width}x${o.height}`
      if (key === last) return
      last = key
      setSize({ w: o.width, h: o.height })
      setPath(next)
    }
    // follow the title's rise (about 2 s), then only on resizes
    let raf = 0
    const until = performance.now() + 2600
    const tick = () => {
      measure()
      if (performance.now() < until) raf = requestAnimationFrame(tick)
    }
    tick()
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    ro?.observe(screen)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  return (
    <svg
      ref={ref}
      className="title-pointer"
      width={size.w}
      height={size.h}
      viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
      aria-hidden="true"
      focusable="false"
      data-end={path ? `${path.end.x},${path.end.y}` : undefined}
    >
      {path && (
        <>
          <path className="title-pointer-halo" d={path.d} />
          <path className="title-pointer-halo" d={path.head} />
          <path className="title-pointer-line" d={path.d} />
          <path className="title-pointer-head" d={path.head} />
        </>
      )}
    </svg>
  )
}
