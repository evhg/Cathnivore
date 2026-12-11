import { test, expect } from "@playwright/test";

// Plan item 971: nothing sits on the board at 1440x900 and 1280x800. On a fixed deal (Math.random seeded, so the Setup
// rolls the same seed every run) no hand card, the memo or a portrait has a region hex under it (sampled on an 8 px grid
// with elementsFromPoint, so the hexes' real outlines count, not their boxes), nor any drawn part of a producer (their
// seat's box is mostly empty air beside the figure: its shapes are tested with isPointInFill, since the figures take no
// pointer events), and the producer who opens the round speaks clear of the other producer's face.
for (const [width, height] of [
  [1440, 900],
  [1280, 800],
] as const)
  test(`the table objects stand clear of the board at ${width}x${height}`, async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chromium",
      "the desktop table",
    );
    await page.setViewportSize({ width, height });
    await page.addInitScript(() => {
      let a = 971;
      Math.random = () => (a = (a * 1664525 + 1013904223) >>> 0) / 4294967296;
    });
    await page.goto("/?e2eHandFan=1");
    await page.getByText("Quick Game").click();
    await page.getByRole("button", { name: "Start" }).click();
    await page.mouse.move(2, 2);
    const line = page.locator("[data-producer-line]");
    await expect(line).toBeVisible({ timeout: 5000 });
    // its entrance settled
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const sels = {
        card: ".table-hand .action-item",
        memo: ".table-head .plan-strip",
        rival: ".table-head .rival",
        producer: ".table-producer",
      };
      const hits: string[] = [];
      for (const [k, s] of Object.entries(sels)) {
        for (const e of document.querySelectorAll(s)) {
          const q = e.getBoundingClientRect();
          if (q.width < 10 || q.height < 10) continue;
          const shapes =
            k === "producer"
              ? [
                  ...e.querySelectorAll<SVGGeometryElement>(
                    "svg path, svg ellipse, svg circle, svg rect, svg polygon",
                  ),
                ]
              : [];
          const drawn = (x: number, y: number) =>
            shapes.some((sh) => {
              const m = sh.getScreenCTM();
              if (!m || !sh.getClientRects().length) return false;
              // isPointInFill ignores clip-paths: a clipped detail (a sleeve's fold) is only drawn inside the
              // figure's own shapes, which are tested themselves (item 986: Mara's clipped sleeve read over a hex)
              if (sh.parentElement?.closest("[clip-path]")) return false;
              return sh.isPointInFill(
                new DOMPoint(x, y).matrixTransform(m.inverse()),
              );
            });
          let n = 0;
          for (let x = q.left + 2; x < q.right - 2; x += 8)
            for (let y = q.top + 2; y < q.bottom - 2; y += 8) {
              if (
                !document
                  .elementsFromPoint(x, y)
                  .some((el) => el.closest(".region-hex") && !e.contains(el))
              )
                continue;
              if (k !== "producer" || drawn(x, y)) n++;
            }
          if (n) hits.push(`${k} ${n}`);
        }
      }
      const bubble = document.querySelector("[data-producer-line]")!;
      const speaker = bubble.closest(".table-producer");
      const b = bubble.getBoundingClientRect();
      const faces = [
        ...document.querySelectorAll(".table-producers-desk .table-producer"),
      ]
        .filter((p) => p !== speaker)
        .flatMap((p) =>
          [...p.querySelectorAll(".fig-head, .fig-hair-back")].map((h) =>
            h.getBoundingClientRect(),
          ),
        )
        .filter(
          (r) =>
            r.width > 0 &&
            r.left < b.right &&
            b.left < r.right &&
            r.top < b.bottom &&
            b.top < r.bottom,
        );
      // Plan item 986: the opener's speech never over a hex (Tomas's lay over Rivermead's lower corner at 1440)
      let speech = 0;
      for (let x = b.left + 4; x < b.right - 4; x += 8)
        for (let y = b.top + 4; y < b.bottom - 4; y += 8)
          if (
            document
              .elementsFromPoint(x, y)
              .some((el) => el.closest(".region-hex"))
          )
            speech++;
      // Plan item 986: the board whole on the table: the lowest tile edge (the plinth drawn below each face) 12 px or
      // more above the cloth's foot, so on its 13 px wooden hem's top line and not over it (it ran 4 px over; the hand's
      // shelf is below the foot), and the board's own drawing (tile edges, dashed lines) inside the cloth.
      const edges = [
        ...document.querySelectorAll(".map .tile-edges polygon"),
      ].map((e) => e.getBoundingClientRect());
      const lowest = Math.max(...edges.map((r) => r.bottom));
      const wrap = document.querySelector(".map-wrap")!.getBoundingClientRect();
      // the cloth's foot, or a card's top if one stands higher
      const shelf = Math.min(
        wrap.bottom,
        ...[...document.querySelectorAll(".table-hand .action-item")]
          .map((e) => e.getBoundingClientRect())
          .filter((r) => r.height > 0)
          .map((r) => r.top),
      );
      const routes = [
        ...document.querySelectorAll(
          ".map .tile-edges polygon, .map [stroke-dasharray]",
        ),
      ]
        .map((e) => e.getBoundingClientRect())
        .filter(
          (r) =>
            r.width > 0 &&
            (r.bottom > wrap.bottom + 1 ||
              r.top < wrap.top - 1 ||
              r.left < wrap.left - 1 ||
              r.right > wrap.right + 1),
        ).length;
      return {
        hits,
        faces: faces.length,
        speech,
        gap: shelf - lowest,
        routes,
      };
    });
    expect(m.hits, "objects over a hex").toEqual([]);
    expect(m.faces, "the bubble over the other producer's face").toBe(0);
    expect(m.speech, "the opener's speech over a hex").toBe(0);
    expect(
      m.gap,
      "the lowest tile above the cloth's foot",
    ).toBeGreaterThanOrEqual(12);
    expect(m.routes, "board drawing outside the cloth").toBe(0);
  });
