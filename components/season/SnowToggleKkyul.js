"use client";
// 크리스마스(12/24~25)에만: 왼쪽 위 로고 옆의 산타 모자 쓴 뀰. 누르면 눈 내리기 켜기/끄기 (이 브라우저에만)
// 눈이 꺼져 있으면 흐리게. 눈이 안 내리는 화면(귤 피하기)에서는 안 보임
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useSeason } from "./useSeason";
import { SantaHatSvg } from "./SantaHat";
import { isSnowOff, setSnowOff, SNOW_CHANGE_EVENT, NO_SNOW_PATHS } from "@/lib/season/season";

const Lottie = dynamic(() => import("react-lottie-player"), { ssr: false });

export default function SnowToggleKkyul({ size = 40 }) {
  const season = useSeason();
  const pathname = usePathname();
  const [on, setOn] = useState(true);
  const [json, setJson] = useState(null);

  useEffect(() => {
    if (season !== "christmas") return undefined;
    const sync = () => setOn(!isSnowOff());
    sync();
    window.addEventListener(SNOW_CHANGE_EVENT, sync);
    let alive = true;
    fetch("/kkyul-hello.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setJson(j))
      .catch(() => {});
    return () => {
      alive = false;
      window.removeEventListener(SNOW_CHANGE_EVENT, sync);
    };
  }, [season]);

  if (season !== "christmas") return null;
  if (NO_SNOW_PATHS.some((p) => pathname?.startsWith(p))) return null;

  // 로티(500×500) 중 귤이 보이는 곳은 가운데 지름 300 → 틀 크기의 5/3로 그려 가운데만
  const inner = Math.round((size * 5) / 3);
  return (
    <button
      type="button"
      onClick={() => setSnowOff(on)}
      title={on ? "눈 내리기 끄기" : "눈 내리기 켜기"}
      aria-label={on ? "눈 내리기 끄기" : "눈 내리기 켜기"}
      aria-pressed={on}
      className={`relative shrink-0 transition hover:scale-110 ${on ? "" : "opacity-40 grayscale"}`}
      style={{ width: size, height: size }}
    >
      <span className="absolute inset-0 block overflow-hidden">
        {json ? (
          <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2" style={{ width: inner, height: inner }}>
            <Lottie play={false} animationData={json} style={{ width: inner, height: inner }} />
          </span>
        ) : (
          <span className="absolute inset-[18%] rounded-full bg-orange-400" />
        )}
      </span>
      <SantaHatSvg
        className="pointer-events-none absolute z-10 drop-shadow-sm"
        style={{ width: size * 0.46, left: size * 0.22, top: size * 0.09, transform: "rotate(-10deg)" }}
      />
      {/* 눈이 내리는 중이면 작은 눈송이 */}
      {on && <span className="absolute -right-1 -top-1 text-[0.7rem] leading-none" aria-hidden="true">❄️</span>}
    </button>
  );
}
