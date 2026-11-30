"use client";
// 첫 화면 아래 체험: 화면 가까이 오면 그때 체험 대시보드를 불러온다 (첫 화면이 느려지지 않게)
// 큰 화면은 학생 6명, 휴대폰은 4명 (한 화면에 들어오게). 끌어 고르기는 끔 (휴대폰 스크롤과 부딪힘)
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { DEMO_CLASS } from "./demoData";

const DemoBoard = dynamic(() => import("./DemoBoard"), { ssr: false, loading: () => <BoardSkeleton /> });

export default function LandingDemo() {
  const ref = useRef(null);
  const [show, setShow] = useState(false);
  const [count, setCount] = useState(6);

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
    <div ref={ref} className="overflow-hidden rounded-[28px] bg-white shadow-[0_20px_40px_rgba(234,88,12,0.15)] ring-1 ring-orange-100">
      <div className="flex items-center gap-2 border-b-2 px-5 py-3">
        <span className="h-3 w-3 rounded-full bg-red-300" />
        <span className="h-3 w-3 rounded-full bg-yellow-300" />
        <span className="h-3 w-3 rounded-full bg-green-300" />
        <span className="ml-2 text-base font-semibold text-gray-600">{DEMO_CLASS.className}</span>
      </div>
      <div className="px-4 pb-5 sm:px-6">
        {show ? <DemoBoard count={count} marquee={false} hint={false} selectionKey="landing-demo" /> : <BoardSkeleton />}
      </div>
    </div>
  );
}

function BoardSkeleton() {
  return <div className="h-[420px] animate-pulse rounded-2xl bg-orange-50/60" aria-hidden />;
}
