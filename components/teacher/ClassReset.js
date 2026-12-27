'use client'
// 학급 초기화: 항목 고르기 → 교사 비밀번호 → 한 번 더 확인
import { useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { RESET_TARGETS } from "@/lib/class/resetTargets";
import { resetClass } from "@/server-action/actions/class/classReset.action";

const GROUPS = ["학생", "학급"];

export default function ClassReset({ classId }) {
    const [step, setStep] = useState(null); // null | "pick" | "confirm"
    const [picked, setPicked] = useState([]);
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const open = () => { setPicked([]); setPassword(""); setError(""); setStep("pick"); };
    const close = () => { if (!busy) setStep(null); };
    const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
    const chosen = RESET_TARGETS.filter((t) => picked.includes(t.id));
    // 학생 계정 전체 삭제를 고르면 학생 화폐·경험치·칭호·아이템은 계정과 함께 지워진다
    const deletesStudents = picked.includes("students");

    const toConfirm = (e) => {
        e.preventDefault();
        if (picked.length === 0) return setError("초기화할 항목을 골라 주세요.");
        if (!password) return setError("비밀번호를 입력해 주세요.");
        setError("");
        setStep("confirm");
    };

    const run = async () => {
        setBusy(true);
        try {
            const res = await resetClass({ classId, password, targets: picked });
            if (res?.result) {
                toast.success(res.message || "초기화했어요.");
                mutate((key) => typeof key === "string" && key.includes(classId)); // 이 학급 화면 데이터 새로 불러오기
                setStep(null);
            } else {
                setError(res?.message || "초기화하지 못했어요.");
                setStep("pick"); // 비밀번호가 틀렸으면 다시 입력
            }
        } catch {
            setError("요청 중 오류가 발생했어요. 다시 시도해 주세요.");
            setStep("pick");
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <div className="mt-[40px] rounded-xl border border-red-200 p-4 max-w-[400px]">
                <h3 className="font-bold text-red-600">학급 초기화</h3>
                <p className="mt-1 text-sm text-gray-500">학생 화폐, 퀘스트, 학급 온도계 등을 골라서 처음 상태로 되돌립니다. 되돌릴 수 없어요.</p>
                <button type="button" onClick={open} className="mt-3 rounded-lg border border-red-400 px-3 py-1 text-sm text-red-500 hover:bg-red-50">
                    초기화하기
                </button>
            </div>

            {step && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={close}>
                    <div className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        {step === "pick" ? (
                            <form onSubmit={toConfirm}>
                                <h2 className="text-xl font-bold">학급 초기화</h2>
                                <p className="mt-1 text-sm text-gray-500">초기화할 항목을 골라 주세요.</p>
                                {GROUPS.map((g) => (
                                    <div key={g} className="mt-4">
                                        <div className="text-xs font-semibold text-gray-400">{g}</div>
                                        <ul className="mt-1 space-y-1">
                                            {RESET_TARGETS.filter((t) => t.group === g).map((t) => {
                                                const covered = deletesStudents && t.group === "학생" && t.id !== "students";
                                                return (
                                                    <li key={t.id}>
                                                        <label className={`flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-gray-50 ${covered ? "opacity-40" : ""}`}>
                                                            <input
                                                                type="checkbox"
                                                                className={`checkbox checkbox-sm mt-0.5 ${t.danger ? "checkbox-error" : "checkbox-warning"}`}
                                                                checked={covered || picked.includes(t.id)}
                                                                disabled={covered}
                                                                onChange={() => toggle(t.id)}
                                                            />
                                                            <span>
                                                                <span className={`font-medium ${t.danger ? "text-red-600" : ""}`}>{t.label}</span>
                                                                <span className="block text-xs text-gray-500">{t.desc}</span>
                                                            </span>
                                                        </label>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                ))}
                                <label className="mt-5 block text-sm font-medium">선생님 비밀번호</label>
                                <input
                                    type="password"
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="input input-bordered mt-1 w-full"
                                />
                                {error && <p className="mt-2 text-sm text-red-500">{error}</p>}
                                <div className="mt-5 flex justify-end gap-2">
                                    <button type="button" onClick={close} className="btn btn-ghost">취소</button>
                                    <button type="submit" className="btn bg-red-500 text-white hover:bg-red-600" disabled={picked.length === 0}>다음</button>
                                </div>
                            </form>
                        ) : (
                            <div>
                                <div className="flex items-center gap-2 text-red-600">
                                    <ExclamationTriangleIcon className="h-6 w-6" />
                                    <h2 className="text-xl font-bold">정말 초기화할까요?</h2>
                                </div>
                                <p className="mt-2 text-sm text-gray-600">아래 항목이 모두 지워지고 <b>되돌릴 수 없어요.</b></p>
                                <ul className="mt-3 list-disc space-y-1 rounded-lg bg-red-50 py-3 pl-8 pr-3 text-sm">
                                    {chosen.map((t) => <li key={t.id} className={t.danger ? "font-bold text-red-600" : ""}>{t.label}</li>)}
                                </ul>
                                <div className="mt-5 flex justify-end gap-2">
                                    <button type="button" onClick={() => setStep("pick")} className="btn btn-ghost" disabled={busy}>돌아가기</button>
                                    <button type="button" onClick={run} className="btn bg-red-500 text-white hover:bg-red-600" disabled={busy}>
                                        {busy ? "초기화하는 중..." : "초기화"}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}
