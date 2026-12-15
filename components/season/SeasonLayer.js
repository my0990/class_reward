"use client";
// 시즌 테마 (사이트 전체, 루트 레이아웃에 하나): 크리스마스(12/24~25)에 눈 내리기
// - 눈: 누르기를 막지 않음, '움직임 줄이기' 설정이면 안 내림, 인쇄에는 안 나옴
// - 왼쪽 위 산타 모자 뀰(SnowToggleKkyul)을 눌러 끌 수 있음 (이 브라우저에만), 게임 화면(귤 피하기)에서는 안 내림 (공과 헷갈리지 않게)
import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { useSeason } from "./useSeason";
import { isSnowOff, SNOW_CHANGE_EVENT, NO_SNOW_PATHS } from "@/lib/season/season";

export default function SeasonLayer() {
  const season = useSeason();
  const pathname = usePathname();
  const [reduced, setReduced] = useState(true);
  const [off, setOff] = useState(true);

  useEffect(() => {
    if (!season) return undefined;
    document.documentElement.dataset.season = season;
    setReduced(Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
    const sync = () => setOff(isSnowOff());
    sync();
    window.addEventListener(SNOW_CHANGE_EVENT, sync);
    window.addEventListener("storage", sync); // 다른 탭에서 바꿔도
    return () => {
      delete document.documentElement.dataset.season;
      window.removeEventListener(SNOW_CHANGE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [season]);

  if (season !== "christmas" || reduced || off) return null;
  if (NO_SNOW_PATHS.some((p) => pathname?.startsWith(p))) return null;
  return <Snow />;
}

/** 눈송이 (CSS 애니메이션만, 화면 위를 덮지만 누르기는 통과) */
function Snow() {
  const flakes = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: Math.random() * 100,
        size: 4 + Math.random() * 6,
        duration: 9 + Math.random() * 10,
        delay: -Math.random() * 18, // 처음부터 화면 곳곳에 있게
        sway: 10 + Math.random() * 30,
        opacity: 0.5 + Math.random() * 0.4,
        key: i,
      })),
    []
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-[45] overflow-hidden print:hidden" aria-hidden="true">
      {flakes.map((f) => (
        <span
          key={f.key}
          className="season-flake"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s, ${f.duration / 3}s`,
            animationDelay: `${f.delay}s, ${f.delay}s`,
            "--sway": `${f.sway}px`,
          }}
        />
      ))}
    </div>
  );
}
