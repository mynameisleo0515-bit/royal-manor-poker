import assert from "node:assert/strict";
import { defaults, money } from "../src/game";
let code = "";
function client(nick: string) {
  let serial = 0;
  const tab = crypto.randomUUID(),
    token = crypto.randomUUID();
  return async (op = "sync", data: any = {}, bad = false) => {
    let r = await (
      await fetch("http://localhost:5173/api/room", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          code,
          tab,
          token,
          nick,
          op,
          serial: ++serial,
          ...data,
        }),
      })
    ).json();
    assert.equal(!!r.error, bad, `${op} ${r.error}`);
    return r;
  };
}
const a = client("클럽장"),
  b = client("친구");
let c = {
  ...defaults,
  approve: true,
  individual: true,
  force: true,
  step: 100,
  seconds: 5,
};
let r = await a("create", { c });
code = r.code;
const me = r.me;
let t = await b("join");
assert(t.wait && !t.people);
await a("approve", { id: t.me });
t = await b();
assert(!t.wait);
r = await a("settings", { c, version: 0, balances: { [t.me]: 300000 } });
assert.equal(r.people[1].stack, 300000);
await b("request", { value: 777 });
await a("grant", { request: true, id: t.me, value: 777 });
assert.equal((await b()).people[1].stack, 300777);
await a("reset");
await b("vote", { yes: true });
assert.equal((await a()).people[1].stack, 100000);
r = await a("start", { no: 0 });
await a("act", { no: 1, seq: 1, action: "raise", to: 2101 }, true);
r = await a("settings", {
  version: 1,
  c: { ...c, bb: 5555 },
  when: "after",
  after: 3,
});
assert.equal(r.pending.after, 3);
r = await a("cancel", { version: r.configRev });
assert(!r.pending);
r = await a("move", { id: t.me, seat: 4 });
assert.equal(r.people[1].seat, 1);
assert.equal(r.people[1].move, 4);
r = await a("settings", {
  version: r.configRev,
  c: { ...c, unit: "별", bb: 2222 },
  when: "next",
});
assert.equal(r.c.unit, "별");
assert.equal(r.h.c.bb, 1000);
await new Promise((r) => setTimeout(r, 5100));
r = await b();
assert(!r.h);
assert.equal(r.people[1].seat, 4);
assert.equal(r.c.bb, 1000);
assert.equal(r.people[0].stack, 99500);
r = await a("start", { no: 1 });
assert.equal(r.h.c.bb, 2222);
assert.equal(r.host, me);
assert.equal(r.h.turn, t.me);
await b("act", { no: 2, seq: 1, action: "call" });
await new Promise((r) => setTimeout(r, 5100));
r = await b();
assert.equal(r.h.stage, 1);
assert.equal(r.h.ps.find((p: any) => p.id === me).last, "체크");
assert.equal(money(1000000000000, { format: 4 }), "1조");
console.log(
  "입장 승인·개별 스택·지급 요청과 동의 초기화·예약 취소·좌석 이동·다음 게임 적용·시간 초과 폴드와 체크 통과",
);
