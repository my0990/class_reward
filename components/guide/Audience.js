"use client";
// 사용법의 '비회원 / 선생님 계정' 전환: 위쪽 버튼으로 고르고, 다른 부분만 <Only for="guest|member">로 바뀐다
// 주소: ?for=member / ?for=guest (링크로 한쪽을 바로 열 수 있게). 없으면 로그인한 선생님이면 member (집 주소 쿠키로 판단, 서버를 부르지 않음)
import { createContext, useContext, useEffect, useState } from "react";
import { HOME_HINT_COOKIE } from "@/lib/auth/homeHint";

const Ctx = createContext("guest");

export function AudienceProvider({ initial = "guest", children }) {
  const [who, setWho] = useState(initial === "member" ? "member" : "guest");
  useEffect(() => {
    try {
      const q = new URL(location.href).searchParams.get("for");
      if (q === "member" || q === "guest") return setWho(q);
      if (document.cookie.includes(`${HOME_HINT_COOKIE}=%2Fteacher`) || document.cookie.includes(`${HOME_HINT_COOKIE}=/teacher`)) setWho("member");
    } catch {
      /* 못 읽으면 비회원 쪽 그대로 */
    }
  }, []);
  const choose = (next) => {
    setWho(next);
    try {
      const url = new URL(location.href);
      url.searchParams.set("for", next);
      history.replaceState(null, "", url); // 새로고침해도 고른 쪽 그대로, 화면은 다시 불러오지 않음
    } catch {
      /* 주소를 못 바꿔도 화면은 바뀐다 */
    }
  };
  return <Ctx.Provider value={{ who, choose }}>{children}</Ctx.Provider>;
}

export function AudienceSwitch() {
  const { who, choose } = useContext(Ctx);
  const btn = (key, label, sub) => (
    <button
      type="button"
      role="tab"
      aria-selected={who === key}
      onClick={() => choose(key)}
      className={`flex-1 rounded-xl px-4 py-3 text-left transition ${who === key ? "bg-orange-500 text-white shadow" : "bg-white text-gray-700 hover:bg-orange-50"}`}
    >
      <span className="block font-bold">{label}</span>
      <span className={`block text-sm ${who === key ? "text-orange-50" : "text-gray-500"}`}>{sub}</span>
    </button>
  );
  return (
    <div role="tablist" aria-label="누가 쓰나요" className="flex gap-2 rounded-2xl bg-orange-100 p-1.5">
      {btn("guest", "비회원으로 쓸 때", "가입 없이 kkyul.kr/tools/seat")}
      {btn("member", "선생님 계정으로 쓸 때", "로그인 → 학급 → 도구")}
    </div>
  );
}

/** 고른 쪽일 때만 보이기 */
export function Only({ for: target, children }) {
  const { who } = useContext(Ctx);
  return who === target ? children : null;
}
