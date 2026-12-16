import { test, expect } from "@playwright/test";

// Plan item 1003: an upright phone's step 1 stands the picked pair either side of the opening board, clear of the
// week's pennant, the board and the lens (shots); the other steps give the board the stage.
test("step 1 stands the picked pair beside the board, clear of the pennant and the lens", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "upright phone only");
  await page.goto("/");
  await page.getByText("Quick Game").click();
  await page.getByRole("button", { name: "Start" }).waitFor();
  const figs = page.locator(".stage-pair-fig");
  await expect(figs).toHaveCount(2);
  await page.waitForTimeout(600);
  // (a figure's box has headroom over its art, so boxes alone can't prove a clash: the pennant and lens were checked in
  // shots; here each figure stands beside the board's hexes, its middle off them, and reads at 90 px+.)
  const m = await page.evaluate(() => {
    const hexes = [
      ...document.querySelectorAll(
        ".setup-board-stage .opening-preview .region-hex",
      ),
    ]
      .map((p) => p.getBoundingClientRect())
      .filter((r) => r.width > 0);
    const left = Math.min(...hexes.map((h) => h.left));
    const right = Math.max(...hexes.map((h) => h.right));
    return [...document.querySelectorAll(".stage-pair-fig")].map((e) => {
      const r = e.getBoundingClientRect();
      return { mid: (r.left + r.right) / 2, h: r.height, left, right };
    });
  });
  expect(m).toHaveLength(2);
  expect(m[0]!.mid).toBeLessThan(m[0]!.left);
  expect(m[1]!.mid).toBeGreaterThan(m[1]!.right);
  for (const f of m) expect(f.h).toBeGreaterThan(90);
  await page.locator(".setup-dot").nth(1).click();
  await expect(figs.first()).toBeHidden();
});

// Plan item 1003 (slice 3): a new pick says hello from beside the board for a moment, over the Enlarge lens, then goes.
test("a new pick says hello at the stage, then the bubble goes", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "upright phone only");
  await page.goto("/");
  await page.getByText("Quick Game").click();
  await page.getByRole("button", { name: "Start" }).waitFor();
  const hello = page.locator(".stage-pair-hello");
  await expect(hello).toHaveCount(0);
  const cards = page.locator(".producer-card");
  await cards.nth(1).tap();
  await cards.nth(2).tap();
  await expect(hello).toBeVisible();
  await expect(hello).toContainText("Ines");
  // (the pair let taps through to the lens, so stacking is read from z-index, not a hit test)
  const z = await page.evaluate(() =>
    [".setup-stage-pair", ".setup-board-zoom"].map((s) =>
      Number(getComputedStyle(document.querySelector(s)!).zIndex),
    ),
  );
  expect(z[0]).toBeGreaterThan(z[1]!);
  await expect(hello).toHaveCount(0, { timeout: 5000 });
});
