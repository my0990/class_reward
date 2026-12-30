'use client'
// 알뜰시장 물건 글자 목록 (학생 시장 · 선생님 관리 공용)
// 줄: 이름(그림·표시) · 가격 · 파는 친구(번호 별명)
// teacher: 선생님 화면 (들어온 신청 수를 모든 물건에 표시, 판 학생 이름은 sellerLabel로)
import { rarityOf } from "./fleaRarity";

const fmt = (n) => Number(n ?? 0).toLocaleString("ko-KR");

export const Tag = ({ cls, children }) => <span className={`shrink-0 rounded-full px-[7px] py-[1px] text-[0.68rem] font-bold ${cls}`}>{children}</span>;

// 목록 한 줄: 이름 · 가격 (가운데 정렬) · 파는 친구(번호 별명)
const ROW_GRID =
    "grid grid-cols-[minmax(0,1fr)_76px_minmax(0,104px)] items-center gap-[8px] sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]";

function FleaRow({ item, emoji, selected, onClick, teacher, sellerLabel }) {
    const r = rarityOf(item.price);
    const sold = item.status === "sold";
    const incoming = (item.mine || teacher) && !sold ? item.requests.length : 0;
    const seller = sellerLabel ?? (item.sellerNumber ? `${item.sellerNumber}번 ${item.sellerNick}` : item.sellerNick);
    return (
        <button
            type="button"
            onClick={onClick}
            className={`${ROW_GRID} w-full px-[14px] py-[10px] text-left transition ${
                selected ? "bg-orange-100 shadow-[inset_4px_0_0_#f97316]" : "hover:bg-orange-50"
            } ${sold ? "opacity-55" : ""}`}
        >
            {/* 이름 (그림 + 표시) */}
            <span className="flex min-w-0 items-center gap-[10px]">
                <span className={`hidden h-[36px] w-[36px] shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[1.3rem] ring-2 sm:flex ${r.ring}`}>
                    {item.icon}
                </span>
                <span className="min-w-0">
                    <span className={`block truncate font-bold ${sold ? "line-through decoration-2" : ""}`}>{item.name}</span>
                    <span className="flex flex-wrap gap-[4px]">
                        {item.mine && <Tag cls="bg-orange-500 text-white">내 물건</Tag>}
                        {incoming > 0 && <Tag cls="bg-red-500 text-white">신청 {incoming}</Tag>}
                        {item.myRequestId && <Tag cls="bg-emerald-500 text-white">신청함</Tag>}
                        {item.boughtByMe && <Tag cls="bg-emerald-500 text-white">내가 삼{item.boughtCount > 1 ? ` ×${item.boughtCount}` : ""}</Tag>}
                        {sold && <Tag cls="bg-stone-400 text-white">다 팔림</Tag>}
                    </span>
                </span>
            </span>
            {/* 가격 */}
            <span className="text-center">
                <span className="block whitespace-nowrap font-black text-orange-600">
                    {emoji} {fmt(item.price)}
                </span>
                <span className="block text-[0.7rem] text-stone-400">{sold ? `${item.soldCount ?? 0}개 팔림` : `남은 ${item.stock ?? 1}개`}</span>
            </span>
            {/* 파는 친구 */}
            <span className="truncate text-right text-[0.85rem] text-stone-600">{seller}</span>
        </button>
    );
}


// fill: 부모 높이를 꽉 채우고 목록만 안에서 스크롤 / maxHeight: 이 높이를 넘으면 목록만 스크롤 (예: "60vh")
export default function FleaList({ items, emoji, selectedId, onPick, emptyText, teacher = false, sellerLabelOf, sellerTitle = "파는 친구", fill = false, maxHeight }) {
    return (
        <div className={`flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-orange-200 ${fill ? "h-full" : ""}`}>
            <div className={`${ROW_GRID} shrink-0 border-b border-orange-100 bg-orange-100/60 px-[14px] py-[8px] text-[0.8rem] font-bold text-orange-900/70`}>
                <span>이름 ({items.length}개)</span>
                <span className="text-center">가격</span>
                <span className="text-right">{sellerTitle}</span>
            </div>
            {items.length === 0 ? (
                <div className="flex-1 py-[60px] text-center text-stone-500">{emptyText}</div>
            ) : (
                <ul className={`divide-y divide-orange-100 overflow-y-auto overscroll-contain ${fill ? "min-h-0 flex-1" : ""}`} style={maxHeight ? { maxHeight } : undefined}>
                    {items.map((it) => (
                        <li key={it._id}>
                            <FleaRow
                                item={it}
                                emoji={emoji}
                                teacher={teacher}
                                sellerLabel={sellerLabelOf?.(it)}
                                selected={selectedId === it._id}
                                onClick={() => onPick(it)}
                            />
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
