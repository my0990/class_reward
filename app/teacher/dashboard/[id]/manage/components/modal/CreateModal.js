import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { useState } from "react";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";
import { useManageContext } from "../ManageContext";

export default function CreateModal() {
  const { modalId, setModalId, onAccountToggle, onAccountPickMany, onAccountCreate, isPending, nums, studentArr } = useManageContext();
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(25);
  const pickedCount = nums.filter((n) => studentArr[n] === true).length;
  // 아직 안 만든 번호가 모두 골라져 있으면 '모두 해제', 아니면 '모두 고르기' (한 버튼으로 토글)
  const openNums = nums.filter((n) => studentArr[n] !== "생성됨");
  const allPicked = openNums.length > 0 && openNums.every((n) => studentArr[n] === true);
  const busy = isPending('create');

  const pickRange = () => {
    const a = Math.max(1, Math.min(40, Number(from) || 1));
    const b = Math.max(1, Math.min(40, Number(to) || 1));
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    onAccountPickMany(nums.filter((n) => n >= lo && n <= hi), true);
  };
  const numInput = "w-[56px] rounded-lg border border-gray-300 px-2 py-1 text-center";

  return (
    <ModalTemplate id="CREATE_ACCOUNT" modalId={modalId} setModalId={setModalId} className="w-[calc(100%-24px)] max-w-[560px]">
      {({ close }) => (
        // 위(안내·번호)만 스크롤하고, 아래 버튼 줄은 스크롤 영역 밖에 둔다 → 버튼 아래로 이모지가 보이지 않음
        <div className="flex max-h-[85dvh] flex-col">
        <div className="min-h-0 flex-1 overflow-y-auto p-[16px] pb-[8px] sm:p-[32px] sm:pb-[12px]">
          <div className="mb-[12px] text-center sm:mb-[20px]">
            <h3 className="text-[1.2rem] font-bold sm:text-[1.5rem]">학생 계정 만들기</h3>
            <p className="mt-1 text-[0.9rem] text-gray-600 sm:text-[1rem]">만들 번호를 눌러 고른 뒤 아래 버튼을 눌러요. (1~40번)</p>
            <p className="mt-1 text-[0.8rem] text-gray-400 sm:text-[0.9rem]">
              처음 비밀번호는 {DEFAULT_STUDENT_PASSWORD}이에요.<br />
              학생이 처음 로그인하면(키오스크 포함) 새 비밀번호를 정해요.
            </p>
            <p className="mt-2 text-[0.8rem] text-gray-500 sm:text-[0.9rem]">😴 아직 없음 · ❤️ 고름 · <span className="opacity-50">❤️</span> 이미 있음</p>
          </div>

          {/* 여러 번호 한꺼번에 고르기 */}
          <div className="mb-[12px] flex flex-wrap items-center justify-center gap-2 rounded-xl bg-orange-50 p-[10px] text-[0.9rem]">
            <input type="number" min={1} max={40} value={from} onChange={(e) => setFrom(e.target.value)} className={numInput} aria-label="시작 번호" />
            <span>번부터</span>
            <input type="number" min={1} max={40} value={to} onChange={(e) => setTo(e.target.value)} className={numInput} aria-label="끝 번호" />
            <span>번까지</span>
            <button type="button" onClick={pickRange} disabled={busy} className="rounded-lg bg-orange-400 px-3 py-1 font-bold text-white hover:bg-orange-500">고르기</button>
            <span className="mx-1 text-gray-300">|</span>
            <button
              type="button"
              onClick={() => onAccountPickMany(nums, !allPicked)}
              disabled={busy || openNums.length === 0}
              className={`min-w-[84px] rounded-lg px-3 py-1 ring-1 ${allPicked ? "bg-orange-100 text-orange-700 ring-orange-300 hover:bg-orange-200" : "bg-white ring-gray-300 hover:bg-gray-50"}`}
            >
              {allPicked ? "모두 해제" : "모두 고르기"}
            </button>
          </div>

          <div className="grid grid-cols-5">
            {nums.map((num) => {
              const v = studentArr[num];

              const isCreated = v === "생성됨";
              const isPicked = v === true;

              return (
                <div key={num} className="m-[4px] text-center text-[0.85rem] sm:m-[8px] sm:text-[1rem]">
                  {isCreated ? (
                    <div className="text-[2.2rem] leading-none opacity-50 sm:text-[3rem]">❤️</div>
                  ) : isPicked ? (
                    <button
                      type="button"
                      className="cursor-pointer text-[2.2rem] leading-none transition-all hover:scale-110 sm:text-[3rem]"
                      onClick={() => onAccountToggle(num)}
                      disabled={isPending('create')}
                    >
                      ❤️
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="cursor-pointer text-[2.2rem] leading-none transition-all hover:scale-110 sm:text-[3rem]"
                      onClick={() => onAccountToggle(num)}
                      disabled={isPending('create')}
                    >
                      😴
                    </button>
                  )}
                  <div>{num}번</div>
                </div>
              );
            })}
          </div>
        </div>

          {/* 아래 버튼 줄 (스크롤되지 않음) */}
          <div className="shrink-0 rounded-b-2xl border-t border-gray-100 bg-white px-[16px] pb-[16px] pt-[10px] sm:px-[32px] sm:pb-[24px]">
            <button
              className="h-[48px] w-full rounded-lg bg-orange-300 font-bold hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
              onClick={() => onAccountCreate()}
              disabled={busy || pickedCount === 0}
            >
              {busy ? "만드는 중..." : pickedCount === 0 ? "만들 번호를 골라 주세요" : `계정 ${pickedCount}개 만들기`}
            </button>
          </div>
        </div>
      )}
    </ModalTemplate>
  );
}
