"use client";
// 첫 화면 풀페이지 전환: 1구역(소개·로그인) ↔ 2구역(체험) 사이
// - 휠·트랙패드: 경계에서 굴리면 화면이 손을 따라 조금 움직이고, THRESHOLD를 넘는 순간 바로 다음 화면으로 넘어간다
//   (기다렸다 판단하지 않음). 덜 굴리고 멈추면 원래 화면으로 돌아간다
// - 터치: 손을 떼는 순간 바로 판단 (THRESHOLD 넘게 끌었으면 다음 화면, 아니면 원래 화면)
// - 푸터·체험 화면 안쪽에서 올라오다 체험 화면 맨 위를 지나치면 거기서 한 번 멈춘다
// - 키보드(↓ PageDown 스페이스 / ↑ PageUp)·'#try' 링크는 바로 넘어간다
import { useEffect, useRef } from "react";

const DURATION = 340; // ms
const THRESHOLD = 60; // px: 이만큼 넘게 굴리거나 끌면 다음 화면으로
const BACK_MS = 140; // 덜 굴리고 멈췄을 때 원래 화면으로 돌아가기까지
const STOP_LOCK = 450; // 넘어가거나 멈춘 직후, 관성 휠·스크롤이 바로 다시 끌고 가지 못하게 (늘어나지 않음)
const EPS = 2;
// 처음엔 빠르게, 끝에서 부드럽게 멈춤
const ease = (t) => 1 - Math.pow(1 - t, 4);

