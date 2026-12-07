'use client'
// 학생 아이디 앞부분 정하기 (학급마다 한 번, 정하면 바꿀 수 없음) — 학생 아이디 = 앞부분 + 번호
import { toast } from "react-hot-toast";
import { useState } from "react"
import { mutate } from "swr";
import { checkUniqueNickname, checkUniqueNicknameAvailable } from "@/server-action/actions/account/account.action";
import { withIGa } from "@/util/text/josa";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";

const EXAMPLE = "꿈틀";
// 서버 규칙(account.service NICKNAME_RULE)과 같게
const RULE = /^[A-Za-z가-힣]{2,10}$/;

// 숫자·띄어쓰기·특수문자 안내 (없으면 "")
function badCharMessage(v) {
    const t = v.trim();
    if (/\d/.test(t)) return "숫자는 쓸 수 없어요. 뒤에 번호가 붙기 때문이에요.";
    if (/\s/.test(v)) return "띄어쓰기는 쓸 수 없어요."; // 앞뒤 띄어쓰기도 막음
    // 한글 자모(ㄱ, ㅏ)는 입력 중일 수 있으니 허용
    if (/[^A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ]/.test(t)) return "특수문자는 쓸 수 없어요. 한글이나 영어만 써 주세요.";
    return "";
}

