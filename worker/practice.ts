import { ranks, suits, faces } from "../src/game";

export type Drill = {
  id: string;
  kind: number;
  suit: number;
  label: string;
  high: number;
  second?: number;
  lower?: boolean;
  exact?: boolean;
};
const aliases = [
  ["하이카드", "하이", "highcard"],
  ["페어", "원페어", "한쌍", "onepair", "pair"],
  ["투페어", "두쌍", "twopair"],
  ["트리플", "트리플카드", "트리오", "셋", "trips", "threeofakind"],
  ["스트레이트", "10스트레이트", "스트레이트10", "straight", "10straight"],
  ["플러시", "플러쉬", "flush"],
  ["풀하우스", "fullhouse"],
  ["포카드", "쿼드", "quads", "fourofakind"],
  ["스티플", "스트레이트플러시", "스트레이트플러쉬", "straightflush"],
  [
    "로티플",
    "로열스트레이트플러시",
    "로얄스트레이트플러시",
    "로열플러시",
    "로얄플러시",
    "royalflush",
  ],
];
export function parseDrill(msg: string, id: string): Drill {
  const lower = /^\?\s*(?:족보\s*)?!|!$/.test(msg);
  const match = msg.replace(/!$/, '').match(/^(?:\?\s*(?:족보\s*)?!?\s*|\/?set\s+card\s+)(.+)$/i);
  if (!match)
    throw Error("알 수 없는 명령어예요. /help로 사용법을 확인하세요.");
  const names = ["클로버", "다이아몬드", "하트", "스페이드"];
  let suit = -1;
  const word = match[1]
    .toLowerCase()
    .replace(/[\s()]/g, "")
    .replace(/클로버|다이아몬드|하트|스페이드|[♣♦♥♠]/, (s) => {
      suit = Math.max(names.indexOf(s), suits.indexOf(s));
      return "";
    });
  const numbered = word.match(/^(1[0-4]|[2-9tjqka])(1[0-4]|[2-9tjqka])?(.+)$/);
  const parseRank = (s:string) => Number(s) || faces.indexOf(s.toUpperCase()) + 2;
  let kind = aliases.findIndex((list) => list.includes(numbered?.[3] ?? word));
  let high = numbered
    ? parseRank(numbered[1])
    : kind === 4 || kind === 8
      ? 10
      : 14;
  let second = numbered?.[2] ? parseRank(numbered[2]) : undefined;
  if (second) {
    if (second === high) throw Error('서로 다른 두 숫자를 지정해 주세요.');
    if (kind === 1) kind = 2;
    if (kind !== 2 && kind !== 6) throw Error('두 숫자는 투페어와 풀하우스에 지정할 수 있어요.');
    if (kind === 2 && second > high) [high, second] = [second, high];
  }
  if (kind === 8 && high === 14) kind = 9;
  if (kind < 0) throw Error("입력한 족보를 확인해 주세요.");
  const minimum = [9, 2, 3, 2, 5, 7, 2, 2, 5, 14][kind];
  if (high < minimum)
    throw Error(
      `${ranks[kind]}는 ${minimum === 14 ? "A" : minimum} 이상으로 지정해 주세요.`,
    );
  return {
    id,
    kind,
    suit,
    high,
    second,
    lower,
    exact: true,
    label:
      (second ? [high,second].map(n=>n>10?faces[n-2]:n).join('·')+' ' : (numbered && kind !== 9) || kind === 4 || kind === 8
        ? (high > 10 ? faces[high - 2] : high) + " "
        : "") +
      ranks[kind] +
      (suit < 0 ? "" : ` (${names[suit]})`) + (lower ? ' · 상대 낮게' : ''),
  };
}

const value = (card: number) => Math.floor(card / 4) + 2;

