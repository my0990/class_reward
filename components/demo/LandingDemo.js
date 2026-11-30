"use client";
// 첫 화면 아래 체험: /demo와 똑같은 실제 크기의 대시보드 화면
// 화면 가까이 오면 그때 불러온다 (첫 화면이 느려지지 않게)
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

const DemoDashboard = dynamic(() => import("./DemoDashboard"), { ssr: false, loading: () => <Skeleton /> });

export default function LandingDemo() {
  const ref = useRef(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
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

  return <div ref={ref}>{show ? <DemoDashboard embedded /> : <Skeleton />}</div>;
}

function Skeleton() {
  return <div className="min-h-dvh animate-pulse bg-white" aria-hidden />;
}