export default function FullPageScroller({ children, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const target = el?.querySelector("#try");
    if (!el || !target) return undefined;
    let animating = false;
    let raf = 0;
    let lockUntil = 0;
    let stoppedAt = null; // 마지막으로 멈춘(넘어간) 곳
    let lastY = el.scrollTop;
    // 휠로 경계를 끄는 중: 시작한 쪽과 굴린 양
    let pull = null; // { origin, acc }
    let backTimer = 0;
    // 트랙패드 관성 알아보기: 짧은 간격으로 점점 작아지는 작은 휠 = 손을 뗀 뒤 관성
    let lastWheelT = 0;
    let lastWheelAbs = 0;
    // 터치
    let touching = false;
    let touchOrigin = null;

    const points = () => {
      const b = target.offsetTop; // 2구역 맨 위
      const a = Math.max(0, b - el.clientHeight); // 1구역 끝이 화면 아래에 닿는 위치 (1구역이 화면에 다 들어오면 0)
      return { a, b };
    };
    const between = (y, { a, b } = points()) => y > a + EPS && y < b - EPS;
    const jump = (y) => el.scrollTo({ top: y, behavior: "instant" });

    // lock: 도착한 뒤 잠깐 관성 휠을 막을지 (제자리로 돌아갈 때는 막지 않음 — 바로 다시 굴릴 수 있게)
    const animateTo = (top, { lock = true } = {}) => {
      cancelAnimationFrame(raf);
      clearTimeout(backTimer);
      pull = null;
      touchOrigin = null;
      const from = el.scrollTop;
      const dist = top - from;
      stoppedAt = top;
      if (Math.abs(dist) < 1) {
        if (lock) lockUntil = performance.now() + STOP_LOCK;
        return;
      }
      animating = true;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const dur = reduce ? 0 : DURATION;
      const t0 = performance.now();
      const step = (now) => {
        const t = dur ? Math.min(1, (now - t0) / dur) : 1;
        jump(from + dist * ease(t));
        if (t < 1) raf = requestAnimationFrame(step);
        else {
          animating = false;
          lastY = el.scrollTop;
          lockUntil = lock ? performance.now() + STOP_LOCK : 0;
        }
      };
      raf = requestAnimationFrame(step);
    };

    const stopAtB = (b) => {
      jump(b);
      lastY = b;
      stoppedAt = b;
      pull = null;
      lockUntil = performance.now() + STOP_LOCK;
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      if (animating) return e.preventDefault();
      const p = points();
      const y = el.scrollTop;
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      const atA = Math.abs(y - p.a) <= EPS;
      const atB = Math.abs(y - p.b) <= EPS;
      const intoZone = (atA && dir > 0) || (atB && dir < 0);
      const now = performance.now();
      const abs = Math.abs(delta);
      const inertia = now - lastWheelT < 80 && abs <= lastWheelAbs && abs < 40;
      lastWheelT = now;
      lastWheelAbs = abs;

      // 넘어가거나 멈춘 직후: 그 자리에서 관성 휠은 무시 (잠깐 + 관성이 이어지는 동안만. 새로 굴리면 바로 동작)
      const atStop = stoppedAt !== null && Math.abs(y - stoppedAt) <= EPS;
      if (!pull && atStop && (now < lockUntil || inertia)) {
        if (inertia) lockUntil = Math.max(lockUntil, now + 100);
        return e.preventDefault();
      }

      // 경계를 끄는 중이거나, 경계에서 사이 구간 쪽으로 굴리기 시작
      if (pull || intoZone) {
        e.preventDefault();
        if (!pull) pull = { origin: atA ? p.a : p.b, acc: 0 };
        const toward = pull.origin === p.a ? 1 : -1; // 다음 화면 쪽 방향
        pull.acc = Math.max(0, pull.acc + delta * toward); // 되돌려 굴리면 줄어듦 (0 아래로는 안 감)
        if (pull.acc > THRESHOLD) return animateTo(pull.origin === p.a ? p.b : p.a); // 바로 넘김
        jump(pull.origin + pull.acc * toward * 0.6); // 손을 따라 살짝 움직임
        clearTimeout(backTimer);
        const origin = pull.origin;
        backTimer = setTimeout(() => (pull?.acc > 0 ? animateTo(origin, { lock: false }) : (pull = null)), BACK_MS); // 덜 굴리고 멈추면 제자리로
        return;
      }

      // 한 번에 크게 굴려 체험 화면 맨 위를 위로 지나치려 하면 맨 위에서 멈춘다
      if (dir < 0 && y > p.b + EPS && y + delta < p.b) {
        e.preventDefault();
        stopAtB(p.b);
      }
    };

    const decideTouch = () => {
      const p = points();
      const y = el.scrollTop;
      if (!between(y, p)) return;
      if (performance.now() < lockUntil && stoppedAt !== null) return animateTo(stoppedAt);
      const origin = touchOrigin ?? (y - p.a < p.b - y ? p.a : p.b);
      if (Math.abs(y - origin) > THRESHOLD) animateTo(origin === p.a ? p.b : p.a);
      else animateTo(origin, { lock: false });
    };

    const onScroll = () => {
      if (animating || pull) return;
      const p = points();
      const y = el.scrollTop;
      const prev = lastY;
      lastY = y;
      // 아래(체험 안쪽·푸터)에서 올라오다 체험 화면 맨 위를 지나치면 거기서 멈춤
      // 멈춘 직후 손가락 관성이 계속 밀어 올려도 맨 위에 붙잡는다 (새로 손을 대면 풀림)
      const holding = performance.now() < lockUntil && stoppedAt === p.b && Math.abs(prev - p.b) <= EPS;
      if ((prev > p.b + EPS || holding) && y < p.b - EPS) return stopAtB(p.b);
      if (!between(y, p)) {
        touchOrigin = null;
        return;
      }
      if (touchOrigin === null) touchOrigin = prev <= p.a + EPS ? p.a : prev >= p.b - EPS ? p.b : null;
      // 손을 뗀 뒤(관성) 사이 구간에 있으면 바로 판단
      if (!touching) decideTouch();
    };

    const onTouchStart = () => {
      touching = true;
      lockUntil = 0; // 새로 손을 대면 바로 판단
      cancelAnimationFrame(raf);
      animating = false;
    };
    const onTouchEnd = () => {
      touching = false;
      decideTouch(); // 손을 떼는 순간 바로
    };

    const onKey = (e) => {
      const t = e.target;
      if (t?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName)) return;
      if (document.querySelector("dialog[open], [role='dialog']")) return;
      const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && t?.tagName !== "BUTTON");
      const up = ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey);
      if (!down && !up) return;
      const p = points();
      const y = el.scrollTop;
      if (down && y >= p.a - EPS && y < p.b - EPS) {
        e.preventDefault();
        animateTo(p.b);
      } else if (up && y <= p.b + EPS && y > p.a + EPS) {
        e.preventDefault();
        animateTo(p.a);
      }
    };

    const onClick = (e) => {
      const a = e.target.closest?.('a[href="#try"]');
      if (!a) return;
      e.preventDefault();
      animateTo(points().b);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    el.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(backTimer);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <main ref={ref} className={`h-dvh overflow-y-auto ${className}`}>
      {children}
    </main>
  );
}
