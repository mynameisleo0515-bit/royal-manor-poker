import {
  BookOpen,
  GalleryHorizontalEnd,
  Settings,
  Plus,
  LogIn,
  Maximize,
  Volume2,
  VolumeX,
  UserRound,
  ChevronDown,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { X, ArrowLeft } from "lucide-react";
import { Table, Invite, Manage, Panel } from "../Table";
import { Setup, Profile } from "../Setup";
import { defaults, diff, games, side } from "../game";
import { Cards, Guide } from "../Guide";
import { audio } from "../audio";
import { api } from "../roomClient";
export function Lobby({ open, name, mute, toggle, full }: any) {
  return (
    <main className="lobby">
      <header>
        <button className="profile" onClick={() => open("프로필")}>
          <span>{name ? name[0] : <UserRound size={21} />}</span>
          {name || "게스트"} <ChevronDown size={15} />
        </button>
        <div className="tools">
          <button aria-label="소리 전환" aria-pressed={!mute} onClick={toggle}>
            {mute ? <VolumeX /> : <Volume2 />}
          </button>
          <button aria-label="전체화면" onClick={full}>
            <Maximize />
          </button>
        </div>
      </header>
      <section className="hero">
        <img src="/crown.svg" width="120" height="78" alt="" />
        <h1>Royal Manor</h1>
        <div className="club">
          <i />
          POKER CLUB
          <i />
        </div>
        <p>오늘 밤, 당신의 한 수가 승부를 결정합니다</p>
        <div className="enter">
          <button className="gold" onClick={() => open("게임 선택")}>
            <Plus />방 만들기
          </button>
          <button onClick={() => open("방 참가하기")}>
            <LogIn />방 참가하기
          </button>
        </div>
      </section>
      <nav>
        {[BookOpen, GalleryHorizontalEnd, Settings].map((Icon, i) => {
          const text = ["게임 규칙", "포커 족보", "설정"][i];
          return (
            <button key={text} onClick={() => open(text)}>
              <Icon />
              {text}
            </button>
          );
        })}
      </nav>
    </main>
  );
}
const invite =
  new URLSearchParams(location.search).get("room")?.toUpperCase() || "";
export default function Home() {
  const [r, set] = useState<any>(null),
    [menu, open] = useState(
      invite && invite !== localStorage.room ? "방 참가하기" : "",
    ),
    [profile, change] = useState(() =>
      JSON.parse(localStorage.profile || '{"nick":"","avatar":"♠"}'),
    ),
    [options, O] = useState(() =>
      JSON.parse(localStorage.audio || '{"mute":false,"fx":50,"music":0}'),
    ),
    [code, K] = useState(invite),
    [pass, P] = useState(""),
    [watch, W] = useState(false),
    [list, L] = useState<any[]>([]),
    [stud, G] = useState(false),
    [guide, D] = useState(0),
    [back, B] = useState(""),
    [msg, M] = useState(""),
    [seat, A] = useState(""),
    [offline, H] = useState(false);
  const current = useRef<any>(null),
    lock = useRef(false),
    timer = useRef(0),
    dialog = useRef<HTMLDialogElement>(null);
  function toast(t: string) {
    M(t);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => M(""), 4000);
  }
  function sound(v: any) {
    localStorage.audio = JSON.stringify(v);
    O(v);
    audio(v, "check");
  }
  function close() {
    open("");
    B("");
    M("");
  }
  function full() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else
      document.documentElement
        .requestFullscreen?.()
        .catch(() => toast("이 브라우저에서는 전체화면을 지원하지 않아요.")) ||
        toast("전체화면을 지원하지 않아요.");
  }
  function accept(data: any) {
    const old = current.current;
    if (data.same) {
      H(false);
      return;
    }
    if (data.gone) {
      current.current = null;
      set(null);
      if (data.error !== "다른 창에서 접속했어요.") delete localStorage.room;
      close();
      history.replaceState(null, "", "/");
      if (data.error) toast(data.error);
      return;
    }
    if (data.error) {
      toast(data.error);
      return;
    }
    if (old && old.rev > data.rev) return;
    if (old && data.notice?.id !== old.notice?.id && data.notice)
      toast(data.notice.line);
    data.offset = (data.time || Date.now()) - Date.now();
    current.current = data;
    set(data);
    if (!old) {
      history.replaceState(history.state, "", "/?room=" + data.code);
      localStorage.room = data.code;
    }
    H(false);
  }
  async function send(op: string, b: any = {}, done?: () => void) {
    if (lock.current) return;
    lock.current = true;
    try {
      localStorage.profile = JSON.stringify(profile);
      const data = await api(op, { code: r?.code, ...b });
      if (!data.error) done?.();
      accept(data);
    } catch {
      toast("연결을 확인하고 다시 시도해 주세요.");
    } finally {
      lock.current = false;
    }
  }
  useEffect(() => {
    let stopped = false,
      running = false;
    let resume = !current.current && (!invite || localStorage.room === invite) && localStorage.room;
    let failures = 0;
    let loop = 0;
    async function sync() {
      if (stopped || running) return;
      clearTimeout(loop);
      if (lock.current || document.hidden || !navigator.onLine || (!current.current && !resume)) {
        loop = window.setTimeout(sync, 950);
        return;
      }
      running = true;
      const before = current.current;
      if (before) resume = '';
      try {
        const data = await api(resume ? "resume" : "sync", {
          code: resume || before.code,
          rev: before?.rev,
        });
        failures = 0;
        if (!stopped && before === current.current) {
          resume = "";
          H(false);
          accept(data);
        }
      } catch {
        if (!stopped && before === current.current && !document.hidden && ++failures >= 3) H(true);
      } finally {
        running = false;
        if (!stopped) loop = window.setTimeout(sync, failures ? Math.min(4000, 220 * 2 ** Math.min(5, failures - 1)) : 950);
      }
    }
    const offline = () => { if (current.current || resume) H(true); };
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('online',sync);
    window.addEventListener('offline',offline);
    window.addEventListener('pageshow',sync);
    void sync();
    return () => {
      stopped = true;
      clearTimeout(loop);
      document.removeEventListener('visibilitychange',sync);
      window.removeEventListener('online',sync);
      window.removeEventListener('offline',offline);
      window.removeEventListener('pageshow',sync);
    };
  }, []);
  useEffect(() => {
    if (menu) {
      dialog.current?.showModal();
      dialog.current?.querySelector(".scroll")?.scrollTo(0, 0);
    } else dialog.current?.close();
    if (menu === "방 참가하기")
      api("list")
        .then((x) => L(x.list))
        .catch(() => toast("목록을 불러오지 못했어요."));
  }, [menu]);
  const common = { r, open, send, full, profile, change, close },
    name = localStorage.profile ? JSON.parse(localStorage.profile).nick : "";
  const alert = msg && (
    <div role="status" className="toast">
      {msg}
    </div>
  );
  const panel = side.includes(menu) && !["방 설정", "포커 족보"].includes(menu);
  return (
    <div onPointerDown={() => audio(options)}>
      {r ? (
        r.wait ? (
          <div className="waiting">
            <img src="/crown.svg" width="80" alt="" />
            방장 승인 대기 중 · {r.code}
            <button onClick={() => send("leave")}>나가기</button>
          </div>
        ) : (
          <Table {...common} audioSettings={options} notice={!menu ? msg : ''} />
        )
      ) : (
        <Lobby
          {...{ open, full, name }}
          mute={options.mute}
          toggle={() => sound({ ...options, mute: !options.mute })}
        />
      )}
      {offline && <div className="toast">연결을 복구하고 있어요.</div>}
      {!menu && (!r || r.wait) && alert}
      <dialog
        ref={dialog}
        className={
          panel ? `drawer ${menu === "실시간 채팅" ? "conversation" : ""}` : ""
        }
        onCancel={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        {menu && (
          <section className="modal">
            <div className="spread heading">
              {back && (
                <button
                  aria-label="뒤로"
                  onClick={() => {
                    open(back);
                    B("");
                  }}
                >
                  <ArrowLeft />
                </button>
              )}
              <h2>{menu}</h2>
              <button aria-label="닫기" onClick={close}>
                <X />
              </button>
            </div>
            {menu === "게임 선택" && (
              <div className="scroll games">
                {games.map((g, i) => (
                  <article key={g}>
                    <button
                      className="game"
                      onClick={() => {
                        G(!!i);
                        open("방 만들기");
                        B("게임 선택");
                      }}
                    >
                      <Cards example={i ? "? ? Q♥ J♣ T♦ 9♠ ?" : "A♠ A♥"} />
                      <h3>{g.split(" · ")[0]}</h3>
                      <strong>{g.split(" · ")[1]}</strong>
                      <p>
                        {i
                          ? "비공개 3장 · 공개 4장"
                          : "개인 카드 2장 · 공용 카드 5장"}
                        <br />
                        {i
                          ? "금액 조절 · 앤티 / 브링인"
                          : "노리밋 · 스몰 / 빅 블라인드"}
                        <br />
                        2~7인 플레이
                      </p>
                    </button>
                    <button
                      onClick={() => {
                        B("게임 선택");
                        D(i + 1);
                        open("상세 규칙");
                      }}
                    >
                      상세 규칙 보기
                    </button>
                  </article>
                ))}
              </div>
            )}
            {menu === "방 만들기" && (
              <Setup
                {...common}
                initial={{ ...defaults, stud, ...(stud ? { start: 1e6 } : {}) }}
              />
            )}
            {menu === "프로필" && (
              <div className="stack scroll">
                <Profile {...{ profile, change }} />
                <button
                  className="gold"
                  disabled={!profile.nick.trim()}
                  onClick={() => {
                    localStorage.profile = JSON.stringify(profile);
                    close();
                  }}
                >
                  프로필 저장
                </button>
              </div>
            )}
            {menu === "방 참가하기" && (
              <div className="scroll stack">
                <Profile {...{ profile, change }} />
                <div className="fields">
                  <label>
                    방 코드
                    <input
                      placeholder="8자리 코드…"
                      name="room"
                      autoComplete="off"
                      spellCheck={false}
                      maxLength={8}
                      value={code}
                      onChange={(e) => K(e.target.value.toUpperCase().trim())}
                    />
                  </label>
                  <label>
                    방 비밀번호 · 선택
                    <input
                      type="password"
                      name="door"
                      autoComplete="off"
                      value={pass}
                      onChange={(e) => P(e.target.value)}
                    />
                  </label>
                </div>
                <label>
                  좌석 · 직접 선택 허용 시
                  <select value={seat} onChange={(e) => A(e.target.value)}>
                    <option value="">자동 배정</option>
                    {Array.from({ length: 7 }, (_, i) => (
                      <option key={i} value={i}>
                        {i + 1}번
                      </option>
                    ))}
                  </select>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={watch}
                    onChange={(e) => W(e.target.checked)}
                  />
                  관전자로 입장
                </label>
                {(!profile.nick.trim() || code.length !== 8) && (
                  <small>닉네임과 8자리 방 코드를 입력해 주세요.</small>
                )}
                <button
                  className="gold"
                  disabled={!profile.nick.trim() || code.length !== 8}
                  onClick={() =>
                    send(
                      "join",
                      {
                        ...profile,
                        seat: seat === "" ? undefined : +seat,
                        code,
                        pass,
                        watch,
                      },
                      close,
                    )
                  }
                >
                  입장하기
                </button>
                {list.length > 0 && <strong>공개 방</strong>}
                {list.map((x) => (
                  <button key={x.code} onClick={() => K(x.code)}>
                    {x.listed} · {x.code}
                  </button>
                ))}
              </div>
            )}
            {menu === '방 설정 안내' && r && <Guide r={r} start={8} roomDetails />}
            {["게임 규칙", "상세 규칙", "포커 족보"].includes(menu) && (
              <Guide
                r={r}
                start={
                  menu === "포커 족보" ? 3 : menu === "상세 규칙" ? guide : 0
                }
              />
            )}
            {menu === "설정" && (
              <div className="stack scroll">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!options.mute}
                    onChange={() => sound({ ...options, mute: !options.mute })}
                  />
                  소리 사용
                </label>
                {["music", "fx"].map((k, i) => (
                  <label key={k}>
                    {i ? "게임 효과음" : "재즈 피아노와 벽난로"} ·{" "}
                    {options[k] || "꺼짐"}
                    <input
                      type="range"
                      value={options[k]}
                      onChange={(e) =>
                        sound({ ...options, [k]: +e.target.value })
                      }
                    />
                  </label>
                ))}
                <small>음량을 0으로 내리면 해당 소리가 꺼져요.</small>
              </div>
            )}
            {r && !r.wait && (
              <>
                {menu === "초대하기" && <Invite r={r} />}
                {menu === "참가자 관리" && <Manage {...common} />}
                {panel && <Panel {...common} tab={menu} />}
                {["방 설정", "게임머니 관리"].includes(menu) && (
                  <Setup
                    {...common}
                    room={r}
                    initial={r.pending?.c || r.c}
                    manage={menu === "게임머니 관리"}
                  />
                )}
                {menu === "예약 변경" &&
                  (r.pending ? (
                    <div className="scroll stack">
                      {r.timing}
                      {diff(r.c, r.pending.c).map((s) => (
                        <p key={s}>{s}</p>
                      ))}
                      {r.me === r.host && (
                        <div className="row">
                          <button onClick={() => open("방 설정")}>
                            예약 수정
                          </button>
                          <button
                            onClick={() =>
                              send("cancel", { version: r.configRev }, close)
                            }
                          >
                            예약 취소
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    "적용이 끝났어요."
                  ))}
              </>
            )}
            {alert}
          </section>
        )}
      </dialog>
    </div>
  );
}
