'use client'
// 학급 초기화 모달 (헤더 프로필 메뉴 '초기화'에서 연다): 항목 고르기 → [확인] → 경고 + 교사 비밀번호를 한 화면에서
import { useEffect, useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { RESET_TARGETS } from "@/lib/class/resetTargets";
import { resetClass } from "@/server-action/actions/class/classReset.action";
import { useRealNames } from "@/components/realNames/RealNamesProvider";
import { clearRealNames } from "@/lib/realNames/realNames";

export default function ClassResetModal({ classId, open, onClose }) {
    const [step, setStep] = useState("pick"); // "pick" | "confirm"
    const [picked, setPicked] = useState([]);
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const realNames = useRealNames();

    // 열 때마다 처음부터
    useEffect(() => {
        if (open) { setPicked([]); setPassword(""); setError(""); setStep("pick"); }
    }, [open]);
    const close = () => { if (!busy) onClose(); };
    useEffect(() => {
        if (!open) return undefined;
        const onKey = (e) => { if (e.key === "Escape") close(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    });
    const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const chosen = RESET_TARGETS.filter((t) => picked.includes(t.id));

    const toConfirm = () => {
        if (picked.length === 0) return;
        setPassword("");
        setError("");
        setStep("confirm");
    };

    const run = async (e) => {
        e.preventDefault();
        if (!password) return setError("비밀번호를 입력해 주세요.");
        setBusy(true);
        setError("");
        try {
            const res = await resetClass({ classId, password, targets: picked });
            if (res?.result) {
                // 학생 계정을 지웠으면 이 브라우저에 저장한 실명도 지운다 (같은 아이디로 다시 만든 학생에게 붙지 않게)
                if (picked.includes("students")) {
                    if (realNames?.clear && realNames.classId === classId) realNames.clear();
                    else clearRealNames(classId);
                }
                toast.success(res.message || "초기화했어요.");
                mutate((key) => typeof key === "string" && key.includes(classId)); // 이 학급 화면 데이터 새로 불러오기
                onClose();
            } else {
                setError(res?.message || "초기화하지 못했어요.");
                setPassword("");
            }
        } catch {
            setError("요청 중 오류가 발생했어요. 다시 시도해 주세요.");
        } finally {
            setBusy(false);
        }
    };

    if (!open) return null;
    return (
        <>
            {(
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={close}>
                    <div className="w-full max-w-[440px] max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        {step === "pick" ? (
                            <div>
                                <h2 className="text-xl font-bold">학급 초기화</h2>
                                <p className="mt-1 text-sm text-gray-500">초기화할 항목을 골라 주세요.</p>
                                <ul className="mt-4 space-y-1">
                                    {RESET_TARGETS.map((t) => (
                                        <li key={t.id}>
                                            <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-gray-50">
                                                <input
                                                    type="checkbox"
                                                    className="checkbox checkbox-sm checkbox-error mt-0.5"
                                                    checked={picked.includes(t.id)}
                                                    onChange={() => toggle(t.id)}
                                                />
                                                <span>
                                                    <span className="font-medium">{t.label}</span>
                                                    <span className="block text-xs text-gray-500">{t.desc}</span>
                                                </span>
                                            </label>
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-5 flex justify-end gap-2">
                                    <button type="button" onClick={close} className="btn btn-ghost">취소</button>
                                    <button type="button" onClick={toConfirm} className="btn bg-red-500 text-white hover:bg-red-600" disabled={picked.length === 0}>확인</button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={run}>
                                <div className="flex items-center gap-2 text-red-600">
                                    <ExclamationTriangleIcon className="h-6 w-6" />
                                    <h2 className="text-xl font-bold">정말 초기화할까요?</h2>
                                </div>
                                <p className="mt-2 text-sm text-gray-600">아래 항목이 모두 지워지고 <b>되돌릴 수 없어요.</b></p>
                                <ul className="mt-3 list-disc space-y-1 rounded-lg bg-red-50 py-3 pl-8 pr-3 text-sm font-medium text-red-700">
                                    {chosen.map((t) => <li key={t.id}>{t.label}</li>)}
                                </ul>
                                <label className="mt-5 block text-sm font-medium">선생님 비밀번호</label>
                                <input
                                    type="password"
                                    autoComplete="current-password"
                                    autoFocus
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input input-bordered mt-1 w-full"
                                />
                                {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
                                <div className="mt-5 flex justify-end gap-2">
                                    <button type="button" onClick={() => setStep("pick")} className="btn btn-ghost" disabled={busy}>돌아가기</button>
                                    <button type="submit" className="btn bg-red-500 text-white hover:bg-red-600" disabled={busy || !password}>
                                        {busy ? "초기화하는 중..." : "초기화"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
