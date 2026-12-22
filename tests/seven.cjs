const { chromium } = require("/usr/local/lib/node_modules/playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const hold = process.argv.includes("--holdem");
    const a = await browser.newPage({ viewport: { width: 390, height: 844 } });
    a.setDefaultTimeout(8000);
    await a.goto("http://localhost:5173");
    await a.getByText("방 만들기").click();
    await a
      .getByText(hold ? "텍사스 홀덤" : "세븐 카드 스터드", { exact: true })
      .click();
    await a.getByLabel("닉네임").fill("로열매너");
    await a.locator("dialog .wide").click();
    await a.locator(".room").waitFor();
    const code = await a.evaluate(() => localStorage.room);
    const gs = Array.from({ length: 6 }, (_, i) => ({
      token: crypto.randomUUID(),
      tab: crypto.randomUUID(),
      nick: "매너" + i,
      serial: 0,
      code,
    }));
    async function post(g, op, b = {}) {
      g.serial++;
      const r = await (
        await fetch("http://localhost:5173/api/room", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...g, op, ...b }),
        })
      ).json();
      assert(!r.error, r.error);
      return r;
    }
    for (const g of gs) g.id = (await post(g, "join")).me;
    await a.getByRole("button", { name: "게임 시작" }).click();
    await a.locator(".seat .cards").first().waitFor();
    let r = await post(gs[0], "sync");
    while (r.h) {
      const g = gs.find((g) => g.id === r.h.turn);
      if (g) {
        const v = await post(g, "sync");
        r = await post(g, "act", {
          action: v.h.legal.bring ? "raise" : "call",
          to: v.h.legal.fixed[0],
          seq: v.h.seq,
          no: 1,
        });
      } else {
        await a.locator(".bet").waitFor();
        if (r.h.stage === (hold ? 3 : 4)) {
          await a.waitForTimeout(650);
          for (const [width, height] of [
            [390, 844],
            [844, 390],
            [1360, 820],
          ]) {
            await a.setViewportSize({ width, height });
            await a.screenshot({
              path: `/tmp/${hold ? "hold" : "stud"}${width}.png`,
              fullPage: true,
            });
            const errors = await a.evaluate(() => {
              let rects = [...document.querySelectorAll(".seat")].map((el) =>
                el.getBoundingClientRect(),
              );
              return [
                document.body.scrollWidth - innerWidth,
                rects.some((r, i) =>
                  rects.some(
                    (s, j) =>
                      i !== j &&
                      s.top < r.bottom &&
                      s.bottom > r.top &&
                      r.left < s.right &&
                      s.left < r.right,
                  ),
                ),
                document.querySelector(".felt").offsetWidth,
              ];
            });
            console.log(width, errors);
            assert(errors[2] > 250);
            assert.equal(errors[1], false);
          }
        }
        await a
          .locator(".bet .row button")
          .filter({ hasText: /체크|콜|브링인/ })
          .first()
          .click();
        await a.locator(".bet").waitFor({ state: "hidden" });
        r = await post(gs[0], "sync");
      }
    }
    assert.equal(r.last.players.length, 7);
    assert.equal(
      r.people.reduce((s, x) => s + x.stack, 0),
      (hold ? 700000 : 7000000) +
        r.last.players.reduce((sum, p) => sum + p.bonusPaid - p.fee, 0),
    );
    console.log(
      hold ? "7인 홀덤 4라운드 정산 통과" : "7인 스터드 5라운드 정산 통과",
    );
  } finally {
    await browser.close();
  }
})();
