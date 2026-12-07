import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";
import { useManageContext } from "../ManageContext";

export default function CreateModal() {
  const { modalId, setModalId, onAccountToggle, onAccountCreate, isPending, nums, studentArr } = useManageContext();

  return (
    <ModalTemplate id="CREATE_ACCOUNT" modalId={modalId} setModalId={setModalId} className="w-[calc(100%-24px)] max-w-[560px]">
      {({ close }) => (
        <div className="max-h-[85dvh] overflow-y-auto p-[16px] sm:p-[32px]">
          <div className="mb-[12px] text-center sm:mb-[20px]">
            <h3 className="text-[1.2rem] font-bold sm:text-[1.5rem]">학생 계정 만들기</h3>
            <p className="mt-1 text-[0.9rem] text-gray-600 sm:text-[1rem]">만들 번호를 눌러 고른 뒤 아래 버튼을 눌러요. (1~40번)</p>
            <p className="mt-1 text-[0.8rem] text-gray-400 sm:text-[0.9rem]">
              처음 비밀번호는 {DEFAULT_STUDENT_PASSWORD}이에요. 학생이 처음 로그인하면(키오스크 포함) 새 비밀번호를 정해요.
            </p>
            <p className="mt-2 text-[0.8rem] text-gray-500 sm:text-[0.9rem]">😴 아직 없음 · ❤️ 고름 · <span className="opacity-50">❤️</span> 이미 있음</p>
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

          <button
            className="btn sticky bottom-0 mt-[16px] w-full bg-orange-300 hover:bg-orange-400"
            onClick={() => onAccountCreate()}
            disabled={isPending('create')}
          >
            {isPending('create') ? "만드는 중..." : "고른 번호 계정 만들기"}
          </button>
        </div>
      )}
    </ModalTemplate>
  );
}
