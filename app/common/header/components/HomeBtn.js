import Link from "next/link"
import SantaHat from "@/components/season/SantaHat"
export default function HomeBtn({homeHref, className}) {
    return (
        <div className="relative">
            <Link prefetch={false} href={homeHref} replace>
                <div
                    className="
                            w-[110px] h-[56px]
                            season-accent font-medium text-[24px] font-extrabold text-orange-500
                            hover:scale-110 transition-all duration-500
                            align-middle flex justify-start items-center
                            overflow-hidden whitespace-nowrap text-ellipsis

                        "
                >
                    {className}
                </div>
            </Link>
            {/* 크리스마스: 학급 이름 첫 글자 위에 산타 모자 */}
            <span className="pointer-events-none absolute left-0 top-0">
                <SantaHat size={0} style={{ width: 22, left: -8, top: 3, transform: "rotate(-20deg)" }} />
            </span>
        </div>
    )
}