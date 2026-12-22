import { ranks, num } from "../src/game";
import { type Drill, arrangedDeck, selectedSeven, lowerHands } from "./practice";

export function check(ok: unknown, message = "지금은 할 수 없는 행동이에요.") {
  if (!ok) throw new Error(message);
}
export type Player = {
  id: string;
  nick: string;
  seat: number;
  stack: number;
  cards: number[];
  bet: number;
  paid: number;
  fold: boolean;
  acted: number | null;
  last: string;
  role: string;
  opening: number;
};
export type Hand = {
  bonus?: boolean;
  ps: Player[];
  c: Record<string, any>;
  deck: number[];
  scripted?: boolean;
  adjusted?: boolean;
  board: number[];
  street: number;
  high: number;
  inc: number;
  turn: number;
  button: number;
  raises: number;
  fixedBase: number;
  large: boolean;
  bring: boolean;
  seq: number;
  until: number;
  paused: number;
  total: number;
  log: string[];
};
const asc = (a: number, b: number) => a - b;
const face = (x: number) => 2 + Math.floor(x / 4);
function shuffle() {
  const cards = Array.from({ length: 52 }, (_, i) => i),
    u = new Uint32Array(1);
  for (let i = 52; i > 1; i--) {
    do {
      crypto.getRandomValues(u);
    } while (u[0] >= 2 ** 32 - (2 ** 32 % i));
    const j = u[0] % i;
    [cards[i - 1], cards[j]] = [cards[j], cards[i - 1]];
  }
  return cards;
}

