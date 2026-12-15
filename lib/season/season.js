// 시즌 테마 (지금은 크리스마스만): 한국 시간으로 정해진 날에만 켜진다
// 미리 보기: 주소 뒤에 ?season=christmas (끄기: ?season=off) → 이 탭에서만 유지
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
    if (q === "off") sessionStorage.setItem(SEASON_PREVIEW_KEY, "off");
    else if (q === "christmas") sessionStorage.setItem(SEASON_PREVIEW_KEY, q);
    const preview = sessionStorage.getItem(SEASON_PREVIEW_KEY);
    if (preview === "off") return null;
    if (preview === "christmas") return preview;
  } catch {
    /* 저장이 막힌 브라우저: 날짜로만 */
  }
  return seasonOf();
}
