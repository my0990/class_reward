"use client";

import toast from "react-hot-toast";
import DialBtn from "./DialBtn";
import { usePointInputContext } from "./PointInputContext";
import { withEulReul } from "@/util/text/josa";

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
        <CoachBubble
          // 숫자 누르기 전: 계산기를 가리지 않게 창 바깥 (넓은 화면은 오른쪽, 좁은 화면은 아래) / 누른 뒤: 입력 버튼 위
          place={typed ? "enter" : "outside"}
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

/** 체험 안내 말풍선 (누를 수 없게)
 * place="outside": 숫자판(초록 창) 바깥 — 넓은 화면은 오른쪽(꼬리 왼쪽), 좁은 화면은 아래(꼬리 위)
 * place="enter": 오른쪽 아래 입력 버튼 바로 위(꼬리 아래)
 */
function CoachBubble({ children, place }) {
  const base = "pointer-events-none absolute z-10 rounded-2xl bg-gray-900 px-4 py-2 text-[0.95rem] font-bold leading-snug text-white shadow-lg";
  const tail = "absolute h-0 w-0 border-transparent";
  if (place === "enter") {
    return (
      <span role="status" className={`${base} whitespace-nowrap`} style={{ right: 8, bottom: 96 }}>
        {children}
        <span className={`${tail} top-full border-x-8 border-t-8 border-t-gray-900`} style={{ right: 28 }} />
      </span>
    );
  }
  return (
    <span
      role="status"
      className={`${base} left-1/2 top-[calc(100%+28px)] w-max max-w-[260px] -translate-x-1/2 text-center min-[760px]:left-[calc(100%+32px)] min-[760px]:top-1/2 min-[760px]:max-w-[180px] min-[760px]:-translate-y-1/2 min-[760px]:translate-x-0 min-[760px]:text-left`}
    >
      {children}
      {/* 좁은 화면: 위쪽 꼬리 */}
      <span className={`${tail} bottom-full left-1/2 -translate-x-1/2 border-x-8 border-b-8 border-b-gray-900 min-[760px]:hidden`} />
      {/* 넓은 화면: 왼쪽 꼬리 */}
      <span className={`${tail} right-full top-1/2 hidden -translate-y-1/2 border-y-8 border-r-8 border-r-gray-900 min-[760px]:block`} />
    </span>
  );
}
