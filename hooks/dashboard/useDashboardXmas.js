"use client";
// 선생님 대시보드 크리스마스 꾸미기 (켜고 끄기, 이 기기에 기억)
// 대시보드와 헤더가 같이 쓴다: 한쪽에서 바꾸면 이벤트로 다른 쪽도 바로 바뀐다
import { useCallback, useEffect, useState } from "react";

const KEY = "kkyul:dashboard-xmas";
const EVENT = "kkyul:dashboard-xmas-change";

const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

export function useDashboardXmas() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(read());
    const sync = () => setOn(read());
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync); // 다른 탭
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const toggle = useCallback(() => {
    const next = !read();
    try {
      if (next) localStorage.setItem(KEY, "1");
      else localStorage.removeItem(KEY);
    } catch {}
    setOn(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [on, toggle];
}
