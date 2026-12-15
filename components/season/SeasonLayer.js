"use client";
// 시즌 테마 (사이트 전체, 루트 레이아웃에 하나)
// - <html data-season="christmas"> → globals.css의 색 포인트(헤더 줄무늬 등)
// - 눈 내리기: 누르기를 막지 않음, '움직임 줄이기' 설정이면 안 내림, 인쇄에는 안 나옴
// - 인사 띠: 위 가운데에 잠깐 (하루 한 번), × 로 닫기
import { useEffect, useMemo, useState } from "react";
import { useSeason } from "./useSeason";

const GREET_KEY = "kkyul:season-greeted";

export default function SeasonLayer() {
  const season = useSeason();
  const [reduced, setReduced] = useState(true);
  const [greet, setGreet] = useState(false);

  useEffect(() => {
    if (!season) return undefined;
    document.documentElement.dataset.season = season;
    setReduced(Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
    // 인사 띠: 같은 브라우저에서 하루 한 번, 6초 뒤 저절로 닫힘
    let shown = false;
    try {
      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date());
      if (localStorage.getItem(GREET_KEY) !== today) {
        localStorage.setItem(GREET_KEY, today);
        shown = true;
      }
    } catch {
      shown = true;
    }
    setGreet(shown);
    const t = shown ? setTimeout(() => setGreet(false), 6000) : null;
    return () => {
      delete document.documentElement.dataset.season;
      if (t) clearTimeout(t);
    };
  }, [season]);

  if (season !== "christmas") return null;
  return (
    <>
      {!reduced && <Snow />}
      {greet && (
        <div className="season-greet pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4 print:hidden">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-gradient-to-r from-red-600 to-green-700 py-2 pl-5 pr-2 text-[1rem] font-bold text-white shadow-lg sm:text-[1.1rem]">
            <span aria-hidden="true">🎄</span>
            메리 크리스마스! 즐거운 성탄절 보내요
            <button type="button" onClick={() => setGreet(false)} aria-label="닫기" className="ml-1 flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/20">
              ×
            </button>
          </div>
        </div>
      )}
    </>
  );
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
