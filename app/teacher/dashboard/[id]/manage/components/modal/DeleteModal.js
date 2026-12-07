import { useEffect, useState } from "react";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { useStudentNick } from "@/components/realNames/RealNamesProvider";
import { useManageContext } from "../ManageContext";

export default function DeleteModal() {
    const { picked, modalId, setModalId, onAccountDelete, isPending } = useManageContext();
    const nick = useStudentNick();
    const name = picked ? nick(picked) : "";
    const [password, setPassword] = useState("");
    const isOpen = modalId === "DELETE_ACCOUNT";
    // 창을 열 때마다 비밀번호 칸 비우기
    useEffect(() => {
        if (isOpen) setPassword("");
    }, [isOpen, picked?.userId]);
    const submit = (e) => {
        e.preventDefault();
        if (!password || isPending("delete")) return;
        onAccountDelete(password);
    };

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
                    <form onSubmit={submit} className="mt-4">
                        <label className="block text-sm font-semibold text-gray-700" htmlFor="delete-account-password">
                            삭제하려면 선생님 비밀번호를 입력해 주세요.
                        </label>
                        <input
                            id="delete-account-password"
                            type="password"
                            autoComplete="current-password"
                            autoFocus
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="선생님 로그인 비밀번호"
                            className="mt-2 w-full rounded-lg border-2 border-gray-300 px-3 py-2 outline-red-400"
                        />
                        <div className="mt-5 flex justify-end gap-2">
                            <button type="button" className="btn" onClick={() => close()}>취소</button>
                            <button type="submit" disabled={!password || isPending("delete")} className="btn border-0 bg-red-500 text-white hover:bg-red-600 disabled:bg-red-200 disabled:text-white">
                                {isPending("delete") ? "삭제 중..." : "삭제"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </ModalTemplate>
    )
}
