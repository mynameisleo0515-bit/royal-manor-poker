export const defaults: Record<string, any> = {
  name: "로열 매너",
  stud: false,
  max: 7,
  private: true,
  watch: true,
  chat: true,
  late: true,
  approve: false,
  seat: false,
  auto: false,
  rejoin: true,
  unit: "원",
  format: 3,
  start: 100000,
  individual: false,
  step: 100,
  bonusFee: 10,
  force: false,
  sb: 500,
  bb: 1000,
  useAnte: false,
  ante: 1000,
  bring: 5000,
  small: 10000,
  big: 20000,
  cap: 3,
  heads: false,
  seconds: 30,
  rise: false,
  minutes: 0,
  hands: 10,
  factor: 2,
  levels: "",
  theme: "에메랄드",
  rebuy: false,
  limit: 3,
  amount: 100000,
};
export const labels: Record<string, string> = {
  name: "방 이름",
  stud: "게임 종류",
  max: "최대 참가 인원",
  private: "비공개 방",
  watch: "관전 허용",
  chat: "채팅 허용",
  late: "게임 도중 입장",
  approve: "방장 승인 후 입장",
  seat: "좌석 직접 선택",
  auto: "준비 완료 시 자동 시작",
  rejoin: "재참가 허용",
  unit: "표시 단위",
  format: "금액 표시 방식",
  start: "시작 금액",
  individual: "참가자별 시작 금액",
  step: "베팅 증감 단위",
  bonusFee: "게임 수수료 (%)",
  force: "베팅 단위 강제 적용",
  sb: "스몰 블라인드 (SB)",
  bb: "빅 블라인드 (BB)",
  useAnte: "앤티 사용",
  ante: "앤티 (Ante)",
  bring: "브링인 (Bring-In)",
  small: "스몰 베트 (Small Bet)",
  big: "빅 베트 (Big Bet)",
  cap: "최대 레이즈 횟수",
  heads: "헤즈업 레이즈 제한",
  seconds: "행동 제한 시간 (초)",
  rise: "블라인드 자동 상승",
  minutes: "상승 주기 (분 · 0은 끔)",
  hands: "상승 주기 (핸드 · 0은 끔)",
  factor: "상승 배율",
  levels: "단계표 (SB/BB, SB/BB)",
  theme: "테이블 테마",
  rebuy: "자동 리바이",
  limit: "리바이 한도 (회)",
  amount: "리바이 금액",
};
export const games = [
  "텍사스 홀덤 · Texas Hold’em",
  "세븐 카드 스터드 · Seven Card Stud",
];
export const units: Record<string, string> = {
  원: "₩",
  달러: "$",
  유로: "€",
  엔: "¥",
  칩: "CHIP",
  포인트: "P",
  코인: "COIN",
};
export const formats = [
  "1000000",
  "1,000,000",
  "₩1,000,000",
  "1,000,000원",
  "100만",
  "1M",
  "1,000K",
];
export const num = (n: number) => n.toLocaleString("en-US");
export function korean(n: number) {
  return (
    [1e12, 1e8, 1e4, 1]
      .map((p, i) => {
        let v = Math.floor(Math.abs(n) / p) % (i ? 10000 : 1e5);
        return v ? v + ["조", "억", "만", ""][i] : "";
      })
      .filter(Boolean)
      .join(" ") || "0"
  );
}
export function money(n: number, c: any) {
  const u = c.unit,
    v = num(n),
    p = Math.abs(n);
  const div = (k: number) =>
    (n / k).toLocaleString("en-US", { maximumFractionDigits: 2 });
  return [
    String(n),
    v,
    (Object.hasOwn(units, u) ? units[u] : u) + v,
    v + u,
    (n < 0 ? "-" : "") + korean(n),
    p >= 1e6 ? div(1e6) + "M" : p >= 1000 ? div(1000) + "K" : v,
    p >= 1000 ? div(1000) + "K" : v,
  ][c.format];
}
export function describe(k: string, v: any) {
  return k === "stud"
    ? games[+v]
    : k === "format"
      ? formats[v]
      : typeof v === "boolean"
        ? v
          ? "켬"
          : "끔"
        : typeof v === "number"
          ? num(v)
          : v || "없음";
}
export function diff(a: any, b: any) {
  return Object.keys(defaults)
    .filter((k) => a[k] !== b[k])
    .map((k) => `${labels[k]}: ${describe(k, a[k])} → ${describe(k, b[k])}`);
}
export const immediate = [
  "name",
  "format",
  "unit",
  "theme",
  "chat",
  "private",
  "watch",
  "late",
  "approve",
  "seat",
  "rejoin",
  "max",
];
export const side = ["실시간 채팅", "진행 로그", "핸드 기록", "포커 족보", "방 설정", "설정 이력"];
export const ranks = [
  "하이카드",
  "원페어",
  "투페어",
  "트리플",
  "스트레이트",
  "플러시",
  "풀하우스",
  "포카드",
  "스트레이트 플러시",
  "로열 플러시",
];
export const suits = "♣♦♥♠",
  faces = "23456789TJQKA";
export function validate(c: any) {
  if (!Number.isInteger(c.bonusFee) || c.bonusFee < 0 || c.bonusFee > 100)
    return "게임 수수료는 0~100 사이의 정수로 입력해 주세요.";
  for (const [k, v] of Object.entries(defaults))
    if (
      typeof c[k] !== typeof v ||
      (typeof v === "number" &&
        ((!Number.isSafeInteger(c[k]) &&
          !(k === "factor" && Number.isFinite(c[k]))) ||
          c[k] <
            (["minutes", "hands", "format", "limit", "cap", "bonusFee"].includes(k)
              ? 0
              : 1)))
    )
      return labels[k] + " 값을 확인해 주세요.";
  if (
    !c.name.trim() ||
    c.name.length > 28 ||
    !c.unit.trim() ||
    c.unit.length > 10 ||
    c.format > 6 ||
    c.max < 2 ||
    c.max > 7 ||
    c.seconds < 5 ||
    c.seconds > 3600 ||
    !["에메랄드", "버건디", "미드나이트"].includes(c.theme)
  )
    return "이름, 단위, 인원 및 시간(5~3,600초)을 확인해 주세요.";
  if (c.bb <= c.sb) return "BB는 SB보다 커야 해요.";
  if (c.bring >= c.small || c.big < c.small)
    return "브링인 < 스몰 베트 ≤ 빅 베트로 설정해 주세요.";
  if (c.rise && !c.minutes && !c.hands) return "상승 주기를 입력해 주세요.";
  if (
    c.factor > 100 ||
    c.levels.length > 400 ||
    (c.levels &&
      c.levels.split(",").some((line: string) => {
        let [s, b] = line.split("/").map(Number);
        return (
          !/^\s*\d+\s*\/\s*\d+\s*$/.test(line) ||
          !(s > 0 && b > s && Number.isSafeInteger(b))
        );
      }))
  )
    return "단계표는 100/200, 200/400처럼 입력해 주세요. 배율은 최대 100이에요.";
  return "";
}
