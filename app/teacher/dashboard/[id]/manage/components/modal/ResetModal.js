import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { useStudentNick } from "@/components/realNames/RealNamesProvider";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";
import { useManageContext } from "../ManageContext";

export default function ResetModal() {
    const { picked, modalId, setModalId, onPwdReset, isPending } = useManageContext();
    const nick = useStudentNick();
    const name = picked ? nick(picked) : "";

    return (
        <ModalTemplate id="RESET_ACCOUNT" modalId={modalId} setModalId={setModalId}>
            {({ close }) => (
                <div className="p-6">
                    <h3 className="text-lg font-bold">비밀번호를 초기화할까요?</h3>
                    <p className="mt-2 text-gray-700">
                        <b>{name}</b>{name !== picked?.userId && <span className="text-gray-500"> ({picked?.userId})</span>}
                    </p>
                    <p className="mt-3 rounded-lg bg-gray-100 px-3 py-2 text-sm leading-relaxed text-gray-600">
                        비밀번호가 <b>{DEFAULT_STUDENT_PASSWORD}</b>로 바뀌어요. 학생이 다음에 로그인할 때 새 비밀번호를 정해요.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <button className="btn" onClick={() => close()}>취소</button>
                        <button onClick={onPwdReset} disabled={isPending("reset")} className="btn bg-red-500 text-white hover:bg-red-600">
                            {isPending("reset") ? "초기화 중..." : "초기화"}
                        </button>
                    </div>
                </div>
            )}
        </ModalTemplate>
    )
}
