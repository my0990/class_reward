"use client";
// 귤 애니메이션을 둥근 틀 안에. size(px) 원 안에 귤만 보이게
// src: 로티 파일 (기본: 로그인 화면의 kkyul-hello.json)
// introEnd: 있으면 0~introEnd 프레임을 한 번 재생한 뒤 그 뒤 구간만 반복 (첫 화면 kkyul-roll.json: 굴러와 인사 → 숨쉬기)
// 애니메이션을 받기 전·움직임 줄이기 설정이면 앱 아이콘
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import SantaHat from "@/components/season/SantaHat";
import { useSeason } from "@/components/season/useSeason";

const Lottie = dynamic(() => import("react-lottie-player"), { ssr: false });

export default function KkyulHello({ size = 160, className = "", src: srcProp = "/kkyul-hello.json", introEnd = null }) {
  // 크리스마스에는 제자리에서 인사하는 귤로 (굴러오는 귤은 모자와 따로 움직여서)
  const season = useSeason();
  const src = season === "christmas" ? "/kkyul-hello.json" : srcProp;
  if (season === "christmas") introEnd = null; // eslint-disable-line no-param-reassign
  const [json, setJson] = useState(null);
  const [idle, setIdle] = useState(false); // 처음 구간을 다 봤으면 반복 구간
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    let alive = true;
    fetch(src)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setJson(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src]);
  // 로티(500×500) 중 귤이 보이는 곳은 가운데 지름 300 → 틀 크기의 5/3로 그려 가운데만 (로그인 화면과 같은 비율)
  const inner = Math.round((size * 5) / 3);
  return (
    // 바깥 틀(잘라내지 않음)에 크리스마스 산타 모자, 안쪽 둥근 틀에 귤
    <div className={`relative shrink-0 ${className}`} style={{ width: size, height: size }} aria-hidden="true">
      <SantaHat size={size} />
    <div className="relative h-full w-full overflow-hidden rounded-full">
      {json ? (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ width: inner, height: inner }}>
          {introEnd ? (
            <Lottie
              play
              // loop를 바꾸면 플레이어가 새로 만들어져 깜빡이므로 loop는 그대로 두고, 처음 구간이 한 번 끝나면 반복 구간으로 바꾼다
              loop
              segments={idle ? [introEnd, json.op] : [0, introEnd]}
              onLoopComplete={() => !idle && setIdle(true)}
              animationData={json}
              style={{ width: inner, height: inner }}
            />
          ) : (
            <Lottie loop play animationData={json} style={{ width: inner, height: inner }} />
          )}
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/icons/icon-192x192.png" alt="" width={size} height={size} className="h-full w-full object-cover" />
      )}
    </div>
    </div>
  );
}
