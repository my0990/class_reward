'use client'
import LoadError from "@/components/ui/common/LoadError";
import DeleteModal from "./components/modal/DeleteModal";
import DetailModal from "./components/modal/DetailModal";
import CreateModal from "./components/modal/CreateModal";
import ResetModal from "./components/modal/ResetModal";
import { useState, useMemo, useEffect, useCallback, useRef, useLayoutEffect } from "react";
import CreateUniqueNickname from "./components/CreateUniqueNickname";
import { useFetchData } from "@/hooks/useFetchData";
import { useLiveStudents } from "@/hooks/useLiveStudents";

import { useParams } from "next/navigation";
import StudentGrid from "./components/studentGrid";
import usePendingAction from "@/hooks/usePendingAction";
import { toast } from "react-hot-toast";
import { ManageProvider } from "./components/ManageContext";
import { AccountInfo, EmptyStudents } from "./components/AccountInfo";
import { printLoginSlips } from "./components/printLoginSlips";
import { useRealNames } from "@/components/realNames/RealNamesProvider";

import { createStudentAccount, deleteStudentAccount, resetPwd } from "@/server-action/actions/account/account.action";
export default function ManageContainer() {
    const params = useParams();
    const classId = params.id;

    const [modalId, setModalId] = useState(null);
    const [picked, setPicked] = useState(null);
    const [studentArr, setStudentArr] = useState({});
    const realNames = useRealNames();

    // 1~40 고정 렌더
    const nums = useMemo(() => Array.from({ length: 40 }, (_, i) => i + 1), []);




    const {
        data: classData,
        isLoading: isClassLoading,
        isError: isClassError,
        mutate: mutateClassData,
    } = useFetchData(classId ? `/api/classData/${classId}` : null);

    const {
        data: studentsData = [],
        isLoading: isStudentsLoading,
        isError: isStudentsError,
        mutate: mutateStudentsData,
    } = useLiveStudents(classId) /* 바뀌었을 때만 다시 불러옴 */;
    const TITLE_NUDGE = 8; // 큰 제목 글자는 보기에 살짝 더 왼쪽이 맞아 보여서 (px)
    // 위쪽 버튼(계정 생성)의 오른쪽 끝 = 표 첫 줄 '계정 삭제' 버튼의 오른쪽 끝, 제목의 왼쪽 끝 = '아이디' 글자의 왼쪽 끝
    const topBarRef = useRef(null);
    const [topBarPad, setTopBarPad] = useState(0);
    useLayoutEffect(() => {
        const bar = topBarRef.current;
        if (!bar) return undefined;
        const measure = () => {
            // 버튼 묶음(칸 너비 전체) 말고 그 안의 마지막 버튼 = '계정 삭제'의 오른쪽 끝
            const del = bar.parentElement?.querySelector("[data-account-actions]")?.lastElementChild;
            if (!del || !del.offsetParent) return setTopBarPad(0); // 휴대폰(카드 보기)에서는 그대로
            const pad = Math.max(0, Math.round(bar.getBoundingClientRect().right - del.getBoundingClientRect().right));
            setTopBarPad((p) => (Math.abs(p - pad) > 1 ? pad : p));
            // 제목 '학생 계정 관리'의 왼쪽 끝 = 표 머리글 '아이디' 글자의 왼쪽 끝
            const title = document.getElementById("manage-title");
            const idHead = bar.parentElement?.querySelector("[data-id-head]");
            if (title) {
                title.style.paddingLeft = "0px";
                const left = idHead?.offsetParent ? Math.max(0, Math.round(idHead.getBoundingClientRect().left - title.getBoundingClientRect().left) - TITLE_NUDGE) : 0;
                title.style.paddingLeft = `${left}px`;
            }
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(bar.parentElement);
        window.addEventListener("resize", measure);
        return () => {
            ro.disconnect();
            window.removeEventListener("resize", measure);
        };
    });


    useEffect(() => {
        if (classData?.studentAccounts) {
            setStudentArr({ ...classData.studentAccounts });
        }
    }, [classData?.studentAccounts]);



    const { runAction, isPending } = usePendingAction();



    const onAccountToggle = useCallback((num) => {
        setStudentArr((prev) => {
            // "생성됨"은 토글 불가
            if (prev[num] === "생성됨") return prev;
            return { ...prev, [num]: prev[num] === true ? false : true };
        });
    }, []);

    // 여러 번호를 한꺼번에 고르기/해제 (이미 만든 번호는 그대로)
    const onAccountPickMany = useCallback((list, on) => {
        setStudentArr((prev) => {
            const next = { ...prev };
            for (const n of list) if (next[n] !== "생성됨") next[n] = on;
            return next;
        });
    }, []);

    const onAccountCreate = () => {
        const accountArr = nums.filter((n) => studentArr[n] === true);
        if (accountArr.length === 0) return; // 아무것도 선택 안 했으면 중단(원하면 메시지)

        runAction("create", async () => {
            // 아이디(별명+번호)와 "생성됨" 표시는 서버가 정한다.
            const data = await createStudentAccount({ accountArr, classId });

            if (!data.result) {
                toast.error(data.message || "계정을 만들지 못했어요.");
                await mutateClassData?.();
                return;
            }

            await mutateClassData?.();
            await mutateStudentsData?.();
            setModalId(null)
            toast.success(data.message || "계정을 만들었어요.");
        })
    }
    const onAccountDelete = () => {
        runAction("delete", async () => {
            const data = await deleteStudentAccount({
                student: picked.userId, classNumber: picked.classNumber, classId: classId
            });

            if (!data.result) {
                toast.error(data.message || "계정을 삭제하지 못했어요.");
                return;
            }

            await mutateClassData?.();
            await mutateStudentsData?.();
            setModalId(null)
            toast.success("계정을 삭제했어요.");
        })

    }

    const onPwdReset = (e) => {

        runAction("reset", async () => {
            const data = await resetPwd({
                 student: picked.userId,
                 classId: classId,
                })

            if (!data.result) {
                toast.error(data.message || "비밀번호를 초기화하지 못했어요.");
                return;
            }

            await mutateClassData?.();
            await mutateStudentsData?.();
            setModalId(null)
            toast.success("비밀번호를 12345678로 초기화했어요.");
        })
    }

    const openModal = (modalId, data = null) => {
        setModalId(modalId);
        if (data) setPicked(data);
    };

    const onResetClick = (a) => openModal("RESET_ACCOUNT", a);
    const onDetailClick = (a) => openModal("DETAIL_ACCOUNT", a);
    const onDeleteClick = (a) => openModal("DELETE_ACCOUNT", a);
    // 창을 열 때마다 고른 번호를 비우고 서버 상태로 시작 (취소했다 다시 열면 이전 선택이 남지 않게)
    const onCreateAccountclick = () => {
        setStudentArr({ ...(classData?.studentAccounts ?? {}) });
        openModal("CREATE_ACCOUNT");
    };


    const isLoading =
        isClassLoading || isStudentsLoading

    const isError =
        isClassError || isStudentsError

    if (isLoading) return <div className="py-10 text-center text-gray-500">학생 목록을 불러오고 있어요...</div>;
    if (isError) return <LoadError />;
    // ✅ 로딩/에러 둘 다 아니어도 classData 자체가 없을 수 있음(예: 학급이 삭제된 경우) —
    // 방어 없이 바로 destructure하면 여기서 렌더링이 통째로 크래시남
    if (!classData) return <div className="py-10 text-center text-gray-500">학급 정보를 찾을 수 없어요.</div>;

    const { currencyEmoji, currencyName, expTable } = classData;
    const allCreated = nums.every((n) => classData.studentAccounts?.[n] === "생성됨");
    const { startExp, commonDifference } = expTable;

    // ✅ manage 트리 전체(StudentGrid + 모달 4개)가 공유하는 상태/액션을 한 곳에 모음.
    // 각 자식은 이제 이 중 필요한 것만 useManageContext()로 꺼내 쓰고, 컨테이너는
    // 모달마다 다른 조합의 props를 일일이 릴레이하지 않는다.
    const manageContextValue = {
        modalId,
        setModalId,
        picked,
        setPicked,
        studentArr,
        nums,
        currencyEmoji,
        currencyName,
        startExp,
        commonDifference,
        studentsData,
        isPending,
        onAccountToggle,
        onAccountPickMany,
        onAccountCreate,
        onAccountDelete,
        onPwdReset,
        onResetClick,
        onDetailClick,
        onDeleteClick,
    };

    return (
        <ManageProvider value={manageContextValue}>
            <div>
                <div>
                    <div>
                        {classData?.uniqueNickname
                            ? <div className="overflow-x-auto">
                                <AccountInfo uniqueNickname={classData.uniqueNickname} />
                                {studentsData.length === 0 ? (
                                    <EmptyStudents onCreate={onCreateAccountclick} />
                                ) : (
                                    <>
                                        {/* 오른쪽 끝을 아래 표의 마지막 버튼 오른쪽 끝에 맞춤 (표 칸 너비에 따라 달라서 재서 맞춤) */}
                                        <div ref={topBarRef} className="flex flex-wrap justify-end gap-2" style={{ paddingRight: topBarPad }}>
                                            <button
                                                className="rounded-lg border-2 border-orange-300 bg-white p-[8px] font-bold text-orange-600 hover:bg-orange-50"
                                                onClick={() => printLoginSlips({ students: studentsData, names: realNames.names })}
                                            >
                                                🖨️ 로그인 안내 쪽지
                                            </button>
                                            <button
                                                className="rounded-lg bg-orange-300 p-[8px] font-bold hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
                                                onClick={onCreateAccountclick}
                                                disabled={allCreated}
                                            >
                                                {allCreated ? "40명 모두 만들었어요" : "+ 학생 계정 만들기"}
                                            </button>
                                        </div>
                                        <StudentGrid />
                                    </>
                                )}
                            </div>
                            : <CreateUniqueNickname classId={classId} />}
                    </div>
                </div>
                <CreateModal />
                <DeleteModal />
                <ResetModal />
                <DetailModal />
            </div>
        </ManageProvider>
    )
}
