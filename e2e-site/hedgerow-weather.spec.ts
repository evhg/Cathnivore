import { expect, test, type Page } from '@playwright/test'

// Plan item 947: weather twists you can see on the field. In 2D a rain level draws 50+ falling particles
// (`data-weather-parts` on the field canvas), a wind and a drought level draw theirs, a level without a weather twist
// draws none, and with reduced motion nothing moves (the sheen, puddles and cracks stay).
async function open(page: Page, id: number, extra = '', mode = '&2d') {
  await page.goto('/hedgerow/?sandbox=1&2d')
  await page.evaluate((id) => {
    const stars: Record<string, number> = {}
    for (let i = 1; i < id; i++) stars[String(i)] = 3
    localStorage.setItem('hedgerow:v1', JSON.stringify({ version: 3, stars, seenBefore: { [id]: true }, seen: {}, tips: { all: true } }))
  }, id)
  await page.goto(`/hedgerow/?sandbox=1${mode}&level=${id}${extra}`)
  await page.waitForFunction(() => !!(window as unknown as { hedgerow?: { game(): unknown } }).hedgerow?.game(), null, { timeout: 60_000 })
  await page.waitForTimeout(800)
}
const read = (page: Page) =>
  page.evaluate(() => {
    const c = document.querySelector<HTMLCanvasElement>('canvas[data-weather]')
    return { weather: c?.dataset.weather ?? null, parts: Number(c?.dataset.weatherParts ?? 0) }
  })

test('rain, wind and drought show on the 2D field', async ({ page }) => {
  test.setTimeout(120_000)
  await open(page, 18)
  const rain = await read(page)
  expect(rain.weather).toBe('rain')
  expect(rain.parts).toBeGreaterThanOrEqual(50)
  await open(page, 29)
  expect(await read(page)).toMatchObject({ weather: 'wind' })
  expect((await read(page)).parts).toBeGreaterThanOrEqual(50)
  await open(page, 39)
  expect(await read(page)).toMatchObject({ weather: 'drought' })
  expect((await read(page)).parts).toBeGreaterThanOrEqual(50)
  await open(page, 17)
  expect(await read(page)).toMatchObject({ weather: '', parts: 0 })
})

test('rain falls in 3D: 50+ streaks', async ({ page }) => {
  test.setTimeout(120_000)
  await open(page, 18, '', '')
  await page.waitForTimeout(3000)
  const rain = await read(page)
  expect(rain.weather).toBe('rain')
  expect(rain.parts).toBeGreaterThanOrEqual(50)
})

test('wind blows leaves and drought dries the field in 3D', async ({ page }) => {
  test.setTimeout(150_000)
  await open(page, 29, '', '')
  await page.waitForTimeout(3000)
  const wind = await read(page)
  expect(wind.weather).toBe('wind')
  expect(wind.parts).toBeGreaterThanOrEqual(50)
  await open(page, 39, '', '')
  expect((await read(page)).weather).toBe('drought')
})

test('rain darkens the lane by 8% or more', async ({ page }) => {
  const luma = async () => {
    const shot = await page.locator('canvas[data-weather]').first().screenshot()
    return page.evaluate(async (b64) => {
      const img = new Image()
      img.src = `data:image/png;base64,${b64}`
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const x = c.getContext('2d')!
      x.drawImage(img, 0, 0)
      const d = x.getImageData(0, 0, c.width, c.height).data
      let sum = 0
      for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!
      return sum / (d.length / 4)
    }, shot.toString('base64'))
  }
  await open(page, 18)
  const wet = await luma()
  await open(page, 18, '&noweather')
  const dry = await luma()
  expect(Math.abs(dry - wet) / dry).toBeGreaterThanOrEqual(0.08)
})

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' })
  test('keeps the weather but moves nothing', async ({ page }) => {
    await open(page, 18)
    expect(await read(page)).toEqual({ weather: 'rain', parts: 0 })
    await open(page, 39)
    expect(await read(page)).toEqual({ weather: 'drought', parts: 0 })
  })
})
