'use client'
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";

export const LOGIN_SITE = "kkyul.kr";

/** 표 위 한 줄 안내: 학생 아이디 규칙 · 처음 비밀번호 · 로그인 주소 */
export function AccountInfo({ uniqueNickname }) {
    return (
        <div className="mb-[12px] flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-white/70 px-[14px] py-[10px] text-[0.9rem] text-gray-600 sm:text-[0.95rem]">
            <span>
                학생 아이디 <b className="text-orange-600">{uniqueNickname}</b> + 번호
                <span className="text-gray-400"> (예: {uniqueNickname}1)</span>
            </span>
            <span>처음 비밀번호 <b className="text-gray-800">{DEFAULT_STUDENT_PASSWORD}</b></span>
            <span>로그인 주소 <b className="text-gray-800">{LOGIN_SITE}</b></span>
        </div>
    );
}

/** 학생 계정이 하나도 없을 때 */
export function EmptyStudents({ onCreate }) {
    return (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-white px-4 py-12 text-center">
            <div className="text-[2.5rem]">😴</div>
            <p className="text-[1.15rem] font-bold text-gray-800">아직 학생 계정이 없어요</p>
            <p className="text-gray-500">우리 반 학생 수만큼 계정을 만들어 주세요.</p>
            <button onClick={onCreate} className="mt-2 rounded-xl bg-orange-400 px-6 py-3 font-bold text-white hover:bg-orange-500">
                + 학생 계정 만들기
            </button>
        </div>
    );
}
