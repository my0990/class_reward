// 시즌 테마 (지금은 크리스마스만): 한국 시간으로 정해진 날에만 켜진다
// 미리 보기: 주소 뒤에 ?season=christmas (끄기: ?season=off) → 이 브라우저에서 끌 때까지 유지 (다른 탭·로그인 이동 뒤에도)
export const SEASON_PREVIEW_KEY = "kkyul:season-preview";

/** 한국 시간 "MM-DD" */
const kstMonthDay = (date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit" }).format(date);

/** @returns {"christmas" | null} */
export function seasonOf(date = new Date()) {
  const md = kstMonthDay(date);
  if (md === "12-24" || md === "12-25") return "christmas";
  return null;
}

/** 브라우저에서: 미리 보기 설정이 있으면 그것, 없으면 날짜로 */
export function currentSeason() {
  try {
    const q = new URLSearchParams(window.location.search).get("season");
    if (q === "off") localStorage.removeItem(SEASON_PREVIEW_KEY); // 미리 보기 끄기 → 날짜대로
    else if (q === "christmas") localStorage.setItem(SEASON_PREVIEW_KEY, q);
    if (localStorage.getItem(SEASON_PREVIEW_KEY) === "christmas") return "christmas";
  } catch {
    /* 저장이 막힌 브라우저: 날짜로만 */
  }
  return seasonOf();
}

// 눈 내리기 끄기 (왼쪽 위 산타 모자 뀰을 눌러서, 이 브라우저에만)
export const SNOW_OFF_KEY = "kkyul:snow-off";
export const SNOW_CHANGE_EVENT = "kkyul:snow-change";
/** 눈이 안 내리는 화면 (게임: 날아오는 공과 헷갈리지 않게) */
export const NO_SNOW_PATHS = ["/tools/dodge"];
export function isSnowOff() {
  try {
    return localStorage.getItem(SNOW_OFF_KEY) === "1";
  } catch {
    return false;
  }
}
export function setSnowOff(off) {
  try {
    if (off) localStorage.setItem(SNOW_OFF_KEY, "1");
    else localStorage.removeItem(SNOW_OFF_KEY);
  } catch {}
  window.dispatchEvent(new Event(SNOW_CHANGE_EVENT));
}

/** 산타 모자는 크리스마스이브(12/24, 한국 시간)에만. 미리 보기(?season=christmas) 중이면 보임 */
export function isSantaHatDay(date = new Date()) {
  try {
    if (localStorage.getItem(SEASON_PREVIEW_KEY) === "christmas") return true;
  } catch {}
  return kstMonthDay(date) === "12-24";
}
