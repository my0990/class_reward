"use client";
import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";

const IDLE_AFTER_MS = 10 * 60_000;

/**
 * 자동 새로고침 간격: 화면을 쓰고 있으면 fast(기본 30초),
 * 10분 동안 누르거나 입력한 게 없으면 slow(기본 5분, 0이면 멈춤)로. 다시 쓰면 바로 fast로.
 * onWake: 쉬다가 다시 쓰기 시작한 순간 한 번 (멈춰 있던 값을 바로 새로 받기)
 * (수업이 끝나도 켜 둔 키오스크·온도계·학생 화면이 서버를 계속 부르지 않게 — Vercel 무료 한도 아끼기)
 */
export function useLiveInterval(fast = 30_000, slow = 5 * 60_000, { onWake } = {}) {
  const [idle, setIdle] = useState(false);
  const idleRef = useRef(false);
  const wakeRef = useRef(onWake);
  wakeRef.current = onWake;

  useEffect(() => {
    let timer;
    const wake = () => {
      if (idleRef.current) {
        idleRef.current = false;
        setIdle(false);
        wakeRef.current?.();
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        idleRef.current = true;
        setIdle(true);
      }, IDLE_AFTER_MS);
    };
    const events = ["pointerdown", "keydown", "wheel", "touchstart"];
    events.forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
    wake();
    return () => {
      clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, []);

  return idle ? slow : fast;
}

/**
 * 학생 화면 새로고침: 3분마다, 10분 동안 안 쓰면 멈춤 (+ 창으로 돌아올 때, 다시 만지면 바로)
 * 학생 수만큼 곱해지는 요청이라 가장 아껴야 하는 곳. 내가 사거나 기부한 건 그 자리에서 바로 바뀐다
 */
export function useStudentRefresh(key = "/api/user") {
  const { mutate } = useSWRConfig();
  const refreshInterval = useLiveInterval(3 * 60_000, 0, { onWake: () => mutate(key) });
  return { refreshInterval, revalidateOnFocus: true, revalidateOnReconnect: true };
}
