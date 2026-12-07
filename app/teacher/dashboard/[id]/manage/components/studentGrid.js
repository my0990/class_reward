"use client";

import { useManageContext } from "./ManageContext";
import RepToggle from "./RepToggle";
import EditableText from "./card/EditableText";
import { useEffect, useRef, useState } from "react";
import { QuestionMarkCircleIcon } from "@heroicons/react/20/solid";
import { useParams } from "next/navigation";
import { mutate } from "swr";
import { toast } from "react-hot-toast";
import { updateStudentProfileByTeacher } from "@/server-action/actions/account/studentProfile.action";
import { useStudentNick, useRealNames } from "@/components/realNames/RealNamesProvider";
import { cleanName, MAX_NAME } from "@/lib/realNames/realNames";

// 비밀번호 초기화·계정 삭제 버튼
// 컴포넌트 안에서 만들면 목록이 새로 그려질 때마다(대표 지정 등) 버튼이 새로 생겨서
// daisyUI 버튼의 등장 애니메이션 때문에 떨리는 것처럼 보인다 → 밖에 둔다
function ActionButtons({ student, compact, onResetClick, onDeleteClick }) {
    return (
        <div data-account-actions={compact ? undefined : ""} className={`flex justify-center ${compact ? "gap-[6px]" : "gap-[8px]"}`}>
            <button
                onClick={() => onResetClick(student)}
                className={`btn border-0 bg-green-500 text-white ${compact ? "btn-sm text-[0.75rem]" : "text-[0.8rem]"}`}
            >
                비밀번호<br />초기화
            </button>
            <button
                onClick={() => onDeleteClick(student)}
                className={`btn border-0 bg-red-500 text-white ${compact ? "btn-sm text-[0.75rem]" : "text-[0.8rem]"}`}
            >
                계정<br />삭제
            </button>
        </div>
    );
}

