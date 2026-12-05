// Plan item 38: fresh key art for the portfolio and /games/, shot from the games themselves. Each game's hero
// state at 1440x900 (the Cathnivore table at round 7, a solved Runnel daily, a late Hedgerow round in flight,
// Cath on the NIGHT SHIFT title street), written as WebP at 1440, 960 and 640 px wide into
// portfolio/public/work/games-<game>[-960|-640].webp, the sizes the hero's srcset offers.
// No image library is installed: Chromium encodes the WebP (canvas.toDataURL) in a blank page.
//
//   npm run build:site && npx vite preview --outDir dist-site --port 4186 &
//   npm run keyart            (or: node scripts/keyart.mjs [cathnivore runnel hedgerow nightshift])
// Set PLAYWRIGHT_CHROMIUM_PATH if the pinned Chromium revision is missing (see CLAUDE.md). Review the files
// and commit them; this runs on `build`, never inside a release, so the art ships only once CI has seen it.
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { KEYART_MANIFEST, keyartHash } from './keyart-sources.mjs'

const base = (process.env.SITE_URL ?? 'http://localhost:4186').replace(/\/$/, '')
const out = process.env.KEYART_OUT ?? 'portfolio/public/work'
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['cathnivore', 'runnel', 'hedgerow', 'nightshift']
const SIZES = [1440, 960, 640]
mkdirSync(out, { recursive: true })

const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
})
const page = async () => (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })).newPage()

/** Encodes an image (base64 PNG or WebP) as WebP at each width; returns [width, bytes][]. `grade` (NIGHT_GRADE)
 *  re-lights the frame first. */
async function encode(b64, mime, grade = null) {
  const enc = await browser.newPage()
  const outs = await enc.evaluate(
    async ([src, sizes, grade]) => {
      const img = new Image()
      img.src = src
      await img.decode()
      let source = img
      if (grade) {
        // Plan item 831: the card print beside three daylit boards. The street's darks are exposed up (x`gain` in
        // the deepest shadow, fading to none at a third of full light, so nothing bright clips) and the city's cool
        // ambient light is screened into them; her face and shirt (`face`, an ellipse) keep the render's own light,
        // which an all-over lift washed out (2026-12-04 shots).
        const c = document.createElement('canvas')
        c.width = img.naturalWidth
        c.height = img.naturalHeight
        const g = c.getContext('2d')
        g.drawImage(img, 0, 0)
        const d = g.getImageData(0, 0, c.width, c.height)
        const px = d.data
        const { face, gain, fill } = grade
        const fillCol = [0.62, 0.66, 0.9]
        for (let y = 0; y < c.height; y++) {
          for (let x = 0; x < c.width; x++) {
            const i = (y * c.width + x) * 4
            const r = Math.hypot((x - face.x * c.width) / (face.rx * c.width), (y - face.y * c.height) / (face.ry * c.height))
            const keep = Math.min(1, Math.max(0, (r - 0.8) / 0.6)) // 0 on her face, 1 on the street
            const lin = [0, 1, 2].map((k) => (px[i + k] / 255) ** 2.2)
            const L = 0.299 * lin[0] + 0.587 * lin[1] + 0.114 * lin[2]
            const k1 = 1 + (gain - 1) * Math.min(1, Math.max(0, 1 - L * 3)) * keep
            const o = lin.map((v) => Math.min(1, v * k1) ** (1 / 2.2))
            const dark = (1 - (o[0] + o[1] + o[2]) / 3) ** 2
            for (let k = 0; k < 3; k++) px[i + k] = Math.round((1 - (1 - o[k]) * (1 - fill * fillCol[k] * dark * 2 * keep)) * 255)
          }
        }
        g.putImageData(d, 0, 0)
        source = c
      }
      const nw = img.naturalWidth, nh = img.naturalHeight
      return sizes.map((w) => {
        const h = Math.round((nh / nw) * w)
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        const g = c.getContext('2d')
        g.imageSmoothingQuality = 'high'
        g.drawImage(source, 0, 0, w, h)
        if (grade?.sharpen) {
          // Plan item 836: print sharpening at the print's own size, an unsharp mask (a 3x3 binomial blur's
          // difference times `sharpen`): the render's soft 3D edges against three crisp 2D boards.
          const d = g.getImageData(0, 0, w, h)
          const a = d.data
          const src = new Uint8ClampedArray(a)
          for (let y = 1; y < h - 1; y++) {
            for (let x = 1; x < w - 1; x++) {
              const i = (y * w + x) * 4
              for (let k = 0; k < 3; k++) {
                const at = (dx, dy) => src[i + (dy * w + dx) * 4 + k]
                const blur = (4 * at(0, 0) + 2 * (at(-1, 0) + at(1, 0) + at(0, -1) + at(0, 1)) + at(-1, -1) + at(1, -1) + at(-1, 1) + at(1, 1)) / 16
                a[i + k] = src[i + k] + grade.sharpen * (src[i + k] - blur)
              }
            }
          }
          g.putImageData(d, 0, 0)
        }
        return [w, c.toDataURL('image/webp', w >= 1440 ? 0.8 : 0.74).split(',')[1]]
      })
    },
    [`data:${mime};base64,${b64}`, SIZES, grade],
  )
  await enc.close()
  return outs
}

