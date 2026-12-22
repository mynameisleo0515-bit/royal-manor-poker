import assert from "node:assert/strict";
import {
  createHand,
  legal,
  act,
  score,
  rank,
  settle,
  pots,
  street,
} from "../worker/poker";
import { defaults, ranks, faces, suits, validate } from "../src/game";
const cards = (str: string) =>
  str.split(" ").map((x) => faces.indexOf(x[0]) * 4 + suits.indexOf(x[1]));
const val = (s: string) => score(cards(s));
const examples = [
  "A♠ Q♥ 9♣ 6♦ 3♣",
  "A♠ A♥ K♣ 7♦ 4♣",
  "A♠ A♥ K♣ K♦ 7♣",
  "Q♣ Q♠ Q♥ 7♦ 4♣",
  "9♥ 8♠ 7♣ 6♦ 5♠",
  "A♥ J♥ 8♥ 6♥ 3♥",
  "K♠ K♥ K♦ 8♣ 8♥",
  "A♠ A♥ A♦ A♣ K♠",
  "9♥ 8♥ 7♥ 6♥ 5♥",
  "A♠ K♠ Q♠ J♠ T♠",
];
examples.forEach((s, i) => {
  assert.equal(rank(val(s)), ranks[i]);
  if (i) assert.ok(val(s) > val(examples[i - 1]));
});
assert.equal(val("A♠ 2♥ 3♣ 4♥ 5♠"), val("5♦ 4♣ 3♠ 2♦ A♥"));
assert.equal(rank(val("Q♠ K♥ A♦ 2♣ 3♦")), ranks[0]);
assert.equal(rank(val("A♥ T♦ Q♠ K♠ J♣")), ranks[4]);
assert.ok(val("A♠ A♥ K♦ 8♣ 7♠") > val("A♠ A♥ K♦ 8♣ 6♠"));
assert.equal(val("A♠ K♠ Q♠ J♠ T♠ 3♥ 7♣"), val(examples[9]));
assert.ok(validate({ ...defaults, sb: 2000 }));
assert.ok(validate({ ...defaults, stud: true, bring: 10000 }));
const people = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: "" + i,
    seat: i,
    nick: "" + i,
    stack: 1000000,
  }));
function go(h: any, n = 0, action = "call") {
  act(h, h.ps[h.turn].id, n ? "raise" : action, n, h.seq);
}
for (const stud of [true, false])
  for (const n of [2, 7]) {
    let button = -1;
    for (let round = 0; round < 20; round++) {
      const h = createHand({ ...defaults, stud }, people(n), button);
      button = h.button;
      assert.equal(button, round % n);
      if (!stud) {
        assert.equal(h.turn, n === 2 ? h.button : (h.button + 3) % n);
        assert.equal(h.ps[(h.button + (n === 2 ? 0 : 1)) % n].bet, 500);
        assert.equal(h.ps[(h.button + (n === 2 ? 1 : 2)) % n].bet, 1000);
      } else
        assert.equal(
          h.ps[h.turn].cards[2],
          Math.min(...h.ps.map((x) => x.cards[2])),
        );
      const rounds = new Set();
      while (h.turn !== -1) {
        rounds.add(street(h));
        assert(h.seq < 45);
        if (!stud && h.street && h.ps.every((x) => x.acted === null))
          assert.equal(h.turn, (button + 1) % n);
        go(h, h.bring ? legal(h).fixed[0] : 0);
      }
      assert.equal(rounds.size, stud ? 5 : 4);
      let cards = h.ps.flatMap((p) => p.cards).concat(h.board);
      assert.equal(cards.length, stud ? n * 7 : n * 2 + 5);
      assert.equal(new Set(cards).size, cards.length);
      assert.equal(
        settle(h).results.reduce((s, x) => s + x.stack + x.fee, 0),
        n * 1e6,
      );
    }
  }
