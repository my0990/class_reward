"use client";
// 지금 시즌 테마 ("christmas" | null). 서버 화면과 맞추려고 처음엔 null, 화면이 뜬 뒤 정한다
import { useEffect, useState } from "react";
import { currentSeason } from "@/lib/season/season";

export function useSeason() {
  const [season, setSeason] = useState(null);
  useEffect(() => setSeason(currentSeason()), []);
  return season;
}