const SHARPEN = Number(process.env.KEYART_SHARPEN ?? 1.2)
// Plan item 831: NIGHT SHIFT's print is a noir street (mean luminance 56 where the others read about 139); its grade
// brings it to 70% of theirs: the street lifted out of black, her face as the render lit it.
// Plan item 836: the face ellipse follows the poster's closer framing, and the print is sharpened (`sharpen`).
// Plan item 858: the ellipse follows her to the frame's left-middle (face box 26-50% across, 10-58% down).
const NIGHT_GRADE = { face: { x: 0.38, y: 0.36, rx: 0.12, ry: 0.26 }, gain: 5, fill: 0.12, sharpen: SHARPEN }

async function write(name, b64, mime = 'image/png') {
  for (const [w, data] of await encode(b64, mime, name === 'nightshift' ? NIGHT_GRADE : null)) {
    const file = `${out}/games-${name}${w === 1440 ? '' : `-${w}`}.webp`
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log(file, Math.round(Buffer.from(data, 'base64').length / 1024), 'KB')
  }
}

const shoot = {
  // The market table late in a Quick Game: the autoplay stops when round 7 begins.
  async cathnivore() {
    const p = await page()
    await p.goto(`${base}/cathnivore/?keyart&e2eAutoplay=1&e2eAutoplayUntil=7`)
    await p.getByText('Quick Game').click()
    await p.getByRole('button', { name: 'Start' }).click()
    const round = () => p.evaluate(() => Number(document.querySelector('.map-wrap svg.map[data-round]')?.dataset.round ?? 0))
    let last = -1
    for (let i = 0; i < 120; i++) {
      const now = await round()
      if (now >= 7 || (now === last && now > 3)) break
      last = now
      await p.waitForTimeout(700)
    }
    await p.waitForTimeout(2500)
    return (await p.screenshot()).toString('base64')
  },
  // Today's daily, really solved: the test hook turns every tile but one, a tap on that one waters the farm
  // (a fresh browser profile, so nothing is saved anywhere real), then the win sheet is closed.
  async runnel() {
    const p = await page()
    await p.goto(`${base}/runnel/?keyart&nohelp&sky=noon,clouds`)
    await p.waitForFunction(() => !!window.runnelTest)
    await p.evaluate(() => window.runnelTest.nearlySolve())
    await p.locator('#board [data-last]').click()
    // The win's strip (hidden by `?keyart`) comes up once the river has run out to every field.
    await p.waitForFunction(() => document.body.classList.contains('has-win-strip'), null, { timeout: 20000 })
    await p.waitForTimeout(1500)
    return (await p.screenshot()).toString('base64')
  },
  // Level 30: six towers grown along their paths and a round in flight. Plan item 546: in the 3D field the game opens
  // in (it was the 2D one, stale beside it); KEYART_HEDGEROW_2D=1 shoots the 2D field.
  async hedgerow() {
    const p = await page()
    const stars = Object.fromEntries(Array.from({ length: 29 }, (_, i) => [String(i + 1), 3]))
    const tips = { build: true, hero: true, early: true, pie: true, spec: true, neighbours: true, rally: true }
    await p.goto(`${base}/hedgerow/?sandbox=1&2d`)
    await p.evaluate(([s, t]) => localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars: s, seenBefore: { 30: true }, tips: t })), [stars, tips])
    await p.goto(`${base}/hedgerow/?keyart&sandbox=1${process.env.KEYART_HEDGEROW_2D ? '&2d' : ''}&level=30`)
    await p.waitForFunction(() => !!window.hedgerow?.game(), null, { timeout: 60000 })
    await p.waitForTimeout(800)
    await p.evaluate(() => {
      const BUSY = [['scarecrow', [2, 0, 1]], ['cannon', [1, 2, 0]], ['beehive', [0, 2, 1]], ['hedgerow', [2, 1, 0]], ['mast', [1, 0, 2]], ['scarecrow', [0, 1, 2]]]
      const hg = window.hedgerow
      const g = hg.game()
      const plots = []
      for (let r = 0; r < g.level.rows; r++) for (let c = 0; c < g.level.cols; c++) plots.push([c, r])
      plots.sort((a, b) => Math.hypot(a[0] - g.level.cols / 2, a[1] - g.level.rows / 2) - Math.hypot(b[0] - g.level.cols / 2, b[1] - g.level.rows / 2))
      const placed = []
      let i = 0
      for (const [kind, goal] of BUSY) {
        for (; i < plots.length; i++) {
          const [c, r] = plots[i]
          if (placed.some(([x, y]) => Math.max(Math.abs(x - c), Math.abs(y - r)) < 2)) continue
          if (!hg.place(g, kind, c, r).ok) continue
          const t = g.towers[g.towers.length - 1]
          if (t.path) for (const k of [0, 1, 2]) while (t.path[k] < goal[k] && hg.upgrade(g, t.id, k).ok);
          placed.push([c, r])
          i++
          break
        }
      }
      hg.sendWave(g, true)
      // Item 553: a wave left to run had about 80 out by SwiftShader's first frames, its overflow item 45's stacked
      // column by the gate (a purple blob at card size). Lay the convoy out instead, one file along the lane, and
      // freeze the sim on it.
      hg.freeze()
      g.enemies.length = 0
      const kinds = ['van', 'pickup', 'hatchback', 'van', 'courier', 'pickup', 'van', 'hatchback', 'van']
      kinds.forEach((k, j) => hg.spawn(k, 2 + j * 1.6))
      hg.refresh()
    })
    await p.waitForTimeout(4000)
    return (await p.screenshot()).toString('base64')
  },
  // The Drowned Market street, from NIGHT SHIFT's own key art (scripts/cathode-keyart.mjs renders it from the
  // game; WebGL under SwiftShader is too slow to render it again here).
  // Plan item 203: the title's street as a lit noir poster: Cath under her umbrella in the neon key light, the left
  // of the frame kept dark for the wordmark. The title scene frozen (`?shot`) at quality high, every DOM layer hidden.
  async nightshift() {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
    await ctx.addInitScript(() => localStorage.setItem('cathode:prefs:v1', JSON.stringify({ adult: true, intensity: 'full', quality: 'high' })))
    const p = await ctx.newPage()
    await p.goto(`${base}/nightshift/?shot&keyart&quality=high`, { timeout: 120_000 })
    // Under SwiftShader the street is drawn by about 30 s (plan-shots.mjs); a busy machine takes longer, so wait for
    // the street's first drawn frame (`?shot` freezes it there) before the settle, not on a fixed clock alone (a
    // fixed 40 s once shot a black frame).
    await p.waitForFunction(() => (window.cathodeFront?.scene?.()?.stats?.frames ?? 0) >= 1, null, { timeout: 400_000 })
    await p.waitForTimeout(8_000)
    await p.evaluate(() => {
      for (const el of document.querySelectorAll('body *')) if (el.tagName !== 'CANVAS' && !el.querySelector('canvas')) el.style.visibility = 'hidden'
    })
    await p.waitForTimeout(1500)
    const b64 = (await p.screenshot()).toString('base64')
    await ctx.close()
    return b64
  },
}

const manifest = existsSync(KEYART_MANIFEST) ? JSON.parse(readFileSync(KEYART_MANIFEST, 'utf8')) : {}
for (const name of want) {
  if (!shoot[name]) throw new Error(`unknown game: ${name}`)
  // KEYART_FROM=<image> re-encodes (and grades) an earlier shot instead of shooting again (NIGHT SHIFT's street
  // takes minutes under SwiftShader); the manifest still records the sources it was shot from.
  const from = process.env.KEYART_FROM
  const shot = from ? { b64: readFileSync(from).toString('base64'), mime: from.endsWith('.png') ? 'image/png' : 'image/webp' } : await shoot[name]()
  if (typeof shot === 'string') await write(name, shot)
  else await write(name, shot.b64, shot.mime)
  // Plan item 116: what this art was drawn from (tests/keyart-fresh.test.ts). Only for the real output folder.
  if (out === 'portfolio/public/work') manifest[name] = keyartHash(name)
}
if (out === 'portfolio/public/work') writeFileSync(KEYART_MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`)
await browser.close()
