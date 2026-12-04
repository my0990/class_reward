import HeaderContainer from "../../../common/header/Header.container"
import DashboardFooter from "@/components/ui/common/DashboardFooter"
import TimerDoneWatcher from "@/components/timer/TimerDoneWatcher"
import { RealNamesProvider } from "@/components/realNames/RealNamesProvider"

export default async function RootLayout({ children, params }) {
    const {id} = await params
    return (
        // 학생 실명(이 브라우저에만 저장)을 선생님 화면 전체에서 쓰게 (components/realNames)
        <RealNamesProvider classId={id}>
        <div className="flex min-h-dvh flex-col">
            <HeaderContainer classId={id}/>
            {/* 다른 화면에 있는 동안 타이머가 끝나면 토스트 */}
            <TimerDoneWatcher classId={id} />
            <div className="flex-1">{children}</div>
            <DashboardFooter />
        </div>
        </RealNamesProvider>
    )
}