// Base 15 makes each successive kicker strictly less significant than the previous one.
export function score(cards: number[]): number {
  if (cards.length > 5)
    return Math.max(
      ...cards.map((_, i) => score(cards.filter((_, j) => i !== j))),
    );
  const groups = new Map<number, number>();
  for (const x of cards) {
    const v = face(x);
    groups.set(v, (groups.get(v) || 0) + 1);
  }
  const g = [...groups].sort(([a, x], [b, y]) => y - x || b - a),
    v = g.map((x) => x[0]),
    m = g[0]?.[1],
    pair = g[1]?.[1] === 2;
  const flush =
      cards.length === 5 && cards.every((x) => x % 4 === cards[0] % 4),
    straight =
      v.length === 5
        ? v[0] - v[4] === 4
          ? v[0]
          : v[0] === 14 && v[1] === 5
            ? 5
            : 0
        : 0;
  const kind =
    flush && straight
      ? straight === 14
        ? 9
        : 8
      : m === 4
        ? 7
        : m === 3 && pair
          ? 6
          : flush
            ? 5
            : straight
              ? 4
              : m === 3
                ? 3
                : pair
                  ? 2
                  : m === 2
                    ? 1
                    : 0;
  let n = kind;
  for (let i = 0; i < 5; i++)
    n = n * 15 + (straight ? (i ? 0 : straight) : v[i] || 0);
  return n;
}
export const rank = (n: number) => ranks[Math.floor(n / 15 ** 5)];
const live = (p: Player) => !p.fold && p.stack > 0;
export function drawBonus() {
  const byte = new Uint8Array(1);
  do {
    crypto.getRandomValues(byte);
  } while (byte[0] >= 250);
  return byte[0] < 25;
}
const shown = (p: Player) => p.cards.slice(2, 6);
export function visibleCards(h: Hand, p: Player, viewer: string) {
  if (!h.bonus && p.id === viewer) return p.cards;
  const up = h.c.stud ? shown(p) : [];
  return p.cards.map((_, i) => up[i - 2] ?? -1);
}
const next = (h: Hand, from: number, ok: (p: Player) => boolean) => {
  for (let i = 1; i <= h.ps.length; i++) {
    const j = (from + i) % h.ps.length;
    if (ok(h.ps[j])) return j;
  }
  return -1;
};
function pay(p: Player, n: number, ante = false) {
  const d = Math.min(p.stack, n);
  p.stack -= d;
  p.paid += d;
  if (!ante) p.bet += d;
}
function deal(h: Hand) {
  for (let i = 1; i <= h.ps.length; i++) {
    const p = h.ps[(h.button + i) % h.ps.length];
    if (!p.fold) p.cards.push(h.deck.pop()!);
    else if (h.scripted) h.deck.pop();
  }
}
export function createHand(
  c: any,
  people: any[],
  previous: number,
  drill?: Drill,
  bonus = false,
): Hand {
  const ps: Player[] = people
    .map(({ id, nick, seat, stack }) => ({
      id,
      nick,
      seat,
      stack,
      cards: [],
      bet: 0,
      paid: 0,
      fold: false,
      acted: null,
      last: "",
      role: "",
      opening: stack,
    }))
    .sort((a, b) => a.seat - b.seat);
  const button = Math.max(
      0,
      ps.findIndex((p) => p.seat > previous),
    ),
    total = ps.reduce((s, p) => s + p.stack, 0);
  check(
    ps.length >= 2 && ps.length <= 7,
    "잔액이 있는 참가자 2명 이상이 필요해요.",
  );
  check(
    Number.isSafeInteger(total),
    "전체 게임머니가 안전한 정수 범위를 넘었어요.",
  );
  const h: Hand = {
    bonus,
    c: { ...c },
    ps,
    deck: shuffle(),
    board: [],
    street: 0,
    high: 0,
    inc: c.stud ? c.small : c.bb,
    turn: 0,
    raises: 0,
    fixedBase: 0,
    button,
    large: false,
    bring: c.stud,
    until: 0,
    seq: 0,
    paused: 0,
    total,
    log: [],
  };
  if (!bonus && drill && ps.some((p) => p.id === drill.id)) {
    const target = selectedSeven(drill, shuffle(), score, c.stud);
    const others = drill.lower ? lowerHands(target,h.deck,ps.length-1,c.stud,score) : [];
    h.adjusted = !!drill.lower;
    h.deck = arrangedDeck(
      target,
      drill.id,
      ps,
      button,
      c.stud,
      h.deck,
      others,
    );
    h.scripted = true;
  }
  if (c.stud || c.useAnte) ps.forEach((p) => pay(p, c.ante, true));
  deal(h);
  deal(h);
  if (c.stud) {
    deal(h);
    h.turn = ps.indexOf(ps.slice().sort((a, b) => a.cards[2] - b.cards[2])[0]);
    ps[h.turn].role = "BI";
    if (!live(ps[h.turn])) h.bring = false;
  } else {
    let sb = (button + (ps.length === 2 ? 0 : 1)) % ps.length,
      bb = (sb + 1) % ps.length;
    ps[button].role = "D ";
    ps[sb].role += "SB";
    ps[bb].role = "BB";
    pay(ps[sb], c.sb);
    pay(ps[bb], c.bb);
    h.high = c.bb;
    h.turn = (bb + 1) % ps.length;
  }
  advance(h, h.turn - 1);
  return h;
}
export function legal(h: Hand) {
  const p = h.ps[h.turn],
    c = h.c,
    max = p.bet + p.stack,
    call = Math.min(p.stack, Math.max(0, h.high - p.bet)),
    players = h.ps.filter((x) => !x.fold);
  const cap =
    c.stud &&
    (players.length > 2 || c.heads) &&
    h.raises >= c.cap &&
    h.fixedBase > 0;
  const reopened =
    p.acted === null ||
    h.high - p.acted >= (c.stud ? Math.ceil(h.inc / 2) : h.inc) ||
    p.acted === 0;
  let min = h.high < h.inc ? h.inc : h.high + h.inc;
  if (c.stud) {
    const short = h.high - h.fixedBase;
    min = !h.fixedBase
      ? h.inc
      : short >= h.inc / 2
        ? h.high + h.inc
        : h.fixedBase + h.inc;
  }
  if (!c.stud && c.force) min = Math.ceil(min / c.step) * c.step;
  const raise =
    !cap && reopened && max > h.high && players.filter(live).length > 1;
  const pair =
    c.stud &&
    h.street === 1 &&
    !h.large &&
    players.some((p) => score(shown(p)) >= 15 ** 5);
  const fixed = Array.from(
    new Set(
      [
        ...(h.bring ? [c.bring] : []),
        min,
        ...(pair ? [h.fixedBase + c.big] : []),
      ].map((n) => Math.min(n, max)),
    ),
  );
  return {
    max,
    call,
    min: Math.min(min, max),
    raise,
    fixed: raise ? fixed : [],
    bring: h.bring,
  };
}
export function act(
  h: Hand,
  id: string,
  action: string,
  to: number,
  seq: number,
) {
  const p = h.ps[h.turn];
  check(!h.paused && p?.id === id && seq === h.seq, "행동 순서가 바뀌었어요.");
  const l = legal(h),
    c = h.c;
  const allIn = action === "allIn";
  if (allIn) {
    to = l.max;
    action = to <= h.high ? "call" : "raise";
  }
  if (action === "fold") {
    check(!h.bring);
    p.fold = true;
    p.last = "폴드";
  } else if (action === "call") {
    check(!h.bring);
    pay(p, l.call);
    p.last = l.call ? "콜" : "체크";
  } else {
    check(
      action === "raise" &&
        (allIn || l.raise) &&
        Number.isSafeInteger(to) &&
        to <= l.max &&
        to > h.high,
    );
    if (c.stud)
      check(
        to >= l.min || (l.bring && to === c.bring),
        "최소 베팅 금액을 확인해 주세요.",
      );
    else
      check(
        to === l.max || (to >= l.min && (!c.force || to % c.step === 0)),
        "최소 레이즈와 베팅 단위를 확인해 주세요.",
      );
    const delta = to - h.high;
    pay(p, to - p.bet);
    p.last = h.bring && to < c.small ? "브링인" : h.high ? "레이즈" : "베트";
    if (c.stud) {
      const added = to - h.fixedBase;
      if (h.street === 1 && added === c.big && c.big > c.small) {
        h.large = true;
        h.inc = c.big;
      }
      if (added >= h.inc || (!h.bring && added >= h.inc / 2 && to === l.max)) {
        if (h.fixedBase) h.raises++;
        h.fixedBase = to;
      }
    } else if (delta >= h.inc) h.inc = delta;
    h.high = to;
    h.bring = false;
  }
  if (h.log.length >= 160) h.log.shift();
  if (!p.stack) p.last = "올인";
  p.acted = h.high;
  h.log.push(`${street(h)} · ${p.nick} ${p.last} ${num(p.bet)}`);
  advance(h, h.turn);
}
export function street(h: Hand) {
  return (
    h.c.stud
      ? ["3rd Street", "4th Street", "5th Street", "6th Street", "7th Street"]
      : ["프리플랍", "플랍", "턴", "리버"]
  )[h.street];
}
function advance(h: Hand, from: number) {
  h.seq++;
  h.until = Date.now() + h.c.seconds * 1000;
  for (;;) {
    const active = h.ps.filter(live),
      inHand = h.ps.filter((p) => !p.fold);
    h.turn = -1;
    if (inHand.length === 1) return;
    if (active.length === 1)
      h.high = Math.min(h.high, Math.max(...inHand.map((p) => p.bet)));
    if (active.length > 1 || (active.length === 1 && active[0].bet < h.high)) {
      h.turn = next(
        h,
        from,
        (p) => live(p) && (p.acted === null || p.bet < h.high),
      );
      if (h.turn >= 0) return;
    }
    if (h.street === (h.c.stud ? 4 : 3)) return;
    h.street++;
    h.high = h.raises = h.fixedBase = 0;
    h.bring = false;
    h.ps.forEach((p) => {
      p.bet = 0;
      p.acted = null;
    });
    if (!h.c.stud) {
      h.inc = h.c.bb;
      h.deck.pop();
      for (let i = 0; i < (h.street === 1 ? 3 : 1); i++)
        h.board.push(h.deck.pop()!);
      from = h.button;
    } else {
      h.inc = h.street >= 2 ? h.c.big : h.c.small;
      if (h.deck.length > (h.scripted ? h.ps.length : inHand.length))
        h.deck.pop();
      if (h.deck.length < inHand.length) h.board.push(h.deck.pop()!);
      else deal(h);
      const best = active
        .slice()
        .sort(
          (a, b) => score(shown(b)) - score(shown(a)) || a.seat - b.seat,
        )[0];
      from = h.ps.indexOf(best) - 1;
    }
  }
}
export function pots(h: Hand) {
  let last = 0;
  return [...new Set(h.ps.map((p) => p.paid))]
    .filter(Boolean)
    .sort(asc)
    .map((v) => {
      const ps = h.ps.filter((p) => p.paid >= v),
        value = (v - last) * ps.length;
      last = v;
      return { value, ps };
    });
}
export function settle(h: Hand) {
  check(h.turn < 0);
  const results = h.ps.map((p) => ({
      ...p,
      won: 0,
      bonusPaid: 0,
      fee: 0,
      refund: 0,
      score: score([...p.cards, ...h.board]),
    })),
    lines: string[] = [];
  const remain = results.filter((p) => !p.fold),
    show = remain.length > 1;
  for (const { value, ps } of pots(h)) {
    const eligible = remain.filter((p) => ps.some((x) => x.id === p.id));
    if (ps.length === 1) {
      results.find((p) => p.id === ps[0].id)!.refund += value;
      continue;
    }
    const group = eligible.length ? eligible : remain,
      best = Math.max(...group.map((p) => p.score));
    const wins = group.filter((p) => p.score === best);
    const order = (p: (typeof results)[number]) =>
      (results.indexOf(p) - h.button - 1 + results.length) % results.length;
    wins
      .sort((a, b) => order(a) - order(b))
      .forEach(
        (p, i) =>
          (p.won +=
            Math.floor(value / wins.length) +
            (i < value % wins.length ? 1 : 0)),
      );
    lines.push(
      `${lines.length ? "사이드 팟 " + lines.length : "메인 팟"} ${num(value)} · ${wins.map((p) => p.nick).join(", ")}${show ? " · " + rank(best) : ""}`,
    );
  }
  results.forEach((p) => {
    p.stack += p.won + p.refund;
    if (p.refund) lines.push(`${p.nick} 미콜 반환 ${num(p.refund)}`);
  });
  check(
    results.reduce((s, p) => s + p.stack, 0) === h.total,
    "정산 총액을 검토해야 해요.",
  );
  // Award once per seat, after splitting every pot and returning unmatched bets.
  const rate = h.c.bonusFee ?? 0;
  if (h.bonus || rate)
    for (const p of results) {
      if (!p.won) continue;
      p.bonusPaid = h.bonus ? p.won + Math.ceil(p.won / 2) : 0;
      const gross = p.won + p.bonusPaid;
      p.fee = Number((BigInt(gross) * BigInt(rate) + 50n) / 100n);
      p.stack += p.bonusPaid - p.fee;
      lines.push(
        `${p.nick} · 실지급 ${num(gross-p.fee)} (${num(gross)} − 수수료 ${rate}% ${num(p.fee)})`,
      );
    }
  return { results, lines, show };
}