export default function CreateUniqueNickname({ classId }) {
    const [value, setValue] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [reveal, setReveal] = useState(false);
    // 중복 확인 결과: { value, ok, message } — 입력을 바꾸면 다시 확인해야 함
    const [checked, setChecked] = useState(null);
    const [isChecking, setIsChecking] = useState(false);

    // 공통 입력 검사: 문제 있으면 안내 문구, 괜찮으면 null
    const validate = (v) => {
        const bad = badCharMessage(value); // 다듬기 전 값으로 검사 (앞뒤 띄어쓰기 포함)
        if (bad) return bad;
        if (!v) return "아이디 앞부분을 입력해 주세요.";
        if (/\d/.test(v)) return "숫자는 쓸 수 없어요. 뒤에 번호가 붙기 때문이에요.";
        if (!RULE.test(v)) return "한글 또는 영어로 2~10자를 써 주세요. 띄어쓰기·특수문자는 쓸 수 없어요.";
        return null;
    };

    const onCheck = async () => {
        if (isChecking) return;
        const v = value.trim();
        const msg = validate(v);
        if (msg) return setError(msg);
        setIsChecking(true);
        try {
            const data = await checkUniqueNicknameAvailable({ uniqueNickname: v, classId });
            if (data?.result) setChecked({ value: v, ok: data.available, message: data.message });
            else setError(data?.message || "중복 확인을 하지 못했어요.");
        } catch {
            setError("잠시 문제가 생겼어요. 다시 시도해 주세요.");
        } finally {
            setIsChecking(false);
        }
    };

    const onSubmit = async (e) => {
        e?.preventDefault();
        if (isLoading) return;
        // 앞뒤 공백 제거: 한 번 정하면 못 바꾸므로, 공백이 학생 아이디에 영원히 남지 않게
        const v = value.trim();
        const msg = validate(v);
        if (msg) return setError(msg);
        if (checked?.value !== v || !checked.ok) return setError("먼저 중복 확인을 해 주세요.");
        setIsLoading(true);
        try {
            const data = await checkUniqueNickname({ uniqueNickname: v, classId });
            if (data?.result === true) {
                toast.success("학생 아이디 앞부분을 정했어요.");
                mutate(`/api/classData/${classId}`);
                return;
            }
            setChecked(null);
            setError(data?.message || `${withIGa(`'${v}'`)} 이미 쓰이고 있어요. 다른 앞부분을 정해 주세요.`);
        } catch {
            // 네트워크 오류 등: 버튼이 계속 막히지 않게
            setError("잠시 문제가 생겼어요. 다시 시도해 주세요.");
        } finally {
            setIsLoading(false);
        }
    };

    // 지금 입력값이 중복 확인을 통과했는지
    const passed = !!checked?.ok && checked.value === value.trim();
    const failed = !!checked && !checked.ok && checked.value === value.trim();
    const preview = RULE.test(value.trim()) ? value.trim() : EXAMPLE;

    return (
        <section className="rounded-2xl bg-white p-[16px] text-[1rem] leading-relaxed text-gray-700 sm:p-[28px] sm:text-[1.1rem]">
            <h2 className="text-[1.3rem] font-extrabold text-gray-800 sm:text-[1.6rem]">학생 아이디 앞부분 정하기</h2>
            <p className="mt-1 text-gray-500">학생 계정을 만들기 전에 한 번만 정해요.</p>

            {/* 아이디 만들어지는 방식 */}
            <div className="mt-5 rounded-xl bg-orange-50 p-4">
                <p className="font-bold text-gray-800">학생 아이디 = 앞부분 + 번호</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[1.05rem]">
                    <span className="rounded-lg bg-white px-3 py-1 font-bold text-orange-600 ring-1 ring-orange-200">{EXAMPLE}</span>
                    <span>+</span>
                    <span className="rounded-lg bg-white px-3 py-1 font-bold text-green-600 ring-1 ring-green-200">1번</span>
                    <span>→</span>
                    <span className="font-bold">
                        <span className="text-orange-600">{EXAMPLE}</span><span className="text-green-600">1</span>
                    </span>
                    <span className="text-gray-500">(그다음은 {EXAMPLE}2, {EXAMPLE}3 …)</span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-[0.95rem]">
                    <span>맞혀 보기: 앞부분이 <b className="text-orange-600">{EXAMPLE}</b>, 번호가 <b className="text-green-600">7번</b>이면?</span>
                    {reveal ? (
                        <b><span className="text-orange-600">{EXAMPLE}</span><span className="text-green-600">7</span></b>
                    ) : (
                        <button type="button" onClick={() => setReveal(true)} className="rounded-md bg-gray-200 px-3 py-0.5 text-sm text-gray-600 hover:bg-gray-300">
                            정답 보기
                        </button>
                    )}
                </div>
            </div>

            {/* 꼭 알아 두기 */}
            <ul className="mt-5 space-y-2">
                <li className="rounded-lg bg-red-50 px-3 py-2 font-bold text-red-600">한 번 정하면 바꿀 수 없어요.</li>
                <li className="flex gap-2"><span className="text-orange-500">•</span>한글 또는 영어 2~10자로 써요. 숫자·띄어쓰기·특수문자는 쓸 수 없어요.</li>
                <li className="flex gap-2"><span className="text-orange-500">•</span>다른 선생님이 이미 쓰는 앞부분은 쓸 수 없어요.</li>
                <li className="flex gap-2">
                    <span className="text-orange-500">•</span>
                    <span>
                        학생은 아이디와 비밀번호로 로그인해요. 처음 비밀번호는 <b>{DEFAULT_STUDENT_PASSWORD}</b>이고, 처음 로그인할 때 학생이 새 비밀번호를 정해요.
                    </span>
                </li>
            </ul>

            {/* 입력 */}
            <form onSubmit={onSubmit} className="mx-auto mt-7 flex max-w-[360px] flex-col gap-2">
                <div className="flex gap-2">
                    <input
                        value={value}
                        onChange={(e) => {
                            const next = e.target.value;
                            setValue(next);
                            // 쓸 수 없는 글자는 입력하는 즉시 알려 준다 (글자 수는 중복 확인 때 검사)
                            setError(badCharMessage(next));
                            setChecked(null);
                        }}
                        maxLength={10}
                        placeholder="예: 꿈틀"
                        aria-label="학생 아이디 앞부분"
                        className="min-w-0 flex-1 rounded-xl border-2 border-gray-300 p-3 text-center text-[1.1rem] outline-orange-400"
                    />
                    <button
                        type="button"
                        onClick={onCheck}
                        disabled={isChecking || !value.trim() || passed || failed}
                        className={`shrink-0 rounded-xl border-2 px-4 font-bold ${passed
                            ? "border-green-500 bg-green-500 text-white"
                            : failed
                            ? "border-red-500 bg-red-500 text-white"
                            : "border-orange-400 text-orange-500 hover:bg-orange-50 disabled:opacity-50"}`}
                    >
                        {isChecking ? "확인 중..." : passed ? "✓ 사용 가능" : failed ? "✕ 사용 불가" : "중복 확인"}
                    </button>
                </div>
                <p className="text-center text-sm text-gray-500">
                    학생 아이디: {preview}1, {preview}2, {preview}3 …
                </p>
                {checked && !checked.ok && !error && (
                    <p className="text-center text-sm font-semibold text-red-500">{checked.message}</p>
                )}
                {error && <p className="text-center text-sm font-semibold text-red-500">{error}</p>}
                <button type="submit" disabled={isLoading || !checked?.ok} className="rounded-xl bg-orange-400 p-3 font-bold text-white hover:bg-orange-500 disabled:opacity-60">
                    {isLoading ? "정하는 중..." : "확인"}
                </button>
            </form>
        </section>
    )
}
