// 스도쿠 판 틀: 모든 칸의 너비·높이가 똑같게
// - 칸은 같은 크기(1fr × 1fr) + 1px 간격(가는 선)
// - 굵은 상자 선은 칸 위에 겹쳐 그린다 (칸 테두리로 그리면 굵은 선 옆 칸만 작아지기 때문)
export default function BoardFrame({ n, box, children, className = "", style, thick = 3, ...rest }) {
  const [br, bc] = box;
  const tracks = `repeat(${n}, minmax(0, 1fr))`;
  const half = thick / 2;
  return (
    <div className={`relative aspect-square select-none bg-slate-700 ${className}`} style={{ padding: half, ...style }} {...rest}>
      <div className="grid h-full w-full gap-px bg-slate-300" style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}>
        {children}
      </div>
      <div
        className="pointer-events-none absolute inset-0 z-20 grid"
        style={{ gridTemplateColumns: `repeat(${n / bc}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${n / br}, minmax(0, 1fr))` }}
        aria-hidden
      >
        {Array.from({ length: (n / br) * (n / bc) }, (_, k) => (
          <div key={k} className="border-slate-700" style={{ borderWidth: half, borderStyle: "solid" }} />
        ))}
      </div>
    </div>
  );
}
