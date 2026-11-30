"use client";
// 규칙 알아보기: 4×4 완성판으로 가로줄·세로줄·굵은 네모 규칙을 하나씩 보여 준다
import { useState } from "react";
import { LEVELS, getPuzzle, boxEdges } from "@/util/sudoku/sudoku";

const level = LEVELS[0];
const { solution } = getPuzzle("1", 0);
const STEPS = [
  { title: "가로줄", text: "가로줄마다 1, 2, 3, 4가 한 번씩 들어가요.", cells: [4, 5, 6, 7] },
  { title: "세로줄", text: "세로줄마다 1, 2, 3, 4가 한 번씩 들어가요.", cells: [1, 5, 9, 13] },
  { title: "굵은 네모", text: "굵은 선으로 묶인 네모 안에도 1, 2, 3, 4가 한 번씩 들어가요.", cells: [10, 11, 14, 15] },
  { title: "빈칸 채우기", text: "세 가지 규칙에 맞게 빈칸에 숫자를 넣으면 완성!", cells: [], blank: [2, 7, 9, 12] },
];

export default function SudokuTutorial({ onClose, onTry }) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="스도쿠 규칙">
        <div className="text-sm text-slate-400">
          {step + 1} / {STEPS.length}
        </div>
        <h2 className="mt-1 text-2xl font-bold text-slate-800">{s.title}</h2>
        <div className="mx-auto mt-4 grid w-48 border-[3px] border-slate-700" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
          {solution.map((v, i) => {
            const r = Math.floor(i / 4), c = i % 4;
            const edge = boxEdges(i, level);
            const on = s.cells.includes(i);
            const blank = s.blank?.includes(i);
            return (
              <div
                key={i}
                className={`flex aspect-square items-center justify-center border-slate-300 text-2xl font-bold ${c < 3 ? "border-r" : ""} ${r < 3 ? "border-b" : ""} ${edge.right ? "!border-r-[3px] !border-r-slate-700" : ""} ${edge.bottom ? "!border-b-[3px] !border-b-slate-700" : ""} ${on ? "bg-orange-200 text-orange-700" : "text-slate-700"}`}
              >
                {blank ? "" : v}
              </div>
            );
          })}
        </div>
        <p className="mt-4 min-h-12 text-lg text-slate-600">{s.text}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="btn btn-ghost flex-1" onClick={step ? () => setStep(step - 1) : onClose}>
            {step ? "이전" : "닫기"}
          </button>
          <button type="button" className="btn flex-1 border-none bg-orange-400 text-white hover:bg-orange-500" onClick={last ? onTry : () => setStep(step + 1)}>
            {last ? "입문 1번 풀어보기" : "다음"}
          </button>
        </div>
      </div>
    </div>
  );
}