// PC·태블릿: 표 / 휴대폰(640px 미만): 학생마다 카드
export default function StudentGrid() {
  const nick = useStudentNick(); // 화면용 이름 (실명 보기면 실명). 별명 고치는 칸에는 쓰지 않음
    const { currencyEmoji, currencyName, studentsData, onDetailClick, onResetClick, onDeleteClick } = useManageContext();
    const { id: classId } = useParams();
    const realNames = useRealNames();
    // 이름 칸: Enter·Tab·↓로 다음 학생, Shift+Tab·↑로 이전 학생 이름 칸을 바로 열기 (t: 같은 줄을 다시 열 때도 바뀌게)
    const [nameEdit, setNameEdit] = useState(null); // { idx, t }
    const moveName = (i, dir) => {
        const next = i + dir;
        if (next >= 0 && next < (studentsData?.length ?? 0)) setNameEdit({ idx: next, t: Date.now() });
    };

    // 이름(실명): 이 브라우저에만 저장, 서버로 보내지 않음
    const saveRealName = (student, value) => {
        const name = cleanName(value);
        const next = { ...realNames.names };
        if (name) next[student.userId] = name;
        else delete next[student.userId];
        realNames.setNames(next);
        return true;
    };

    // 표에서 별명을 눌러 바로 고치기
    const saveNickname = async (student, value) => {
        const r = await updateStudentProfileByTeacher({ classId, userId: student.userId, profileNickname: value });
        if (!r?.result) {
            toast.error(r?.message || "수정하지 못했어요.");
            return false;
        }
        await mutate(`/api/students/${classId}`);
        toast.success("별명을 바꿨어요.");
        return true;
    };

    return (
        <>
            {/* PC·태블릿 */}
            <div className="hidden overflow-x-auto sm:block">
                <table className="table text-[1.1rem] lg:text-[1.2rem]">
                    <thead>
                        <tr className="text-center text-[1.1rem] lg:text-[1.2rem]">
                            <th><span data-id-head>아이디</span></th>
                            <th>별명</th>
                            <th>
                                <span className="inline-flex items-center gap-1">
                                    이름
                                    <NameInfo />
                                </span>
                            </th>
                            <th>{currencyEmoji} 가진 {currencyName}</th>
                            <th title="대표는 친구에게 화폐 지급·회수를 신청할 수 있어요 (승인 센터에서 확인)">⭐ 대표</th>
                            <th>계정 관리</th>
                        </tr>
                    </thead>
                    <tbody className="text-center">
                        {studentsData?.map((a, i) => (
                            <tr key={a.userId}>
                                <td onClick={() => onDetailClick(a)} className="cursor-pointer rounded-xl transition-all hover:bg-orange-200">{a.userId}</td>
                                <td className="p-[4px]">
                                    <EditableText
                                        value={a.profileNickname ?? ""}
                                        maxLength={20}
                                        placeholder="별명"
                                        onSave={(v) => saveNickname(a, v)}
                                        className="mx-auto flex h-[36px] w-full max-w-[200px] items-center justify-center rounded-lg px-[8px] pr-[24px] text-center"
                                    />
                                </td>
                                <td className="p-[4px]">
                                    <EditableText
                                        value={realNames.names?.[a.userId] ?? ""}
                                        maxLength={MAX_NAME}
                                        placeholder="이름"
                                        onSave={(v) => saveRealName(a, v)}
                                        onMove={(dir) => moveName(i, dir)}
                                        startEditing={nameEdit?.idx === i ? nameEdit.t : 0}
                                        className="mx-auto flex h-[36px] w-full max-w-[160px] items-center justify-center rounded-lg px-[8px] pr-[24px] text-center"
                                    />
                                </td>
                                <td>{a.money}{currencyName}</td>
                                <td>
                                    <RepToggle student={a} />
                                </td>
                                <td className="p-[8px]">
                                    <ActionButtons student={a} onResetClick={onResetClick} onDeleteClick={onDeleteClick} />
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* 휴대폰 */}
            <ul className="mt-[8px] flex flex-col gap-[10px] sm:hidden">
                {studentsData?.map((a) => (
                    <li key={a.userId} className="flex items-center justify-between gap-[8px] rounded-xl bg-white p-[12px] shadow-sm">
                        <button type="button" onClick={() => onDetailClick(a)} className="min-w-0 flex-1 text-left">
                            <div className="truncate font-bold text-orange-600">{a.userId}</div>
                            <div className="truncate text-[0.85rem] text-gray-500">{nick(a)}</div>
                            <div className="text-[0.9rem]">{currencyEmoji} {a.money}{currencyName}</div>
                        </button>
                        <div className="flex flex-col items-end gap-[8px]">
                            <RepToggle student={a} compact />
                            <ActionButtons student={a} compact onResetClick={onResetClick} onDeleteClick={onDeleteClick} />
                        </div>
                    </li>
                ))}
            </ul>
        </>
    )
}

/** 이름 열 머리글의 ? : 누르면 '서버에 저장되지 않아요' 안내 (바깥을 누르거나 Esc로 닫기) */
function NameInfo() {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => !ref.current?.contains(e.target) && setOpen(false);
        const onKey = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("pointerdown", onDown);
        window.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("pointerdown", onDown);
            window.removeEventListener("keydown", onKey);
        };
    }, [open]);
    return (
        <span ref={ref} className="relative inline-flex">
            <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-label="이름 저장 안내"
                aria-expanded={open}
                className="rounded-full text-gray-900 transition hover:scale-110 hover:text-gray-700"
            >
                <QuestionMarkCircleIcon className="h-5 w-5" />
            </button>
            {open && (
                <span
                    role="tooltip"
                    className="absolute left-1/2 top-full z-30 mt-2 w-[240px] -translate-x-1/2 whitespace-normal break-keep rounded-xl bg-gray-900 px-3 py-2 text-left text-[0.85rem] font-normal leading-relaxed text-white shadow-lg"
                >
                    이름은 <b>이 컴퓨터의 브라우저에만</b> 저장되고 서버에는 저장되지 않아요. 다른 컴퓨터에서는 다시 넣어야 해요.
                    <span className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[7px] border-b-[7px] border-x-transparent border-b-gray-900" />
                </span>
            )}
        </span>
    );
}
