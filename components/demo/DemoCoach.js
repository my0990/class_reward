"use client";
// 체험 처음 안내 애니메이션: 글자 대신 손가락(커서)이 직접 보여 준다
// ① 첫 학생 카드로 가서 톡 누르고(카드에 테두리) → ② 보내기 버튼으로 가서 톡 → 사라짐. 두 번 보여 주고 끝
// - 화면에 절반 이상 보일 때 시작, 사용자가 누르거나 키를 누르면 바로 멈춤
// - 움직임 줄이기 설정이면 보여 주지 않음
import { useEffect, useRef, useState } from "react";
import { CursorArrowRaysIcon } from "@heroicons/react/24/solid";

const ROUNDS = 2;

export default function DemoCoach({ rootRef, cardSelector, buttonRef }) {
  const [hand, setHand] = useState(null); // { x, y, tap, show }
  const [ring, setRing] = useState(null); // 카드 테두리 { x, y, w, h }
  const stopRef = useRef(() => {});

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timers = [];
    let stopped = false;
    const later = (ms, fn) => timers.push(setTimeout(() => !stopped && fn(), ms));
    const stop = () => {
      stopped = true;
      timers.forEach(clearTimeout);
      setHand(null);
      setRing(null);
    };
    stopRef.current = stop;

    // root 기준 위치 (offset으로 재서 첫 화면 휴대폰처럼 zoom으로 줄인 창 안에서도 맞게)
    const spot = (el) => {
      let x = 0;
      let y = 0;
      let n = el;
      while (n && n !== root) {
        x += n.offsetLeft;
        y += n.offsetTop;
        n = n.offsetParent;
        if (n && n !== root && !root.contains(n)) break;
      }
      return { x, y, w: el.offsetWidth, h: el.offsetHeight };
    };

    const play = (round) => {
      const card = root.querySelector(cardSelector);
      const btn = buttonRef.current;
      if (!card || !btn) return;
      const c = spot(card);
      const b = spot(btn);
      // 시작: 카드 오른쪽 아래 바깥에서 등장
      setRing(null);
      setHand({ x: Math.min(root.offsetWidth - 40, c.x + c.w + 60), y: c.y + c.h + 40, tap: false, show: true });
      later(150, () => setHand((h) => h && { ...h, x: c.x + c.w * 0.55, y: c.y + c.h * 0.55 })); // 카드로
      later(900, () => setHand((h) => h && { ...h, tap: true })); // 톡
      later(1050, () => {
        setHand((h) => h && { ...h, tap: false });
        setRing(c); // 고른 것처럼 테두리
      });
      later(1500, () => setHand((h) => h && { ...h, x: b.x + b.w * 0.6, y: b.y + b.h * 0.6 })); // 보내기 버튼으로
      later(2300, () => setHand((h) => h && { ...h, tap: true }));
      later(2450, () => setHand((h) => h && { ...h, tap: false }));
      later(3000, () => {
        setHand((h) => h && { ...h, show: false });
        setRing(null);
      });
      if (round + 1 < ROUNDS) later(3700, () => play(round + 1));
      else later(3400, stop);
    };

    // 절반 이상 보일 때 한 번 시작
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.intersectionRatio >= 0.5)) {
          io.disconnect();
          later(500, () => play(0));
        }
      },
      { threshold: [0.5] }
    );
    io.observe(root);

    // 사용자가 직접 만지면 바로 멈춤
    const onUser = () => stop();
    root.addEventListener("pointerdown", onUser, true);
    window.addEventListener("keydown", onUser);
    return () => {
      stop();
      io.disconnect();
      root.removeEventListener("pointerdown", onUser, true);
      window.removeEventListener("keydown", onUser);
    };
  }, [rootRef, cardSelector, buttonRef]);

  return (
    <>
      {ring && (
        <span
          aria-hidden
          className="pointer-events-none absolute z-20 rounded-xl ring-4 ring-orange-500 transition-all duration-200"
          style={{ left: ring.x, top: ring.y, width: ring.w, height: ring.h }}
        />
      )}
      {hand && (
        <span
          aria-hidden
          className="pointer-events-none absolute z-30"
          style={{
            left: 0,
            top: 0,
            transform: `translate(${hand.x}px, ${hand.y}px)`,
            transition: "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.3s",
            opacity: hand.show ? 1 : 0,
          }}
        >
          {/* 누를 때 퍼지는 물결 */}
          {hand.tap && <span className="absolute -left-4 -top-4 h-8 w-8 animate-ping rounded-full bg-orange-400/60" />}
          <CursorArrowRaysIcon
            className="h-10 w-10 -translate-x-1 -translate-y-1 text-gray-800 drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)] transition-transform duration-150"
            style={{ transform: hand.tap ? "scale(0.82)" : "scale(1)" }}
          />
        </span>
      )}
    </>
  );
}
