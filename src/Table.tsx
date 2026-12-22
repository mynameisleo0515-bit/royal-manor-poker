import { useEffect, useState, useRef } from "react";
import {
  Settings,
  LogOut,
  MessageCircle,
  UserPlus,
  CircleHelp,
  Maximize,
  SlidersHorizontal,
  Users,
  Copy,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Cards, examples } from "./Guide";
import { games, num, money, ranks, side } from "./game";
import { audio } from "./audio";

function Balance({ n, c }: { n: number; c: any }) {
  const prev = useRef(n),
    [shown, V] = useState(n);
  useEffect(() => {
    const first = prev.current;
    prev.current = n;
    if (first === n || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      V(n);
      return;
    }
    const start = performance.now();
    let frame = 0;
    function step() {
      const t = Math.min(1, (performance.now() - start) / 340);
      V(t === 1 ? n : Math.round(first + (n - first) * t));
      if (t < 1) frame = requestAnimationFrame(step);
    }
    step();
    return () => cancelAnimationFrame(frame);
  }, [n]);
  return (
    <button
      className="exact"
      title={num(n) + " " + c.unit}
      onClick={() => alert(num(n) + " " + c.unit)}
    >
      {money(shown, c)}
    </button>
  );
}
const positions = [
  [[50, 94]],
  [
    [50, 94],
    [50, 5],
  ],
  [
    [50, 94],
    [19, 20],
    [81, 20],
  ],
  [
    [50, 94],
    [8, 50],
    [50, 5],
    [92, 50],
  ],
  [
    [50, 94],
    [7, 60],
    [24, 8],
    [76, 8],
    [93, 60],
  ],
  [
    [50, 94],
    [8, 72],
    [8, 28],
    [50, 5],
    [92, 28],
    [92, 72],
  ],
  [
    [50, 94],
    [10, 79],
    [8, 40],
    [29, 6],
    [71, 6],
    [92, 40],
    [90, 79],
  ],
];
function RankRail({ current, show }: { current?: string; show: () => void }) {
  const rail = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = rail.current;
    const selected = list?.querySelector<HTMLElement>("[aria-current=true]");
    if (list && selected) {
      list.scrollLeft =
        selected.offsetLeft - (list.clientWidth - selected.offsetWidth) / 2;
      list.scrollTop =
        selected.offsetTop - (list.clientHeight - selected.offsetHeight) / 2;
    }
  }, [current]);
  return (
    <aside ref={rail} className="rankRail" aria-label="포커 족보 강한 순서">
      {ranks
        .map((name, i) => (
          <button
            key={name}
            type="button"
            aria-current={name === current}
            onClick={show}
          >
            <span className="rankName">
              <b>{10 - i}</b>
              {name}
            </span>
            <span className="rankHand" aria-hidden="true">
              {examples[i].split(" ").map((card) => (
                <span key={card} className={/[♥♦]/.test(card) ? "ruby" : ""}>
                  {card[0] === "T" ? "10" : card[0]}
                  <b>{card[1]}</b>
                </span>
              ))}
            </span>
          </button>
        ))
        .reverse()}
    </aside>
  );
}
export function Table({ r, send, open, full, audioSettings, notice }: any) {
  const h = r.h,
    c = r.c,
    host = r.host === r.me,
    people = r.people
      .filter((p: any) => p.seat >= 0 && !p.wait)
      .sort((a: any, b: any) => a.seat - b.seat),
    me = r.people.find((p: any) => p.id === r.me),
    i = Math.max(0, people.indexOf(me)),
    seats = people.slice(i).concat(people.slice(0, i)),
    last = r.last,
    rule = h?.c || c;
  const [now, N] = useState(Date.now());
  useEffect(() => {
    const n = setInterval(() => N(Date.now()), 250);
    return () => clearInterval(n);
  }, []);
  const left = h
    ? Math.max(0, Math.ceil((h.paused || h.until - now - r.offset) / 1000))
    : 0;
  useEffect(() => {
    if (h?.legal && left === 5) audio(audioSettings, "time");
  }, [left]);
  useEffect(() => {
    if (h?.legal) audio(audioSettings, "turn");
    else if (h)
      audio(
        audioSettings,
        h.seq === 1
          ? "deal"
          : h.log.at(-1)?.includes("올인")
            ? "all"
            : h.log.at(-1)?.includes("체크")
              ? "check"
              : "bet",
      );
    else if (last) audio(audioSettings, "win");
  }, [r.no, h?.seq]);
  const m = (n: number) => money(n, c),
    value = (n: number) => (
      <button
        className="exact"
        title={num(n) + " " + c.unit}
        onClick={() => alert(num(n) + " " + c.unit)}
      >
        {m(n)}
      </button>
    );
  return (
    <main className={"room " + (h?.legal ? "acting" : "")}>
      <header>
        <div>
          <strong>{c.name}</strong>{" "}
          <button onClick={() => open("초대하기")}>
            {r.code} <Copy size={14} />
          </button>
        </div>
        <div className="row">
          <button
            className="quickChat"
            aria-label="채팅 및 기록"
            title="채팅 및 기록"
            onClick={() => open("실시간 채팅")}
          >
            <MessageCircle />
            <span>채팅 · 기록</span>
          </button>
          <button aria-label="초대하기" onClick={() => open("초대하기")}>
            <UserPlus />
            <span>초대하기</span>
          </button>
          <button aria-label="게임 규칙" onClick={() => open("게임 규칙")}>
            <CircleHelp />
          </button>
          <button className="roomSet" onClick={() => open("방 설정")}>
            <Settings />방 설정
          </button>
          <button
            aria-label="나가기"
            onClick={() =>
              confirm(
                "방에서 나갈까요? 진행 중인 핸드는 시간 제한에 따라 정산돼요.",
              ) && send("leave")
            }
          >
            <LogOut />
          </button>
        </div>
      </header>
      <div className="strip">
        {h?.bonus && (
          <div className="bonusRound" role="status">
            ♛ 보너스 라운드 · 2.5배 · 수수료 {rule.bonusFee ?? 0}%　
            <span>내 카드 {rule.stud ? 3 : 2}장도 비공개</span>
          </div>
        )}
        {notice && (
          <span className="stripNotice" role="status">
            {notice}
          </span>
        )}
        {games[+rule.stud]}　{people.length}/{c.max}명　
        {rule.stud
          ? `앤티 ${m(rule.ante)} · ${m(rule.small)} / ${m(rule.big)}`
          : `SB ${m(rule.sb)} / BB ${m(rule.bb)} · 단위 ${m(rule.step)}`}
        {!h?.bonus && ` · 수수료 ${rule.bonusFee ?? 0}%`}　{rule.seconds}초　#{r.no}
      </div>
      {r.pending && (
        <button className="pending" onClick={() => open("예약 변경")}>
          {r.timing} · 예약 보기
        </button>
      )}
      {r.closing && (
        <strong className="pending">핸드 정산 후 방 종료 예정</strong>
      )}
      {r.vote && (
        <div className="pending">
          잔액 초기화 동의 {r.vote.length}/{people.length}{" "}
          {me.seat >= 0 && !r.vote.includes(me.id) && (
            <button onClick={() => send("vote", { yes: true })}>동의</button>
          )}
          {(host || me.seat >= 0) && (
            <button onClick={() => send("vote", { yes: false })}>취소</button>
          )}
        </div>
      )}
      {h && (
        <RankRail
          current={h.ps.find((p: any) => p.id === r.me)?.rank}
          show={() => open("포커 족보")}
        />
      )}
      <section className={h?.bonus ? 'stage jackpot' : 'stage'}>
        {h?.bonus && <div key={r.no} className="fireworks" aria-hidden="true">
          {[[18,35,0],[80,62,260],[75,30,650],[24,67,940],[50,24,1350]].map(([left,top,delay],i)=>(
            <svg key={i} viewBox="-100 -100 200 200" style={{left:left+'%',top:top+'%',animationDelay:delay+'ms'}}>
              {Array.from({length:36},(_,j)=><path key={j} transform={`rotate(${j*10+i*7})`} d={`M0 12 V${j%2?58:92}`} stroke={j%3?'#ffcf54':'#fffbe3'} strokeWidth={j%2?1.5:2.4} strokeLinecap="round" strokeDasharray="2 7 4 6 13 5" />)}
            </svg>
          ))}
        </div>}
        <div className={"table " + c.theme}>
          <div className="felt" />
        </div>
        <div className="middle">
          {h ? (
            <>
              <small>
                {h.paused ? "일시정지" : h.street} · 최고 {value(h.high)}
              </small>
              <div className="pot" key={h.total}>
                <i
                  className="coin"
                  title={num(rule.step)}
                  style={{
                    background: rule.step >= 10000 ? "#802e39" : "#184d48",
                  }}
                >
                  {money(rule.stud ? rule.ante : rule.step, { format: 5 })}
                </i>
                TOTAL POT {value(h.total)}
              </div>
              {h.pots.length > 1 && (
                <small>
                  {h.pots
                    .map(
                      (n: number, i: number) =>
                        (i ? "사이드 " + i : "메인") + " " + m(n),
                    )
                    .join(" / ")}
                </small>
              )}
              <Cards cards={h.board} />
            </>
          ) : last ? (
            <div className="result">
              {last.bonus ? (
                <strong className="bonusResult">보너스 라운드 · 2.5배</strong>
              ) : (
                <img src="/crown.svg" alt="" width="120" height="78" />
              )}
              {last.lines.map((x: string, j: number) => (
                <p key={j}>{x}</p>
              ))}
              <Cards cards={last.board} />
            </div>
          ) : (
            <>
              <img src="/crown.svg" alt="" width="120" height="78" />
              <div className="crest">Royal Manor Poker</div>
              <p>시작 금액 {value(c.start)}</p>
              <button onClick={() => open("초대하기")}>
                <UserPlus size={18} />
                친구 초대하기
              </button>
            </>
          )}
        </div>
        {seats.map((p: any, j: number) => {
          const a = h?.ps.find((x: any) => x.id === p.id),
            end = !h && last?.players.find((x: any) => x.id === p.id),
            pos = positions[seats.length - 1][j],
            turn = h?.turn === p.id,
            stack = a?.stack ?? p.stack;
          return (
            <div
              key={p.id}
              className={
                "seat " +
                (turn ? "turn " : "") +
                (end?.won ? "winner " : "") +
                (p.id === r.me ? "mine " : "") +
                (a?.fold ? "out" : "")
              }
              style={{ left: pos[0] + "%", top: pos[1] + "%" }}
            >
              {(a?.paid > 0 || end?.won > 0) && (
                <i
                  key={r.no + "-" + (a?.paid ?? "payout")}
                  className={
                    "fly " +
                    (end ? "payout " : "") +
                    (a && !a.stack ? "allin" : "")
                  }
                  style={
                    {
                      "--x": 50 - pos[0] + "cqw",
                      "--y": 50 - pos[1] + "cqh",
                      "--fill":
                        (a?.paid || end?.won) >=
                        (rule.stud ? rule.big : rule.bb) * 5
                          ? "#942937"
                          : "#195950",
                    } as React.CSSProperties
                  }
                />
              )}
              {(a || end) && (
                <Cards
                  key={r.no}
                  cards={a?.cards || end.cards}
                  fold={a?.fold}
                />
              )}
              <div className="nameplate">
                <div
                  className="avatar"
                  style={
                    turn
                      ? {
                          background: `conic-gradient(#ffda85 ${(left / rule.seconds) * 100}%,#443527 0)`,
                        }
                      : {}
                  }
                >
                  <span>{turn ? left : p.avatar}</span>
                </div>
                <div>
                  <b>
                    {!p.online ? "○ " : p.id === r.host ? "♛ " : ""}
                    {p.nick} {a?.role}
                  </b>
                  <Balance n={stack} c={c} />
                </div>
              </div>
              <small>
                {a
                  ? `${a.last || (!stack ? "올인" : "")} ${a.bet ? m(a.bet) : ""} ${a.rank}`
                  : h
                    ? "다음 핸드"
                    : end?.revealed
                      ? "폴드 · 패 공개"
                      : p.ready
                        ? "준비 완료"
                        : end?.rank || "대기"}{" "}
              </small>
            </div>
          );
        })}
      </section>
      {!h && r.foldOffer && r.foldOffer.until > now + r.offset && (
        <section className="foldOffer" aria-label="폴드한 패 공개 선택">
          <Cards cards={r.foldOffer.cards} />
          <div>
            <strong>폴드한 패를 공개할까요?</strong>
            <small>
              선택하지 않으면 비공개 ·{" "}
              {Math.ceil((r.foldOffer.until - now - r.offset) / 1000)}초
            </small>
          </div>
          <button
            onClick={() => send("foldChoice", { no: last.no, reveal: false })}
          >
            비공개
          </button>
          <button
            className="gold"
            onClick={() => send("foldChoice", { no: last.no, reveal: true })}
          >
            공개하기
          </button>
        </section>
      )}
      <div className="controls">
        <div className="row">
          <button aria-label="참가자 관리" onClick={() => open("참가자 관리")}>
            <Users />
            {host && r.people.some((x: any) => x.wait || x.request)
              ? "요청"
              : ""}
          </button>
          <button aria-label="설정" onClick={() => open("설정")}>
            <SlidersHorizontal />
          </button>
          <button aria-label="전체화면" onClick={full}>
            <Maximize />
          </button>
        </div>
        <div className="row">
          {me.seat < 0 ? (
            <button onClick={() => send("play")}>참가하기</button>
          ) : (
            !h && (
              <button onClick={() => send("ready")}>
                {me.ready ? "준비 취소" : "준비 완료"}
              </button>
            )
          )}
          {host &&
            (!h ? (
              <button
                className="gold"
                disabled={
                  people.filter((p: any) => p.stack && p.online).length < 2
                }
                onClick={() => send("start", { no: r.no })}
              >
                {r.no ? "다음 핸드 시작" : "게임 시작"}
              </button>
            ) : (
              <button onClick={() => send(h.paused ? "unpause" : "pause")}>
                {h.paused ? "재개" : "일시정지"}
              </button>
            ))}
          {h && !h.legal && (
            <small>
              {h.paused
                ? "일시정지"
                : h.ps.find((a: any) => a.id === h.turn)?.nick + " 차례"}
            </small>
          )}
        </div>
      </div>
      {h?.legal && !h.paused && (
        <Bet key={r.no + "-" + h.seq} {...{ h, r, send, m }} />
      )}
    </main>
  );
}

