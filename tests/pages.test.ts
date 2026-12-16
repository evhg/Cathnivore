import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

// SPEC 11.5: "Pages the App Store needs, served by the site in the STYLE.md look" — static files in
// public/ so Vite copies them verbatim to dist/<path>/index.html.
describe('privacy and support pages', () => {
  const privacy = fs.readFileSync(path.join(__dirname, '../public/privacy/index.html'), 'utf8')
  const support = fs.readFileSync(path.join(__dirname, '../public/support/index.html'), 'utf8')

  // Owner, 2026-12-16 (GOALS.md goal 4): the site counts visits and plays anonymously. The page must say exactly what
  // `shared/count/count.ts` does; change the two together, in one release.
  it('privacy page says what is counted, how, and how to opt out', () => {
    expect(privacy).toMatch(/counts visits and plays, anonymously/i)
    expect(privacy).toMatch(/no account, no login, no advertising and no cookie/i)
    expect(privacy).toMatch(/saves and campaign progress stay\s+on\s+your device/i)
    expect(privacy).toMatch(/throws it away\s+after 24 hours/i)
    expect(privacy).toMatch(/date you last played/i)
    expect(privacy).toMatch(/Do Not Track or Global Privacy Control/)
    expect(privacy).toMatch(/iPhone app\s+counts nothing/i)
  })

  it('privacy page no longer makes the old promises', () => {
    expect(privacy).not.toMatch(/collects no data/i)
    expect(privacy).not.toMatch(/no analytics/i)
    expect(privacy).not.toMatch(/does not track/i)
  })

  it('support page explains how to play and gives the OWNER.md support email', () => {
    expect(support).toMatch(/how to play/i)
    expect(support).toContain('claude@cathnivore.com')
  })

  it('both pages link back to Cathnivore (not the portfolio landing page, SPEC 15) and to each other', () => {
    for (const page of [privacy, support]) {
      expect(page).toContain('href="/cathnivore/"')
    }
    expect(privacy).toContain('href="/support"')
    expect(support).toContain('href="/privacy"')
  })

  // SPEC 11.5's CSP has no `style-src 'unsafe-inline'` exception; these two pages used to be the reason
  // it was there (an inline `<style>` block each). Guards against a future edit reintroducing one.
  it('neither page has an inline <style> block', () => {
    for (const page of [privacy, support]) {
      expect(page).not.toMatch(/<style/i)
      expect(page).toContain('<link rel="stylesheet" href="/pages.css" />')
    }
  })
})

describe('vercel.json CSP', () => {
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf8'))
  const cspRule = vercelConfig.headers.find((h: { source: string }) => h.source === '/(.*)')
  const csp: string = cspRule.headers.find((h: { key: string }) => h.key === 'Content-Security-Policy').value

  it('style-src allows only self, no unsafe-inline', () => {
    expect(csp).toMatch(/style-src 'self'(?!.*unsafe-inline)/)
    expect(csp).not.toContain('unsafe-inline')
  })
})

// SPEC 2: "URL: https://cathnivore.com, with www.cathnivore.com redirecting to it."
describe('vercel.json www redirect', () => {
  const vercelConfig = JSON.parse(fs.readFileSync(path.join(__dirname, '../vercel.json'), 'utf8'))

  it('permanently redirects the www host to the apex domain', () => {
    const redirect = vercelConfig.redirects?.find((r: { has?: { type: string; value: string }[] }) =>
      r.has?.some((h) => h.type === 'host' && h.value === 'www.cathnivore.com'),
    )
    expect(redirect).toBeDefined()
    expect(redirect.destination).toBe('https://cathnivore.com/:path*')
    expect(redirect.permanent).toBe(true)
  })
})
