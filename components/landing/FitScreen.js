"use client";
// 내용이 화면 높이보다 크면 전체를 비율대로 줄여 한 화면에 다 들어오게 (스크롤 없이)
// - 화면이 충분히 크면 그대로(1배), 노트북·작은 화면에서만 줄인다
// - 창 크기가 바뀌면 다시 계산
import { useLayoutEffect, useRef, useState } from "react";

const MIN = 0.55; // 이보다 작게는 줄이지 않음 (글씨가 너무 작아지지 않게)

export default function FitScreen({ children, className = "" }) {
  const ref = useRef(null);
  const [z, setZ] = useState(1);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const fit = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        // 내용이 실제로 차지하는 높이 (화면 채우기용 최소 높이를 잠깐 빼고 잰다, zoom을 건 요소 자신의 단위)
        const keep = el.style.minHeight;
        el.style.minHeight = "0px";
        const natural = el.scrollHeight;
        el.style.minHeight = keep;
        const next = Math.max(MIN, Math.min(1, window.innerHeight / natural));
        setZ((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
      });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div className="h-dvh overflow-hidden">
      <div ref={ref} className={className} style={{ zoom: z, minHeight: `calc(100dvh / ${z})` }}>
        {children}
      </div>
    </div>
  );
}
