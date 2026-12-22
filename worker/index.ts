import { Hono } from "hono";
import { parseDrill } from "./practice";
import { bodyLimit } from "hono/body-limit";
import {
  type Bindings,
  sha256,
  hashSecret,
  checkSecret,
  rateLimited,
  sameToken,
} from "./lib";
import { defaults, diff, validate, immediate, num } from "../src/game";
import {
  act,
  check,
  createHand,
  drawBonus,
  visibleCards,
  type Hand,
  legal,
  pots,
  rank,
  score,
  settle,
  street,
} from "./poker";

const app = new Hono<{ Bindings: Bindings }>().basePath("/api");
app.use("*", bodyLimit({ maxSize: 16000 }));
app.get("/health", (c) => c.json({ ok: true }));
const now = () => Date.now(),
  money = (v: number) => Number.isSafeInteger(v) && v > 0;
const text = (x: unknown, len = 60) =>
  typeof x === "string" ? x.trim().slice(0, len) : "";
const at = (r: any, id: string) => r.people.find((p: any) => p.id === id);
const seated = (r: any): any[] =>
  r.people.filter((p: any) => p.seat >= 0 && !p.wait);
const online = (p: any) => now() - p.seen < 30000;
const ready = (r: any) => seated(r).filter((p) => online(p) && p.stack > 0);
function note(r: any, line: string, k = "log") {
  const msg = `#${r.no} · ${line}`;
  r[k].unshift(msg);
  r[k].length = Math.min(r[k].length, 60);
  if (k !== "log") {
    r.log.unshift(msg);
    r.log.length = Math.min(r.log.length, 60);
    r.notice = { id: crypto.randomUUID(), line };
    (r.event ??= {}).updates ??= [];
    r.event.updates.push({ k, msg, time: now() });
  }
}
function config(b: any) {
  b = { bonusFee: defaults.bonusFee, ...b };
  const c = Object.fromEntries(Object.keys(defaults).map((k) => [k, b?.[k]]));
  const err = validate(c);
  check(!err, err);
  return c;
}
function checkTotal(r: any) {
  let sum = r.h?.bonus ? Math.ceil(r.h.total * 1.5) + r.h.ps.length : 0;
  for (const p of seated(r)) {
    sum += p.stack + (p.extra || 0);
    check(
      Number.isSafeInteger(sum) && sum >= 0,
      "테이블 전체 금액은 9,007,199,254,740,991 이하여야 해요.",
    );
  }
}
function room(code: string, c: any, password: string) {
  return {
    code,
    c,
    password,
    host: "",
    no: 0,
    button: -1,
    people: [],
    ban: [],
    chat: [],
    log: [],
    history: [],
    changes: [],
    bank: [],
    configRev: 0,
    next: 0,
    level: 0,
    since: 0,
    levelHand: 0,
  };
}
function seat(r: any, n?: number) {
  check(seated(r).length < r.c.max, "빈자리가 없어요.");
  const free = Array.from({ length: 7 }, (_, i) => i).filter(
    (i) => !r.people.some((p: any) => p.seat === i || p.move === i),
  );
  const v = r.c.seat && n !== undefined ? n : free[0];
  check(
    free.includes(v),
    "이미 사용 중인 좌석이에요. 다른 좌석을 선택해 주세요.",
  );
  return v;
}
function transfer(r: any, except: string) {
  const next = r.people
    .filter((p: any) => p.id !== except && !p.wait && !p.leaving)
    .sort(
      (a: any, b: any) =>
        +online(b) - +online(a) || Number(b.seat >= 0) - Number(a.seat >= 0),
    )[0];
  if (next) {
    r.host = next.id;
    note(r, `${next.nick}님이 방장이 됐어요.`, "changes");
  } else r.closed = true;
}
function remove(r: any, p: any, kick = false) {
  if (r.bonusOwner === p.id) delete r.bonusOwner;
  if (r.drill?.id === p.id) delete r.drill;
  if (kick || !r.c.rejoin) r.ban.push(p.key);
  if (p.id === r.host) transfer(r, p.id);
  r.people = r.people.filter((x: any) => x !== p);
  if (r.vote) reset(r);
}
function apply(r: any, c: any) {
  if (
    ["stud", "sb", "bb", "minutes", "hands", "factor", "levels", "rise"].some(
      (k) => r.c[k] !== c[k],
    )
  ) {
    r.level = 0;
    r.since = 0;
    r.levelHand = r.no;
  }
  if (r.pending?.reset) r.vote = at(r, r.host)?.seat >= 0 ? [r.host] : [];
  r.c = c;
  r.pending = null;
  r.configRev++;
}
function grant(r: any, p: any, v: number) {
  check(money(v) && p.seat >= 0);
  if (r.h) p.extra = (p.extra || 0) + v;
  else {
    p.stack += v;
    p.add += v;
  }
  note(
    r,
    `${p.nick} +${num(v)} ${r.c.unit} ${r.h ? "정산 후 지급 예약" : "지급"}`,
    "bank",
  );
}
function reset(r: any) {
  if (
    !r.vote ||
    r.h ||
    r.pending ||
    !seated(r).every((p) => r.vote.includes(p.id))
  )
    return;
  check(
    Number.isSafeInteger(seated(r).length * r.c.start),
    "시작 금액 합계가 너무 커요.",
  );
  for (const p of seated(r))
    Object.assign(p, {
      stack: r.c.start,
      opening: r.c.start,
      add: 0,
      rebuys: 0,
      ready: false,
      request: 0,
    });
  r.vote = null;
  r.button = -1;
  r.next = 0;
  r.last = null;
  delete r.foldChoices;
  r.since = 0;
  r.level = 0;
  r.levelHand = r.no;
  note(r, "전원 동의로 새 세션을 시작했어요.", "bank");
}
function finish(r: any) {
  const h: Hand = r.h;
  if (!h || h.turn >= 0) return;
  const { results, lines, show } = settle(h);
  const folded = results.filter((p) => p.fold && !at(r, p.id)?.leaving);
  if (folded.length)
    r.foldChoices = {
      until: now() + 15000,
      hands: Object.fromEntries(folded.map((p) => [p.id, p.cards])),
    };
  for (const p of results) {
    const x = at(r, p.id);
    x.stack = p.stack;
    x.add += p.bonusPaid;
    x.ready = !r.stop;
  }
  r.last = {
    no: r.no,
    bonus: !!h.bonus,
    adjusted: !!h.adjusted,
    bonusFee: h.c.bonusFee,
    stud: h.c.stud,
    lines,
    board: h.board,
    players: results.map((p) => ({
      id: p.id,
      nick: p.nick,
      net: p.stack - p.opening,
      won: p.won,
      bonusPaid: p.bonusPaid,
      fee: p.fee,
      cards: show && !p.fold ? p.cards : [],
      rank: show && !p.fold ? rank(p.score) : "",
    })),
    log: h.log.slice(-60),
  };
  r.history.unshift(r.last);
  r.history.length = Math.min(12, r.history.length);
  r.h = null;
  if (r.closing) r.closed = true;
  r.next = r.stop ? 0 : (r.foldChoices?.until ?? now() + 6500);
  r.stop = false;
  Object.assign((r.event ??= {}), {
    hand: r.last,
    rules: h.c,
    time: now(),
  });
  note(r, lines.join(" · "));
  if (r.pending && r.pending.when !== "next" && r.no >= r.pending.after) {
    apply(r, r.pending.c);
    note(r, "예약한 규칙을 적용했어요.", "changes");
  }
  for (const p of seated(r)) {
    if (p.extra) {
      grant(r, p, p.extra);
      p.extra = 0;
    }
    if (
      !p.stack &&
      r.c.rebuy &&
      p.rebuys < r.c.limit &&
      Number.isSafeInteger(
        seated(r).reduce((s, x) => s + x.stack + (x.extra || 0), r.c.amount),
      )
    ) {
      p.rebuys++;
      grant(r, p, r.c.amount);
    }
  }
  for (const p of [...r.people])
    if (p.leaving) remove(r, p, p.leaving === "kick");
    else if (p.move != null) {
      p.seat = p.move;
      delete p.move;
    }
  reset(r);
}
function start(r: any) {
  check(!r.h && !r.vote, "초기화 동의 여부를 먼저 결정해 주세요.");
  if (r.pending?.when === "next") {
    apply(r, r.pending.c);
    note(r, "다음 게임 규칙을 적용했어요.", "changes");
    if (r.vote) {
      reset(r);
      return;
    }
  }
  const c = { ...r.c };
  r.since ||= now();
  if (!c.stud && c.rise) {
    if (
      (c.minutes && now() - r.since >= c.minutes * 60000) ||
      (c.hands && r.no - r.levelHand >= c.hands)
    ) {
      r.since = now();
      r.levelHand = r.no;
      r.level++;
    }
    if (r.level) {
      if (c.levels) {
        const ls = c.levels.split(",");
        [c.sb, c.bb] = ls[Math.min(r.level, ls.length) - 1]
          .split("/")
          .map(Number);
      } else {
        c.sb = Math.round(c.sb * c.factor ** r.level);
        c.bb = Math.round(c.bb * c.factor ** r.level);
      }
      check(money(c.bb) && c.bb > c.sb, "블라인드 상승 설정을 줄여 주세요.");
    }
  }
  const participants = ready(r);
  const h = createHand(c, participants, r.button, r.drill, !!r.bonusOwner || drawBonus());
  delete r.bonusOwner;
  delete r.foldChoices;
  if (h.scripted) delete r.drill;
  r.no++;
  r.h = h;
  r.button = h.ps[h.button].seat;
  r.next = 0;
  note(
    r,
    h.bonus
      ? `보너스 라운드 · 내 비공개 패도 가려져요. 팟 지분의 2.5배에서 수수료 ${c.bonusFee}%를 빼요.`
      : "카드를 나눴어요.",
  );
  finish(r);
}
function tick(r: any) {
  const h: Hand = r.h;
  let dirty = false;
  if (r.foldChoices && now() >= r.foldChoices.until) {
    delete r.foldChoices;
    dirty = true;
  }
  const host = at(r, r.host);
  if (
    host &&
    now() - host.seen > 60000 &&
    r.people.some((p: any) => online(p) && !p.wait && !p.leaving && p !== host)
  ) {
    transfer(r, r.host);
    dirty = true;
  }
  if (h && !h.paused && now() >= h.until) {
    const l = legal(h);
    act(
      h,
      h.ps[h.turn].id,
      l.bring ? "raise" : l.call ? "fold" : "call",
      l.fixed[0],
      h.seq,
    );
    finish(r);
    return true;
  }
  const ps = ready(r);
  if (
    !h &&
    !r.vote &&
    r.c.auto &&
    (!r.no || (r.next && r.next <= now())) &&
    ps.length >= 2 &&
    ps.every((p) => p.ready)
  ) {
    start(r);
    return true;
  }
  return dirty;
}

