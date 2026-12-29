"use client";

import styles from "./userinfo.module.css";
import { signOut } from "@/lib/auth/signOut";
import { useRef, useEffect, useLayoutEffect, useState } from "react";
import Link from "next/link";
import { ArrowPathIcon, Cog6ToothIcon } from "@heroicons/react/24/outline";
import AdminModeItem from "./AdminModeItem";
export default function UserInfo({
  open,
  onClose,
  profileiconRef,
  userId,
  displayName,
  currencyEmoji,
  currencyName,
  settingHref,
  money,
  role,
  canAdmin = false,
  adminActive = false,
  onReset = null,
}) {
  const dropDownRef = useRef(null);
  // 말풍선 위치: 프로필 사진 바로 아래, 꼬리가 사진 가운데를 가리키게 (화면 밖으로 나가지 않게)
  const BUBBLE_W = 320;
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    if (!open) return undefined;
    const place = () => {
      const r = profileiconRef?.current?.getBoundingClientRect();
      if (!r) return;
      const center = r.left + r.width / 2;
      const left = Math.max(8, Math.min(window.innerWidth - BUBBLE_W - 8, center - BUBBLE_W + 40));
      setPos({ top: r.bottom + 14, left, arrow: Math.max(20, Math.min(BUBBLE_W - 20, center - left)) });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, profileiconRef]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e) => {
      const dropdownEl = dropDownRef.current;
      const profileEl = profileiconRef?.current;
      const target = e.target;

      if (!dropdownEl) return;

      const insideDropdown = dropdownEl.contains(target);
      const insideProfile = profileEl ? profileEl.contains(target) : false;

      if (!insideDropdown && !insideProfile) onClose();
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, [open, onClose, profileiconRef]);

  if (!open) return null;

  return (
    <div className="max-[600px]:hidden" ref={dropDownRef}>
      <div
        className={`${styles.speechBubble} ${pos ? "" : "invisible"}`}
        style={pos ? { top: pos.top, left: pos.left, width: BUBBLE_W } : undefined}
        role="dialog"
        aria-label="내 정보"
      >
        {/* 말풍선 꼬리 */}
        <span className={styles.tail} style={{ left: pos?.arrow ?? BUBBLE_W - 40 }} aria-hidden="true" />
        <div className="flex items-center justify-between text-[1rem]">
          <div className="py-[0.75rem] px-[8px]">
            <span className="font-bold">{role === "teacher" ? "선생님" : `${displayName || userId}님`}</span>, 환영합니다
          </div>

          <button
            type="button"
            className="rounded-[20px] z-50 border-2 py-[4px] px-[8px] text-gray-500 border-gray-300 flex"
            onClick={() => signOut({ callbackUrl: `${window.location.origin}/` })}
            aria-label="로그아웃"
          >
            로그아웃
          </button>
        </div>

        <ul>
          <li className="mb-[4px] px-[8px] pb-[0.75rem] border-b-2">
            <div className="flex items-center">
              <div className="mr-3">{currencyEmoji}</div>
              <div>{money} {currencyName}</div>
            </div>
          </li>

          <li>
            <Link prefetch={false}
              href={settingHref}
              className="block rounded-lg px-[8px] py-[0.75rem] hover:bg-gray-50"
              onClick={onClose}
            >
              <div className="flex items-center">
                <Cog6ToothIcon className="w-5 h-5 mr-2" />
                <div>설정</div>
              </div>
            </Link>
          </li>

          {/* 학급 초기화 (교사만) */}
          {onReset && (
            <li className="border-t">
              <button type="button" onClick={onReset} className="block w-full rounded-lg px-[8px] py-[0.75rem] text-left text-red-500 hover:bg-red-50">
                <div className="flex items-center">
                  <ArrowPathIcon className="w-5 h-5 mr-2" />
                  <div>초기화</div>
                </div>
              </button>
            </li>
          )}

          {/* 관리자 이메일로 로그인한 선생님만: 관리자 모드 (다시 로그인하지 않고 관리자 화면) */}
          {role === "teacher" && canAdmin && (
            <li className="border-t">
              <AdminModeItem active={adminActive} onClose={onClose} />
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}