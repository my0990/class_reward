import Link from "next/link"
import SantaHat from "@/components/season/SantaHat"
export default function HomeBtn({homeHref, className}) {
    return (
        <div>
            <Link prefetch={false} href={homeHref} replace>
                <div
                    className="
                            relative w-[110px] h-[56px]
                            font-medium text-[24px] font-extrabold text-orange-500
                            hover:scale-110 transition-all duration-500
                            align-middle flex justify-start items-center
                        "
                >
                    {/* 글자만 잘라내고(…), 산타 모자는 같은 틀 안에 두어 마우스를 올리면 같이 커지게 */}
                    <span className="overflow-hidden whitespace-nowrap text-ellipsis">{className}</span>
                    {/* 크리스마스: 학급 이름 첫 글자 위에 산타 모자 */}
                    <SantaHat size={0} style={{ width: 22, left: -8, top: 3, transform: "rotate(-20deg)" }} />
                </div>
            </Link>
        </div>
    )
}