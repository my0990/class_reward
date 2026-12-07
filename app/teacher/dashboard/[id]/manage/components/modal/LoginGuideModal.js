'use client'
// 학생 로그인 안내 화면 (TV·전자칠판에 띄워 두고 함께 보기)
// - QR: 학생 로그인 화면으로 바로 이동
// - 아이디 = 우리 반 앞부분 + 번호, 처음 비밀번호, 첫 로그인 때 새 비밀번호 정하기
import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { DEFAULT_STUDENT_PASSWORD, STUDENT_PASSWORD_MIN } from "@/lib/auth/studentPassword";

const SITE = "kkyul.kr";
// QR을 찍으면 첫 화면을 거치지 않고 바로 학생 로그인 화면으로
const LOGIN_URL = `https://${SITE}/auth/login/student`;

export default function LoginGuideModal({ modalId, setModalId, uniqueNickname }) {
    const boxRef = useRef(null);
    const [isFull, setIsFull] = useState(false);
    const prefix = uniqueNickname || "꿈틀";

    useEffect(() => {
        const onChange = () => setIsFull(!!document.fullscreenElement);
        document.addEventListener("fullscreenchange", onChange);
        return () => document.removeEventListener("fullscreenchange", onChange);
    }, []);

    const toggleFull = () => {
        if (document.fullscreenElement) document.exitFullscreen?.();
        else boxRef.current?.requestFullscreen?.().catch(() => {});
    };

    return (
        <ModalTemplate
            id="LOGIN_GUIDE"
            modalId={modalId}
            setModalId={setModalId}
            onClose={() => document.fullscreenElement && document.exitFullscreen?.()}
            className="w-[calc(100%-24px)] max-w-[960px]"
        >
            {() => (
                <div ref={boxRef} className={`relative overflow-y-auto bg-white p-[20px] sm:p-[36px] ${isFull ? "flex h-full flex-col justify-center" : "max-h-[90dvh] rounded-2xl"}`}>
                    {/* 전체 화면 끄기: 전체 화면일 때만 오른쪽 위 (평소엔 창의 닫기 버튼과 겹치지 않게 아래에 둔다) */}
                    {isFull && (
                        <button
                            type="button"
                            onClick={toggleFull}
                            className="absolute right-[28px] top-[24px] z-10 rounded-lg bg-white px-4 py-2 text-base font-semibold text-gray-500 ring-1 ring-gray-200 hover:bg-gray-50"
                        >
                            전체 화면 끄기
                        </button>
                    )}

                    {/* QR과 안내를 가운데로 모아서 오른쪽이 비지 않게 */}
                    <div className={`mx-auto flex w-fit max-w-full flex-col items-center md:flex-row md:items-center ${isFull ? "gap-[32px] md:gap-[64px]" : "gap-[24px] md:gap-[40px]"}`}>
                        {/* QR */}
                        <div className="flex shrink-0 flex-col items-center gap-2">
                            <div className="rounded-2xl bg-white p-3 ring-4 ring-orange-300">
                                <QRCodeSVG
                                    value={LOGIN_URL}
                                    size={512}
                                    level="M"
                                    marginSize={1}
                                    className={isFull ? "h-[min(55vh,38vw)] w-[min(55vh,38vw)]" : "h-[200px] w-[200px] sm:h-[240px] sm:w-[240px]"}
                                />
                            </div>
                            <p className={`text-center text-gray-600 ${isFull ? "text-[1.3rem]" : "text-[0.95rem]"}`}>
                                카메라로 찍으면 <b>학생 로그인</b> 화면이 열려요
                            </p>
                        </div>

                        {/* 순서 */}
                        <ol className={`flex flex-col leading-relaxed text-gray-700 ${isFull ? "max-w-[720px] gap-[22px] text-[1.3rem] sm:text-[1.7rem]" : "max-w-[560px] gap-[14px] text-[1.05rem] sm:text-[1.2rem]"}`}>
                            <Step n={1} title="학생 로그인 화면 열기">
                                QR을 찍거나, 주소창에 <b className="text-orange-600">{SITE}</b>를 쓰고 <b>[학생 로그인]</b>을 눌러요.
                            </Step>
                            <Step n={2} title="아이디 쓰기">
                                우리 반 고유 아이디{" "}
                                <b className="rounded-lg bg-orange-50 px-2 py-0.5 text-[1.15em] text-orange-600 ring-1 ring-orange-200">{prefix}</b>
                                {" "}뒤에 <b className="text-green-600">내 번호</b>를 붙여 써요.
                                <span className="mt-2 grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-1 rounded-xl bg-gray-50 px-4 py-2 text-[0.92em]">
                                    <span className="text-gray-500">3번이면</span><span>→</span>
                                    <b><span className="text-orange-600">{prefix}</span><span className="text-green-600">3</span></b>
                                    <span className="text-gray-500">12번이면</span><span>→</span>
                                    <b><span className="text-orange-600">{prefix}</span><span className="text-green-600">12</span></b>
                                </span>
                                <span className="mt-1 block text-[0.95em] text-gray-500">띄어쓰기 없이 붙여 써요. 번호 앞에 0을 쓰지 않아요. ({prefix}03 ✕)</span>
                            </Step>
                            <Step n={3} title="비밀번호 쓰기">
                                처음 비밀번호는 <b className="text-[1.15em] tracking-wider">{DEFAULT_STUDENT_PASSWORD}</b>이에요.
                            </Step>
                            <Step n={4} title="나만의 비밀번호 정하기">
                                처음 로그인하면 새 비밀번호를 정해요. ({STUDENT_PASSWORD_MIN}자리 이상)
                                <br />
                                <span className="text-[0.95em] text-gray-500">친구에게 알려 주지 않아요. 잊어버리면 선생님께 말해요.</span>
                            </Step>
                        </ol>
                    </div>

                    {!isFull && (
                        <div className="mt-[20px] flex justify-end max-sm:hidden">
                            <button
                                type="button"
                                onClick={toggleFull}
                                className="rounded-lg px-3 py-1.5 text-sm font-semibold text-gray-500 ring-1 ring-gray-200 hover:bg-gray-50"
                            >
                                전체 화면으로 보기
                            </button>
                        </div>
                    )}
                </div>
            )}
        </ModalTemplate>
    );
}

function Step({ n, title, children }) {
    return (
        <li className="flex gap-3">
            <span className="flex h-[1.7em] w-[1.7em] shrink-0 items-center justify-center rounded-full bg-orange-400 font-bold text-white">{n}</span>
            <div className="min-w-0">
                <div className="font-bold text-gray-900">{title}</div>
                <div>{children}</div>
            </div>
        </li>
    );
}
