"use client";
// 비회원 도구 왼쪽 위 뀰 로고: 로그인 화면과 같은 귤 애니메이션(kkyul-hello.json)을 작게. 누르면 첫 화면으로
// 처음 한 번(3초)만 움직이고 멈춘다. 마우스를 올리고 있는 동안 계속 움직이고, 떼면 그 회차까지 마치고 멈춘다
// 애니메이션을 불러오기 전·움직임 줄이기 설정에서는 앱 아이콘 그대로
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import SantaHat from "@/components/season/SantaHat";
import { useSeason } from "@/components/season/useSeason";
import { isSantaHatDay } from "@/lib/season/season";

const Lottie = dynamic(() => import("react-lottie-player"), { ssr: false });

// href·label: 누르면 갈 곳 (기본은 첫 화면, 스도쿠는 스도쿠 첫 화면)
// badge: 귤 오른쪽 아래에 겹쳐 붙이는 작은 그림, children: 귤 오른쪽에 붙는 글자 (스도쿠 로고처럼)
export default function KkyulLogo({ size = 77, href = "/", label = "뀰 첫 화면", title = "뀰 — 학급 화폐·퀘스트·자리 바꾸기", badge = null, children = null }) {
  const [json, setJson] = useState(null);
  const [playing, setPlaying] = useState(true);
  const hover = useRef(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let alive = true;
    fetch("/kkyul-hello.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setJson(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // 로티 그림(500×500)에서 귤이 보이는 곳은 가운데 지름 300 → 로고 크기의 5/3로 그려 가운데만 보이게 (로그인 화면의 둥근 틀과 같은 비율)
  const inner = Math.round((size * 5) / 3);
  // 산타 모자를 쓰는 날(12/24)에는 모자가 귤에서 떨어져 보이지 않게 귤을 움직이지 않고, 마우스를 올리면 모자와 함께 커지기만
  const season = useSeason();
  const [hatDay, setHatDay] = useState(false);
  useEffect(() => setHatDay(isSantaHatDay()), [season]);
  const xmas = season === "christmas" && hatDay;
  return (
    <a
      href={href}
      title={title}
      aria-label={label}
      className={`relative inline-flex shrink-0 items-center gap-2 transition ${xmas ? "hover:scale-110" : "hover:scale-105"}`}
      onMouseEnter={() => {
        hover.current = true;
        setPlaying(true);
      }}
      onMouseLeave={() => {
        hover.current = false;
      }}
    >
      <span className="relative block shrink-0" style={{ width: size, height: size }}>
        <span className="absolute inset-0 block overflow-hidden">
          {json ? (
            <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2" style={{ width: inner, height: inner }}>
              <Lottie loop play={playing && !xmas} onLoopComplete={() => !hover.current && setPlaying(false)} animationData={json} style={{ width: inner, height: inner }} />
            </span>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/icons/icon-128x128.png" alt="" width={size} height={size} className="h-full w-full rounded-2xl object-cover" />
          )}
        </span>
        {/* 크리스마스이브(12/24)에만 산타 모자 */}
        <SantaHat size={size} />
        {badge}
      </span>
      {children}
    </a>
  );
}
