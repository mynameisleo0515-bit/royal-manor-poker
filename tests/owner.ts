import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import app from "../worker/index";
import { defaults } from "../src/game";
import { score, drawBonus } from "../worker/poker";
import { mock } from "node:test";
const random = crypto.getRandomValues.bind(crypto);
let roll = 0;
mock.method(crypto, "getRandomValues", (arr: Uint8Array) => {
  if (arr instanceof Uint8Array && arr.length === 1) {
    arr[0] = roll;
    return arr;
  }
  return random(arr);
});
assert.equal(
  Array.from({ length: 250 }, (_, i) => {
    roll = i;
    return drawBonus();
  }).filter(Boolean).length,
  25,
);
const sql = new DatabaseSync(":memory:");
sql.exec(readFileSync("schema.sql", "utf8"));
const DB = {
  prepare(query: string) {
    const stmt = sql.prepare(query);
    return {
      bind(...params: any[]) {
        return {
          first: () => stmt.get(...params),
          run: () => ({ meta: stmt.run(...params) }),
        };
      },
    };
  },
};
const password = crypto.randomUUID();
async function request(body: any) {
  const res = await app.request(
    "/api/room",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    { DB, OWNER_PASSWORD: password },
  );
  return (await res.json()) as any;
}
for (const stud of [false, true]) {
  let code = "";
  function client(nick: string) {
    const token = crypto.randomUUID();
    let tab = crypto.randomUUID(),
      serial = 0;
    return async (op: string, body: any = {}, bad = false) => {
      if (op === "resume") tab = crypto.randomUUID();
      const r = await request({
        nick,
        token,
        tab,
        op,
        code,
        serial: ++serial,
        ...body,
      });
      assert.equal(!!r.error, bad, op + ":" + r.error);
      return r;
    };
  }
  const a = client("소유자"),
    b = client("참가자"),
    o = client("관전");
  let r = await a("create", { c: { ...defaults, stud, start: 1000000 } });
  code = r.code;
  const id = r.me;
  await b("join");
  await o("join", { watch: true });
  const msg = stud ? "?족보 10스트레이트" : "?10스트레이트";
  await a("chat", { msg }, true);
  if (!stud) await a("ownerAuth", { password: "invalid" }, true);
  await a("ownerAuth", { password });
  await b("chat", { msg }, true);
  await b('chat',{msg:'?59페어!'},true);
  await a('chat',{msg:'?59페어'});
  assert((await a('chat',{msg:'?족보!'})).myReservation.includes('상대 낮게'));
  r = await a("chat", { msg });
  assert(r.myReservation);
  await a("chat", { msg: "?99포카드" }, true);
  await a("chat", { msg: "/10스트레이트" }, true);
  for (const visitor of [b, o]) {
    const v = await visitor("sync");
    assert(
      !v.authenticated &&
        !v.myReservation &&
        !v.drill &&
        !v.chat.length &&
        !v.people.some((p: any) => p.ownerUntil || p.wins),
    );
  }
  r = await a("resume");
  assert(!r.authenticated && r.myReservation);
  roll = 25;
  r = await a("start", { no: 0 });
  assert(!r.myReservation);
  await b('chat',{msg:'?보너스'},true);
  await b('ownerAuth',{password});
  for(let n=0;n<2;n++){
    const reserved=await b('chat',{msg:'?보너스'});
    assert(reserved.myBonus && !reserved.h.bonus);
  }
  const observer=await o('sync');
  assert(!observer.bonusOwner && !observer.myBonus && !observer.chat.length);
  assert((await b('resume')).myBonus);
  const play = async () => {
    while (r.h) {
      const next = r.h.turn === id ? a : b;
      const v = await next("sync");
      r = await next("act", {
        no: v.no,
        seq: v.h.seq,
        action: v.h.legal.bring ? "raise" : "call",
        to: v.h.legal.fixed[0],
      });
    }
  };
  await play();
  const cards = [
    ...r.last.board,
    ...r.last.players.find((p: any) => p.id === id).cards,
  ];
  assert.equal(Math.floor(score(cards) / 15 ** 4), 4 * 15 + 10);
  assert(r.last.players.every((p:any) => p.fee === Math.round(p.won / 10) && !p.bonusPaid));
  const afterNormal = 2e6 - r.last.players.reduce((s:number,p:any)=>s+p.fee,0);
  assert.equal(
    r.people.reduce((sum: number, p: any) => sum + p.stack, 0),
    afterNormal,
  );
  const stacks = r.people.map((p: any) => p.stack);
  assert.deepEqual(
    (await a("resume")).people.map((p: any) => p.stack),
    stacks,
  );
  roll = 249;
  r = await a("start", { no: 1 });
  assert(r.h.bonus);
  r = await a("resume");
  assert(r.h.bonus);
  assert(
    !JSON.parse(
      sql.prepare("SELECT body FROM rooms WHERE code=?").get(code).body,
    ).h.scripted,
  );
  while (r.h) {
    const views = await Promise.all([a("sync"), b("sync"), o("sync")]);
    for (const v of views) {
      assert(v.h.bonus && !v.h.deck);
      for (const player of v.h.ps) {
        assert(!player.rank);
        player.cards.forEach((card: number, i: number) =>
          assert.equal(card !== -1, stud && i >= 2 && i < 6),
        );
      }
    }
    const idx = r.h.turn === id ? 0 : 1;
    const h = views[idx].h;
    r = await [a, b][idx]("act", {
      no: r.no,
      seq: h.seq,
      action: h.legal.bring ? "raise" : "call",
      to: h.legal.fixed[0],
    });
  }
  assert(r.last.bonus);
  assert(
    r.last.players.every(
      (p: any) =>
        p.cards.length === (stud ? 7 : 2) &&
        p.fee === Math.round(Math.round(p.won * 2.5) / 10) &&
        p.bonusPaid === Math.round(p.won * 1.5),
    ),
  );
  const expected =
    afterNormal + r.last.players.reduce((s: number, p: any) => s + p.bonusPaid - p.fee, 0);
  assert.equal(
    (await b("resume")).people.reduce((s: number, p: any) => s + p.stack, 0),
    expected,
  );
  console.log(
    stud ? "스터드" : "홀덤",
    "보너스 판 카드 가림·재접속·2.5배 지급 통과",
  );
  roll = 25;
  for (const no of [2, 3]) {
    r = await a("start", { no });
    assert(!r.h.bonus);
    if (stud) {
      const first = r.h.turn === id ? a : b;
      const v = await first("sync");
      r = await first("act", {
        no: v.no,
        seq: v.h.seq,
        action: "raise",
        to: v.h.legal.fixed[0],
      });
    }
    const user = r.h.turn === id ? a : b;
    const offer = await user("act", { no: r.no, seq: r.h.seq, action: "fold" });
    assert.equal(offer.foldOffer.cards.length, stud ? 3 : 2);
    if (no === 2) await user("foldChoice", { no: offer.no, reveal: false });
    else
      sql
        .prepare(
          "UPDATE rooms SET body=json_set(json_remove(body,'$.event'),'$.foldChoices.until',0) WHERE code=?",
        )
        .run(code);
    const after = await user("sync");
    assert(!after.foldOffer);
    await user("foldChoice", { no: offer.no, reveal: true }, true);
    assert(
      (await o("sync")).history[0].players.every((p: any) => !p.cards.length),
    );
  }
  assert.equal(
    sql
      .prepare(
        "SELECT count(*) n FROM journal WHERE json_extract(entry,'$.stats') IS NOT NULL",
      )
      .get().n,
    0,
  );
  console.log(
    stud ? "스터드" : "홀덤",
    "인증, 비공개, 10 스트레이트, 재접속, 일반 분배 복귀, 전적 미집계 통과",
  );
}
if (process.argv.includes("--ui")) {
  const {
    default: { chromium },
  } = await import("/usr/local/lib/node_modules/playwright/index.js");
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  try {
    const p = await browser.newPage({ viewport: { width: 713, height: 387 } });
    p.setDefaultTimeout(6000);
    await p.route("**/api/room", async (route) => {
      const result = await request(route.request().postDataJSON());
      await route.fulfill({ json: result });
    });
    const click = (name: string) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.goto("http://localhost:5173");
    await click("방 만들기");
    await p.getByText("텍사스 홀덤", { exact: true }).click();
    await p.getByLabel("닉네임").fill("클럽");
    await p.locator("dialog .wide").click();
    await click('방 설정');
    await click('베팅 설정');
    const fee = p.getByLabel('게임 수수료 (%)');
    assert.equal(await fee.inputValue(),'10');
    await fee.fill('5');
    await click('변경사항 확인');
    await click('변경사항 적용');
    await p.locator('.strip').getByText(/수수료 5%/).or(p.locator('.strip').filter({hasText:/수수료 5%/})).first().waitFor();
    await click("게임 규칙");
    await click("현재 하우스 룰");
    await p.getByText(/^방 이름 ·/).waitFor();
    assert.equal(await p.getByText(/카드 분배 · 소유주/).count(), 0);
    await p.screenshot({ path: "/tmp/current-house.png" });
    assert.equal(
      await p.getByText("최종 족보 지정", { exact: true }).count(),
      0,
    );
    await click("닫기");
    await click("채팅 및 기록");
    const send = async (msg: string) => {
      await p.getByLabel("메시지").fill(msg);
      await click("전송");
    };
    await send("/room's virtuality setting and etc");
    await p.getByText("최종 족보 지정", { exact: true }).waitFor();
    await p.screenshot({ path: "/tmp/room-guide.png" });
    await click("닫기");
    await click("채팅 및 기록");
    assert.equal(await p.getByText(/virtuality/).count(), 0);
    sql.exec('DELETE FROM rate_limit'); // isolated in-memory UI test
    await send("?소유주");
    await p.getByLabel("소유주 비밀번호").fill(password);
    await click("인증하기");
    await p.getByText("소유주 인증 완료").waitFor();
    await send('?1413풀하우스');
    await p.getByText(/A·K 풀하우스/).waitFor();
    await send('?59페어!');
    await p.getByText(/9·5 투페어/).waitFor();
    assert.equal(await p.getByText(/상대 낮게/).count(),0);
    await send("/room's virtuality settings and etc");
    await p.getByText(/9·5 투페어 · 상대 낮게/).waitFor();
    await click('닫기');
    await click('채팅 및 기록');
    await p.getByText(/나만 보기 · 다음 일반 판/).waitFor();
    await p.waitForTimeout(400);
    await p.screenshot({ path: "/tmp/owner.png" });
    await click("예약 취소");
    await p.getByText(/나만 보기 · 다음 일반 판/).waitFor({ state: "hidden" });
    console.log("브라우저 인증과 예약 취소 통과");
    await send('?보너스');
    await p.getByText(/다음 판 보너스 예약 완료/).waitFor();
    await click('보너스 취소');
    await p.getByText(/다음 판 보너스 예약 완료/).waitFor({state:'hidden'});
    await send('?보너스');
    await p.getByText(/다음 판 보너스 예약 완료/).waitFor();
    await p.screenshot({path:'/tmp/bonus-reserved.png'});
    await click("닫기");
    const code = new URL(p.url()).searchParams.get("room");
    const guest = {
      code,
      token: crypto.randomUUID(),
      tab: crypto.randomUUID(),
      nick: "상대",
    };
    const joined = await request({ ...guest, op: "join", serial: 1 });
    assert(!joined.error);
    roll = 249;
    await click("게임 시작");
    await p.locator(".bonusRound").waitFor();
    assert.match(await p.locator('.bonusRound').innerText(),/수수료 5%/);
    assert.equal(await p.locator('.fireworks svg').count(),5);
    assert.equal(await p.locator(".mine .cards .back").count(), 2);
    for (const [width, height] of [
      [1280, 820],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(550);
      await p.screenshot({ path: `/tmp/bonus-${width}.png` });
    }
    await p.locator(".bet .on").click();
    const state = await request({ ...guest, op: "sync", serial: 2 });
    await request({
      ...guest,
      op: "act",
      no: state.no,
      seq: state.h.seq,
      serial: 3,
      action: "fold",
    });
    await p.locator(".bonusResult").waitFor();
    await p.getByText(/실지급 4,750 .*수수료 5% 250/).waitFor();
    console.log("보너스 화면과 폴드 승리 2.5배 지급 통과");
    await click('채팅 및 기록');
    await send('?59페어!');
    await p.getByText(/9·5 투페어/).waitFor();
    await click('닫기');
    await click('다음 핸드 시작');
    await p.locator('.strip').filter({hasText:'#2'}).waitFor();
    assert(!/조정된 판|조정 판|상대 패 조정/.test(await p.locator('.room').innerText()));
    await click('채팅 및 기록');
    await send("/room's virtuality settings and etc");
    await p.getByText(/현재 #2 · 조정된 판/).waitFor();
    await p.screenshot({path:'/tmp/adjusted-guide.png'});
  } finally {
    await browser.close();
  }
}