const short = (stack: number) => {
  let ps = people(4);
  ps[1].stack = 4500;
  ps[2].stack = stack;
  let h = createHand(defaults, ps, -1);
  go(h, 3000);
  assert.equal(legal(h).min, 5000);
  assert.throws(() => go(h, 4999));
  go(h);
  go(h, 4500);
  go(h, stack);
  return h;
};
assert(!legal(short(4700)).raise);
assert(legal(short(5000)).raise);
let h = createHand(defaults, people(3), -1);
[100000, 300000, 500000].forEach((v, i) => {
  Object.assign(h.ps[i], { paid: v, stack: 1e6 - v });
});
h.turn = -1;
assert.deepEqual(
  pots(h).map((x) => x.value),
  [300000, 400000, 200000],
);
assert.equal(settle(h).results[2].refund, 200000);
const bonusSide = settle({ ...h, bonus: true }).results;
assert.equal(bonusSide[2].refund, 200000);
for (const p of bonusSide)
  assert.equal(
    p.stack,
    p.opening - p.paid + p.refund + Math.round(2.5 * p.won) - Math.round(Math.round(2.5*p.won)/10),
  );
h.board = cards("T♠ J♠ Q♠ K♠ A♠");
assert.deepEqual(
  settle({ ...h, bonus: true }).results.map((p) => p.bonusPaid),
  [150000, 450000, 450000],
);
assert.deepEqual(settle(h).results.map(p=>p.fee),[10000,30000,30000]);
for (const bonus of [true,false]) assert(settle({...h,bonus,c:{...h.c,bonusFee:0}}).results.every(p=>p.fee===0));
for(const bonusFee of [-1,101,1.5]) assert(validate({...defaults,bonusFee}));
assert.deepEqual(
  settle(h).results.map((x) => x.won),
  [100000, 300000, 300000],
);
let s = createHand({ ...defaults, stud: true }, people(3), -1);
const adjustable = structuredClone(s);
assert.throws(() => go(adjustable, 7500));
go(adjustable, 23700);
assert.equal(adjustable.high, 23700);
assert.equal(legal(adjustable).min, 33700);
go(adjustable, 47500);
assert.equal(adjustable.high, 47500);
go(s, 10000);
for (let i = 2; i <= 4; i++) go(s, i * 10000);
assert.equal(legal(s).raise, false);
for (const hand of [
  short(4700),
  structuredClone(s),
  createHand({ ...defaults, stud: true }, people(3), -1),
]) {
  const total = hand.ps.reduce((sum, p) => sum + p.stack + p.paid, 0);
  while (hand.turn >= 0) {
    const p = hand.ps[hand.turn];
    act(hand, p.id, "allIn", 0, hand.seq);
    assert.equal(p.stack, 0);
  }
  assert.equal(
    settle(hand).results.reduce((sum, p) => sum + p.stack + p.fee, 0),
    total,
  );
}
while (s.street === 0) go(s);
s.ps[0].cards.splice(2, 2, 12, 13);
assert(legal(s).fixed.includes(20000));
go(s, 20000);
assert.equal(s.inc, 20000);
let tied = false;
for (let k = 0; k < 150 && !tied; k++) {
  let t = createHand({ ...defaults, stud: true }, people(7), -1),
    up = t.ps.map((p) => p.cards[2]).sort((a, b) => a - b);
  if (up[0] >> 2 === up[1] >> 2) {
    assert.equal(t.ps[t.turn].cards[2], up[0]);
    tied = true;
  }
}
assert(tied);
for (let i = 0; i < 350; i++) {
  let n = 2 + (i % 6);
  const p = people(n).map((x) => ({
    ...x,
    stack: 1 + Math.floor(Math.random() * 60000),
  }));
  const h = createHand({ ...defaults, stud: !!(i % 3) }, p, -1);
  while (h.turn >= 0) {
    const l = legal(h);
    if (l.bring || (l.raise && Math.random() < 0.4))
      go(h, h.c.stud ? l.fixed[0] : Math.random() < 0.4 ? l.max : l.min);
    else go(h, 0, Math.random() < 0.2 ? "fold" : "call");
    assert(h.seq < 150);
  }
  settle(h);
}
console.log(
  "족보·2/7인 양 종목 80핸드·좌석·숏 올인·사이드 팟·스터드 예외·무작위 350핸드 통과",
);
