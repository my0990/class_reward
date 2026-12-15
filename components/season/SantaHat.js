"use client";
// 크리스마스이브(12/24)에만 귤 로고 위에 얹는 산타 모자
// 부모(로고 틀)는 position: relative 여야 한다. size: 로고 틀 크기(px) — 모자 크기·위치를 그 비율로
import { useEffect, useState } from "react";
import { useSeason } from "./useSeason";
import { isSantaHatDay } from "@/lib/season/season";

export function SantaHatSvg({ className = "", style }) {
  return (
    <svg viewBox="0 0 100 84" className={className} style={style} aria-hidden="true">
      {/* 모자 몸통 */}
      <path d="M14 62 C 18 30, 44 6, 74 10 C 86 12, 93 20, 92 30 C 84 26, 74 30, 72 40 C 70 48, 76 56, 80 62 Z" fill="#dc2626" />
      <path d="M30 60 C 34 36, 50 20, 70 18" fill="none" stroke="#b91c1c" strokeWidth="4" strokeLinecap="round" opacity="0.5" />
      {/* 흰 털 테두리 (밝은 바탕에서도 보이게 회색 테두리) */}
      <rect x="6" y="56" width="82" height="20" rx="10" fill="#fff" stroke="#94a3b8" strokeWidth="3.5" />
      {/* 방울 */}
      <circle cx="91" cy="30" r="9" fill="#fff" stroke="#94a3b8" strokeWidth="3.5" />
    </svg>
  );
}

/** 크리스마스에만 보이는 모자. 로고 틀(정사각형, 귤 로티를 5/3 크기로 가운데만 보이게 한 틀) 안 귤 머리 왼쪽에 비스듬히 — 잎은 가리지 않음 */
export default function SantaHat({ size, style }) {
  const season = useSeason(); // 미리 보기 주소(?season=)를 먼저 읽게
  const [eve, setEve] = useState(false);
  useEffect(() => setEve(isSantaHatDay()), [season]);
  if (season !== "christmas" || !eve) return null;
  return (
    <SantaHatSvg
      className="pointer-events-none absolute z-10 drop-shadow-sm"
      style={{ width: size * 0.46, left: size * 0.22, top: size * 0.09, transform: "rotate(-10deg)", ...style }}
    />
  );
}
