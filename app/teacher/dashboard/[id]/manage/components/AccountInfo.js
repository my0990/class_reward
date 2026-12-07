'use client'
export const LOGIN_SITE = "kkyul.kr";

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
