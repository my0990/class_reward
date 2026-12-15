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

/**
 * <head>에서 바로 실행하는 스크립트: 화면이 그려지기 전에 <html data-season>을 붙여
 * 처음 잠깐 주황으로 보였다가 바뀌는 깜빡임을 없앤다 (currentSeason과 같은 규칙)
 */
export const SEASON_INIT_SCRIPT = `(function(){try{var K=${JSON.stringify(SEASON_PREVIEW_KEY)};var q=new URLSearchParams(location.search).get("season");if(q==="off")localStorage.removeItem(K);else if(q==="christmas")localStorage.setItem(K,q);var md=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",month:"2-digit",day:"2-digit"}).format(new Date());if(localStorage.getItem(K)==="christmas"||md==="12-24"||md==="12-25")document.documentElement.dataset.season="christmas"}catch(e){}})();`;
