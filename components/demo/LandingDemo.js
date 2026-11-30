"use client";
// 첫 화면 아래 체험: 화면 가까이 오면 그때 체험 대시보드를 불러온다 (첫 화면이 느려지지 않게)
// 큰 화면은 학생 6명, 휴대폰은 4명 (한 화면에 들어오게). 빈 곳 끌어 여러 명 고르기도 됨 (터치는 길게 누른 뒤 끌기)
import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { DEMO_CLASS } from "./demoData";

const DemoBoard = dynamic(() => import("./DemoBoard"), { ssr: false, loading: () => <BoardSkeleton /> });

export default function LandingDemo() {
  const ref = useRef(null);
  const [show, setShow] = useState(false);
  const [count, setCount] = useState(6);
  const os = useOs(); // 창 틀 모양: 윈도우면 윈도우 창, 그 밖(맥 등)은 맥 창
  // 완료 알림: 화면 맨 위가 아니라 이 작은 창의 가운데 위에
  const [toastMsg, setToastMsg] = useState(null);
  const toastTimer = useRef(null);
  const notify = useCallback((msg) => {
    clearTimeout(toastTimer.current);
    setToastMsg({ msg, key: Date.now() });
    toastTimer.current = setTimeout(() => setToastMsg(null), 1800);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setCount(4);
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return setShow(true);
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    // 실제 화면처럼 보이는 창 틀
    // 휴대폰: 창 전체를 작게 (한 화면에 들어오게), 세로가 짧은 휴대폰은 더 작게
    <div ref={ref} className="relative overflow-hidden rounded-[28px] max-sm:rounded-[20px] max-sm:[zoom:0.78] max-sm:[@media(max-height:700px)]:[zoom:0.66] bg-white shadow-[0_20px_40px_rgba(234,88,12,0.15)] ring-1 ring-orange-100">
      {os === "windows" ? (
        // 윈도우 창: 왼쪽에 제목, 오른쪽에 최소화·최대화·닫기
        <div className="flex items-center border-b-2 pl-5">
          <span className="flex-1 py-3 text-base font-semibold text-gray-600">{DEMO_CLASS.className}</span>
          <span className="flex self-stretch text-gray-500" aria-hidden>
            <span className="flex w-12 items-center justify-center">
              <svg width="11" height="11" viewBox="0 0 11 11"><path d="M0 5.5h11" stroke="currentColor" /></svg>
            </span>
            <span className="flex w-12 items-center justify-center">
              <svg width="11" height="11" viewBox="0 0 11 11"><rect x="0.5" y="0.5" width="10" height="10" fill="none" stroke="currentColor" /></svg>
            </span>
            <span className="flex w-12 items-center justify-center rounded-tr-[28px]">
              <svg width="11" height="11" viewBox="0 0 11 11"><path d="M0.5 0.5l10 10M10.5 0.5l-10 10" stroke="currentColor" /></svg>
            </span>
          </span>
        </div>
      ) : (
        // 맥 창: 왼쪽에 빨강·노랑·초록 단추
        <div className="flex items-center gap-2 border-b-2 px-5 py-3">
          <span className={`h-3 w-3 rounded-full ${os ? "bg-red-300" : "bg-gray-200"}`} />
          <span className={`h-3 w-3 rounded-full ${os ? "bg-yellow-300" : "bg-gray-200"}`} />
          <span className={`h-3 w-3 rounded-full ${os ? "bg-green-300" : "bg-gray-200"}`} />
          <span className="ml-2 text-base font-semibold text-gray-600">{DEMO_CLASS.className}</span>
        </div>
      )}
      <div className="px-4 pb-5 sm:px-6">
        {show ? <DemoBoard count={count} hint={false} selectionKey="landing-demo" notify={notify} /> : <BoardSkeleton />}
      </div>
      {toastMsg && (
        <div
          key={toastMsg.key}
          role="status"
          className="landing-toast pointer-events-none absolute left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-[1.05rem] font-semibold text-gray-800 shadow-lg ring-1 ring-black/5"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-xs text-white" aria-hidden>
            ✓
          </span>
          {toastMsg.msg}
        </div>
      )}
      <style>{`@keyframes landing-toast-in { from { opacity: 0; transform: translate(-50%, -8px) scale(0.95); } to { opacity: 1; transform: translate(-50%, 0) scale(1); } } .landing-toast { animation: landing-toast-in 0.2s ease-out; }`}</style>
    </div>
  );
}

/** 접속한 컴퓨터: "windows" / "mac" (모르면 처음엔 null → 맥 모양을 흐리게) */
function useOs() {
  const [os, setOs] = useState(null);
  useEffect(() => {
    try {
      const p = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || "").toLowerCase();
      setOs(p.includes("win") ? "windows" : "mac");
    } catch {
      setOs("mac");
    }
  }, []);
  return os;
}

function BoardSkeleton() {
  return <div className="h-[420px] animate-pulse rounded-2xl bg-orange-50/60" aria-hidden />;
}
