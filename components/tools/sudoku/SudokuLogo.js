"use client";
// 스도쿠 로고: 뀰 귤 + 오른쪽 아래 작은 3×3 판 + '스도쿠' 칸 글자 (입장 화면 제목과 같은 색)
// 누르면 스도쿠 첫 화면으로
import KkyulLogo from "@/components/tools/KkyulLogo";

const CELLS = ["#fdba74", "#fff", "#fde047", "#fff", "#fb923c", "#fff", "#86efac", "#fff", "#fdba74"];
const TILES = [
  { ch: "스", bg: "#fff7ed", border: "#fdba74", fg: "#ea580c", rot: -6 },
  { ch: "도", bg: "#fefce8", border: "#fde047", fg: "#ca8a04", rot: 4 },
  { ch: "쿠", bg: "#f0fdf4", border: "#86efac", fg: "#16a34a", rot: -3 },
];

export default function SudokuLogo({ size = 64 }) {
  const badge = (
    <span
      className="absolute -bottom-1 -right-1 grid h-[38%] w-[38%] grid-cols-3 gap-px overflow-hidden rounded-md border-2 border-white bg-slate-600 shadow"
      aria-hidden
    >
      {CELLS.map((c, k) => (
        <span key={k} style={{ background: c }} />
      ))}
    </span>
  );
  return (
    <KkyulLogo size={size} href="/tools/sudoku" label="스도쿠 첫 화면" title="뀰 스도쿠" badge={badge}>
      <span className="flex gap-1" aria-hidden>
        {TILES.map((t) => (
          <span
            key={t.ch}
            className="flex h-8 w-8 items-center justify-center rounded-lg border-2 text-lg font-black"
            style={{ borderColor: t.border, background: t.bg, color: t.fg, transform: `rotate(${t.rot}deg)` }}
          >
            {t.ch}
          </span>
        ))}
      </span>
    </KkyulLogo>
  );
}
