"use client";
// 체험 단계별 안내: 학생이 직접 따라 하면 다음 단계로 넘어간다
//  ① 학생 카드를 눌러 골라요 (카드에 손가락 + 말풍선)
//  ② 쿠키 보내기를 눌러요 (버튼에 손가락 + 말풍선)
//  ③ 숫자를 눌러요 → ④ 입력을 눌러 보내요 (숫자판 주변 말풍선 — DialPad의 coach)
//  끝: 잔액이 바뀐 카드에 "쿠키가 들어왔어요!" → 잠깐 뒤 안내 끝
// - 화면에 절반 이상 보일 때 시작, 움직임 줄이기 설정이면 손가락은 움직이지 않음
import { useEffect, useLayoutEffect, useState } from "react";
import { CursorArrowRaysIcon } from "@heroicons/react/24/solid";
import { withIGa, withEulReul } from "@/util/text/josa";

// root 기준 위치 (offset으로 재서 첫 화면 휴대폰처럼 zoom으로 줄인 창 안에서도 맞게)
function spot(root, el) {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
    if (n && n !== root && !root.contains(n)) break;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

// doneSelector: ④에서 가리킬 카드 (방금 주고받은 학생)
export default function DemoCoach({ rootRef, cardSelector, doneSelector, buttonRef, selected, modalOpen, uses, currencyName = "쿠키", isSend = true, onFinish }) {
  const [started, setStarted] = useState(false);
  const [target, setTarget] = useState(null); // { x, y, w, h }
  const [startUses] = useState(uses);
  const used = uses > startUses;
  const step = !started ? 0 : used ? 4 : modalOpen ? 3 : selected ? 2 : 1;

  // 화면에 절반 이상 보이면 시작
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const io = new IntersectionObserver((es) => es.some((e) => e.intersectionRatio >= 0.5) && (setStarted(true), io.disconnect()), { threshold: [0.5] });
    io.observe(root);
    return () => io.disconnect();
  }, [rootRef]);

  // 단계마다 가리킬 곳
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !step || step === 3) return setTarget(null);
    const measure = () => {
      const el = step === 2 ? buttonRef.current : root.querySelector(step === 4 && doneSelector ? doneSelector : cardSelector);
      setTarget(el ? spot(root, el) : null);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step, rootRef, buttonRef, cardSelector, doneSelector]);

  // ④는 잠깐 보여 주고 끝
  useEffect(() => {
    if (step !== 4) return undefined;
    const t = setTimeout(() => onFinish?.(), 2600);
    return () => clearTimeout(t);
  }, [step, onFinish]);

  if (!target || !step || step === 3) return null;
  const text =
    step === 1 ? "① 학생 카드를 눌러 골라요" : step === 2 ? `② ${currencyName} 보내기를 눌러요` : isSend ? `${withIGa(currencyName)} 들어왔어요!` : `${withEulReul(currencyName)} 뺐어요!`;
  const cx = target.x + target.w / 2;
  const rootW = rootRef.current?.offsetWidth ?? 0;
  const bubbleX = Math.max(90, Math.min(rootW - 90, cx));
  // 카드를 가리킬 때(①·끝)는 말풍선을 카드 옆에 (위에 두면 '모두 선택' 버튼과 겹침). 오른쪽 자리가 모자라면 왼쪽
  const side = step === 1 || step === 4 ? (target.x + target.w + 12 + 220 <= rootW || target.x < 232 ? "right" : "left") : null;
  const bubbleStyle =
    side === "right"
      ? { left: target.x + target.w + 12, top: target.y + target.h / 2, transform: "translateY(-50%)" }
      : side === "left"
        ? { left: target.x - 12, top: target.y + target.h / 2, transform: "translate(-100%, -50%)" }
        : { left: bubbleX, top: target.y - 12, transform: "translate(-50%, -100%)" };
  const color = step === 4 ? "green-600" : "orange-500";

  return (
    <>
      <style>{`
        @keyframes coach-bob { 0%,100% { transform: translate(0,0) scale(1); } 45% { transform: translate(-4px,-6px) scale(1); } 60% { transform: translate(0,0) scale(0.85); } }
        @keyframes coach-pop { from { opacity: 0; scale: 0.9; } to { opacity: 1; scale: 1; } }
        .coach-hand { animation: coach-bob 1.4s ease-in-out infinite; }
        .coach-bubble { animation: coach-pop 0.25s ease-out both; }
        @media (prefers-reduced-motion: reduce) { .coach-hand, .coach-bubble { animation: none; } }
      `}</style>

      {/* 가리키는 곳 테두리 (카드는 둥근 네모, 버튼도 같은 모양) */}
      <span
        aria-hidden
        className={`pointer-events-none absolute z-20 rounded-xl ring-4 ${step === 4 ? "ring-green-500" : "animate-pulse ring-orange-500"}`}
        style={{ left: target.x - 3, top: target.y - 3, width: target.w + 6, height: target.h + 6 }}
      />

      {/* 말풍선: 카드면 옆(꼬리가 카드 쪽), 버튼이면 위(꼬리 아래). 옆 꼬리는 둥근 끝과 틈이 안 생기게 4px 안으로 겹침 */}
      <span
        key={step}
        role="status"
        className={`coach-bubble pointer-events-none absolute z-30 whitespace-nowrap rounded-full px-4 py-2 text-[0.95rem] font-bold text-white shadow-lg ${step === 4 ? "bg-green-600" : "bg-orange-500"}`}
        style={bubbleStyle}
      >
        {text}
        {side === "right" && (
          <span className={`absolute right-[calc(100%-4px)] top-1/2 h-0 w-0 -translate-y-1/2 border-y-8 border-r-[12px] border-y-transparent ${color === "green-600" ? "border-r-green-600" : "border-r-orange-500"}`} />
        )}
        {side === "left" && (
          <span className={`absolute left-[calc(100%-4px)] top-1/2 h-0 w-0 -translate-y-1/2 border-y-8 border-l-[12px] border-y-transparent ${color === "green-600" ? "border-l-green-600" : "border-l-orange-500"}`} />
        )}
        {!side && (
          <span
            className="absolute top-full h-0 w-0 border-x-8 border-t-8 border-x-transparent border-t-orange-500"
            style={{ left: `calc(50% + ${cx - bubbleX}px)`, transform: "translateX(-50%)" }}
          />
        )}
      </span>

      {/* 손가락(커서): 가리키는 곳 가운데쯤에서 톡톡 */}
      {step !== 4 && (
        <span aria-hidden className="pointer-events-none absolute z-30" style={{ left: cx + 6, top: target.y + target.h * 0.55 }}>
          <span className="coach-hand block">
            <CursorArrowRaysIcon className="h-10 w-10 text-gray-900 drop-shadow-[0_2px_3px_rgba(255,255,255,0.9)]" />
          </span>
        </span>
      )}
    </>
  );
}