// Search in shuffled order. Separate repeated ranks, and break up straight runs.
function interleave(cards: number[], straight: boolean, high: number, required?: Set<number>, second?:number) {
  const out: number[] = [];
  const inRun = (n: number) =>
    (n <= high && n > high - 5) || (high === 5 && n === 14);
  function place(): boolean {
    if (out.length === 7) return true;
    for (const card of cards) {
      const rank = value(card);
      if (out.includes(card) || value(out.at(-1)!) === rank) continue;
      if (required && second && out.length < 2 && rank !== high && rank !== second) continue;
      // Hold'em: exactly one of the two hole cards must supply the key rank or run.
      if (required && out.length === 1 && required.has(out[0]) === required.has(card)) continue;
      if (
        straight &&
        out.length >= 2 &&
        inRun(rank) &&
        out.slice(-2).every((c) => inRun(value(c)))
      )
        continue;
      out.push(card);
      if (place()) return true;
      out.pop();
    }
    return false;
  }
  if (!place()) throw Error("카드 순서를 정할 수 없어요.");
  return out;
}
export function selectedSeven(
  d: Drill,
  pool: number[],
  score: (a: number[]) => number,
  stud: boolean,
) {
  const { kind } = d;
  const high = d.exact || kind === 4 || kind === 8 ? d.high : 14;
  const straight = [4, 8, 9].includes(kind);
  const suits = [...new Set(pool.map((n) => n % 4))];
  if (d.suit >= 0) {
    const j = suits.indexOf(d.suit);
    [suits[0], suits[j]] = [suits[j], suits[0]];
  }
  const other = [...new Set(pool.map(value))].filter((v) => v !== high);
  const low = other.filter((v) => v < high);
  const card = (v: number, i: number) => (v - 2) * 4 + suits[i % 4];
  const match = (cards: number[]) => {
    const s = score(cards);
    return Math.floor(s / 15 ** 4) === kind * 15 + high &&
      (!d.second || Math.floor(s / 15 ** 3) % 15 === d.second);
  };
  let target: number[] = [];
  if (straight) {
    target = Array.from({ length: 5 }, (_, i) =>
      card(((high - 2 - i + 13) % 13) + 2, kind === 4 ? i : 0),
    );
  } else if (kind === 0 || kind === 5) {
    // A high card needs seven distinct ranks; a flush needs five.
    const count = kind === 0 ? 7 : 5;
    function pick(start: number): boolean {
      if (target.length === count) return match(target);
      for (let i = start; i <= low.length - (count - target.length); i++) {
        target.push(card(low[i], kind === 5 ? 0 : target.length));
        if (pick(i + 1)) return true;
        target.pop();
      }
      return false;
    }
    target = [card(high, 0)];
    if (!pick(0)) throw Error("해당 높이로 만들 수 없는 족보예요.");
  } else {
    const count = kind === 7 ? 4 : kind === 3 || kind === 6 ? 3 : 2;
    target = Array.from({ length: count }, (_, i) => card(high, i));
    if (kind === 2 || kind === 6) {
      const pair = d.second ?? (kind === 2 ? low[0] : other[0]);
      target.push(card(pair, 1), card(pair, 2));
    }
  }
  // Build kickers only if they preserve the requested best five.
  function fill(start: number): boolean {
    if (target.length === 7)
      return (
        match(target) &&
        (!straight ||
          target
            .slice(5)
            .every(
              (c) => !target.slice(0, 5).some((t) => value(t) === value(c)),
            ))
      );
    for (let i = start; i < pool.length; i++) {
      const c = pool[i];
      if (target.includes(c)) continue;
      if (d.second && target.some(t=>value(t)===value(c))) continue;
      if (straight && target.slice(0, 5).some((t) => value(t) === value(c)))
        continue;
      target.push(c);
      if ((target.length < 5 || match(target)) && fill(i + 1)) return true;
      target.pop();
    }
    return false;
  }
  if (!fill(0)) throw Error("족보를 완성할 수 없어요.");
  const required = stud ? undefined : new Set(
    straight ? target.slice(0, 5) : kind === 5 ? [target[0]] : target.filter(c => value(c) === high),
  );
  return interleave(
    pool.filter((c) => target.includes(c)),
    straight,
    high,
    required,
    d.second,
  );
}

// Sample disjoint hands from the remaining deck. Compare the full best five,
// including kickers and the shared board. Keep the closest lower candidate.
export function lowerHands(target:number[], deck:number[], count:number, stud:boolean, score:(cards:number[])=>number) {
  const limit = score(target), board = stud ? [] : target.slice(2);
  const size = stud ? 7 : 2;
  let best:number[][] = [];
  for(let attempt=0;attempt<4;attempt++) {
    let pool = deck.filter(c=>!target.includes(c));
    const hands:number[][] = [];
    for(let seat=0;seat<count;seat++) {
      let chosen:number[] = [], closest=-1;
      for(let trial=0;trial<16;trial++) {
        const start = (trial*size + attempt*5 + seat) % pool.length;
        const hand = Array.from({length:size},(_,i)=>pool[(start+i)%pool.length]);
        const s = score([...hand,...board]);
        if(s < limit && s > closest) { chosen=hand; closest=s; }
        if(trial>=6 && chosen.length) break;
      }
      if(!chosen.length) break;
      hands.push(chosen);
      pool=pool.filter(c=>!chosen.includes(c));
    }
    if(hands.length>best.length) best=hands;
    if(best.length===count) break;
    deck = deck.map((_,i)=>deck[(i*17+3)%52]);
  }
  return best;
}

export function arrangedDeck(
  target: number[],
  id: string,
  ps: { id: string }[],
  button: number,
  stud: boolean,
  deck: number[],
  others: number[][] = [],
) {
  const seats = new Map([[id,target]]);
  ps.filter(p=>p.id!==id).forEach((p,i)=>{if(others[i]) seats.set(p.id,others[i]);});
  const reserved = new Set([...seats.values()].flat());
  const remaining = deck.filter((n) => !reserved.has(n));
  const order: number[] = [];
  function round(k: number) {
    for (let i = 1; i <= ps.length; i++)
      order.push(
        seats.get(ps[(button + i) % ps.length].id)?.[k] ?? remaining.pop()!,
      );
  }
  round(0);
  round(1);
  if (stud) {
    round(2);
    for (let k = 3; k < 7; k++) {
      if (remaining.length > (7 - k) * (ps.length - seats.size))
        order.push(remaining.pop()!);
      round(k);
    }
  } else
    order.push(
      remaining.pop()!,
      ...target.slice(2, 5),
      remaining.pop()!,
      target[5],
      remaining.pop()!,
      target[6],
    );
  return remaining.concat(order.reverse());
}