function Bet({ h, r, send, m }: any) {
  const { min, max, raise, call, bring, fixed } = h.legal,
    c = h.c,
    step = c.step,
    force = !c.stud && c.force,
    [to, V] = useState(min),
    p = h.ps.find((x: any) => x.id === r.me),
    can =
      Number.isSafeInteger(to) &&
      to >= min &&
      to <= max &&
      (to === max || !force || to % step === 0);
  function act(action: string, n = 0) {
    if (
      (n === max || (action === "call" && call === p.stack)) &&
      !confirm("올인할까요? 남은 금액을 모두 베팅해요.")
    )
      return;
    send("act", { action, to: n, seq: h.seq, no: r.no });
  }
  const choose = (v: number) =>
    V(
      Math.max(
        min,
        Math.min(max, force ? Math.ceil(v / step) * step : Math.round(v)),
      ),
    );
  return (
    <section className="bet">
      {raise && (
        <>
          <div className="chips">
            {[
              ["MIN", min],
              ...[1 / 3, 0.5, 2 / 3, 1].map((x, i) => [
                ["⅓ POT", "½ POT", "⅔ POT", "POT"][i],
                h.high + (h.total + call) * x,
              ]),
              ...(c.stud
                ? fixed
                    .filter((v: number) => v > min && v < max)
                    .map((v: number) => ["빅 베트", v])
                : h.stage
                  ? [2, 3].map((x) => [x + "x", x * Math.max(h.high, c.bb)])
                  : [2, 2.5, 3, 4, 5].map((x) => [x + "BB", c.bb * x])),
              ["MAX", max],
            ].map(([x, n]) => (
              <button key={x} onClick={() => choose(+n)}>
                {x}
              </button>
            ))}
          </div>
          <div className="adjust">
            <button
              onClick={() =>
                choose(
                  to === max && force
                    ? Math.floor((max - 1) / step) * step
                    : to - step,
                )
              }
            >
              −{num(step)}
            </button>
            <input
              aria-label="베팅 총액"
              inputMode="numeric"
              value={num(to)}
              onChange={(e) => V(Number(e.target.value.replace(/\D/g, "")))}
            />
            <button onClick={() => choose(to + step)}>+{num(step)}</button>
            <input
              aria-label="금액 조절"
              type="range"
              min={min}
              max={c.stud ? min + Math.ceil((max - min) / step) * step : max}
              step={step}
              value={to}
              onChange={(e) => choose(+e.target.value)}
            />
          </div>
        </>
      )}
      <div className="row">
        {!bring && (
          <>
            <button onClick={() => act("fold")}>폴드 FOLD</button>
            <button className="on" onClick={() => act("call")}>
              {call ? "콜 CALL " + m(call) : "체크 CHECK"}
            </button>
          </>
        )}
        {bring && fixed[0] < min && (
          <button className="on" onClick={() => act("raise", fixed[0])}>
            브링인 BI {m(fixed[0])}
          </button>
        )}
        {raise && (
          <button
            className="gold"
            disabled={!can}
            onClick={() => act("raise", to)}
          >
            {c.stud && h.high < c.small && to === c.small
              ? "컴플리트"
              : h.high
                ? "레이즈 TO"
                : "베트 BET"}{" "}
            {m(to)}
          </button>
        )}
        <button onClick={() => act("allIn", max)}>
          올인 ALL-IN {m(p.stack)}
        </button>
      </div>
    </section>
  );
}

