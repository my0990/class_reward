"use client";
// 설정 화면: 크리스마스(12/24~25)에만 보이는 '눈 내리기' 켜기/끄기 (이 브라우저에만)
import { useEffect, useState } from "react";
import { useSeason } from "./useSeason";
import { isSnowOff, setSnowOff, SNOW_CHANGE_EVENT } from "@/lib/season/season";

export default function SnowToggle({ className = "" }) {
  const season = useSeason();
  const [on, setOn] = useState(true);
  useEffect(() => {
    const sync = () => setOn(!isSnowOff());
    sync();
    window.addEventListener(SNOW_CHANGE_EVENT, sync);
    return () => window.removeEventListener(SNOW_CHANGE_EVENT, sync);
  }, []);
  if (season !== "christmas") return null;
  return (
    <label className={`flex cursor-pointer items-center justify-between gap-3 text-[1.05rem] ${className}`}>
      <span>❄️ 눈 내리기</span>
      <input type="checkbox" className="toggle toggle-sm toggle-success" checked={on} onChange={(e) => setSnowOff(!e.target.checked)} aria-label="눈 내리기" />
    </label>
  );
}
