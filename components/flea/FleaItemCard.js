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
                sold ? "opacity-60 grayscale" : "hover:-translate-y-1 hover:shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
            } bg-gradient-to-b from-slate-800 to-slate-900`}
        >
            {/* 등급 띠 */}
            <div className={`flex h-[24px] items-center justify-between px-[10px] text-[0.7rem] leading-none font-black tracking-wider ${r.band}`}>
                <span>{r.label}</span>
                {item.mine && <span className="rounded bg-white/25 px-[6px] py-[1px]">내 물건</span>}
                {item.boughtByMe && <span className="rounded bg-white/25 px-[6px] py-[1px]">내가 삼</span>}
            </div>

            {/* 아이템 칸 */}
            <div className="relative mx-auto my-[12px] flex h-[92px] w-[92px] items-center justify-center rounded-xl bg-slate-950/70 ring-1 ring-white/10">
                <div className={`absolute inset-0 rounded-xl opacity-60 blur-md ${r.glow}`} aria-hidden="true" />
                <span className="relative text-[3.2rem] leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">{item.icon}</span>
                {sold && (
                    <span className="absolute rotate-[-14deg] rounded border-2 border-red-400 px-[6px] text-[1rem] font-black tracking-widest text-red-400">
                        SOLD
                    </span>
                )}
            </div>

            <div className="flex-1 px-[12px] pb-[10px]">
                <div className="truncate font-bold text-white">{item.name}</div>
                <div className="truncate text-[0.75rem] text-slate-400">{item.desc || "\u00a0"}</div>
                <div className="mt-[6px] flex items-center justify-between">
                    <span className="flex items-center gap-[4px] font-black text-amber-300">
                        <span className="text-[1rem]">{currencyEmoji}</span>
                        {fmt(sold ? item.soldPrice ?? item.price : item.price)}
                    </span>
                    <span className="truncate pl-[6px] text-[0.72rem] text-slate-400">{item.sellerNick}</span>
                </div>
            </div>

            {badge ? (
                <span className={`absolute right-[6px] top-[28px] flex h-[22px] min-w-[22px] items-center justify-center rounded-full ${badgeTone === "green" ? "bg-emerald-500" : "bg-red-500"} px-[6px] text-[0.75rem] font-black text-white shadow ring-2 ring-slate-900`}>
                    {badge}
                </span>
            ) : null}
        </button>
    );
}
