// Plan item 810: the largest rectangle of bare cork on the briefing (a pixel probe on the cork's colour). The page is
// shot, decoded on a canvas in the page, and cut into 8 px cells; a cell is cork when nearly all of it is the cork's
// warm mid-brown (hue 20-45 degrees, some saturation, mid lightness: paper, ink, photographs, the string and the
// lore's dark plate all fall outside). Returns the biggest all-cork rectangle and the widest one at least 120 px tall, in px.
import type { Page } from '@playwright/test'

type Rect = { x: number; y: number; w: number; h: number }

export async function corkGap(page: Page, cell = 8): Promise<{ biggest: Rect; widest: Rect }> {
  const png = (await page.screenshot()).toString('base64')
  return page.evaluate(async ({ png, cell }) => {
    const img = new Image()
    img.src = `data:image/png;base64,${png}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width
    c.height = img.height
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0)
    const { data } = g.getImageData(0, 0, c.width, c.height)
    const cols = Math.floor(c.width / cell)
    const rows = Math.floor(c.height / cell)
    const cork = (i: number) => {
      const r = data[i]!, gr = data[i + 1]!, b = data[i + 2]!
      const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b)
      if (mx < 45 || mx > 175 || mx - mn < 18) return false
      if (r !== mx) return false
      const h = gr >= b ? (60 * (gr - b)) / (mx - mn) : 0
      return h >= 15 && h <= 50
    }
    const grid: boolean[][] = []
    for (let y = 0; y < rows; y++) {
      const row: boolean[] = []
      for (let x = 0; x < cols; x++) {
        let n = 0, t = 0
        for (let yy = 0; yy < cell; yy += 2) for (let xx = 0; xx < cell; xx += 2) {
          t++
          if (cork(((y * cell + yy) * c.width + x * cell + xx) * 4)) n++
        }
        row.push(n / t >= 0.85)
      }
      grid.push(row)
    }
    // the largest rectangle of cork cells (histogram method)
    const hgt: number[] = new Array<number>(cols).fill(0)
    let best: Rect & { area: number } = { area: 0, x: 0, y: 0, w: 0, h: 0 }
    // the widest rectangle at least `tall` px high (the acceptance reads 'no bare cork 200 x 120 or more')
    const tall = Math.ceil(120 / cell)
    let wide: Rect = { w: 0, x: 0, y: 0, h: 0 }
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) hgt[x] = grid[y]![x] ? hgt[x]! + 1 : 0
      const st: Array<[number, number]> = []
      for (let x = 0; x <= cols; x++) {
        const hh = x < cols ? hgt[x]! : 0
        let start = x
        while (st.length && st[st.length - 1]![1] >= hh) {
          const [sx, sh] = st.pop()!
          if (sh * (x - sx) > best.area) best = { area: sh * (x - sx), x: sx, y: y - sh + 1, w: x - sx, h: sh }
          if (sh >= tall && x - sx > wide.w) wide = { w: x - sx, x: sx, y: y - sh + 1, h: sh }
          start = sx
        }
        st.push([start, hh])
      }
    }
    const px = (r: Rect) => ({ x: r.x * cell, y: r.y * cell, w: r.w * cell, h: r.h * cell })
    return { biggest: px(best), widest: px(wide) }
  }, { png, cell })
}
