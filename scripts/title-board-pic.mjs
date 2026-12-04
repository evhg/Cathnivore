// Item 760 (gate 7): shoots the title's live board, as a phone's first visit sees it (390x844, a fresh save, the light
// theme), into public/title-board/: `board` (the tiles, their pieces and art) and `board-names` (the name plates), each
// at 2x and 3x, with a transparent ground, cut to the board's viewBox so TitleArt's picture lands where the board
// would. Records the board sources' hash in board.json (tests/keyart-fresh.test.ts fails when it goes stale).
//
//   npm run build && npx vite preview --port 4173 &
//   node scripts/title-board-pic.mjs            (TITLE_URL overrides http://localhost:4173/)
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { TITLE_BOARD_MANIFEST, titleBoardHash } from './keyart-sources.mjs'

const url = process.env.TITLE_URL ?? 'http://localhost:4173/'
const out = process.env.OUT ?? 'public/title-board'
const QUALITY = Number(process.env.QUALITY ?? 0.7)
const SCALES = (process.env.SCALES ?? '3,2').split(',').map(Number)
const VIEW_W = 500
const VIEW_H = 476

const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {})
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto(`${url}?shot&liveboard`)
  await page.locator('.title-board .map .region-hex').first().waitFor()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(4000) // the opening's deal, done
  await page.addStyleTag({
    content: `html, body { background: transparent !important; }
      body * { visibility: hidden !important; }
      .title-board { transform: none !important; } /* the cloth's tilt is the picture's too, applied as it is drawn */
      .title-board .map { visibility: visible !important; }
      .title-board .map .title-movers, .title-board .map .title-beat { display: none !important; }`,
  })
  // The board's content box: its viewBox fitted ('meet') into the svg's CSS box.
  const clip = await page.locator('.title-board .map').evaluate((svg, [vw, vh]) => {
    const b = svg.getBoundingClientRect()
    const k = Math.min(b.width / vw, b.height / vh)
    return { x: b.left + (b.width - vw * k) / 2, y: b.top + (b.height - vh * k) / 2, width: vw * k, height: vh * k }
  }, [VIEW_W, VIEW_H])
  const layers = {
    board: `.title-board .map * { visibility: visible !important; } .title-board .map .region-sign, .title-board .map .region-sign * { visibility: hidden !important; }`,
    'board-names': `.title-board .map * { visibility: hidden !important; } .title-board .map .region-sign, .title-board .map .region-sign * { visibility: visible !important; }`,
  }
  mkdirSync(out, { recursive: true })
  for (const [name, css] of Object.entries(layers)) {
    const tag = await page.addStyleTag({ content: css })
    await page.waitForTimeout(200)
    const png = await page.screenshot({ clip, omitBackground: true })
    await tag.evaluate((t) => t.remove())
    // webp at 3x and 2x, encoded by the browser's canvas (alpha kept), as scripts/keyart.mjs does.
    const files = await page.evaluate(async ([b64, w, h, scales, q]) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      return scales.map((x) => {
        const c = document.createElement('canvas')
        c.width = Math.round(w * x)
        c.height = Math.round(h * x)
        const g = c.getContext('2d')
        g.imageSmoothingQuality = 'high'
        g.drawImage(img, 0, 0, c.width, c.height)
        return [x, c.toDataURL('image/webp', q).split(',')[1]]
      })
    }, [png.toString('base64'), clip.width, clip.height, SCALES, QUALITY])
    for (const [x, data] of files) {
      const file = `${out}/${name}@${x}x.webp`
      writeFileSync(file, Buffer.from(data, 'base64'))
      console.log(`${file}: ${Math.round(Buffer.from(data, 'base64').length / 1024)} KB`)
    }
  }
  writeFileSync(TITLE_BOARD_MANIFEST, `${JSON.stringify({ hash: titleBoardHash(), shot: '390x844 light fresh save' }, null, 2)}\n`)
} finally {
  await browser.close()
}
