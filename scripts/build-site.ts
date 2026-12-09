// Builds the whole cathnivore.com website into dist-site/ (Vercel's output directory):
//
//   /             the portfolio of apps (portfolio/, cards from portfolio/src/apps.ts)
//   /work/<id>/   a case study per app, generated from portfolio/case.html and apps.ts
//   /games/       the games landing page (site/)
//   /kinetiq      the password gate in front of Kinetiq (a Vercel function, api/kinetiq.ts; not built here)
//   /cathnivore/  Cathnivore, the same app `npm run build` makes, rebuilt under a base path
//   /runnel/      Runnel, the daily irrigation puzzle (games/runnel/)
//   /hedgerow/    Hedgerow, Cath's tower defence (games/hedgerow/)
//   /nightshift/  NIGHT SHIFT, the noir shooter (games/cathode/), behind an 18+ gate
//   /privacy, /support, /type, /licences/fonts, icons, version.json   shared files at the root
//
// `npm run build` is unchanged and still builds Cathnivore alone into dist/ for the iPhone app, e2e and
// gates. Usage: `npm run build:site`.

import { execSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { siteServiceWorkerSource } from './siteServiceWorker'
import { APPS, appsHtml, caseHtml, escapeHtml, wallHtml } from '../portfolio/src/apps'
import { writeStudioLog } from './studio-log'
import { cathSvg } from '../shared/cath/cath'
import { SCREEN_POSE } from '../shared/cath/screenposes'

const root = resolve(import.meta.dirname, '..')
// SITE_OUT builds into another folder (a second preview beside a running one, for before/after shots).
const out = resolve(root, process.env.SITE_OUT ?? 'dist-site')

function commit(): string {
  try {
    return execSync('git rev-parse HEAD', { cwd: root }).toString().trim()
  } catch {
    return 'unknown'
  }
}

// `--only=landing,runnel` rebuilds just those parts into an existing dist-site/ (a quick local loop for
// UI work); the full build (no flag) is what Vercel runs.
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')
const want = (name: string): boolean => !only || only.includes(name)

// AAA UI: every face the site ships, with its OFL text at /licences/fonts/ (VISION.md "Illustration").
const FONT_FAMILIES: Array<[string, string, string]> = [
  ['Fraunces', '@fontsource-variable/fraunces', 'Landing, Cathnivore, Runnel, Hedgerow'],
  ['Instrument Sans', '@fontsource-variable/instrument-sans', 'Landing'],
  ['Instrument Serif', '@fontsource/instrument-serif', 'Landing'],
  ['Atkinson Hyperlegible Next', '@fontsource-variable/atkinson-hyperlegible-next', 'Cathnivore, Runnel'],
  ['Figtree', '@fontsource-variable/figtree', 'Cathnivore'],
  ['Outfit', '@fontsource-variable/outfit', 'Runnel'],
  ['Nunito', '@fontsource-variable/nunito', 'Hedgerow'],
  ['Bodoni Moda', '@fontsource-variable/bodoni-moda', 'NIGHT SHIFT'],
  ['Archivo', '@fontsource-variable/archivo', 'NIGHT SHIFT'],
]

function writeFontLicences(): void {
  const dir = resolve(out, 'licences/fonts')
  mkdirSync(dir, { recursive: true })
  const rows: string[] = []
  for (const [family, pkg, where] of FONT_FAMILIES) {
    const slug = family.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    writeFileSync(resolve(dir, `${slug}.txt`), readFileSync(resolve(root, 'node_modules', pkg, 'LICENSE'), 'utf8'))
    rows.push(`        <li><a href="/licences/fonts/${slug}.txt">${family}</a> <span>${where}</span></li>`)
  }
  writeFileSync(
    resolve(dir, 'index.html'),
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>Font licences: cathnivore.com</title>
    <link rel="stylesheet" href="/pages.css" />
  </head>
  <body>
    <main>
      <h1>Font licences</h1>
      <p>Every typeface on cathnivore.com is self-hosted and free under the SIL Open Font License 1.1. Thank you to their designers.</p>
      <ul>
${rows.join('\n')}
      </ul>
      <p><a href="/games/">Back to the games</a></p>
    </main>
  </body>
</html>
`,
  )
}

/**
 * Writes portfolio/work/<id>/index.html (gitignored) for every app from the case.html template, and
 * returns them as extra Vite inputs so they share the home page's hashed CSS and JS.
 */
function writeCasePages(): Record<string, string> {
  const template = readFileSync(resolve(root, 'portfolio/case.html'), 'utf8')
  const inputs: Record<string, string> = {}
  for (const app of APPS) {
    const dir = resolve(root, 'portfolio/work', app.id)
    mkdirSync(dir, { recursive: true })
    const file = resolve(dir, 'index.html')
    writeFileSync(
      file,
      template
        .replaceAll('<!--title-->', escapeHtml(`${app.name}: a Cathnivore case study`))
        .replaceAll('<!--description-->', escapeHtml(app.blurb))
        .replace('<!--case-->', caseHtml(app)),
    )
    inputs[`work-${app.id}`] = file
  }
  return inputs
}

async function main(): Promise<void> {
  if (!only) rmSync(out, { recursive: true, force: true })
  mkdirSync(out, { recursive: true })

  if (want('portfolio')) {
    console.log('\n=== Portfolio ===')
    await build({
      configFile: false,
      root: resolve(root, 'portfolio'),
      base: '/',
      publicDir: resolve(root, 'portfolio/public'),
      logLevel: 'warn',
      // The cards are rendered from portfolio/src/apps.ts into the page at build time, so it works without JS.
      // Plan item 38: Cath is drawn into the hero at build time too, so she paints with the first frame on a
      // phone (drawn by the script she arrived after the bundle and became a 3 s LCP).
      plugins: [
        {
          name: 'portfolio-apps',
          transformIndexHtml: (html: string) =>
            wallHtml(html.replace('<!--apps-->', appsHtml()))
              .replace(
                '<div class="show-cath" id="hero-cath" aria-hidden="true"></div>',
                `<div class="show-cath" id="hero-cath" aria-hidden="true">${cathSvg({ framing: 'full', expression: 'smirk', pose: SCREEN_POSE['site:portfolio'], animate: true })}</div>`,
              ),
        },
      ],
      build: {
        outDir: out,
        emptyOutDir: false,
        assetsDir: 'portfolio-assets',
        rollupOptions: { input: { main: resolve(root, 'portfolio/index.html'), ...writeCasePages() } },
      },
    })
    // Plan item 491: the last 24 hours of build sessions for the studio track (subjects only).
    console.log(`studio log: ${writeStudioLog(resolve(out, 'studio.json'))} sessions`)
  }
  if (want('landing')) {
    console.log('\n=== Games landing page ===')
    await build({
      configFile: false,
      root: resolve(root, 'site'),
      base: '/games/',
      publicDir: resolve(root, 'site/public'),
      logLevel: 'warn',
      build: { outDir: resolve(out, 'games'), emptyOutDir: true, assetsDir: 'site-assets' },
    })
  }
  if (want('runnel')) {
    console.log('\n=== Runnel ===')
    await build({
      configFile: false,
      root: resolve(root, 'games/runnel'),
      base: '/runnel/',
      publicDir: resolve(root, 'games/runnel/public'),
      logLevel: 'warn',
      build: { outDir: resolve(out, 'runnel'), emptyOutDir: true },
    })
  }
  if (want('hedgerow')) {
    console.log('\n=== Hedgerow ===')
    await build({
      configFile: false,
      root: resolve(root, 'games/hedgerow'),
      base: '/hedgerow/',
      publicDir: resolve(root, 'games/hedgerow/public'),
      logLevel: 'warn',
      build: { outDir: resolve(out, 'hedgerow'), emptyOutDir: true },
    })
  }
  if (want('cathode')) {
    console.log('\n=== CATHODE ===')
    await build({
      configFile: false,
      root: resolve(root, 'games/cathode'),
      base: '/nightshift/',
      publicDir: resolve(root, 'games/cathode/public'),
      logLevel: 'warn',
      build: { outDir: resolve(out, 'nightshift'), emptyOutDir: true, chunkSizeWarningLimit: 1500 },
    })
  }
  if (want('cathnivore')) {
    console.log('\n=== Cathnivore ===')
    process.env.CATHNIVORE_BASE = '/cathnivore/'
    process.env.CATHNIVORE_OUT_DIR = resolve(out, 'cathnivore')
    await build({ configFile: resolve(root, 'vite.config.ts'), root, logLevel: 'warn' })
    delete process.env.CATHNIVORE_BASE
    delete process.env.CATHNIVORE_OUT_DIR

    // The game's index.html hard-codes a root manifest link next to the one vite-plugin-pwa injects under
    // the base path; drop the root one so the browser only sees the game's own manifest.
    const gameHtml = resolve(out, 'cathnivore/index.html')
    writeFileSync(
      gameHtml,
      readFileSync(gameHtml, 'utf8').replace('<link rel="manifest" href="/manifest.webmanifest" />\n', ''),
    )
  }

  // Shared root files: Cathnivore's store listing links to /privacy and /support, and its manifest and
  // social card use root icon paths. /type holds the two faces the static pages use (see vite.config.ts).
  const pageType = resolve(out, 'cathnivore/type')
  if (existsSync(pageType)) cpSync(pageType, resolve(out, 'type'), { recursive: true })
  writeFontLicences()
  for (const name of ['privacy', 'support', 'pages.css', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'social-preview.png']) {
    const from = resolve(root, 'public', name)
    if (existsSync(from) && !existsSync(resolve(out, name))) cpSync(from, resolve(out, name), { recursive: true })
  }

  writeFileSync(resolve(out, 'sw.js'), siteServiceWorkerSource())

  writeFileSync(
    resolve(out, 'version.json'),
    JSON.stringify({ commit: commit(), buildTime: new Date().toISOString() }, null, 2),
  )
  console.log(`\nSite built into ${out}`)
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
