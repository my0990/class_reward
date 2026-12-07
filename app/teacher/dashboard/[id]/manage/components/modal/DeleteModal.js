import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { useStudentNick } from "@/components/realNames/RealNamesProvider";
import { useManageContext } from "../ManageContext";

export default function DeleteModal() {
    const { picked, modalId, setModalId, onAccountDelete, isPending } = useManageContext();
    const nick = useStudentNick();
    const name = picked ? nick(picked) : "";

    return (
        <ModalTemplate id="DELETE_ACCOUNT" modalId={modalId} setModalId={setModalId}>
            {({ close }) => (
                <div className="p-6">
                    <h3 className="text-lg font-bold">계정을 삭제할까요?</h3>
                    <p className="mt-2 text-gray-700">
                        <b>{name}</b>{name !== picked?.userId && <span className="text-gray-500"> ({picked?.userId})</span>}
                    </p>
                    <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold leading-relaxed text-red-600">
                        삭제하면 이 학생의 화폐·아이템·거래 기록이 모두 사라지고 되돌릴 수 없어요.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <button className="btn" onClick={() => close()}>취소</button>
                        <button onClick={onAccountDelete} disabled={isPending("delete")} className="btn bg-red-500 text-white hover:bg-red-600">
                            {isPending("delete") ? "삭제 중..." : "삭제"}
                        </button>
                    </div>
                </div>
            )}
        </ModalTemplate>
    )
}
