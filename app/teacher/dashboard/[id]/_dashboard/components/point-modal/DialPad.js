"use client";

import toast from "react-hot-toast";
import DialBtn from "./DialBtn";
import { usePointInputContext } from "./PointInputContext";
import { withEulReul } from "@/util/text/josa";
import { CursorArrowRaysIcon } from "@heroicons/react/24/solid";

// coach: 체험 화면 단계별 안내 — 숫자를 누르기 전엔 숫자판 위에, 누른 뒤엔 입력 버튼 위에 말풍선
export default function DialPad({ coach = false, currencyName = "", isSend = true }) {
  const { display, actions } = usePointInputContext();
  const { activeKey, isSubmitting } = display;
  const { onNumber, onBackspace, onSubmit } = actions;

  // 성공 시 정리(선택 해제/모달 닫기/목록 갱신/성공 토스트)는
  // 상태를 소유한 컨테이너의 handleConfirm이 전부 처리한다.
  // 여기서는 실패했을 때 에러를 사용자에게 알려주기만 하면 된다.
  // 중복 제출 방지는 usePointInput.submit() 내부에서 처리되므로(버튼/키보드 공통),
  // 여기서는 진행 중 상태(isSubmitting)를 표시만 해주면 된다.
  const onClick = async () => {
    try {
      await onSubmit();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const rows = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
  ];

  const typed = Boolean(display.value);
  return (
    <div className="relative">
      {coach && !isSubmitting && (
        <CoachCursor typed={typed} />
      )}
      {coach && !isSubmitting && (
        <CoachBubble
          // 계산기를 가리지 않게 창 바깥 (넓은 화면은 오른쪽, 좁은 화면은 아래). 누른 뒤엔 입력 버튼 높이에
          place={typed ? "enter" : "pad"}
        >
          {typed ? `④ 입력을 눌러 ${isSend ? "보내요" : "빼요"}` : `③ 숫자를 눌러 ${isSend ? "보낼" : "뺄"} ${withEulReul(currencyName || "금액")} 정해요`}
        </CoachBubble>
      )}
      {rows.map((row) => (
        <ul key={row.join("-")} className="flex justify-between">
          {row.map((n) => (
            <DialBtn
              key={n}
              disabled={isSubmitting}
              onPointerDown={() => onNumber(n)}
              isactive={activeKey === n ? 1 : 0}
              highlight={coach && !typed}
            >
              {n}
            </DialBtn>
          ))}
        </ul>
      ))}

      <ul className="flex justify-between">
        <DialBtn
          disabled={isSubmitting}
          isactive={activeKey === "Backspace" ? 1 : 0}
          onPointerDown={onBackspace}
        >
          ⌫
        </DialBtn>

        {/* 다른 숫자 버튼들과 동일하게 onPointerDown으로 통일 (이전엔 0만 onClick이라 반응 타이밍이 달랐음) */}
        <DialBtn
          disabled={isSubmitting}
          onPointerDown={() => onNumber("0")}
          isactive={activeKey === "0" ? 1 : 0}
          highlight={coach && !typed}
        >
          0
        </DialBtn>

        {/* 제출 버튼만 onClick 유지: 드래그/스와이프 중 실수로 돈이 오가지 않도록 pointerdown보다 확정적인 click을 사용 */}
        <DialBtn disabled={isSubmitting} onClick={onClick} color={"red"} isactive={activeKey === "Enter" ? 1 : 0} highlight={coach && typed}>
          {isSubmitting ? "처리중" : "입력"}
        </DialBtn>
      </ul>
    </div>
  );
}

/** 체험 안내 말풍선 (누를 수 없게, 주황색) — 계산기를 가리지 않게 초록 창 바깥에
 * 넓은 화면: 오른쪽 바깥 (꼬리 왼쪽). place="pad"는 숫자판 가운데 높이, place="enter"는 아래 줄(입력 버튼) 높이
 * 좁은 화면: 창 아래 바깥 (꼬리 위)
 */
function CoachBubble({ children, place }) {
  const tail = "absolute h-0 w-0 border-transparent";
  const wideY = place === "enter" ? "min-[760px]:top-auto min-[760px]:bottom-[56px] min-[760px]:translate-y-1/2" : "min-[760px]:top-1/2 min-[760px]:-translate-y-1/2";
  return (
    <span
      role="status"
      className={`pointer-events-none absolute left-1/2 top-[calc(100%+28px)] z-10 w-max max-w-[260px] -translate-x-1/2 rounded-2xl bg-orange-500 px-4 py-2 text-center text-[0.95rem] font-bold leading-snug text-white shadow-lg min-[760px]:left-[calc(100%+32px)] min-[760px]:max-w-[180px] min-[760px]:translate-x-0 min-[760px]:text-left ${wideY}`}
    >
      {children}
      {/* 좁은 화면: 위쪽 꼬리 */}
      <span className={`${tail} bottom-[calc(100%-4px)] left-1/2 -translate-x-1/2 border-x-8 border-b-[12px] border-b-orange-500 min-[760px]:hidden`} />
      {/* 넓은 화면: 왼쪽 꼬리 */}
      <span className={`${tail} right-[calc(100%-4px)] top-1/2 hidden -translate-y-1/2 border-y-8 border-r-[12px] border-r-orange-500 min-[760px]:block`} />
    </span>
  );
}

/** 체험 안내 커서: ③ 숫자 버튼 위를 돌아다니며 톡톡 / ④ 입력 버튼 위에서 톡톡
 * 숫자판 크기는 고정(폭 272px, 버튼 72×64, 줄 간격 88px)이라 버튼 가운데 좌표를 직접 쓴다 */
function CoachCursor({ typed }) {
  return (
    <span aria-hidden className="pointer-events-none absolute left-0 top-0 z-20">
      <style>{`
        @keyframes dial-tour {
          0%, 8% { transform: translate(36px, 32px); }   /* 1 */
          12% { transform: translate(36px, 32px) scale(0.85); }
          16%, 26% { transform: translate(132px, 120px); } /* 5 */
          30% { transform: translate(132px, 120px) scale(0.85); }
          34%, 44% { transform: translate(228px, 32px); }  /* 3 */
          48% { transform: translate(228px, 32px) scale(0.85); }
          52%, 62% { transform: translate(36px, 208px); }  /* 7 */
          66% { transform: translate(36px, 208px) scale(0.85); }
          70%, 80% { transform: translate(132px, 296px); } /* 0 */
          84% { transform: translate(132px, 296px) scale(0.85); }
          88%, 100% { transform: translate(36px, 32px); }
        }
        @keyframes dial-enter { 0%, 100% { transform: translate(228px, 296px); } 45% { transform: translate(222px, 288px); } 60% { transform: translate(228px, 296px) scale(0.85); } }
        .dial-tour { animation: dial-tour 5s cubic-bezier(0.45, 0, 0.2, 1) infinite; }
        .dial-enter { animation: dial-enter 1.4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) { .dial-tour, .dial-enter { animation: none; } }
      `}</style>
      <span className={`block ${typed ? "dial-enter" : "dial-tour"}`} style={typed ? { transform: "translate(228px, 296px)" } : undefined}>
        <CursorArrowRaysIcon className="h-10 w-10 text-gray-900 drop-shadow-[0_2px_3px_rgba(255,255,255,0.9)]" />
      </span>
    </span>
  );
}
