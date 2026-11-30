"use client";
// 첫 화면 풀페이지 전환: 1구역(소개·로그인) ↔ 2구역(체험) 사이는 중간에 멈추지 않고 빠르게 넘어간다
// - 휠·트랙패드·터치·키보드(↓ PageDown 스페이스 / ↑ PageUp)·'#try' 링크
// - 2구역 안(맨 위보다 아래)에서는 평소처럼 자유롭게 스크롤
// - 1구역이 화면보다 긴 휴대폰에서는 1구역 끝까지는 평소처럼 내리고, 끝에서 한 번 더 내리면 넘어간다
import { useEffect, useRef } from "react";

const DURATION = 420; // ms (빠르게)
const LOCK_AFTER = 450; // 넘어간 뒤 트랙패드 관성 휠을 무시하는 시간
const EPS = 2;
const ease = (t) => 1 - Math.pow(1 - t, 3);

export default function FullPageScroller({ children, className = "" }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    const target = el?.querySelector("#try");
    if (!el || !target) return undefined;
    let animating = false;
    let lockUntil = 0;
    let holdUntil = 0; // 체험 화면 맨 위에 멈춘 뒤, 손가락 관성 스크롤이 더 올라가지 못하게 붙잡는 시간
    let raf = 0;

    const points = () => {
      const b = target.offsetTop; // 2구역 맨 위
      const a = Math.max(0, b - el.clientHeight); // 1구역 끝이 화면 아래에 닿는 위치 (1구역이 화면에 다 들어오면 0)
      return { a, b };
    };

    const animateTo = (top) => {
      cancelAnimationFrame(raf);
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
          lockUntil = performance.now() + LOCK_AFTER;
        }
      };
      raf = requestAnimationFrame(step);
    };

    // 방향(1: 아래, -1: 위)에 따라 넘어갈 곳. 없으면 null (평소처럼 스크롤)
    const jumpFor = (dir, y = el.scrollTop) => {
      const { a, b } = points();
      if (dir > 0) return y >= a - EPS && y < b - EPS ? b : null;
      return y <= b + EPS && y > a + EPS ? a : null;
    };
    const inZone = () => {
      const { a, b } = points();
      return el.scrollTop >= a - EPS && el.scrollTop <= b + EPS;
    };

    const onWheel = (e) => {
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      if (animating) return e.preventDefault();
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      const to = jumpFor(dir);
      if (to !== null) {
        e.preventDefault();
        const now = performance.now();
        if (now >= lockUntil) animateTo(to);
        else lockUntil = Math.max(lockUntil, now + 250); // 관성 휠이 이어지는 동안은 넘기지 않음
        return;
      }
      if (performance.now() < lockUntil && inZone()) {
        // 넘어간(멈춘) 직후 관성으로 밀려 들어가는 것 막기 — 관성 휠이 계속 오는 동안은 계속 막는다 (손을 떼고 새로 굴려야 넘어감)
        lockUntil = Math.max(lockUntil, performance.now() + 250);
        return e.preventDefault();
      }
      // 한 번에 크게 굴려 경계를 넘어 중간에 멈추지 않게: 경계에서 멈춘다 (다음 휠에서 넘어감)
      const { a, b } = points();
      const y = el.scrollTop;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      const next = y + delta;
      if (dir < 0 && y > b + EPS && next <= b + EPS) {
        holdUntil = performance.now() + 300;
        e.preventDefault();
        el.scrollTo({ top: b, behavior: "instant" });
        lockUntil = performance.now() + LOCK_AFTER;
      } else if (dir > 0 && y < a - EPS && next > a) {
        e.preventDefault();
        el.scrollTo({ top: a, behavior: "instant" });
        lockUntil = performance.now() + LOCK_AFTER;
      }
    };

    // 혹시 사이에서 멈추면(손가락 관성 스크롤 등) 마지막 방향으로 마저 넘긴다
    let lastY = el.scrollTop;
    let lastDir = 1;
    let idle = 0;
    const onScroll = () => {
      const y = el.scrollTop;
      const prev = lastY;
      if (y !== lastY) lastDir = Math.sign(y - lastY) || lastDir;
      lastY = y;
      // 아래(푸터 등)에서 올라오다 체험 화면 맨 위를 지나치면 거기서 한 번 멈춘다 (손가락 관성 스크롤 포함)
      // 멈춘 뒤에도 관성이 계속 밀어 올리면 손을 다시 댈 때까지 계속 붙잡는다
      if (!animating) {
        const { b } = points();
        const now = performance.now();
        if ((prev > b + EPS || now < holdUntil) && y < b - EPS) {
          el.scrollTo({ top: b, behavior: "instant" });
          lastY = b;
          lockUntil = now + LOCK_AFTER;
          holdUntil = now + 300;
          return;
        }
      }
      clearTimeout(idle);
      if (animating) return;
      idle = setTimeout(() => {
        const { a, b } = points();
        const cur = el.scrollTop;
        if (animating || cur <= a + EPS || cur >= b - EPS) return;
        // 막 체험 화면에 멈춘 참이면 체험 화면으로, 아니면 움직이던 방향으로 마저 넘긴다
        animateTo(performance.now() < holdUntil + 200 || lastDir > 0 ? b : a);
      }, 120);
    };

    // 네모 고르기가 손을 뗄 때 먼저 끝나므로, 막 끝났는지도 본다
    let marqueeEndAt = 0;
    const observer = new MutationObserver(() => {
      if (document.body.dataset.marquee !== "1") marqueeEndAt = performance.now();
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-marquee"] });
    const marqueeJustEnded = () => performance.now() - marqueeEndAt < 300;

    let startY = null;
    let startTop = 0;
    const onTouchStart = (e) => {
      holdUntil = 0; // 새로 손을 대면 붙잡기 끝 (이번 손짓은 새로 판단)
      startY = e.touches[0].clientY;
      startTop = el.scrollTop;
    };
    const marqueeOn = () => document.body.dataset.marquee === "1"; // 체험 화면에서 네모로 묶어 고르는 중
    const onTouchMove = (e) => {
      if (startY === null || marqueeOn()) return;
      if (animating) return e.preventDefault();
      const dy = startY - e.touches[0].clientY; // +: 아래로 넘기는 손짓
      if (!dy) return;
      // 손을 댄 위치 기준으로 넘어가는 구간이면 손가락 스크롤 대신 넘기기 (손을 뗄 때 넘어감)
      if (jumpFor(Math.sign(dy), startTop) !== null) e.preventDefault();
    };
    const onTouchEnd = (e) => {
      if (startY === null) return;
      const dy = startY - (e.changedTouches[0]?.clientY ?? startY);
      startY = null;
      if (Math.abs(dy) < 30 || animating || marqueeOn() || marqueeJustEnded()) return;
      const to = jumpFor(Math.sign(dy), startTop);
      if (to !== null) animateTo(to);
    };

    const onKey = (e) => {
      const t = e.target;
      if (t?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t?.tagName)) return;
      if (document.querySelector("dialog[open], [role='dialog']")) return;
      const down = ["ArrowDown", "PageDown"].includes(e.key) || (e.key === " " && !e.shiftKey && t?.tagName !== "BUTTON");
      const up = ["ArrowUp", "PageUp"].includes(e.key) || (e.key === " " && e.shiftKey);
      if (!down && !up) return;
      const to = jumpFor(down ? 1 : -1);
      if (to !== null) {
        e.preventDefault();
        if (!animating) animateTo(to);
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
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idle);
      observer.disconnect();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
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
