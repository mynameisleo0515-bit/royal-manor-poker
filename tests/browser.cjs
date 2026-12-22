const { chromium } = require("/usr/local/lib/node_modules/playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  let a, b;
  try {
    const page = async (w, h) => {
      let p = await browser.newPage({ viewport: { width: w, height: h } });
      p.setDefaultTimeout(5500);
      p.on("console", (m) => {
        if (m.type() === "error") console.log(m.text().slice(0, 240));
      });
      p.on("pageerror", (e) => console.error(e.message));
      p.on("dialog", (d) => d.accept("전용 설정"));
      return p;
    };
    a = await page(1360, 820);
    b = await page(390, 844);
    const click = (p, name) =>
        p.getByRole("button", { name, exact: true }).first().click(),
      btn = (p, name) => p.getByText(name, { exact: true }).first().click(),
      home = "http://localhost:5173";
    await a.goto(home);
    await click(a, "방 만들기");
    await btn(a, "텍사스 홀덤");
    await a.getByLabel("닉네임").fill("로열");
    await click(a, "게임머니 설정");
    await click(a, "500,000");
    await click(a, "프리셋 관리");
    await click(a, "현재 설정 저장");
    await click(a, "기본 설정으로 초기화");
    await click(a, "프리셋 관리");
    await click(a, "전용 설정 · 500,000");
    assert.equal(
      await a.getByLabel("시작 금액", { exact: true }).inputValue(),
      "500,000",
    );
    await a.locator("dialog .wide").click();
    await click(a, "초대하기");
    const url = await a.getByLabel("초대 링크").inputValue();
    await click(a, "닫기");
    await b.goto(url);
    await b.getByLabel("닉네임").fill("클럽");
    await click(b, "입장하기");
    await b.locator(".room").waitFor();
    await click(b, "준비 완료");
    await click(a, "게임 시작");
    await a.locator(".bet").waitFor();
    assert.equal(await a.locator(".rankRail button").count(), 10);
    await a.waitForTimeout(600);
    await a.screenshot({ path: "/tmp/game.png" });
    await b.screenshot({ path: "/tmp/join.png" });
    const hand = await a.locator(".mine .cards").innerText();
    await a.reload();
    await a.locator(".bet").waitFor();
    assert.equal(hand, await a.locator(".mine .cards").innerText());
    await click(a, "방 설정");
    await click(a, "베팅 설정");
    await click(a, "1,000 / 2,000");
    await click(a, "변경사항 확인");
    await click(a, "변경사항 적용");
    await b.locator(".pending").waitFor();
    await a.locator(".bet .on").click();
    await b.locator(".bet").waitFor();
    await b.screenshot({ path: "/tmp/action.png" });
    await click(b, "폴드 FOLD");
    await a.locator(".result").waitFor();
    await b.locator(".foldOffer").waitFor();
    await b.screenshot({ path: "/tmp/fold.png" });
    assert.equal(await a.locator(".foldOffer").count(), 0);
    assert.equal(await a.locator(".seat:not(.mine) .cards span").count(), 0);
    await click(b, "공개하기");
    await a.getByText("폴드 · 패 공개", { exact: true }).waitFor();
    assert.equal(await a.locator(".seat:not(.mine) .cards span").count(), 2);
    assert.match(await a.locator(".strip").innerText(), /2,000/);
    console.log(
      "브라우저 생성·프리셋·초대 링크·동기화·새로고침·예약·콜·폴드·정산 통과",
    );
    await click(b, "방 설정");
    await b.screenshot({ path: "/tmp/setting.png" });
    await click(b, "닫기");
    await b.setViewportSize({ width: 560, height: 243 });
    await b.locator('header .quickChat').click();
    await b.getByLabel("메시지").fill("다음 판");
    await b.waitForTimeout(300);
    await b.screenshot({ path: "/tmp/chatcompact.png" });
    await click(b, "전송");
    await click(a, "채팅 및 기록");
    await a.getByText("다음 판", { exact: false }).first().waitFor();
    console.log("채팅 통과");
  } catch (e) {
    console.error(e.message);
    for (let p of [a, b])
      if (p) console.log((await p.locator("body").innerText()).slice(-350));
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