async function command(r: any, p: any, b: any) {
  const op = b.op,
    x = at(r, b.id),
    host = r.host === p.id,
    h = r.h;
  if (op === "leave") {
    if (p.leaving === "kick") return;
    if (h?.ps.some((a: any) => a.id === p.id)) {
      p.leaving = "leave";
      if (host) transfer(r, p.id);
    } else remove(r, p);
    return;
  }
  check(!p.wait && (!p.leaving || op === "act"));
  if (op === "foldChoice") {
    const cards = r.foldChoices?.hands[p.id];
    check(
      !h && cards && b.no === r.last?.no && typeof b.reveal === "boolean",
      "패 공개 선택 시간이 끝났어요.",
    );
    if (b.reveal) {
      for (const hand of [
        r.last,
        r.history.find((entry: any) => entry.no === b.no),
      ]) {
        const player = hand?.players.find((item: any) => item.id === p.id);
        if (player) {
          player.cards = cards;
          player.revealed = true;
        }
      }
    }
    delete r.foldChoices.hands[p.id];
    if (!Object.keys(r.foldChoices.hands).length) {
      delete r.foldChoices;
      if (r.next) r.next = Math.min(r.next, now() + 6500);
    }
    return;
  }
  if (op === "ownerAuth") {
    p.ownerUntil = now() + 30 * 60 * 1000;
    return;
  }
  if (op === "ownerLogout") {
    delete p.ownerUntil;
    if (r.bonusOwner === p.id) delete r.bonusOwner;
    if (r.drill?.id === p.id) delete r.drill;
    return;
  }
  if (op === 'cancelBonus') {
    check(r.bonusOwner === p.id, '예약한 보너스 라운드가 없어요.');
    delete r.bonusOwner;
    return;
  }
  if (op === "chat") {
    check(text(b.msg));
    const msg = text(b.msg, 250)
      .normalize("NFKC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "")
      .trim();
    if (/^(?:\/|\?[^?]|set\s*card|소유주)/i.test(msg)) {
      if (/^\/(cancel|취소)$/i.test(msg)) {
        check(r.drill?.id === p.id, "예약된 내 패가 없어요.");
        delete r.drill;
        return;
      }
      check(p.ownerUntil > now(), "소유주 인증이 필요해요.");
      if (msg === '?보너스') {
        check(!r.bonusOwner || r.bonusOwner === p.id, '다음 판은 이미 보너스 라운드로 예약됐어요.');
        r.bonusOwner = p.id;
        return;
      }
      if (/^\?족보\s*!$/.test(msg)) {
        check(r.drill?.id === p.id, '먼저 ?59페어처럼 족보를 예약하거나 ?59페어!로 함께 지정해 주세요.');
        if (!r.drill.lower) r.drill.label += ' · 상대 낮게';
        r.drill.lower = true;
        return;
      }
      const drill = parseDrill(msg, p.id);
      check(p.seat >= 0, "참가 좌석에 앉은 뒤 사용하세요.");
      check(
        !r.drill || r.drill.id === p.id,
        "다음 핸드에는 지정할 수 없어요. 이후 다시 시도해 주세요.",
      );
      r.drill = drill;
      return;
    }
    check(r.c.chat, "채팅을 사용하지 않는 방이에요.");
    r.chat.unshift({ nick: p.nick, text: text(b.msg, 250), time: now() });
    r.chat.length = Math.min(120, r.chat.length);
    return;
  }
  if (op === "act") {
    check(h && r.no === b.no);
    act(h, p.id, b.action, b.to, b.seq);
    finish(r);
    return;
  }
  if (op === "ready") {
    check(p.seat >= 0 && !h);
    p.ready = !p.ready;
    if (p.ready && r.no && !r.next) r.next = now() + 1000;
    return;
  }
  if (op === "play") {
    check(p.seat < 0 && !r.vote && (r.c.late || !h));
    p.seat = seat(r, b.seat);
    p.stack = p.opening = r.c.start;
    return;
  }
  if (op === "request") {
    check(p.seat >= 0 && money(b.value));
    p.request = b.value;
    note(r, `${p.nick} 추가 지급 요청 ${num(b.value)}`, "bank");
    return;
  }
  if (op === "vote") {
    check(r.vote && (p.seat >= 0 || host));
    if (b.yes === true) {
      check(!r.vote.includes(p.id));
      r.vote.push(p.id);
      reset(r);
    } else {
      r.vote = null;
      note(r, "초기화 요청을 취소했어요.", "bank");
    }
    return;
  }
  if (op === "move") {
    check(x && (host || (p === x && r.c.seat)) && x.seat >= 0);
    check(Number.isInteger(b.seat) && b.seat >= 0 && b.seat < 7);
    const other = r.people.find((q: any) => (q.move ?? q.seat) === b.seat);
    if (other) {
      check(host, "사용 중인 좌석이에요.");
      if (h) other.move = x.move ?? x.seat;
      else other.seat = x.seat;
    }
    if (h) {
      x.move = b.seat;
      note(r, `${x.nick} · 정산 후 ${b.seat + 1}번 좌석으로 이동`, "changes");
    } else x.seat = b.seat;
    return;
  }
  check(host, "방장만 변경할 수 있어요.");
  switch (op) {
    case "start":
      check(b.no === r.no);
      start(r);
      break;
    case "pause":
      check(h && h.paused === 0);
      h.paused = Math.max(1, h.until - now());
      break;
    case "unpause":
      check(h?.paused);
      h.until = now() + h.paused;
      h.paused = 0;
      break;
    case "stop":
      check(h);
      r.stop = !r.stop;
      break;
    case "close":
      if (h) {
        r.closing = true;
        note(r, "정산 후 방을 종료해요.", "changes");
      } else r.closed = true;
      break;
    case "approve":
      check(x?.wait && !r.vote);
      x.wait = false;
      note(r, x.nick + " 입장");
      break;
    case "kick":
      check(x && x !== p);
      if (h?.ps.some((a: any) => a.id === x.id)) {
        x.leaving = "kick";
        note(r, `${x.nick} 정산 후 퇴장`);
      } else remove(r, x, true);
      break;
    case "host":
      check(x && !x.wait && !x.leaving);
      r.host = x.id;
      note(r, x.nick + " 방장 위임", "changes");
      break;
    case "reset":
      check(!r.vote && !r.pending, "예약을 먼저 적용하거나 취소해 주세요.");
      check(
        Number.isSafeInteger(seated(r).length * r.c.start),
        "시작 금액 합계가 너무 커요.",
      );
      r.vote = p.seat >= 0 ? [p.id] : [];
      reset(r);
      break;
    case "reject":
      check(x?.request);
      x.request = 0;
      note(r, x.nick + " 지급 요청 거절", "bank");
      break;
    case "grant":
      check(!r.vote);
      if (b.request) {
        check(x?.request === b.value);
        x.request = 0;
      }
      for (const q of b.id === "all" ? seated(r) : [x]) {
        check(q && !q.wait);
        grant(r, q, b.value);
      }
      break;
    case "cancel":
      check(r.pending && b.version === r.configRev);
      r.pending = null;
      r.vote = null;
      r.configRev++;
      note(r, "규칙 예약을 취소했어요.", "changes");
      break;
    case "settings": {
      check(
        r.configRev === b.version && !r.vote,
        "최신 방 설정을 다시 열어 주세요.",
      );
      const c = config(b.c);
      check(
        c.max >= r.people.filter((a: any) => a.seat >= 0).length,
        "현재 인원보다 작게 설정할 수 없어요.",
      );
      const changes = diff(r.pending?.c || r.c, c);
      if (b.remove || text(b.pass)) {
        r.password = b.remove ? "" : await hashSecret(text(b.pass));
        changes.push("비밀번호 변경");
      }
      for (const [id, v] of Object.entries(b.balances || {})) {
        const q = at(r, id);
        check(
          !r.no &&
            c.individual &&
            q?.seat >= 0 &&
            money(Number(v)) &&
            typeof v === "number",
        );
        q.stack = q.opening = v;
        changes.push(`${q.nick} 시작 금액 ${num(Number(v))}`);
      }
      for (const k of immediate) r.c[k] = c[k];
      if ((h || r.pending) && diff(r.c, c).length) {
        const when = ["after", "next"].includes(b.when) ? b.when : "end",
          after = when === "after" ? b.after : r.no;
        check(money(after) && after >= r.no, "핸드 번호를 확인해 주세요.");
        r.pending = { when, after, c };
        r.configRev++;
        if (!h && when !== "next" && after === r.no) apply(r, c);
      } else apply(r, c);
      if (b.reset) {
        check(
          Number.isSafeInteger(seated(r).length * c.start),
          "시작 금액 합계가 너무 커요.",
        );
        if (r.pending) r.pending.reset = true;
        else {
          r.vote = [p.id];
          reset(r);
        }
      }
      note(r, changes.join(" · ") + " · " + timing(r), "changes");
      break;
    }
    default:
      check(false);
  }
}
function timing(r: any) {
  return !r.pending
    ? "즉시 적용"
    : r.pending.when === "next"
      ? "다음 게임 시작 시 적용"
      : `#${r.pending.after} 종료 후 규칙 적용`;
}
function potSummary(h: Hand) {
  const out: number[] = [];
  let current = 0;
  for (const part of pots(h)) {
    current += part.value;
    if (
      part.ps.some(
        (p) =>
          !p.stack &&
          !p.fold &&
          p.paid === Math.min(...part.ps.map((q) => q.paid)),
      )
    ) {
      out.push(current);
      current = 0;
    }
  }
  if (current) out.push(current);
  return out;
}
function view(r: any, p: any, rev: number) {
  const h: Hand = r.h,
    me = p.id;
  if (r.closed || p.leaving === "leave") return { gone: true };
  if (p.wait) return { wait: true, code: r.code, rev, me };
  const { password, ban, event, people, drill, foldChoices, bonusOwner, ...safe } = r;
  const ps = people.map(
    ({ key, tab, seen, serial, ownerUntil, wins, allowDeal, ...x }: any) => ({
      ...x,
      online: now() - seen < 16000,
    }),
  );
  return {
    ...safe,
    foldOffer: foldChoices?.hands[me]
      ? { cards: foldChoices.hands[me], until: foldChoices.until }
      : undefined,
    myReservation: drill?.id === me ? drill.label : undefined,
    myBonus: bonusOwner === me || undefined,
    authenticated: p.ownerUntil > now(),
    me,
    rev,
    time: now(),
    locked: !!password,
    people: ps,
    timing: timing(r),
    h: h
      ? {
          c: h.c,
          bonus: !!h.bonus,
          adjusted: !!h.adjusted,
          street: street(h),
          stage: h.street,
          high: h.high,
          board: h.board,
          total: h.ps.reduce((s, p) => s + p.paid, 0),
          pots: potSummary(h),
          turn: h.ps[h.turn].id,
          seq: h.seq,
          until: h.until,
          paused: h.paused,
          log: h.log.slice(-40),
          legal: h.ps[h.turn].id === me ? legal(h) : null,
          ps: h.ps.map((x) => ({
            ...x,
            rank:
              !h.bonus && x.id === me && x.cards.length + h.board.length >= 5
                ? rank(score([...x.cards, ...h.board]))
                : "",
            cards: visibleCards(h, x, me),
          })),
        }
      : null,
  };
}

app.post("/room", async (c) => {
  const b = await c.req.json().catch(() => null),
    db = c.env.DB;
  if (!b || !/^[-a-f0-9]{36}$/.test(b.token) || !/^[-a-f0-9]{36}$/.test(b.tab))
    return c.json({ error: "다시 접속해 주세요." });
  const key = await sha256(b.token),
    op = b.op;
  if (op === "ownerAuth") {
    if (!c.env.OWNER_PASSWORD)
      return c.json({ error: "소유주 비밀번호가 아직 설정되지 않았어요." });
    if (await rateLimited(c, "owner", 5, 300))
      return c.json({
        error: "인증 시도가 많아요. 5분 뒤에 다시 시도해 주세요.",
      });
    if (
      typeof b.password !== "string" ||
      !sameToken(b.password, c.env.OWNER_PASSWORD)
    )
      return c.json({ error: "비밀번호가 맞지 않아요." });
  }
  if (op === "list")
    return c.json({
      list: (
        await db
          .prepare(
            "SELECT code,listed FROM rooms WHERE listed IS NOT NULL ORDER BY rowid DESC LIMIT 30",
          )
          .all()
      ).results,
    });
  if (["join", "create"].includes(op) && (await rateLimited(c, "door", 45, 60)))
    return c.json({ error: "잠시 뒤 다시 시도해 주세요." });
  const create = op === "create",
    code = create
      ? crypto.randomUUID().slice(0, 8).toUpperCase()
      : text(b.code, 8).toUpperCase();
  try {
    for (let i = 0; i < 6; i++) {
      const row = create
        ? null
        : await db
            .prepare("SELECT rev,body FROM rooms WHERE code=?")
            .bind(code)
            .first<{ rev: number; body: string }>();
      if (!create && !row)
        return c.json({ error: "방 코드를 확인해 주세요.", gone: true });
      const rev = row?.rev || 0,
        r: any = row
          ? JSON.parse(row.body)
          : room(
              code,
              config(b.c),
              text(b.pass) ? await hashSecret(text(b.pass)) : "",
            );
      r.event = null;
      r.c.bonusFee ??= defaults.bonusFee;
      if (r.pending?.c) r.pending.c.bonusFee ??= defaults.bonusFee;
      if (r.h) r.h.c.bonusFee ??= 0;
      delete r.practice;
      if (r.drill && !Number.isInteger(r.drill.high)) delete r.drill;
      if (r.closed || r.ban.includes(key))
        return c.json({
          gone: true,
          error: "종료되었거나 입장이 제한된 방이에요.",
        });
      let p = r.people.find((x: any) => x.key === key),
        dirty = false;
      if (!p) {
        if (!create && op !== "join")
          return c.json({ gone: true, error: "방에서 나왔어요." });
        check(
          !r.password ||
            create ||
            (await checkSecret(r.password, text(b.pass))),
          "비밀번호가 맞지 않아요.",
        );
        check(
          create || r.c.late || !r.h || b.watch,
          "핸드 종료 후 입장할 수 있어요.",
        );
        check(r.people.length < 30 && !r.vote, "지금은 입장할 수 없어요.");
        const nick = text(b.nick, 12),
          watch = !create && !!b.watch;
        check(
          nick && !r.people.some((x: any) => x.nick === nick),
          "다른 닉네임을 입력해 주세요.",
        );
        check(!watch || r.c.watch, "관전이 허용되지 않아요.");
        const stack = watch ? 0 : r.c.start;
        p = {
          id: crypto.randomUUID(),
          nick,
          key,
          avatar: Array.from("♠♥♦♣♞♜♛⚜").includes(b.avatar) ? b.avatar : "♠",
          stack,
          opening: stack,
          add: 0,
          rebuys: 0,
          seat: watch ? -1 : seat(r, b.seat),
          wait: !create && r.c.approve,
          ready: false,
          seen: now(),
        };
        r.people.push(p);
        if (create) r.host = p.id;
        note(r, nick + (p.wait ? " 승인 대기" : " 입장"));
      }
      if (create || op === "join" || op === "resume") {
        if (p.tab !== b.tab) delete p.ownerUntil;
        p.tab = b.tab;
        p.serial = 0;
        dirty = true;
      }
      if (p.tab !== b.tab)
        return c.json({ gone: true, error: "다른 창에서 접속했어요." });
      if (now() - p.seen >= 5000 || dirty) {
        p.seen = now();
        dirty = true;
      }
      dirty = tick(r) || dirty;
      if (
        !["sync", "resume", "join", "create"].includes(op) &&
        money(b.serial) &&
        b.serial > p.serial
      ) {
        if (op === "act" && (b.no !== r.no || b.seq !== r.h?.seq)) {
          if (!dirty) return c.json({ error: "차례가 바뀌었어요." });
        } else {
          await command(r, p, b);
          p.serial = b.serial;
          dirty = true;
        }
      }
      if (!dirty && op === "sync" && rev === b.rev)
        return c.json({ same: true, time: now() });
      if (!dirty) return c.json(view(r, p, rev));
      checkTotal(r);
      const data = JSON.stringify(r),
        listing = !r.closed && !r.c.private ? r.c.name : null;
      const stmt = create
        ? db
            .prepare("INSERT OR IGNORE INTO rooms VALUES(?,1,?,?)")
            .bind(code, data, listing)
        : db
            .prepare(
              "UPDATE rooms SET rev=rev+1,body=?,listed=? WHERE code=? AND rev=?",
            )
            .bind(data, listing, code, rev);
      if ((await stmt.run()).meta.changes)
        return c.json(op === "leave" ? { gone: true } : view(r, p, rev + 1));
    }
    return c.json({ error: "변경이 겹쳤어요. 다시 시도해 주세요." });
  } catch (e) {
    return c.json({
      error:
        e instanceof Error && /[가-힣]/.test(e.message)
          ? e.message
          : "요청을 처리하지 못했어요. 다시 시도해 주세요.",
    });
  }
});
export default app;
