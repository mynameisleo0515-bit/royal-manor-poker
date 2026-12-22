import assert from "node:assert/strict";
import { createHand, act, legal, settle, rank, score } from "../worker/poker";
import { defaults, ranks } from "../src/game";
import { parseDrill } from "../worker/practice";
assert.deepEqual(parseDrill('?ak풀하우스','0'),parseDrill('?1413풀하우스','0'));
assert.throws(()=>parseDrill('?AA풀하우스','0'));
for (const stud of [true,false]) for(const n of [2,7]) {
  for(const [msg,kind,first,second] of [['?59페어!',2,9,5],['?족보! 1413풀하우스',6,14,13],['?KA풀하우스!',6,13,14],['?10J투페어!',2,11,10]] as const) {
    const ps=Array.from({length:n},(_,seat)=>({id:String(seat),nick:String(seat),seat,stack:1e6}));
    const h=createHand({...defaults,stud},ps,1,parseDrill(msg,'0'));
    assert(h.adjusted);
    while(h.turn>=0) {
      const l=legal(h);
      act(h,h.ps[h.turn].id,l.bring?'raise':'call',l.fixed[0],h.seq);
    }
    const [owner,...others]=settle(h).results;
    assert.equal(Math.floor(owner.score/15**3),kind*225+first*15+second);
    assert(others.every(p=>p.score<owner.score));
    const cards=[...h.board,...h.deck,...h.ps.flatMap(p=>p.cards)];
    assert.equal(new Set(cards).size,cards.length);
    assert(cards.every(c=>Number.isInteger(c)&&c>=0&&c<52));
  }
}
for (const stud of [false, true])
  for (const n of [2, 3, 4, 5, 6, 7])
    for (let k = 0; k < 10; k++)
      for (const fold of [false, true]) {
        const ps = Array.from({ length: n }, (_, i) => ({
            id: String(i),
            seat: i,
            nick: String(i),
            stack: 1e6,
          })),
          target = ps[k % n].id;
        const drill = parseDrill(
          "/set card " + (k === 4 ? "10스트레이트(스페이드)" : ranks[k]),
          target,
        );
        const h = createHand({ ...defaults, stud }, ps, (k + 1) % n, drill);
        assert.equal(
          new Set([...h.deck, ...h.ps.flatMap((p) => p.cards)]).size,
          52,
        );
        let folded = false;
        while (h.turn >= 0) {
          const p = h.ps[h.turn],
            l = legal(h);
          const f = n > 2 && fold && p.id !== target && !l.bring && !folded;
          act(
            h,
            p.id,
            l.bring ? "raise" : f ? "fold" : "call",
            l.fixed[0],
            h.seq,
          );
          folded ||= f;
        }
        const results = settle(h).results,
          w = results.find((p) => p.id === target)!;
        assert.equal(rank(w.score), ranks[k]);
        if (!stud) {
          assert(score(h.board) < w.score);
          if (k === 3) {
            assert.equal(w.cards.filter(c => c >= 48).length, 1);
            assert.equal(h.board.filter(c => c >= 48).length, 2);
          }
        }
        assert.equal(
          results.reduce((sum, p) => sum + p.stack + p.fee, 0),
          n * 1e6,
        );
        if (k === 4) {
          const cards = [...w.cards, ...h.board];
          assert(cards.includes(35));
          for (let i = 0; i < 5; i++)
            assert(cards.slice(i, i + 3).some((c) => c < 16 || c >= 36));
          assert.equal(Math.floor(w.score / 15 ** 4) % 15, 10);
        }
      }
console.log("양 종목 2~7인, 족보 10종, 폴드 유무 240개 분배·정산 통과");
for (const stud of [false, true]) {
  const outcomes = new Set<number>();
  for (let i = 0; i < 100 && outcomes.size < 2; i++) {
    const ps = [0, 1, 2, 3, 4, 5, 6].map((n) => ({
      id: `${n}`,
      nick: `${n}`,
      seat: n,
      stack: 1000000,
    }));
    const h = createHand(
      { ...defaults, stud },
      ps,
      -1,
      parseDrill("/set card 10스트레이트", "0"),
    );
    while (h.turn >= 0) {
      const l = legal(h);
      act(h, h.ps[h.turn].id, l.bring ? "raise" : "call", l.fixed[0], h.seq);
    }
    const { results } = settle(h);
    const owner = results[0];
    assert.equal(Math.floor(owner.score / 15 ** 4), 4 * 15 + 10);
    assert.equal(
      results.reduce((s, p) => s + p.stack + p.fee, 0),
      7000000,
    );
    if (!owner.won) outcomes.add(-1);
    else if (results.filter((p) => p.won).length === 1) outcomes.add(1);
  }
  assert.equal(outcomes.size, 2);
  console.log(
    stud ? "스터드" : "홀덤",
    "10 스트레이트 승리와 패배, 칩 총량 확인",
  );
}
