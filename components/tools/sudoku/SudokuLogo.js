"use client";
// 스도쿠 로고: 뀰 귤 + 오른쪽 아래 작은 3×3 판 + 귤 주변을 둥둥 날아다니는 숫자
// 누르면 스도쿠 첫 화면으로
import KkyulLogo from "@/components/tools/KkyulLogo";

const CELLS = ["#fdba74", "#fff", "#fde047", "#fff", "#fb923c", "#fff", "#86efac", "#fff", "#fdba74"];
// 귤 둘레에 놓을 숫자: 위치(%)·색·움직임 시작 시각
const NUMS = [
  { d: 1, x: -12, y: 4, c: "#f97316", delay: 0 },
  { d: 3, x: 92, y: -8, c: "#16a34a", delay: 0.7 },
  { d: 7, x: 104, y: 40, c: "#ca8a04", delay: 1.4 },
  { d: 5, x: -14, y: 62, c: "#0284c7", delay: 2.1 },
  { d: 9, x: 40, y: -16, c: "#db2777", delay: 2.8 },
];

const CSS = `
@keyframes sl-fly { 0%, 100% { transform: translate(0, 0) rotate(-8deg); } 25% { transform: translate(3px, -5px) rotate(6deg); } 50% { transform: translate(-2px, -9px) rotate(-4deg); } 75% { transform: translate(-4px, -3px) rotate(8deg); } }
.sl-num { animation: sl-fly 3.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .sl-num { animation: none; } }
`;

export default function SudokuLogo({ size = 64 }) {
  const extra = (
    <>
      <style>{CSS}</style>
      {NUMS.map((n) => (
        <span
          key={n.d}
          aria-hidden
          className="sl-num pointer-events-none absolute z-10 font-black leading-none"
          style={{ left: `${n.x}%`, top: `${n.y}%`, color: n.c, fontSize: Math.round(size * 0.26), animationDelay: `${n.delay}s`, textShadow: "0 1px 0 #fff, 0 0 3px #fff" }}
        >
          {n.d}
        </span>
      ))}
      <span className="absolute -bottom-1 -right-1 grid h-[38%] w-[38%] grid-cols-3 gap-px overflow-hidden rounded-md border-2 border-white bg-slate-600 shadow" aria-hidden>
        {CELLS.map((c, k) => (
          <span key={k} style={{ background: c }} />
        ))}
      </span>
    </>
  );
  return <KkyulLogo size={size} href="/tools/sudoku" label="스도쿠 첫 화면" title="뀰 스도쿠" badge={extra} />;
}
