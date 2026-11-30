"use client";
// 스도쿠(/tools/sudoku) 입장 코드: 처음 한 번만 묻고, 맞히면 이 브라우저에 기억해서 다시 묻지 않는다
// (로그인이 아니라 가벼운 입장 확인. 코드는 학교 안에서만 알려 준다)
import { useEffect, useState } from "react";
import KkyulLogo from "@/components/tools/KkyulLogo";
import KkyulHello from "@/components/common/KkyulHello";

const PASS_KEY = "kkyul:sudoku-pass:v1";
const ENTRY_CODE = "중앙탑초";
const normalize = (s) => String(s ?? "").replace(/\s/g, "");

export default function EntryGate({ children }) {
  const [state, setState] = useState("checking"); // checking → locked | open
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);

  useEffect(() => {
    let ok = false;
    try {
      ok = localStorage.getItem(PASS_KEY) === "1";
    } catch {
      /* 저장이 막힌 브라우저면 이번에만 묻는다 */
    }
    setState(ok ? "open" : "locked");
  }, []);

  const submit = (e) => {
    e.preventDefault();
    if (normalize(code) !== ENTRY_CODE) {
      setWrong(true);
      return;
    }
    try {
      localStorage.setItem(PASS_KEY, "1");
    } catch {
      /* 저장이 막혀도 이번 방문은 들어간다 */
    }
    setState("open");
  };

  if (state === "open") return children;
  if (state === "checking") return <div className="min-h-dvh bg-orange-50" />;

  return (
    <div className="kg-bg relative flex min-h-dvh flex-col items-center justify-center overflow-hidden px-4">
      <style>{GATE_CSS}</style>
      <div className="absolute left-3 top-3 z-10">
        <KkyulLogo href="/tools/sudoku" label="스도쿠 첫 화면" />
      </div>

      {/* 둥둥 떠다니는 숫자 칸 (꾸밈) */}
      {FLOATERS.map((f, k) => (
        <span
          key={k}
          aria-hidden
          className="kg-float pointer-events-none absolute flex items-center justify-center rounded-2xl font-extrabold shadow-sm"
          style={{ left: f.x, top: f.y, width: f.size, height: f.size, fontSize: f.size * 0.5, background: f.bg, color: f.fg, animationDelay: `${f.delay}s`, "--r": `${f.rot}deg` }}
        >
          {f.d}
        </span>
      ))}

      <form onSubmit={submit} className={`relative z-10 mt-16 w-full max-w-sm rounded-[2.5rem] border-4 border-orange-200 bg-white/95 px-7 pb-7 pt-24 text-center shadow-xl ${wrong ? "kg-shake" : ""}`}>
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 rounded-full border-4 border-orange-200 bg-orange-50 p-1 shadow-md">
          <KkyulHello size={150} />
        </div>

        {/* 제목: 스도쿠 칸 모양 글자 */}
        <h1 className="flex justify-center gap-2" aria-label="스도쿠">
          {TITLE.map((t, k) => (
            <span
              key={t.ch}
              aria-hidden
              className="kg-pop flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] text-3xl font-black"
              style={{ borderColor: t.border, background: t.bg, color: t.fg, transform: `rotate(${t.rot}deg)`, animationDelay: `${0.1 * k}s` }}
            >
              {t.ch}
            </span>
          ))}
        </h1>
        <p className="mt-4 text-base font-semibold text-slate-500">비밀 코드를 알려 줘!</p>

        <input
          autoFocus
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setWrong(false);
          }}
          maxLength={20}
          placeholder="코드 입력"
          className={`mt-4 w-full rounded-full border-[3px] bg-orange-50/60 px-5 py-3 text-center text-xl font-bold text-slate-700 outline-none transition placeholder:font-semibold placeholder:text-slate-300 focus:bg-white ${
            wrong ? "border-rose-300 focus:border-rose-400" : "border-orange-200 focus:border-orange-400"
          }`}
          aria-label="입장 코드"
          autoComplete="off"
        />
        <p className={`mt-2 h-5 text-sm font-semibold text-rose-500 ${wrong ? "" : "invisible"}`}>앗, 코드가 달라요</p>
        <button
          type="submit"
          className="mt-2 w-full rounded-full bg-orange-400 py-3 text-xl font-extrabold text-white shadow-[0_5px_0_#ea580c] transition hover:bg-orange-500 active:translate-y-[3px] active:shadow-[0_2px_0_#ea580c]"
        >
          들어가기
        </button>
      </form>
    </div>
  );
}

const TITLE = [
  { ch: "스", bg: "#fff7ed", border: "#fdba74", fg: "#ea580c", rot: -6 },
  { ch: "도", bg: "#fefce8", border: "#fde047", fg: "#ca8a04", rot: 4 },
  { ch: "쿠", bg: "#f0fdf4", border: "#86efac", fg: "#16a34a", rot: -3 },
];

const FLOATERS = [
  { d: 1, x: "8%", y: "18%", size: 46, bg: "#ffedd5", fg: "#f97316", rot: -12, delay: 0 },
  { d: 2, x: "82%", y: "14%", size: 40, bg: "#fef9c3", fg: "#ca8a04", rot: 10, delay: 0.8 },
  { d: 3, x: "14%", y: "72%", size: 52, bg: "#dcfce7", fg: "#16a34a", rot: 8, delay: 1.6 },
  { d: 4, x: "78%", y: "68%", size: 44, bg: "#e0f2fe", fg: "#0284c7", rot: -8, delay: 0.4 },
  { d: 5, x: "48%", y: "6%", size: 34, bg: "#fce7f3", fg: "#db2777", rot: 14, delay: 1.2 },
  { d: 6, x: "88%", y: "42%", size: 36, bg: "#ede9fe", fg: "#7c3aed", rot: -14, delay: 2 },
  { d: 7, x: "4%", y: "45%", size: 38, bg: "#fef9c3", fg: "#ca8a04", rot: 6, delay: 2.4 },
  { d: 8, x: "52%", y: "88%", size: 42, bg: "#ffedd5", fg: "#f97316", rot: -6, delay: 1 },
  { d: 9, x: "30%", y: "90%", size: 32, bg: "#e0f2fe", fg: "#0284c7", rot: 12, delay: 2.8 },
];

const GATE_CSS = `
.kg-bg { background-color: #fff7ed; background-image: radial-gradient(#fed7aa 1.5px, transparent 1.5px); background-size: 22px 22px; }
@keyframes kg-float { 0%, 100% { transform: translateY(0) rotate(var(--r)); } 50% { transform: translateY(-14px) rotate(calc(var(--r) * -1)); } }
.kg-float { animation: kg-float 5s ease-in-out infinite; opacity: 0.9; }
@keyframes kg-pop { 0% { opacity: 0; scale: 0.4; } 70% { scale: 1.12; } 100% { opacity: 1; scale: 1; } }
.kg-pop { animation: kg-pop 0.45s ease-out both; }
@keyframes kg-shake { 0%, 100% { translate: 0; } 20%, 60% { translate: -8px; } 40%, 80% { translate: 8px; } }
.kg-shake { animation: kg-shake 0.35s ease-in-out; }
@media (prefers-reduced-motion: reduce) { .kg-float, .kg-pop, .kg-shake { animation: none; } }
`;
