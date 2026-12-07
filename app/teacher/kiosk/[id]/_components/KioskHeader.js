"use client";
// 키오스크 화면 상단 바: [‹ 이전]  제목 (새로고침)  [처음으로]
import { useState } from "react";
import Link from "next/link";
import { ArrowPathIcon } from "@heroicons/react/24/outline";

export const kioskHome = (classId) => `/teacher/kiosk/${classId}`;

export function RefreshButton({ onClick }) {
  const [rotation, setRotation] = useState(0);
  return (
    <button
      type="button"
      aria-label="새로고침"
      onClick={() => {
        setRotation((r) => r + 360);
        onClick();
      }}
      style={{ transform: `rotate(${rotation}deg)`, transition: "transform 0.5s ease-in-out" }}
      className="flex h-[40px] w-[40px] items-center justify-center rounded-full bg-orange-100 text-orange-500 hover:bg-orange-200 hover:text-orange-600"
    >
      <ArrowPathIcon className="h-[26px] w-[26px] stroke-2" aria-hidden="true" />
    </button>
  );
}

/**
 * @param {{ classId: string, title: string, onBack?: () => void, showHome?: boolean, onRefresh?: () => void }} props
 * onBack이 없으면 키오스크 첫 화면으로 간다.
 */
export default function KioskHeader({ classId, title, onBack, showHome = true, onRefresh }) {
  const link = "flex items-center text-[2rem] transition-all hover:scale-110";
  const back = (
    <>
      <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" aria-hidden="true">
        <path d="M15.293 3.293 6.586 12l8.707 8.707 1.414-1.414L9.414 12l7.293-7.293-1.414-1.414z" />
      </svg>
      이전
    </>
  );

  return (
    <div className="grid h-[64px] grid-cols-[1fr_auto_1fr] items-center">
      <div className="justify-self-start">
        {onBack ? (
          <button type="button" onClick={onBack} className={link}>{back}</button>
        ) : (
          <Link prefetch={false} href={kioskHome(classId)} className={link}>{back}</Link>
        )}
      </div>
      <div className="flex items-center gap-3">
        <h1 className="text-[2rem]">{title}</h1>
        {onRefresh && <RefreshButton onClick={onRefresh} />}
      </div>
      <div className="justify-self-end">
        {showHome && (
          <Link prefetch={false} href={kioskHome(classId)} className={link}>처음으로</Link>
        )}
      </div>
    </div>
  );
}
