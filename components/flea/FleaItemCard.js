'use client'
// 알뜰시장 물건 카드 (게임 아이템 칸처럼) — 학생 상점·선생님 관리 공용
import { rarityOf } from "./fleaRarity";

const fmt = (n) => Number(n ?? 0).toLocaleString("ko-KR");

export default function FleaItemCard({ item, currencyEmoji, onClick, badge, badgeTone = "red" }) {
    const r = rarityOf(item.price);
    const sold = item.status === "sold";
    return (
        <button
            type="button"
            onClick={onClick}
            className={`group relative flex w-full flex-col overflow-hidden rounded-2xl border-2 text-left transition-transform ${r.border} ${
                sold ? "opacity-60 grayscale" : "hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(234,88,12,0.25)]"
            } bg-gradient-to-b from-white to-orange-50`}
        >
            {/* 등급 띠 */}
            <div className={`flex h-[24px] items-center justify-between px-[10px] text-[0.7rem] leading-none font-black tracking-wider ${r.band}`}>
                <span>{r.label}</span>
                {item.mine && <span className="rounded bg-white/25 px-[6px] py-[1px]">내 물건</span>}
                {item.boughtByMe && <span className="rounded bg-white/25 px-[6px] py-[1px]">내가 삼</span>}
            </div>

            {/* 아이템 칸 */}
            <div className="relative mx-auto my-[12px] flex h-[92px] w-[92px] items-center justify-center rounded-xl bg-orange-50 ring-1 ring-orange-200">
                <div className={`absolute inset-0 rounded-xl opacity-40 blur-md ${r.glow}`} aria-hidden="true" />
                <span className="relative text-[3.2rem] leading-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]">{item.icon}</span>
                {sold && (
                    <span className="absolute rotate-[-14deg] rounded border-2 border-red-500 bg-white/80 px-[6px] text-[1rem] font-black tracking-widest text-red-500">
                        SOLD
                    </span>
                )}
            </div>

            <div className="flex-1 px-[12px] pb-[10px]">
                <div className="truncate font-bold text-stone-800">{item.name}</div>
                <div className="truncate text-[0.75rem] text-stone-500">{item.desc || "\u00a0"}</div>
                <div className="mt-[6px] flex items-center justify-between">
                    <span className="flex items-center gap-[4px] font-black text-orange-600">
                        <span className="text-[1rem]">{currencyEmoji}</span>
                        {fmt(sold ? item.soldPrice ?? item.price : item.price)}
                    </span>
                    <span className="truncate pl-[6px] text-[0.72rem] text-stone-500">{item.sellerNick}</span>
                </div>
            </div>

            {badge ? (
                <span className={`absolute right-[6px] top-[28px] flex h-[22px] min-w-[22px] items-center justify-center rounded-full ${badgeTone === "green" ? "bg-emerald-500" : "bg-red-500"} px-[6px] text-[0.75rem] font-black text-white shadow ring-2 ring-white`}>
                    {badge}
                </span>
            ) : null}
        </button>
    );
}
