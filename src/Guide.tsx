import { useState } from "react";
import { suits, faces, games, ranks, labels, describe } from "./game";
export function Cards({ cards, example, fold = false }: any) {
  const list: number[] =
    cards ||
    example
      .split(" ")
      .map((s: string) => faces.indexOf(s[0]) * 4 + suits.indexOf(s[1]));
  return (
    <div className={"cards" + (fold ? " folded" : "")}>
      {list.map((v, i) => {
        const face = faces[Math.floor(v / 4)],
          s = suits[v % 4];
        return (
          <span
            className={v < 0 ? "back" : v % 4 === 1 || v % 4 === 2 ? "red" : ""}
            key={i + "-" + v}
            style={{ animationDelay: i * 55 + "ms" }}
          >
            {v >= 0 && (
              <>
                <b>{face === "T" ? "10" : face}</b>
                <em>{s}</em>
              </>
            )}
          </span>
        );
      })}
    </div>
  );
}
export const examples = [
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
const notes = [
  "조합이 없으면 높은 카드부터 한 장씩 비교해요.",
  "같은 숫자 두 장. 페어가 같으면 나머지 세 장을 높은 순으로 비교해요.",
  "두 쌍. 높은 페어, 낮은 페어, 마지막 한 장 순으로 비교해요.",
  "같은 숫자 세 장. 트리플 다음에 두 키커를 비교해요.",
  "연속된 숫자 다섯 장. 끝 숫자가 높으면 이겨요. A2345는 5가 끝이고 QKA23은 안 돼요.",
  "같은 무늬 다섯 장. 높은 카드부터 차례로 비교해요.",
  "트리플과 페어. 트리플부터, 같으면 페어를 비교해요.",
  "같은 숫자 네 장. 포카드 다음에 키커를 비교해요.",
  "같은 무늬의 연속된 다섯 장. 끝 숫자가 높은 쪽이 이겨요.",
  "같은 무늬의 10부터 A까지. 가장 높은 스트레이트 플러시이고 서로 동점이에요.",
];
const english = [
  "High Card",
  "One Pair",
  "Two Pair",
  "Three of a Kind",
  "Straight",
  "Flush",
  "Full House",
  "Four of a Kind",
  "Straight Flush",
  "Royal Flush",
];
const titles = [
  "포커 기본 규칙",
  "텍사스 홀덤",
  "세븐 카드 스터드",
  "포커 족보",
  "베팅 용어",
  "방 설정 방법",
  "게임머니 단위",
  "자주 묻는 질문",
  "현재 하우스 룰",
];
const contents = [
  [
    "목표",
    "상대를 모두 폴드시키거나 쇼다운에서 가장 높은 다섯 장을 만들면 팟을 가져가요. A는 보통 가장 높아요. 무늬로 승패를 가리지 않아요.",
    "정산",
    "동점이면 팟을 똑같이 나누고 나머지 칩은 버튼 왼쪽부터 한 개씩 지급해요. 스터드에서도 정산 기준 좌석은 매 핸드 이동해요. 올인하면 본인이 낸 만큼만 상대별로 이길 수 있어요. 초과분은 사이드 팟으로 나누거나 반환해요.",
    "게임 수수료",
    "홀덤과 스터드의 모든 판에 같은 수수료율을 적용해요. 각자 받은 팟 지분을 합산한 뒤 일반 판은 그 금액에서, 보너스 판은 2.5배 금액에서 수수료를 빼요. 기본은 10%이며 방장이 베팅 설정에서 바꿀 수 있어요. 미콜 반환액에는 수수료가 없어요.",
    "보너스 라운드 · 10%",
    "매 판 10% 확률로 진행해요. 홀덤은 내 패 2장, 스터드는 1·2·7번째 카드를 본인도 볼 수 없어요. 스터드의 3~6번째 카드는 모두에게 보여요. 내 팟 지분의 2.5배에서 방장이 정한 수수료(기본 10%)를 빼고 받아요. 지급액과 수수료는 각각 반올림해요. 상대가 받지 않은 베팅은 그대로 돌려받아요.",
  ],
  [
    games[0],
    "두 장을 받고 프리플랍에서 BB 왼쪽부터 행동해요. 플랍 3장, 턴 1장, 리버 1장을 공개할 때마다 버튼 왼쪽부터 베팅해요. 두 명일 때는 딜러가 SB로 먼저 행동하고 플랍부터 BB가 먼저예요.",
    "노리밋 (No Limit)",
    "최소 베트는 BB, 최소 레이즈 증가분은 직전 정상 베트나 레이즈 증가분이에요. 숏 올인만으로 재레이즈가 열리지는 않아요. 공용 카드만으로도 이길 수 있어요.",
  ],
  [
    games[1],
    "모두 앤티를 내고 비공개 두 장과 공개 한 장을 받아요. 가장 낮은 공개 카드가 브링인을 내거나 스몰 베트로 완료해요. 동률이면 ♣ ♦ ♥ ♠ 순이에요.",
    "베팅 금액 조절",
    "슬라이더로 최소 베트부터 남은 칩 전액까지 조절해요. 레이즈 횟수는 방 설정을 따라요. 4~6번째 카드는 공개, 7번째는 비공개예요. 4번째부터 공개 조합이 강한 순으로 시작하고 같으면 낮은 좌석 번호부터예요. 4번째 공개 페어가 있으면 빅 베트도 가능해요. 5번째부터 빅 베트예요. 카드가 부족하면 마지막 공용 카드를 사용해요.",
  ],
  [],
  [
    "체크 (Check) · 콜 (Call)",
    "낼 금액이 없을 때 체크로 넘겨요. 콜은 최고 베팅까지 차액만 내요.",
    "베트 (Bet) · 레이즈 (Raise)",
    "처음 걸거나 상대 금액보다 높여요. 입력하는 값은 이번 라운드의 총액이에요.",
    "폴드 (Fold) · 올인 (All-In)",
    "폴드는 팟을 포기하는 행동이에요. 두 게임 모두 내 차례에는 브링인이나 레이즈 제한과 관계없이 남은 칩을 전부 걸 수 있어요. 상대가 받지 못한 초과분은 돌려받아요.",
  ],
  [
    "방 설정",
    "방 만들기에서 게임을 선택하고 닉네임을 입력해요. 방 설정에서 베팅과 시간을 정한 뒤 초대 링크를 보내세요. 진행 중 바뀐 규칙은 정산 뒤 적용돼요.",
  ],
  [
    "게임머니 설정",
    "단위 또는 직접 입력을 선택한 뒤 금액 표시 방식을 정해요. 축약 금액을 눌러 정확한 숫자를 확인하세요. 무료 게임머니는 현금 가치가 없고 환전할 수 없어요.",
  ],
  [
    "연결이 끊어졌어요.",
    "같은 브라우저에서 새로고침하세요. 제한 시간이 지나면 체크, 콜이 필요하면 폴드, 필수 브링인은 최소액으로 처리돼요. 방장은 60초 후 다른 접속자에게 넘어갈 수 있어요.",
    "잔액이 없어요.",
    "방 설정의 게임머니 관리에서 추가 지급을 요청해 주세요. 정산이 끝난 뒤 받을 수 있어요.",
  ],
];
export function Guide({ start, r, roomDetails }: any) {
  const [i, I] = useState(start);
  return (
    <>
      {!roomDetails && <div className="tabs">
        {titles.slice(0, r ? 9 : 8).map((t, j) => (
          <button className={i === j ? "on" : ""} key={t} onClick={() => I(j)}>
            {t}
          </button>
        ))}
      </div>}
      <div className="scroll stack">
        {i === 3 ? (
          <>
            {examples
              .map((s, j) => (
                <article key={j}>
                  <h3>
                    {10 - j}. {ranks[j]} · {english[j]}
                  </h3>
                  <Cards example={s} />
                  <p>{notes[j]}</p>
                </article>
              ))
              .reverse()}
          </>
        ) : i === 8 ? (
          <>
            {roomDetails && <article>
              <h3>상대 패 조정 여부</h3>
              <p role="status">{r.h ? `현재 #${r.no} · ${r.h.adjusted ? '조정된 판' : '상대 패 조정 없음'}` : '현재 진행 중인 판이 없어요.'}</p>
              {r.myReservation && <p>내 다음 일반 판: {r.myReservation}</p>}
              {r.history.length > 0 && <p>최근 기록 중 조정된 판: {r.history.filter((hand: any) => hand.adjusted).map((hand: any) => `#${hand.no}`).join(', ') || '없음'}</p>}
              <h3>최종 족보 지정</h3>
              <p>
                이 방에서는 사이트 소유주가 다음 판에 자신의 최종 족보를 지정할
                수 있어요. 홀덤에서는 공용 카드도 지정한 조합에 맞춰 분배돼요.
                ?AK풀하우스와 ?1413풀하우스는 A 세 장과 K 두 장, ?59페어는 5와 9 투페어예요.
                ?59페어! 또는 ?족보! 59페어로 입력하거나 예약 후 ?족보!를 보내면 상대 패를 가능한 한 조금 낮게 맞춰요.
                공용 카드와 남은 카드에 따라 더 낮은 패가 불가능할 수도 있어요. 승패는 실제 카드로 정해요.
              </p>
            </article>}
            {Object.keys(labels)
              .filter((k) =>
                r.c.stud
                  ? ![
                      "sb",
                      "bb",
                      "rise",
                      "force",
                      "useAnte",
                      "minutes",
                      "hands",
                      "levels",
                      "factor",
                    ].includes(k)
                  : !["bring", "small", "big", "cap", "heads"].includes(k),
              )
              .map((k) => (
                <p key={k}>
                  {labels[k]} · {describe(k, r.c[k])}
                </p>
              ))}
          </>
        ) : (
          <>
            {i < 3 && (
              <div className="diagram">
                <span>{i === 2 ? "3rd Street" : "SB　　　 BB"}</span>
                <Cards example={i === 2 ? "? ? 2♣" : "A♠ K♦ Q♥ 7♣ 5♠"} />
                {i === 2 ? "브링인 (BI)" : "딜러 (D)"}
              </div>
            )}
            {contents[i].map((s, j) =>
              j % 2 ? <p key={j}>{s}</p> : <h3 key={j}>{s}</h3>,
            )}
          </>
        )}
      </div>
    </>
  );
}
