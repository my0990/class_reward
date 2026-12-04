'use client'

import { toast } from "react-hot-toast";
import { useState, useEffect } from "react"
import FinishQuestModal from "./finishQuestModal"
import DeleteQuestCardModal from "./deleteQuestCardModal"
import EditQuestModal from "./EditQuestModal"
import ResetQuestModal from "./ResetQuestModal"
import Link from "next/link"
import { useStudentNick } from "@/components/realNames/RealNamesProvider";

export default function QuestDetailTemplate({ classData, studentData, classId, role, questDetailData, setQuestDetailData, setIsDetail }) {
  const nick = useStudentNick(); // 화면용 이름 (실명 보기면 실명, 서버로 보내지 않음)


    // 수정 · 초기화 · 보상 지급 · 삭제 창 중 어느 것이 열려 있는지
    const [modalId, setModalId] = useState(null);
    const [isSelectedAll, setIsSelectedAll] = useState(false);
    const [studentArr, setStudentArr] = useState([]);

    useEffect(() => {
        if (studentData) {


            const updatedData = studentData.map(obj => {
                return { ...obj, isactive: false }; // 새로운 키-값 쌍 추가하여 새로운 객체 반환
            });
            // 로컬 캐시 업데이트
            setStudentArr(updatedData)
        }
    }, [studentData]);

    const onClick = (a) => {
        setStudentArr((prev) => {
            return prev.map(obj =>
                obj._id === a._id ? { ...obj, isactive: !a.isactive } : obj
            );
        });
    }
    const selectAll = () => {
        setIsSelectedAll(true)



        const updatedStudents = studentArr.map(a =>
            questDetailData.finished.includes(a.userId)
                ? a // 제출한 학생은 그대로
                : { ...a, isactive: true } // 제출 안 한 학생만 isActive 변경
        );
        setStudentArr(updatedStudents)

    }
    const clearAll = () => {
        setIsSelectedAll(false)
        setStudentArr((prev) => {
            return prev.map(obj =>
                ({ ...obj, isactive: false }))
        })
    }
    const onFinish = () => {
        if (studentArr.filter((a) => a.isactive === true).length === 0) {
            toast.error('학생을 선택해주세요')

        } else {
            setModalId("FINISH_QUEST");
        }

    }
    const studentCount = studentData.length;
    return (
        <div className="flex justify-center ">

            <div className="text-[1.2rem]  rounded-lg   mt-[32px] text-orange-500 flex flex-col justify-center w-[896px] max-[896px]:w-[744px] max-[744px]:w-[592px] max-[592px]:w-[440px] max-[440px]:w-[288px]">
                <div className="flex justify-between mb-[8px]">
                    {/* 목록으로 (뒤로가기와 같음) */}
                    <button
                        type="button"
                        onClick={() => setIsDetail(false)}
                        aria-label="목록으로"
                        title="목록으로"
                        className="flex h-[48px] w-[48px] items-center justify-center rounded-full bg-white text-black transition-all hover:scale-110 hover:bg-orange-100"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="h-[34px] w-[34px]" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                        </svg>
                    </button>
                    {role === 'teacher' ?
                        <button onClick={() => setModalId("EDIT_QUEST")} className="flex justify-center items-center   bg-white outline-none border-none rounded-full hover:bg-orange-100 transition-all w-[48px] h-[48px] hover:scale-110">
                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" className="p-[4px] w-[40px] h-[40px]">
                                <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125" />
                            </svg>

                        </button> :
                        null
                    }
                </div>
                <div className="bg-orange-100 rounded-lg p-[24px] flex justify-between flex-wrap">
                    <div>
                        <div className="flex items-center">
                            <h1 className="text-[2rem] font-bold mr-[8px]">{questDetailData?.questName}</h1>
                            <div className="flex mr-[16px] text-orange-400 items-center">
                                <svg className="feather feather-user" fill="none" height="24" stroke="orange" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" viewBox="0 0 24 24" width="24" xmlns="http://www.w3.org/2000/svg">
                                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                                    <circle cx="12" cy="7" r="4" />
                                </svg>
                                <span className="font-light">{questDetailData.finished.length}/{studentCount}</span>
                            </div>
                        </div>
                        <h2 className="text-black">{questDetailData?.questGoal}</h2>
                    </div>
                    <div className=" bg-white rounded-lg text-black w-[320px] p-[16px]">
                        <div className="text-[1.5rem] font-bold mb-[4px] text-orange-500">보상</div>
                        {questDetailData?.questReward && <div>- {questDetailData?.questReward}{classData?.currencyName}</div>}
                        {questDetailData?.questExp !==  0 && questDetailData?.questExp  && <div>- {questDetailData?.questExp}경험치</div>}
                        {questDetailData?.questTitle && <div>- 칭호 획득: {questDetailData?.questTitle}</div>}
                    </div>
                </div>
                <div className="mt-[32px]">
                    {role === 'teacher'
                        ? <div className="flex justify-end mb-[8px]">
                            <EditQuestModal classId={classId} currency={{ name: classData.currencyName, emoji: classData.currencyEmoji }} questDetailData={questDetailData} setQuestDetailData={setQuestDetailData} modalId={modalId} setModalId={setModalId} />
                            <div>
                                <button onClick={() => setModalId("RESET_QUEST")} className="btn bg-red-500 text-white mr-[8px]" >초기화</button>
                                <ResetQuestModal classId={classId} questData={questDetailData} setQuestDetailData={setQuestDetailData} modalId={modalId} setModalId={setModalId} />
                                {isSelectedAll
                                    ? <button className="btn bg-orange-500 text-white" onClick={clearAll}>모두 해제</button>
                                    : <button className="btn bg-orange-500 text-white" onClick={selectAll}>모두 선택</button>}
                            </div>
                        </div>
                        : null}
                    {/* 키오스크에서 완료를 신청해 승인 센터에서 확인을 기다리는 학생 */}
                    {questDetailData.pending?.length > 0 && (
                        <div className="mb-[12px] flex flex-wrap items-center gap-[8px] rounded-lg bg-amber-50 px-[12px] py-[8px] text-[1rem] text-amber-900">
                            <span>⏳ 승인 대기 <b>{questDetailData.pending.length}명</b>: 키오스크에서 완료를 신청했어요.</span>
                            <Link prefetch={false} href={`/teacher/dashboard/${classId}/approvals`} className="font-semibold underline">
                                승인 센터로 →
                            </Link>
                        </div>
                    )}
                    <div className="flex flex-wrap justify-start gap-[16px] ">

                        {studentArr.map((a, i) => {
                            if (questDetailData.finished.includes(a.userId)) {
                                return (
                                    <div className="relative" key={a._id}>
                                        <div className="bg-orange-200 text-gray-600 rounded-lg font-bold text-[1.1rem]  flex justify-center items-center  w-[136px] h-[180px] opacity-30">
                                            {a['classNumber']}. {nick(a)}
                                        </div>
                                        <div className="text-red-500 w-[136px] h-[180px] absolute flex justify-center top-0 items-center font-bold text-[1.7rem]">Checked</div>
                                    </div>
                                )
                            }
                            return (


                                <div key={a._id} onClick={(e) => onClick(a)} className={` ${a.isactive ? "bg-orange-400" : undefined} relative bg-orange-200 cursor-pointer text-gray-600 rounded-lg font-bold text-[1.1rem]  flex justify-center items-center  w-[136px] h-[180px]`}>
                                    {a['classNumber']}. {nick(a)}
                                    {questDetailData.pending?.includes(a.userId) && (
                                        <span className="pointer-events-none absolute inset-x-[8px] bottom-[10px] rounded-md bg-amber-400 py-[2px] text-center text-[0.9rem] font-black text-amber-950">
                                            ⏳ 승인 대기
                                        </span>
                                    )}
                                </div>

                                // </label>
                            )
                        })}
                    </div>
                </div>
                {role === "teacher"
                    ? <div>
                        <button className="w-[100%] btn mt-[48px] shadow-none text-white hover:bg-red-600 bg-red-400 border-0  font-bold text-[1.4rem]" onClick={onFinish}>보상 지급</button>
                        <button className="w-[100%] btn mt-[16px] mb-[16px] shadow-none text-white hover:bg-orange-500 bg-orange-300 border-0  font-bold text-[1.4rem]" onClick={() => setModalId("DELETE_QUEST")}>퀘스트 삭제</button>
                    </div>
                    : null
                }

            </div>
            <FinishQuestModal modalId={modalId} setModalId={setModalId} classId={classId} setQuestDetailData={setQuestDetailData} rewardedUserData={studentArr.filter((a) => a.isactive === true)} questData={questDetailData} currencyName={classData.currencyName} clearAll={clearAll}  />
            <DeleteQuestCardModal modalId={modalId} setModalId={setModalId} classId={classId} data={questDetailData} setIsDetail={setIsDetail}/>
        </div>



    )

}