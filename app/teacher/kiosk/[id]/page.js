'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import KioskInstallPrompt from '@/components/kiosk/KioskInstallPrompt'
import KioskSettings from '@/components/kiosk/KioskSettings'
import { useFetchData } from '@/hooks/useFetchData'
import { isKioskMenuOn } from '@/util/kiosk/kioskMenus'

// 키오스크 첫 화면: 구매 / 사용 / 온도계 메뉴 (뒤로 가기 막음)
export default function KioskHome() {
    const { id: classId } = useParams()
    const [time, setTime] = useState('')
    const { data: classData } = useFetchData(`/api/classData/${classId}`) // 메뉴 보이기/숨기기 설정

    useEffect(() => {
        const preventGoBack = () => {
            history.pushState(null, '', location.href)
        }

        history.pushState(null, '', location.href)
        window.addEventListener('popstate', preventGoBack)

        return () => window.removeEventListener('popstate', preventGoBack)
    }, [])

    useEffect(() => {
        const updateTime = () => {
            const now = new Date()
            setTime(
                now.toLocaleTimeString('ko-KR', {
                    hour: '2-digit',
                    minute: '2-digit',
                })
            )
        }

        updateTime()
        const timer = setInterval(updateTime, 1000)

        return () => clearInterval(timer)
    }, [])

    const menus = [
        {
            href: `/teacher/kiosk/${classId}/buy`,
            icon: '🛒',
            title: '아이템 구매하기',
            desc: '아이템을 구매해요',
        },
        {
            href: `/teacher/kiosk/${classId}/use`,
            icon: '🎒',
            title: '아이템 사용하기',
            desc: '가지고 있는 아이템을 사용해요',
        },
        {
            key: 'quest',
            href: `/teacher/kiosk/${classId}/quest`,
            icon: '🏆',
            title: '퀘스트',
            desc: '다 한 퀘스트를 선생님께 알려요',
        },
        {
            key: 'thermometer',
            href: `/teacher/kiosk/${classId}/thermometer`,
            icon: '🌡️',
            title: '학급 온도계',
            desc: '우리 반 기부 현황을 확인해요',
        },
    ].filter((m) => !m.key || isKioskMenuOn(classData, m.key)) // 선생님이 숨긴 메뉴는 빼기

    // 가로 화면에서 메뉴 수만큼 한 줄로
    const landscapeCols = { 1: 'landscape:grid-cols-1', 2: 'landscape:grid-cols-2', 3: 'landscape:grid-cols-3', 4: 'landscape:grid-cols-4' }[menus.length]

    return (
        <main className="fixed inset-0 overflow-hidden bg-gradient-to-br from-orange-100 via-amber-100 to-yellow-100">
            <div className="absolute -left-20 -top-20 h-64 w-64 rounded-full bg-orange-300/40 blur-2xl" />
            <div className="absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-yellow-300/50 blur-2xl" />
            <div className="absolute left-[50%] top-[50%] h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30 blur-3xl" />

            <section className="relative z-10 flex h-full w-full flex-col items-center justify-between px-5 py-5 sm:px-8 sm:py-6 landscape:py-5">
                <header className="flex w-full max-w-[1100px] items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-500 text-xl font-black text-white shadow-lg sm:h-14 sm:w-14 sm:text-2xl">
                            뀰
                        </div>

                        <div>
                            <div className="text-xl font-black text-orange-900 sm:text-2xl">
                                CLASS KIOSK
                            </div>
                            <div className="text-sm font-bold text-orange-600 sm:text-base">
                                학생용 키오스크
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* 설정: 선생님 비밀번호로 열기 (기기 연결·연결 끊기) */}
                        <KioskSettings classId={classId} />
                    </div>
                </header>


                <div className={`grid w-full max-w-[1100px] grid-cols-2 gap-4 sm:gap-5 ${landscapeCols}`}>
                    {menus.map((menu) => (
                        <Link prefetch={false} key={menu.href} href={menu.href} className="group flex h-[150px] w-full flex-col items-center justify-center rounded-[28px] border-4 border-orange-300 bg-white/95 p-4 shadow-xl transition-all duration-200 hover:-translate-y-1 hover:border-orange-500 hover:bg-orange-500 active:scale-95 sm:h-[190px] sm:rounded-[36px] landscape:h-[230px]">
                                <div className="mb-2 text-5xl transition-transform duration-200 group-hover:scale-110 sm:text-6xl landscape:text-7xl">
                                    {menu.icon}
                                </div>

                                <div className="text-xl font-black text-orange-950 group-hover:text-white sm:text-2xl landscape:text-3xl">
                                    {menu.title}
                                </div>

                                <div className="mt-2 text-center text-sm font-bold text-orange-500 group-hover:text-orange-100 sm:text-base landscape:text-lg">
                                    {menu.desc}
                                </div>
                        </Link>
                    ))}
                </div>

                {/* 안내를 닫아도 이 자리(맨 아래 칸)는 남겨 둬야 메뉴가 가운데에 있다 (justify-between) */}
                <div className="flex w-full flex-col items-center gap-3">
                    {/* 시계: 아래 가운데 */}
                    <div className="rounded-full bg-white/80 px-5 py-2 text-xl font-black tabular-nums text-orange-700 shadow-md sm:px-6 sm:text-2xl">
                        {time}
                    </div>
                    <KioskInstallPrompt />
                </div>
            </section>
        </main>
    )
}