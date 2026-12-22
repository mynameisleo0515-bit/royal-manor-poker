import { defaults } from "../src/game";
import assert from "node:assert/strict";
let code = "";
function guest(nick: string) {
  let token = crypto.randomUUID(),
    tab = crypto.randomUUID(),
    serial = 0;
  return async (op: string, b: any = {}, error = false) => {
    if (op === "resume") tab = crypto.randomUUID();
    const body = { token, tab, nick, code, op, serial: ++serial, ...b };
    let response = await fetch("http://localhost:5173/api/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const r = await response.json();
    assert.equal(!!r.error, error, `${op} ${r.error}`);
    return r;
  };
}
const a = guest("매너"),
  b = guest("로열"),
  o = guest("관전");
let c = { ...defaults, start: 100000001, step: 1, sb: 1, bb: 2 };
let r = await a("create", { c, pass: "테스트" });
code = r.code;
const one = r.me;
await b("join", { pass: "오답" }, true);
let t = await b("join", { pass: "테스트" });
const two = t.me;
await o("join", { pass: "테스트", watch: true });
await b("chat", { msg: "반가워요" });
await b("settings", { c, version: 0 }, true);
r = await a("start", { no: 0 });
assert.equal(r.h.turn, one);
assert.equal(r.h.legal.call, 1);
assert.equal(r.chat[0].text, "반가워요");
assert(!r.h.deck && !r.password);
assert.deepEqual(r.h.ps[1].cards, [-1, -1]);
assert(
  (await o("sync")).h.ps.every((x: any) =>
    x.cards.every((v: number) => v === -1),
  ),
);
const hand = r.h.ps[0].cards;
assert.deepEqual((await a("resume")).h.ps[0].cards, hand);
r = await a("pause");
assert(r.h.paused);
await a("act", { no: 1, seq: 1, action: "call" }, true);
await a("sync");
console.log("초대, 권한, 관전·카드 가림, 재접속, 일시정지 통과");
await a("unpause");
await a("act", { no: 1, seq: 1, action: "call" });
let update = {
  ...c,
  stud: true,
  step: 11,
  unit: "골드",
  sb: 200,
  bb: 400,
  start: 250000,
};
await Promise.all([
  a("settings", { c: update, version: 0, when: "end" }),
  b("act", { no: 1, seq: 2, action: "call" }),
]);
r = await b("sync");
assert.equal(r.h.c.bb, 2);
assert.equal(r.h.stage, 1);
assert.equal(r.c.unit, "골드");
assert.equal(r.pending.c.bb, 400);
assert.equal(r.people[0].stack, c.start);
await a("grant", { value: 750, id: two, serial: 1000 });
await a("grant", { value: 750, id: two, serial: 1000 });
assert.equal((await b("sync")).people[1].extra, 750);
r = await b("act", { action: "fold", seq: 3, no: 1 });
const folded = r.foldOffer.cards;
assert.equal(folded.length, 2);
for (const visitor of [a, o]) {
  const v = await visitor("sync");
  assert(!v.foldOffer && !v.foldChoices);
  assert.deepEqual(v.last.players[1].cards, []);
  assert.deepEqual(v.history[0].players[1].cards, []);
}
await o("foldChoice", { no: 1, reveal: true, id: two }, true);
await b("foldChoice", { no: 0, reveal: true }, true);
await b("foldChoice", { no: 1, reveal: true });
assert.deepEqual((await a("sync")).last.players[1].cards, folded);
assert.deepEqual((await o("sync")).history[0].players[1].cards, folded);
assert.equal(r.h, null);
assert.equal(r.people[1].stack, c.start - 2 + 750);
assert.equal(r.people[0].stack, c.start + 2 + (r.last.bonus ? 5 : 0));
assert.equal(r.c.stud, true);
assert.equal(r.c.step, 11);
assert.equal(r.chat[0].text, "반가워요");
assert.equal(r.code, code);
assert.equal(r.people[0].seat, 0);
assert(r.changes.length > 1);
r = await a("start", { no: 1, serial: 1001 });
assert.equal(r.h.c.stud, true);
assert.equal(r.h.ps[0].cards.length, 3);
assert.equal(
  (await o("sync")).h.ps[0].cards.filter((x: number) => x < 0).length,
  2,
);
while (r.h) {
  const user = r.h.turn === one ? a : b;
  const v = await user("sync");
  r = await user("act", {
    no: 2,
    seq: v.h.seq,
    action: v.h.legal.bring ? "raise" : "call",
    to: v.h.legal.fixed[0],
    serial: 1100 + v.h.seq,
  });
}
await a("leave", { serial: 1300 });
t = await b("sync");
assert.equal(t.host, two);
assert.equal(t.history.length, 2);
console.log("동시 베팅·예약 변경, 지급 중복 방지, 잔액·채팅·이력·위임 통과");