export function Invite({ r }: any) {
  const url = location.origin + "/?room=" + r.code,
    [status, S] = useState("초대 링크 복사");
  return (
    <div className="scroll stack invite">
      <h3>
        {r.c.name} · {r.code}
      </h3>
      <QRCodeSVG value={url} size={190} marginSize={3} />
      <input
        aria-label="초대 링크"
        readOnly
        value={url}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="gold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            S("복사했어요");
          } catch {
            S("주소를 선택해 복사해 주세요");
          }
        }}
      >
        {status}
      </button>
      {r.locked && <small>방 비밀번호는 따로 알려 주세요.</small>}
    </div>
  );
}

export function Manage({ r, send, open }: any) {
  const host = r.host === r.me;
  return (
    <div className="scroll stack">
      {r.people.map((p: any) => (
        <article key={p.id}>
          <h3>
            {p.avatar} {p.nick} ·{" "}
            {p.wait
              ? "승인 대기"
              : p.seat < 0
                ? "관전자"
                : `${p.seat + 1}번 좌석`}{" "}
            {p.id === r.host ? " · 방장" : ""} {p.online ? "" : " · 오프라인"}
            {p.move != null ? ` · 정산 후 ${p.move + 1}번` : null}
          </h3>
          <p>
            보유 {num(p.stack)} · 시작 {num(p.opening)} · 지급 {num(p.add)}{" "}
            {p.request ? " · 요청 " + num(p.request) : ""}
          </p>
          <div className="row">
            {host && p.id !== r.me && (
              <>
                <button
                  onClick={() =>
                    send(p.wait ? "approve" : "host", { id: p.id })
                  }
                >
                  {p.wait ? "승인" : "방장 위임"}
                </button>
                <button
                  onClick={() =>
                    confirm("퇴장시킬까요? 진행 중이면 정산 후 퇴장해요.") &&
                    send("kick", { id: p.id })
                  }
                >
                  {p.wait ? "거절" : "퇴장"}
                </button>
              </>
            )}
            {!p.wait &&
              p.seat >= 0 &&
              (host || (r.c.seat && r.me === p.id)) && (
                <select
                  aria-label="좌석 변경"
                  value={p.move ?? p.seat}
                  onChange={(e) =>
                    send("move", { id: p.id, seat: +e.target.value })
                  }
                >
                  {Array.from({ length: 7 }, (_, i) => (
                    <option key={i} value={i}>
                      {i + 1}번 좌석
                    </option>
                  ))}
                </select>
              )}
          </div>
        </article>
      ))}
      <button onClick={() => open("게임머니 관리")}>게임머니 관리</button>
      {host && (
        <>
          {r.h && (
            <button onClick={() => send("stop")}>
              {r.stop ? "종료 후 정지 취소" : "현재 핸드 종료 후 정지"}
            </button>
          )}
          <button
            onClick={() =>
              confirm(
                "모든 참가자의 방을 종료할까요? 진행 중이면 정산한 뒤 종료해요.",
              ) && send("close")
            }
          >
            방 종료
          </button>
        </>
      )}
    </div>
  );
}
export function Panel({ r, open, send, tab }: any) {
  const conversation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dialog = conversation.current?.closest("dialog");
    const viewport = window.visualViewport;
    if (!dialog || !viewport || tab !== side[0]) return;
    const resize = () => {
      dialog.style.setProperty("--visible-height", `${viewport.height}px`);
      dialog.style.setProperty("--visible-top", `${viewport.offsetTop}px`);
    };
    resize();
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
      dialog.style.removeProperty("--visible-height");
      dialog.style.removeProperty("--visible-top");
    };
  }, [tab]);
  const [msg, M] = useState("");
  const [help, setHelp] = useState(false);
  const [auth, setAuth] = useState(false);
  const composing = useRef(false);
  return (
    <>
      <div className="tabs">
        {side.map((t) => (
          <button
            className={tab === t ? "on" : ""}
            key={t}
            onClick={() => open(t)}
          >
            {t}
          </button>
        ))}
      </div>
      <div
        ref={conversation}
        className={`scroll stack ${tab === side[0] ? "messages" : ""}`}
      >
        {tab === side[0] ? (
          <>
            {!r.chat.length && (
              <small>아직 대화가 없어요. 첫 메시지를 보내 보세요.</small>
            )}
            {r.chat.map((x: any, i: number) => (
              <div
                key={x.time + "-" + i}
                className={
                  x.nick === r.people.find((p: any) => p.id === r.me)?.nick
                    ? "bubble own"
                    : "bubble"
                }
              >
                <strong>{x.nick}</strong>{" "}
                <time>
                  {new Date(x.time).toLocaleTimeString("ko-KR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </time>
                <p>{x.text}</p>
              </div>
            ))}
          </>
        ) : tab === side[2] ? (
          r.history.length ? (
            r.history.map((x: any) => (
              <details key={x.no}>
                <summary>
                  #{x.no} {x.bonus && "보너스 2.5배 · "}
                  {x.lines.join(" · ")}
                </summary>
                <Cards cards={x.board} />
                {x.players.map((p: any) => (
                  <div key={p.id}>
                    <p>
                      {p.nick} {num(p.net)}{" "}
                      {p.revealed ? "폴드 · 패 공개" : p.rank}
                    </p>
                    {p.revealed && <Cards cards={p.cards} />}
                  </div>
                ))}
                {x.log.map((s: string, i: number) => (
                  <p key={i}>{s}</p>
                ))}
              </details>
            ))
          ) : (
            "첫 핸드를 기다리고 있어요."
          )
        ) : (
          (tab === side[1]
            ? [...(r.h?.log || []).slice().reverse(), ...r.log]
            : r.changes.length
              ? r.changes
              : ["설정 변경 내역이 없어요."]
          ).map((x: string, i: number) => <p key={i}>{x}</p>)
        )}
      </div>
      {tab === side[0] &&
        (auth ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const password = new FormData(form).get("ownerPassword");
              form.reset();
              send("ownerAuth", { password }, () => setAuth(false));
            }}
          >
            <label>
              소유주 비밀번호
              <input
                name="ownerPassword"
                type="password"
                required
                autoComplete="off"
                maxLength={128}
                autoFocus
              />
            </label>
            <small>
              이 창에서 30분간 인증돼요. 새로고침하면 다시 인증해 주세요.
            </small>
            <div className="row">
              <button type="button" onClick={() => setAuth(false)}>
                취소
              </button>
              <button className="gold">인증하기</button>
            </div>
          </form>
        ) : (
          <>
            <div className="chatExtras">
              {r.authenticated && (
                <div className="spread">
                  <small>소유주 인증 완료</small>
                  <button onClick={() => send("ownerLogout")}>
                    인증 해제 및 예약 취소
                  </button>
                </div>
              )}
              {!r.c.chat && (
                <small>이 방에서는 공개 메시지를 보낼 수 없어요.</small>
              )}
              {r.myBonus && (
                <small role="status">
                  나만 보기 · 다음 판 보너스 예약 완료{" "}
                  <button onClick={() => send("cancelBonus")}>보너스 취소</button>
                </small>
              )}
              {r.myReservation && (
                <small role="status">
                  나만 보기 · 다음 일반 판: {r.myReservation.replace(/ · 상대 낮게$/, '')}{" "}
                  <button onClick={() => send("chat", { msg: "/cancel" })}>
                    예약 취소
                  </button>
                </small>
              )}
              {help && (
                <div className="commandHelp scroll">
                  <strong>명령어 · 나만 보기</strong>
                  <p>/help 도움말</p>
                </div>
              )}
            </div>
            <form
              className="adjust"
              onSubmit={(e) => {
                e.preventDefault();
                if (composing.current || !msg.trim()) return;
                const command = msg
                  .normalize("NFKC")
                  .trim()
                  .replace(/[’‘]/g, "'")
                  .replace(/\s+/g, " ")
                  .toLowerCase();
                if (/^\/room's virtuality settings? and etc$/.test(command)) {
                  M("");
                  open("방 설정 안내");
                  return;
                }
                if (/^\?소유주(?:\s|$)/.test(msg.normalize("NFKC").trim())) {
                  M("");
                  setHelp(false);
                  setAuth(true);
                  return;
                }
                if (/^\/(help|도움말|\?)$/i.test(msg.trim())) {
                  setHelp(true);
                  M("");
                  return;
                }
                send("chat", { msg }, () => {
                  M((v) => (v === msg ? "" : v));
                  setHelp(false);
                });
              }}
            >
              <button
                type="button"
                aria-label="명령어 도움말"
                aria-expanded={help}
                onClick={() => setHelp(!help)}
              >
                /
              </button>
              <input
                aria-label="메시지"
                placeholder={
                  r.c.chat ? "대화를 입력해주세요" : "개인 명령 입력"
                }
                autoComplete="off"
                onCompositionStart={() => {
                  composing.current = true;
                }}
                onCompositionEnd={() => {
                  composing.current = false;
                }}
                value={msg}
                maxLength={250}
                onChange={(e) => M(e.target.value)}
              />
              <button className="gold">전송</button>
            </form>
          </>
        ))}
    </>
  );
}
