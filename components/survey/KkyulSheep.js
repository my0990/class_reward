"use client";
// 2027 붉은 양의 해: 양으로 꾸민 뀰 (털 모자·말린 뿔·붉은 리본, 눈은 > <)
// 귤 그림(kkyul-hello.json)의 첫 장면에 맞춰 꾸밈을 얹으므로 귤은 움직이지 않는다 (움직이면 꾸밈과 어긋남)
// 대신 전체가 살짝 숨 쉬듯 흔들린다
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";

const Lottie = dynamic(() => import("react-lottie-player"), { ssr: false });

export default function KkyulSheep({ size = 190 }) {
  const [json, setJson] = useState(null);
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
      {/* 꾸밈 (틀 200×200 기준 좌표) */}
      <svg viewBox="0 0 200 200" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
        {/* 눈: > < (원래 눈은 얼굴색으로 덮음) */}
        <ellipse cx="83" cy="105.5" rx="7" ry="8" fill="#ffb142" />
        <ellipse cx="116" cy="105.5" rx="7" ry="8" fill="#ffb142" />
        <g fill="none" stroke="#3f2a1d" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="79,100 87,105.5 79,111" />
          <polyline points="120,100 112,105.5 120,111" />
        </g>
        {/* 말린 뿔 */}
        <g fill="#f8b48c" stroke="#d2603a" strokeWidth="3">
          <circle cx="46" cy="94" r="13" />
          <circle cx="156" cy="94" r="13" />
        </g>
        <g fill="none" stroke="#d2603a" strokeWidth="3" strokeLinecap="round">
          <path d="M46 94 m-6 0 a6 6 0 1 1 6 6 a3 3 0 1 1 -3 -3" />
          <path d="M156 94 m6 0 a6 6 0 1 0 -6 6 a3 3 0 1 0 3 -3" />
        </g>
        {/* 머리 위 뭉게뭉게 털 */}
        <g fill="#ffffff" stroke="#e2e8f0" strokeWidth="2.5">
          <circle cx="62" cy="82" r="14" />
          <circle cx="140" cy="82" r="14" />
          <circle cx="78" cy="68" r="16" />
          <circle cx="122" cy="68" r="16" />
          <circle cx="100" cy="61" r="17" />
        </g>
        <g fill="#ffffff">
          <circle cx="88" cy="76" r="15" />
          <circle cx="112" cy="76" r="15" />
          <circle cx="100" cy="72" r="15" />
        </g>
        {/* 붉은 리본 */}
        <g transform="translate(128 56) rotate(-12)">
          <path d="M0 0 L-14 -8 L-14 8 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M0 0 L14 -8 L14 8 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1.5" strokeLinejoin="round" />
          <circle r="4.5" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
        </g>
      </svg>
    </motion.div>
  );
}
