"use client";
// 첫 화면 풀페이지 전환: 1구역(소개·로그인) ↔ 2구역(체험) 사이
// - 사이 구간에서는 평소처럼 스크롤되다가, 스크롤이 멈추면
//   · 일정 거리(THRESHOLD) 넘게 움직였으면 → 다음 화면으로 빠르게 넘어가고
//   · 덜 움직였으면 → 원래 화면으로 돌아간다 (중간에 걸쳐 멈추지 않음)
// - 푸터·체험 화면 안쪽에서 위로 올라오다 체험 화면 맨 위를 지나치면 거기서 한 번 멈춘다
// - 키보드(↓ PageDown 스페이스 / ↑ PageUp)·'#try' 링크는 바로 넘어간다
// - 1구역이 화면보다 긴 휴대폰에서는 1구역 끝까지는 평소처럼
import { useEffect, useRef } from "react";

const DURATION = 340; // ms (빠르게)
const THRESHOLD = 80; // px: 이만큼 넘게 움직이면 다음 화면으로
const IDLE_MS = 90; // 스크롤이 이만큼 멈추면 판단
const STOP_LOCK = 500; // 체험 화면 맨 위에 멈춘 직후, 관성 스크롤이 바로 넘기지 못하게 하는 시간 (늘어나지 않음)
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
    let idle = 0;
    let lockUntil = 0;
    let origin = null; // 사이 구간에 들어오기 시작한 쪽 (a 또는 b)
    let stoppedAt = null; // 마지막으로 멈춘(넘어간) 곳 — 잠깐 동안 관성이 끌고 가도 여기로 되돌린다
    let lastY = el.scrollTop;

    const points = () => {
      const b = target.offsetTop; // 2구역 맨 위
      const a = Math.max(0, b - el.clientHeight); // 1구역 끝이 화면 아래에 닿는 위치 (1구역이 화면에 다 들어오면 0)
      return { a, b };
    };
    const between = (y, { a, b } = points()) => y > a + EPS && y < b - EPS;

    const animateTo = (top) => {
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      origin = null;
      const from = el.scrollTop;
      const dist = top - from;
      if (Math.abs(dist) < 1) return;
      animating = true;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      const dur = reduce ? 0 : DURATION;
      const t0 = performance.now();
      const step = (now) => {
        const t = dur ? Math.min(1, (now - t0) / dur) : 1;
        el.scrollTo({ top: from + dist * ease(t), behavior: "instant" });
        if (t < 1) raf = requestAnimationFrame(step);
        else {
          animating = false;
          lastY = el.scrollTop;
          stoppedAt = top;
          lockUntil = performance.now() + STOP_LOCK; // 넘어간 직후 관성으로 다시 끌려가지 않게 (잠깐만)
        }
      };
      raf = requestAnimationFrame(step);
    };

    // 스크롤이 멈추면: 사이 구간에 걸쳐 있으면 거리로 판단해 넘기거나 되돌린다
    const settle = () => {
      if (animating) return;
      const p = points();
      const y = el.scrollTop;
      if (!between(y, p)) {
        origin = null;
        return;
      }
      // 체험 화면 맨 위에 막 멈춘 참이면(관성이 밀어 올린 것) 맨 위로 되돌린다
      if (performance.now() < lockUntil && stoppedAt !== null) return animateTo(stoppedAt);
      const from = origin ?? (y - p.a < p.b - y ? p.a : p.b);
      const moved = Math.abs(y - from);
      const other = from === p.a ? p.b : p.a;
      animateTo(moved > THRESHOLD ? other : from);
    };

    const onScroll = () => {
      if (animating) return;
      const p = points();
      const y = el.scrollTop;
      const prev = lastY;
      lastY = y;
      // 아래(체험 안쪽·푸터)에서 올라오다 체험 화면 맨 위를 지나치면 거기서 멈춤 (손가락 관성 포함)
      // 멈춘 직후(STOP_LOCK)에 관성이 계속 밀어 올려도 맨 위에 붙잡는다 (새로 손을 대면 풀림)
      const holding = performance.now() < lockUntil && stoppedAt === p.b && Math.abs(prev - p.b) <= EPS;
      if ((prev > p.b + EPS || holding) && y < p.b - EPS) {
        el.scrollTo({ top: p.b, behavior: "instant" });
        lastY = p.b;
        origin = null;
        clearTimeout(idle);
        stoppedAt = p.b;
        lockUntil = performance.now() + STOP_LOCK;
        return;
      }
      // 사이 구간에 처음 들어오면 어느 쪽에서 왔는지 기억
      if (between(y, p) && origin === null) origin = prev <= p.a + EPS ? p.a : prev >= p.b - EPS ? p.b : null;
      clearTimeout(idle);
      idle = setTimeout(settle, IDLE_MS);
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      if (animating) return e.preventDefault();
      const p = points();
      const y = el.scrollTop;
      const dir = Math.sign(e.deltaY);
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      // 멈춘(넘어간) 직후 잠깐: 가장자리에서 사이 구간으로 끌려 들어가는 관성 휠만 막는다
      const atA = Math.abs(y - p.a) <= EPS;
      const atB = Math.abs(y - p.b) <= EPS;
      if (performance.now() < lockUntil && ((atA && dir > 0) || (atB && dir < 0))) return e.preventDefault();
      // 한 번에 크게 굴려 체험 화면 맨 위를 위로 지나치려 하면 맨 위에서 멈춘다
      if (dir < 0 && y > p.b + EPS && y + delta < p.b) {
        e.preventDefault();
        el.scrollTo({ top: p.b, behavior: "instant" });
        lastY = p.b;
        stoppedAt = p.b;
        lockUntil = performance.now() + STOP_LOCK;
      }
    };

    const onTouchStart = () => {
      lockUntil = 0; // 새로 손을 대면 바로 판단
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
    el.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("touchstart", onTouchStart);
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
