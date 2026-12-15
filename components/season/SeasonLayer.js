"use client";
// 시즌 테마 (사이트 전체, 루트 레이아웃에 하나): 크리스마스(12/24~25)에 눈 내리기
// - <html data-season="christmas"> (학생 카드 등 다른 곳에서 쓸 수 있게)
// - 눈: 누르기를 막지 않음, '움직임 줄이기' 설정이면 안 내림, 인쇄에는 안 나옴
import { useEffect, useMemo, useState } from "react";
import { useSeason } from "./useSeason";

export default function SeasonLayer() {
  const season = useSeason();
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    if (!season) return undefined;
    document.documentElement.dataset.season = season;
    setReduced(Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
    return () => {
      delete document.documentElement.dataset.season;
    };
  }, [season]);

  if (season !== "christmas" || reduced) return null;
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
