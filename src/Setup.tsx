import { useState } from "react";
import {
  defaults,
  diff,
  formats,
  games,
  korean,
  labels,
  money,
  num,
  units,
  validate,
} from "./game";

const tabs = [
  "기본 설정",
  "게임머니 설정",
  "베팅 설정",
  "게임 진행 설정",
  "고급 설정",
  "프리셋 관리",
  "게임머니 관리",
];
const presets = [
  "가볍게 한 판",
  "친구들과 일반 게임",
  "하이롤러",
  "VIP 프라이빗 클럽",
  "세븐 카드 스터드",
].map((title, i) => {
  let sb = [50, 500, 5000, 500000, 5000][i];
  return {
    title,
    c: {
      ...defaults,
      stud: i === 4,
      start: sb * 200,
      sb,
      bb: sb * 2,
      step: sb / 5,
      seconds: [30, 30, 45, 60, 30][i],
    },
  };
});
export function Amount({ label, value, set, quick = [], tools = false }: any) {
  return (
    <div className="amount">
      <label>
        {label}
        <input
          inputMode="numeric"
          value={value === 0 ? "" : num(value)}
          placeholder="0"
          onChange={(e) => set(Number(e.target.value.replace(/[^0-9]/g, "")))}
        />
      </label>
      <small>
        {Number.isSafeInteger(value)
          ? num(value) + " (" + korean(value) + ")"
          : "정확히 계산할 수 있는 범위를 초과했어요."}
      </small>
      {!!quick.length && (
        <div className="chips">
          {quick.map((n: number) => (
            <button key={n} onClick={() => set(n)}>
              {num(n)}
            </button>
          ))}
        </div>
      )}
      {tools && (
        <div className="chips">
          <button onClick={() => set(0)}>초기화</button>
          {[10, 100, 1000, 10000, 100000, 1000000].map((n) => (
            <button key={n} onClick={() => set(value + n)}>
              +{num(n)}
            </button>
          ))}
          {[2, 10, 0.5, 0.1].map((n) => (
            <button key={n} onClick={() => set(Math.floor(value * n))}>
              {n < 1 ? "÷" + 1 / n : "×" + n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Profile({ profile, change }: any) {
  return (
    <div className="profileForm">
      <label>
        닉네임
        <input
          placeholder="사용할 닉네임…"
          name="nickname"
          autoComplete="nickname"
          spellCheck={false}
          value={profile.nick}
          maxLength={12}
          onChange={(e) => change({ ...profile, nick: e.target.value })}
        />
      </label>
      <div className="avatars">
        {Array.from("♠♥♦♣♞♜♛⚜").map((a) => (
          <button
            aria-label={"아바타 " + a}
            className={profile.avatar === a ? "on" : ""}
            key={a}
            onClick={() => change({ ...profile, avatar: a })}
          >
            {a}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Setup({
  room: r,
  send,
  initial,
  profile,
  change,
  close,
  manage,
  readonly = false,
}: any) {
  const [tab, T] = useState(manage ? 6 : 0),
    [c, C] = useState<any>(initial),
    [pass, P] = useState(""),
    [remove, R] = useState(false),
    [custom, U] = useState(!Object.hasOwn(units, initial.unit)),
    [when, W] = useState(r?.pending?.when || "end"),
    [after, A] = useState(r?.pending?.after || r?.no || 1),
    [confirming, F] = useState(false),
    [saved, S] = useState<any[]>(() =>
      JSON.parse(localStorage.presets || "[]"),
    ),
    [balances, B] = useState<any>({}),
    [version] = useState(r?.configRev),
    [reset, Z] = useState(false);
  const host = !readonly && (!r || r.me === r.host),
    base = r?.pending?.c || r?.c || initial;
  const set = (k: string, v: any) =>
    C({
      ...c,
      [k]: v,
      ...(k === "sb" ? { bb: v * 2 } : k === "small" ? { big: v * 2 } : {}),
    });
  const select = (key: string, list: any[], val: any, fn: any) => (
    <label>
      {labels[key] || key}
      <select value={val} onChange={(e) => fn(e.target.value)}>
        {list.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );
  const amount = (k: string, q?: number[]) => (
    <Amount
      label={labels[k]}
      value={c[k]}
      set={(n: number) => set(k, n)}
      quick={q}
      tools={k === "start"}
    />
  );
  const fields = (keys: string) => (
    <div className="fields">
      {keys
        .split(" ")
        .filter(Boolean)
        .map((k) =>
          typeof c[k] === "boolean" ? (
            <label className="check" key={k}>
              <input
                type="checkbox"
                checked={c[k]}
                onChange={(e) => set(k, e.target.checked)}
              />
              {labels[k]}
            </label>
          ) : (
            <label key={k}>
              {labels[k]}
              <input
                type={typeof c[k] === "number" ? "number" : "text"}
                maxLength={k === "name" ? 28 : 400}
                value={c[k]}
                onChange={(e) =>
                  set(
                    k,
                    typeof c[k] === "number" ? +e.target.value : e.target.value,
                  )
                }
              />
            </label>
          ),
        )}
    </div>
  );
  const people = r?.people.filter((p: any) => p.seat >= 0 && !p.wait) || [];
  const load = (v: any) => {
    C({ ...defaults, ...v });
    U(!Object.hasOwn(units, v.unit));
    T(1);
  };
  const save = (list: any[]) => {
    localStorage.presets = JSON.stringify(list);
    S(list);
  };
  const changes = diff(base, c).concat(
    pass || remove ? ["비밀번호 변경"] : [],
    Object.keys(balances).map((id) => {
      let p = people.find((x: any) => x.id === id);
      return `${p?.nick} : ${p?.stack} → ${balances[id]}`;
    }),
  );
  const error =
    validate(c) ||
    (!r && !profile.nick.trim()
      ? "닉네임을 입력해 주세요."
      : c.max < people.length
        ? "현재 인원보다 작게 설정할 수 없어요."
        : "");
  const schedule = r?.h || r?.pending;
  const timings = [
    ["now", "즉시 적용"],
    ["end", "현재 핸드 종료 후"],
    ["next", "다음 게임 시작 시"],
    ["after", "지정한 핸드 이후"],
  ];
  if (confirming)
    return (
      <div className="stack">
        <h3>방 설정 변경</h3>
        {changes.map((x) => (
          <p key={x}>{x}</p>
        ))}
        <strong>
          적용 시점 ·{" "}
          {schedule
            ? timings.find((t) => t[0] === when)?.[1] +
              (when === "after" ? ` (#${after})` : "")
            : "즉시"}
        </strong>
        <p>
          표시·입장 설정은 지금 바뀌고, 진행 중인 핸드의 규칙은 정산까지
          유지돼요. {reset && "전원 동의 후 잔액이 초기화돼요."}
        </p>
        <div className="row">
          <button onClick={() => F(false)}>취소</button>
          <button
            className="gold"
            onClick={() =>
              send(
                "settings",
                { c, pass, remove, when, after, balances, version, reset },
                close,
              )
            }
          >
            변경사항 적용
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="tabs">
        {tabs.slice(0, r && !readonly ? 7 : 6).map((x, i) => (
          <button
            key={x}
            className={tab === i ? "on" : ""}
            onClick={() => T(i)}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="scroll">
        {r?.pending && tab !== 6 && (
          <small>
            {r.timing} · 예약 기준 설정이에요. 현재 규칙은 게임 규칙 → 현재
            하우스 룰에서 볼 수 있어요.
          </small>
        )}
        {tab === 6 ? (
          <Bank {...{ r, send, host, people }} />
        ) : (
          <fieldset disabled={!host} className="stack">
            {tab === 0 && (
              <>
                {!r && <Profile {...{ profile, change }} />}
                {fields("name")}
                <label>
                  방 비밀번호 {r?.locked ? "· 기존 비밀번호 유지 중" : "· 선택"}
                  <input
                    type="password"
                    autoComplete="new-password"
                    name="room-password"
                    maxLength={60}
                    value={pass}
                    placeholder={
                      r ? "변경할 때만 입력" : "비워 두면 비밀번호 없이 입장"
                    }
                    onChange={(e) => P(e.target.value)}
                  />
                </label>
                {r?.locked && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={remove}
                      onChange={(e) => R(e.target.checked)}
                    />
                    비밀번호 해제
                  </label>
                )}
                <div className="fields">
                  {select(
                    "stud",
                    games.map((x, i) => [i, x]),
                    +c.stud,
                    (v: string) => set("stud", !!+v),
                  )}
                  {select(
                    "max",
                    [2, 3, 4, 5, 6, 7].map((i) => [i, i + "명"]),
                    c.max,
                    (v: string) => set("max", +v),
                  )}
                </div>
                {r && c.stud !== r.c.stud && (
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={reset}
                      onChange={(e) => Z(e.target.checked)}
                    />
                    전환 후 동일 금액으로 초기화 요청 (전원 동의 필요)
                  </label>
                )}
                {fields("private watch chat late approve seat auto rejoin")}
                {!r &&
                  c.seat &&
                  select(
                    "내 좌석",
                    Array.from({ length: 7 }, (_, i) => [i, i + 1 + "번"]),
                    profile.seat || 0,
                    (v: string) => change({ ...profile, seat: +v }),
                  )}
              </>
            )}
            {tab === 1 && (
              <>
                <div className="fields">
                  {select(
                    "unit",
                    [
                      ...Object.entries(units).map(([u, s]) => [
                        u,
                        `${u} (${s})`,
                      ]),
                      ["", "직접 입력"],
                    ],
                    custom ? "" : c.unit,
                    (u: string) => {
                      U(!u);
                      set("unit", u);
                    },
                  )}
                  {select(
                    "format",
                    formats.map((v, i) => [i, v]),
                    c.format,
                    (v: string) => set("format", +v),
                  )}
                </div>
                {custom && fields("unit")}
                {amount(
                  "start",
                  [1000, 5000, 10000, 50000, 100000, 500000, 1e6, 1e7, 1e8],
                )}
                <small>
                  무료 가상 게임머니예요. 단위 변경은 잔액에 영향을 주지 않아요.
                  시작 금액은 새 참가자에게 적용돼요.
                </small>
                {fields("individual")}
                {c.individual &&
                  (!r ? (
                    <p>
                      방을 만든 뒤 첫 핸드 전에 참가자별 금액을 정해 주세요.
                    </p>
                  ) : r.no ? (
                    <p>
                      첫 핸드 이후에는 게임머니 관리에서 추가 지급할 수 있어요.
                    </p>
                  ) : (
                    people.map((p: any) => (
                      <Amount
                        key={p.id}
                        label={p.nick}
                        value={balances[p.id] ?? p.stack}
                        set={(v: number) => B({ ...balances, [p.id]: v })}
                      />
                    ))
                  ))}
              </>
            )}
            {tab === 2 &&
              (c.stud ? (
                <>
                  <div className="fields">
                    {amount("ante")}
                    {amount("bring")}
                    {amount("small")}
                    {amount("big")}
                    {amount("step")}
                  </div>
                  {fields("cap heads")}
                  <small>
                    스몰·빅 베트는 각 라운드의 최소 베팅 기준이에요. 슬라이더로 더 큰 금액을 정할 수 있어요.
                  </small>
                </>
              ) : (
                <>
                  {amount(
                    "step",
                    [
                      1, 5, 10, 50, 100, 500, 1000, 5000, 10000, 50000, 100000,
                      1e6,
                    ],
                  )}
                  {fields("force")}
                  <small>
                    하우스 룰 · 강제 적용 시에도 정확한 콜과 합법적인 올인은
                    허용해요.
                  </small>
                  <div className="fields">
                    {amount("sb")}
                    {amount("bb")}
                  </div>
                  <div className="chips">
                    {[
                      1, 5, 10, 25, 50, 100, 500, 1000, 5000, 10000, 50000,
                      100000,
                    ].map((n) => (
                      <button key={n} onClick={() => set("sb", n)}>
                        {num(n)} / {num(2 * n)}
                      </button>
                    ))}
                  </div>
                  {fields("useAnte")}
                  {c.useAnte && amount("ante")}
                </>
              ))}
            {tab === 2 && <>
              {fields("bonusFee")}
              <small>모든 판에 적용해요. 일반 판은 내 팟 지분에서, 보너스 판은 그 지분의 2.5배에서 수수료를 빼요. 0%로 설정하면 전액을 받아요.</small>
            </>}
            {tab === 3 && (
              <>
                {fields("seconds")}
                {!c.stud && fields("rise")}
                {!c.stud && c.rise && (
                  <>
                    {fields("minutes hands factor levels")}
                    <small>
                      먼저 도달한 주기에 상승해요. 단계표가 있으면 배율보다
                      우선해요.
                    </small>
                  </>
                )}
                {fields("auto late rejoin")}
              </>
            )}
            {tab === 4 && (
              <>
                {select(
                  "theme",
                  ["에메랄드", "버건디", "미드나이트"].map((x) => [x, x]),
                  c.theme,
                  (v: string) => set("theme", v),
                )}
                {fields("rebuy limit")}
                {amount("amount")}
                <small>자동 리바이는 정산 후 잔액이 0일 때만 적용돼요.</small>
              </>
            )}
            {tab === 5 && (
              <>
                {[...presets, ...saved].map(({ title, c: v }, i) => (
                  <div className="row" key={i}>
                    <button onClick={() => load({ ...v })}>
                      {title} · {num(v.start)}
                    </button>
                    {i >= 5 && (
                      <>
                        {["이름 변경", "현재 값으로 수정", "삭제"].map(
                          (s, j) => (
                            <button
                              key={s}
                              onClick={() => {
                                const a = saved.slice(),
                                  n = i - 5;
                                if (!j) {
                                  let t = prompt(s, title)?.trim();
                                  if (t) a[n] = { ...a[n], title: t };
                                } else if (confirm(s + "할까요?")) {
                                  if (j === 1) a[n] = { title, c };
                                  else a.splice(n, 1);
                                }
                                save(a);
                              }}
                            >
                              {s}
                            </button>
                          ),
                        )}
                      </>
                    )}
                  </div>
                ))}
                <div className="row">
                  <button
                    disabled={!!validate(c)}
                    onClick={() => {
                      const title = prompt("프리셋 이름")?.trim();
                      if (title) save([...saved, { title, c }]);
                    }}
                  >
                    현재 설정 저장
                  </button>
                  <button onClick={() => load({ ...defaults })}>
                    기본 설정으로 초기화
                  </button>
                </div>
                <small>
                  이 브라우저에 저장돼요. 비밀번호는 저장하지 않아요.
                </small>
              </>
            )}
          </fieldset>
        )}
      </div>
      {tab !== 6 && (
        <footer>
          <small>
            시작 {money(c.start, c)} ·{" "}
            {c.stud
              ? `앤티 ${num(c.ante)} · 브링인 ${num(c.bring)} · 최소 베트 ${num(c.small)} / ${num(c.big)}`
              : `SB ${num(c.sb)} / BB ${num(c.bb)} · 단위 ${num(c.step)} · ${(c.start / c.bb).toFixed(1)}BB`}
          </small>
          {c.start < 10 * (c.stud ? c.small : c.bb) && (
            <p>시작 스택이 작아 빠르게 올인할 수 있어요.</p>
          )}
          {host && (
            <>
              {schedule && (
                <div className="fields">
                  {select("규칙 적용 시점", timings, when, W)}
                  {when === "after" && (
                    <label>
                      핸드 번호
                      <input
                        type="number"
                        value={after}
                        onChange={(e) => A(+e.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}
              {error && <p>{error}</p>}
              <button
                className="gold wide"
                disabled={!!error || (!!r && !changes.length && !r.pending)}
                onClick={() =>
                  r ? F(true) : send("create", { c, pass, ...profile }, close)
                }
              >
                {r ? "변경사항 확인" : "방 만들기"}
              </button>
            </>
          )}
        </footer>
      )}
    </>
  );
}
function Bank({ r, host, people, send }: any) {
  const [value, V] = useState(r.c.amount),
    [id, I] = useState("all");
  return (
    <div className="stack">
      <Amount
        label={host ? "추가 지급 금액" : "요청 금액"}
        set={V}
        value={value}
        tools
      />
      {host && (
        <label>
          지급 대상
          <select value={id} onChange={(e) => I(e.target.value)}>
            <option value="all">전체 참가자</option>
            {people.map((p: any) => (
              <option key={p.id} value={p.id}>
                {p.nick}
              </option>
            ))}
          </select>
        </label>
      )}
      {people.map((p: any) => (
        <div key={p.id}>
          {p.nick} · {num(p.stack)}{" "}
          {host &&
            (id === "all" || p.id === id) &&
            " → " + num(p.stack + value)}{" "}
          {p.request > 0 && (
            <>
              요청 {num(p.request)}{" "}
              {host && (
                <>
                  <button
                    onClick={() =>
                      send("grant", {
                        id: p.id,
                        value: p.request,
                        request: true,
                      })
                    }
                  >
                    승인
                  </button>
                  <button onClick={() => send("reject", { id: p.id })}>
                    거절
                  </button>
                </>
              )}
            </>
          )}
        </div>
      ))}
      <small>
        진행 중이면 정산 후 지급해요. 지급 내역은 모두에게 공개돼요.
      </small>
      <button
        className="gold"
        onClick={() =>
          host
            ? confirm(`${num(value)} 지급할까요?`) &&
              send("grant", { id, value })
            : send("request", { value })
        }
      >
        {host ? "지급하기" : "추가 지급 요청"}
      </button>
      {host && (
        <button
          onClick={() =>
            confirm("전원 동의 후 시작 금액으로 초기화할까요?") && send("reset")
          }
        >
          전체 초기화 요청
        </button>
      )}
      {r.bank.map((x: string, i: number) => (
        <p key={i}>{x}</p>
      ))}
    </div>
  );
}
