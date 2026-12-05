import { test, expect, type Page } from '@playwright/test'

// One Graft (always legal, SPEC 4.6.7). `force` skips only Playwright's "stable" wait, which never settles
// under 4x throttling while the other project runs in parallel; the button is still resolved by role and
// name. But a forced click lands wherever the button's centre is, so one fired while a toast or card
// animation passes over it is lost (CI's phone project, 2026-12-02: Mara kept her turn). So each graft
// waits until something was taken (the action pips change, or, for the last action, the turn hands over)
// and clicks again only if nothing was. CI, 2026-12-05: the last graft was lost too (Mara kept her turn
// with one action left), and a retry click waited 30 s for a button that had gone with the hand-over,
// so every action is checked and a retry click gives up after a few seconds.
async function graftOnce(page: Page) {
  const pips = page.locator('[data-tutorial="actions-left"]').first()
  const who = page.locator('.active-producer strong')
  const before = await pips.getAttribute('aria-label')
  const name = (await who.innerText()).trim()
  const button = page.getByRole('button', { name: /^Graft:/ })
  const taken = () =>
    page.evaluate(
      ([b, n]) =>
        document.querySelector('[data-tutorial="actions-left"]')?.getAttribute('aria-label') !== b ||
        document.querySelector('.active-producer strong')?.textContent?.trim() !== n,
      [before, name] as const,
    )
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt === 0) await button.click({ force: true })
    else await button.click({ force: true, timeout: 5_000 }).catch(() => undefined)
    const ok = await expect.poll(taken, { timeout: 2_500 }).toBe(true).then(() => true, () => false)
    if (ok) return
  }
  expect(await taken(), `a Graft was taken (pips were "${before}")`).toBe(true)
}

// SPEC 9.2: the real Solo AI teammate is MCTSBot running in a Web Worker. `?e2eAutoplay=1` (used by
// quick-game.spec.ts/campaign.spec.ts) deliberately bypasses this — it drives every producer, including
// the AI teammate's own seat, through the fast synchronous HeuristicBot instead, so those tests can
// finish a whole game in milliseconds. This test does the opposite: it plays the human producer's turn
// for real (no autoplay) and confirms the real Worker-backed teammate then takes its own turn on its own,
// with no console errors — the thing those other tests never actually exercise.
test('the real Solo AI teammate (MCTSBot in a Worker) takes its turn after the human', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(String(err)))
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })

  await page.goto('/')
  await page.getByText('Quick Game').click()
  // Setup defaults to Solo with Mara (human, producers[0]) + Tomas (AI teammate, producers[1]).
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.active-producer')).toBeVisible()

  const firstName = (await page.locator('.active-producer strong').innerText()).trim()
  expect(firstName).toContain('Mara')

  const graft = () => graftOnce(page)

  // Mara's 3 actions (Graft is always legal, SPEC 4.6.7) hand the turn to Tomas, the AI teammate.
  await graft()
  await graft()
  await graft()

  // The teammate's decision goes through a real Worker round-trip (up to a 400ms MCTS search, SPEC 9.2)
  // plus the configured AI-speed delay, so give it real time rather than the default 5s — but it must
  // still finish well within a few seconds, not hang.
  await expect(page.locator('.active-producer strong')).not.toHaveText(firstName, { timeout: 15_000 })

  // SPEC 9.2: "Each AI action shows a one-line reason in the log." Confirms the reason `aiWorker.ts`
  // computed for the teammate's real move actually reaches the Log sheet, not just that a move happened.
  // On desktop the Log is always visible inline (SPEC 10.3); on phone it needs the "Log" toggle first. The
  // active-producer name flips to Tomas the instant his turn *starts* (`advanceTurnIfNeeded`), before the
  // Worker round-trip that actually picks and logs his move — so the log line itself needs its own wait,
  // not just the producer-name change above.
  const logToggle = page.getByRole('button', { name: 'Log' })
  if (await logToggle.isVisible().catch(() => false)) await logToggle.click()
  const firstLogLine = page.locator('.log-sheet li').first()
  await expect(firstLogLine).toContainText('Tomas', { timeout: 15_000 })
  expect(await firstLogLine.innerText()).toMatch(/Tomas .*\./)

  expect(errors).toEqual([])
  expect(consoleErrors).toEqual([])
})

