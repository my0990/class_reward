"use client";

import LoadError from "@/components/ui/common/LoadError";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useFetchData } from "@/hooks/useFetchData";
import { useStudentRefresh } from "@/hooks/useLiveInterval";
import { teacherNav, studentNav, studentRepNav } from "@/config/navConfig";
import HomeBtn from "./components/HomeBtn";
import ClassSwitcher from "./components/ClassSwitcher";
import HeaderNav from "./components/HeaderNav";
import UserInfo from "./components/userInfo";
import DropDown from "./components/dropdown";
import UserIcon from "./components/UserIcon";
import { useNoticeBadge } from "@/hooks/useNoticeBadge";
import { usePendingApprovals } from "@/hooks/usePendingApprovals";
export default function HeaderContainer({ classId }) {
    const pathname = usePathname();
    // kiosk route면 헤더 숨김 (기존 로직 유지)

    const {
        data: classData,
        isLoading: isClassLoading,
        isError: isClassError,
      } = useFetchData( `/api/classData/${classId}`);
    
      const {
        data: userData,
        isLoading: isUserLoading,
        isError: isUserError,
      } = useFetchData(`/api/user`, useStudentRefresh());

    // 새 공지 표시 (교사만)
    const { hasNew: hasNewNotice } = useNoticeBadge(userData?.role === "teacher");
    const badges = { notices: hasNewNotice };
    // 승인 대기 요청 수 (교사만) → 프로필 아바타 옆 알림
    const pendingCount = usePendingApprovals(classId, userData?.role === "teacher");

    // 메뉴 상태


    const [isHamburgerOpen, setIsHamburgerOpen] = useState(false);
    const [isUserInfoOpen, setIsUserInfoOpen] = useState(false);
    const profileIconRef = useRef(null);

    const toggleHamburger = () => setIsHamburgerOpen((v) => !v);
    const toggleUserInfo = () => setIsUserInfoOpen((v) => !v);

    // 라우트 이동 시 닫기
    useEffect(() => setIsHamburgerOpen(false), [pathname]);
    useEffect(() => setIsUserInfoOpen(false), [pathname]);

    // tools hover 핸들러 (timeoutId를 지역변수로 두면 렌더 때마다 초기화되는 문제 있어서 ref로)


    const isLoading =
        isClassLoading ||
        isUserLoading

    const isError =
        isClassError ||
        isUserError 



    // 데이터가 아직 없으면(불러오는 중이거나 비어 있는 응답) 빈 칸 — null을 읽다 화면 전체가 멈추지 않게
    if (isLoading || (!isError && (!classData || !userData))) {
        return <div></div>;
    }

    if (isError) {
        return <LoadError compact />;
    }


    const { className = "", currencyEmoji, currencyName } = classData;
    const { profileUrl = "", role, userId, money, profileNickname = "" } = userData;
    // 인사말에는 아이디 대신 별명 (없으면 아이디)
    const displayName = profileNickname || userId;
    // 학생 대표는 '화폐 신청' 메뉴가 하나 더
    // 메뉴 이름은 그 반 화폐 이름으로 (예: "⭐ 쿠키 관리")
    const repNav = { ...studentRepNav, label: `⭐ ${currencyName || "화폐"} 관리` };
    const navItems = userData.role === "teacher" ? teacherNav : userData.representative ? [...studentNav, repNav] : studentNav
    const homeHref = `/${role}/dashboard/${classId}`
    const settingHref = `/${role}/dashboard/${classId}/setting`

    return (
        <>
            <div className="border-b-2">
                <div className="page-width py-[16px] items-center flex text-[1.2rem] justify-between text-gray-500 font-semibold">


                    {/* 교사: 학급 이름(대시보드) + ▾ 다른 학급 선택 / 학생: 학급 이름만 */}
                    {role === "teacher"
                        ? <ClassSwitcher classId={classId} className={className} homeHref={homeHref} />
                        : <HomeBtn {...{ homeHref, className }} />}

                    {/* Desktop Nav */}
                    <HeaderNav navItems={navItems} pathname={pathname} classId={classId} badges={badges} />


                    {/* Right Icons */}
                    <UserIcon {...{ toggleUserInfo, profileIconRef, profileUrl, toggleHamburger, }} hasBadge={hasNewNotice || pendingCount > 0}
                        pendingCount={pendingCount} approvalsHref={`/teacher/dashboard/${classId}/approvals`} />
                </div>
            </div>

            {isHamburgerOpen ? (
                <DropDown badges={badges} role={role} userId={userId} displayName={displayName} money={money} navItems={navItems} currencyEmoji={currencyEmoji} settingHref={settingHref}
                    currencyName={currencyName} />
            ) : null}

            {isUserInfoOpen ? (
                <UserInfo
                    profileiconRef={profileIconRef}
                    open={isUserInfoOpen}
                    onClose={setIsUserInfoOpen}
                    classData={classData}
                    settingHref={settingHref}
                    userId={userId}
                    displayName={displayName}
                    money={money}
                    currencyEmoji={currencyEmoji}
                    currencyName={currencyName}
                    role={role}
                    canAdmin={Boolean(userData?.canAdmin)}
                    adminActive={Boolean(userData?.adminActive)}
                />
            ) : null}
        </>
    );
}