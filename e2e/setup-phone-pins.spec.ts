import { test, expect } from "@playwright/test";

// Plan item 1003 (slice 2): an upright phone's page 3 carries Cath's pins under Hollowell's memo (they were a desktop
// shelf only), fitting above Start with no scroll; a tap on a pin tells how it's earned in a note over the shelf.
test("page 3 shows Cath's pins above Start, and a tap explains one", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "upright phone only");
  await page.goto("/");
  await page.getByText("Quick Game").click();
  await page.getByRole("button", { name: "Start" }).waitFor();
  await page.locator(".setup-dot").nth(2).click();
  const tin = page.locator('.setup-panel[data-panel="3"] .pin-tin');
  await expect(tin).toBeVisible();
  await page.waitForTimeout(600);
  const m = await page.evaluate(() => {
    const r = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    const pins = [
      ...document.querySelectorAll('.setup-panel[data-panel="3"] .pin-tin svg'),
    ].map((e) => e.getBoundingClientRect());
    return {
      tin: r('.setup-panel[data-panel="3"] .pin-tin'),
      start: r(".setup-start"),
      memo: r('.setup-panel[data-panel="3"] .setup-difficulty'),
      pins,
      scroll: document.scrollingElement!.scrollHeight,
      h: innerHeight,
    };
  });
  expect(m.pins).toHaveLength(3);
  for (const p of m.pins) expect(p.width).toBeGreaterThanOrEqual(30);
  expect(m.tin.top).toBeGreaterThanOrEqual(m.memo.bottom - 1);
  expect(m.tin.bottom).toBeLessThanOrEqual(m.start.top + 1);
  expect(m.scroll).toBeLessThanOrEqual(m.h + 1);
  await tin.locator("li").nth(1).tap();
  const note = tin.locator(".pin-detail");
  await expect(note).toBeVisible();
  await expect(note).toContainText("to earn it");
  const n = await note.boundingBox();
  expect(n!.y + n!.height).toBeLessThanOrEqual(m.tin.top + 1);
});