// SPEC 11.4 gate 7's other half: "each AI teammate decision takes at most 1 second with 4x CPU
// throttling." `AI_TEAMMATE_BOT`'s `deadlineMs` (src/ai/mcts.ts) is a wall-clock cutoff, not a
// simulation-count one, so it should hold up under throttling by construction — fewer simulations run in
// the same ~400ms window, but the window itself doesn't get longer. This measures the real thing end to
// end (turn-change to turn-change, across the real Worker) rather than assuming that holds.
test('AI teammate decision stays under 1 second with 4x CPU throttling (SPEC 11.4 gate 7)', async ({
  page,
  browserName,
}) => {
  // CDP (`newCDPSession`) only exists in Chromium — this measures the same real Worker-backed teammate as
  // the test above, so running it once on a Chromium project is sufficient; the throttled-timing claim
  // isn't browser-engine-specific.
  test.skip(browserName !== 'chromium', 'CDP CPU throttling is only available in Chromium')
  const client = await page.context().newCDPSession(page)
  await client.send('Emulation.setCPUThrottlingRate', { rate: 4 })

  await page.goto('/')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.active-producer')).toBeVisible()
  const firstName = (await page.locator('.active-producer strong').innerText()).trim()

  const graft = () => graftOnce(page)
  await graft()
  await graft()

  // The hand-over is stamped in the page the moment the name changes (a MutationObserver): `expect`'s polling
  // backs off (checks at 0, 100, 350, 850 ms), which read a ~400 ms hand-over as ~850-1070 ms (2026-11-29). The
  // start is still taken before Playwright resolves and clicks the button, so its own throttled work counts.
  await page.evaluate((name) => {
    const w = window as unknown as { __handOverAt?: number }
    new MutationObserver((_, obs) => {
      if (document.querySelector('.active-producer strong')?.textContent?.trim() === name) return
      w.__handOverAt = performance.now()
      obs.disconnect()
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
  }, firstName)
  const t0 = await page.evaluate(() => performance.now())
  await graft() // Mara's 3rd and final action — hands the turn to Tomas, the AI teammate.
  await expect(page.locator('.active-producer strong')).not.toHaveText(firstName, { timeout: 15_000 })
  const elapsedMs = (await page.evaluate(() => (window as unknown as { __handOverAt: number }).__handOverAt)) - t0

  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  expect(elapsedMs).toBeLessThan(1000)
})

// A code-review pass found that a thrown or hung Worker had no fallback (DECISIONS.md): the AI teammate's
// turn — and the whole game, SPEC 1.3's #1 priority ("games can be finished") — would stall forever with
// no visible error. `?e2eAiWorkerCrash=1` forces `aiWorker.ts` to throw on every decision, so this test
// exercises the real `onerror`/watchdog fallback to `HeuristicBot.chooseAction` end to end, rather than
// only asserting the fallback code exists.
test('a thrown AI worker error falls back to HeuristicBot instead of hanging the turn', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(String(err)))

  await page.goto('/?e2eAiWorkerCrash=1')
  await page.getByText('Quick Game').click()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.locator('.active-producer')).toBeVisible()
  const firstName = (await page.locator('.active-producer strong').innerText()).trim()

  const graft = () => graftOnce(page)
  await graft()
  await graft()
  await graft()

  // The worker throws on every decision under this flag, so the teammate's move can only come from the
  // fallback path — well within the fallback's own 3s watchdog, not the 15s the real-Worker test above
  // allows for an actual MCTS search.
  await expect(page.locator('.active-producer strong')).not.toHaveText(firstName, { timeout: 5_000 })

  // The fallback calls `advance()` with a fixed "(AI worker unavailable — used backup logic)" aiReason
  // (SPEC 9.2's "each AI action shows a one-line reason in the log" must hold on the fallback path too,
  // not just the real Worker's decisions — a silent, reason-less fallback move used to be indistinguishable
  // from a normal action, see DECISIONS.md), so the log line for Tomas's move should carry that exact text.
  const logToggle = page.getByRole('button', { name: 'Log' })
  if (await logToggle.isVisible().catch(() => false)) await logToggle.click()
  const firstLogLine = page.locator('.log-sheet li').first()
  await expect(firstLogLine).toContainText('Tomas')
  await expect(firstLogLine).toContainText('AI worker unavailable — used backup logic')

  // The Worker's own thrown exception fires `onerror`, not a page-level error — the whole point of the
  // fallback is that it's handled, not that it never happens — so `pageerror` should stay empty.
  expect(errors).toEqual([])
})
