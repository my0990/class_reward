"use client";
// 스도쿠(/tools/sudoku) 입장 코드: 처음 한 번만 묻고, 맞히면 이 브라우저에 기억해서 다시 묻지 않는다
// (로그인이 아니라 가벼운 입장 확인. 코드는 학교 안에서만 알려 준다)
import { useEffect, useState } from "react";
import KkyulLogo from "@/components/tools/KkyulLogo";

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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-orange-50 px-4">
      <div className="absolute left-3 top-3">
        <KkyulLogo />
      </div>
      <form onSubmit={submit} className="w-full max-w-xs rounded-3xl bg-white p-6 text-center shadow-lg">
        <h1 className="text-xl font-bold text-slate-800">입장 코드</h1>
        <input
          autoFocus
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setWrong(false);
          }}
          maxLength={20}
          className={`input input-bordered mt-4 w-full text-center text-lg ${wrong ? "input-error" : ""}`}
          aria-label="입장 코드"
          autoComplete="off"
        />
        <p className={`mt-2 h-5 text-sm text-red-500 ${wrong ? "" : "invisible"}`}>코드가 맞지 않아요</p>
        <button type="submit" className="btn mt-2 w-full border-none bg-orange-400 text-lg text-white hover:bg-orange-500">
          입장
        </button>
      </form>
    </div>
  );
}
