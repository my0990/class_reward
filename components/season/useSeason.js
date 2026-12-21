"use client";
// 지금 시즌 테마 ("christmas" | null). 서버 화면과 맞추려고 처음엔 null, 화면이 뜬 뒤 정한다
import { useEffect, useState } from "react";
import { currentSeason, SEASON_PREVIEW_KEY } from "@/lib/season/season";

export function useSeason() {
  const [season, setSeason] = useState(null);
  useEffect(() => {
    setSeason(currentSeason());
    // 다른 탭에서 미리 보기를 켜거나 끄면(?season=) 이 탭도 따라가게
    const onStorage = (e) => e.key === SEASON_PREVIEW_KEY && setSeason(currentSeason());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return season;
}
