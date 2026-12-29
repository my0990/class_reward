"use client";
// 동그란 새로고침 아이콘 버튼: 누르면 한 바퀴 돈다 (키오스크 상단 바의 새로고침과 같은 모양)
import { useState } from "react";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

export default function RefreshButton({ onClick, title = "새로고침", className = "" }) {
  const [rotation, setRotation] = useState(0);
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      onClick={() => {
        setRotation((r) => r + 360);
        onClick?.();
      }}
      style={{ transform: `rotate(${rotation}deg)`, transition: "transform 0.6s ease-in-out" }}
      className={`flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white text-orange-500 shadow-sm ring-1 ring-orange-300 hover:bg-orange-50 hover:text-orange-600 ${className}`}
    >
      <ArrowPathIcon className="h-[22px] w-[22px] stroke-2" aria-hidden="true" />
    </button>
  );
}
