"use client";
// 2027 붉은 양의 해: 붉은 양 옷을 입은 뀰 (빨간 털 모자·처진 귀·흰 리본, 눈은 > <)
// 귤 그림(kkyul-hello.json)의 첫 장면에 맞춰 꾸밈을 얹으므로 귤은 움직이지 않는다 (움직이면 꾸밈과 어긋남)
// 대신 전체가 살짝 숨 쉬듯 흔들린다
import { useEffect, useId, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

const Lottie = dynamic(() => import("react-lottie-player"), { ssr: false });

const WOOL = "#e23b3b"; // 붉은 양 털
const LINE = "#4a2219"; // 테두리 (진한 갈색)
// 털 모자 테두리의 뭉게뭉게 (x, y, 반지름)
const PUFFS = [
  [56, 136, 15],
  [50, 112, 16],
  [56, 88, 17],
  [72, 66, 18],
  [98, 56, 19],
  [124, 62, 18],
  [144, 84, 17],
  [150, 110, 16],
  [144, 136, 15],
];

export default function KkyulSheep({ size = 190 }) {
  const [json, setJson] = useState(null);
  const maskId = `kkyul-sheep-face-${useId().replace(/:/g, "")}`;
  useEffect(() => {
    let alive = true;
    fetch("/kkyul-hello.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setJson(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  // 로티(500×500) 중 귤이 보이는 곳은 가운데 지름 300 → 틀 크기의 5/3로 그려 가운데만
  const inner = Math.round((size * 5) / 3);
  return (
    <motion.div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      aria-hidden="true"
      animate={{ rotate: [-3, 3, -3], y: [0, -3, 0] }}
      transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
    >
      <div className="absolute inset-0 overflow-hidden">
        {json ? (
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: inner, height: inner }}>
            <Lottie play={false} animationData={json} style={{ width: inner, height: inner }} />
          </div>
        ) : (
          <div className="absolute left-[24%] top-[33%] h-[50%] w-[54%] rounded-full bg-orange-400" />
        )}
      </div>
      {/* 꾸밈 (틀 200×200 기준 좌표): 빨간 털 모자(얼굴만 열림)·처진 귀·흰 리본·> < 눈 */}
      <svg viewBox="0 0 200 200" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <mask id={maskId}>
            <rect x="-50" y="-50" width="300" height="300" fill="white" />
            <ellipse cx="100" cy="114" rx="40" ry="33" fill="black" />
          </mask>
        </defs>
        {/* 처진 귀 */}
        <g stroke={LINE} strokeWidth="3.5" strokeLinejoin="round" fill={WOOL}>
          <ellipse cx="38" cy="98" rx="22" ry="12" transform="rotate(28 38 98)" />
          <ellipse cx="162" cy="98" rx="22" ry="12" transform="rotate(-28 162 98)" />
        </g>
        <g fill="#f9c6c9">
          <ellipse cx="36" cy="100" rx="13" ry="6" transform="rotate(28 36 100)" />
          <ellipse cx="164" cy="100" rx="13" ry="6" transform="rotate(-28 164 100)" />
        </g>
        {/* 빨간 털 모자: 뭉게뭉게 테두리 + 안을 채움, 얼굴 부분은 뚫림 */}
        <g mask={`url(#${maskId})`}>
          <g fill={WOOL} stroke={LINE} strokeWidth="3.5">
            {PUFFS.map(([x, y, r]) => (
              <circle key={`o${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <g fill={WOOL}>
            {PUFFS.map(([x, y, r]) => (
              <circle key={`i${x}-${y}`} cx={x + (100 - x) * 0.06} cy={y + 2.5} r={r - 3} />
            ))}
            <ellipse cx="100" cy="100" rx="46" ry="42" />
          </g>
        </g>
        {/* 얼굴 테두리 */}
        <ellipse cx="100" cy="114" rx="40" ry="33" fill="none" stroke={LINE} strokeWidth="3" />
        {/* 흰 리본 */}
        <g transform="translate(134 58) rotate(-18)" stroke={LINE} strokeWidth="3" strokeLinejoin="round" fill="#ffffff">
          <path d="M-3 4 L-10 18 L-4 16 L-1 21 L2 6 Z" />
          <path d="M3 4 L10 18 L4 16 L1 21 L-2 6 Z" />
          <path d="M0 0 C -8 -15, -26 -13, -23 0 C -26 13, -8 15, 0 0 Z" />
          <path d="M0 0 C 8 -15, 26 -13, 23 0 C 26 13, 8 15, 0 0 Z" />
          <ellipse rx="5.5" ry="6.5" />
        </g>
        {/* 눈: > < (원래 눈은 얼굴색으로 덮음) */}
        <ellipse cx="83" cy="105.5" rx="7" ry="8" fill="#ffb142" />
        <ellipse cx="116" cy="105.5" rx="7" ry="8" fill="#ffb142" />
        <g fill="none" stroke="#3f2a1d" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="79,100 87,105.5 79,111" />
          <polyline points="120,100 112,105.5 120,111" />
        </g>
      </svg>
    </motion.div>
  );
}
