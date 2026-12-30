'use client'
// 학생 알뜰시장 화면 — 게임 상점처럼
// - 모든 물건을 글자 목록으로 (판매 중 → 팔린 것), 누르면 오른쪽에 자세히 (휴대폰은 아래에서 올라오는 창)
// - 남의 물건: 눌러서 [구매 신청] / [신청 취소]  (신청할 때 돈이 빠지고, 취소·거절되면 돌려받음)
// - 탭: 시장 / 내 가방(산 물건) / 기록
// - 내 물건: 눌러서 가격 바꾸기·내리기, 들어온 신청 [수락] / [거절]
// - 준비 단계에서만 [+ 물건 올리기]
import { useEffect, useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import { useFetchData } from "@/hooks/useFetchData";
import { useLiveInterval } from "@/hooks/useLiveInterval";
import { FLEA_ICONS, FLEA_LIMITS, PHASE_INFO } from "@/lib/flea/fleaConfig";
import {
    createFleaItem, updateFleaPrice, updateFleaStock, removeFleaItem, requestFleaBuy, cancelFleaRequest, acceptFleaRequest, rejectFleaRequest,
} from "@/server-action/actions/flea/flea.action";
import { rarityOf } from "./fleaRarity";
import FleaList, { Tag } from "./FleaList";
import RefreshButton from "@/components/ui/common/RefreshButton";

const fmt = (n) => Number(n ?? 0).toLocaleString("ko-KR");

const BANNER = {
    off: { text: "알뜰시장이 아직 열리지 않았어요", cls: "from-stone-400 to-stone-500" },
    prep: { text: "준비 중! 팔 물건을 올려 주세요", cls: "from-amber-400 to-orange-400" },
    open: { text: "알뜰시장 오픈! 사고 싶은 물건에 신청하세요", cls: "from-amber-500 to-orange-600" },
    closed: { text: "알뜰시장이 끝났어요", cls: "from-stone-400 to-stone-500" },
};

export default function FleaShop({ classId }) {
    const fleaKey = classId ? `/api/flea/${classId}` : null;
    const interval = useLiveInterval(20_000, 0, { onWake: () => mutate(fleaKey) });
    const { data, isLoading, isError, error } = useFetchData(fleaKey, { refreshInterval: interval, revalidateOnFocus: true });
    const { data: classData } = useFetchData(classId ? `/api/classData/${classId}` : null);
    const { data: user } = useFetchData("/api/user", { refreshInterval: interval, revalidateOnFocus: true });
    const [open, setOpen] = useState(null); // { type: "item"|"mine"|"new", item }
    const [busy, setBusy] = useState(false);
    const [tab, setTab] = useState("market"); // market | bag | log
    const wide = useWide();

    const emoji = classData?.currencyEmoji ?? "🪙";
    const refresh = () => Promise.all([mutate(fleaKey), mutate("/api/user")]);
    const act = async (fn, okMsg, { close = true } = {}) => {
        if (busy) return;
        setBusy(true);
        try {
            const r = await fn();
            if (r?.result) {
                if (okMsg) toast.success(okMsg);
                if (close) setOpen(null);
            } else toast.error(r?.message || "처리하지 못했어요.");
        } catch {
            toast.error("처리하지 못했어요. 잠시 뒤 다시 해 주세요.");
        } finally {
            setBusy(false);
            refresh();
        }
    };

    const pick = (it) => setOpen({ type: it.mine ? "mine" : "item", item: it });
    const cur = open && data ? (open.type === "new" ? null : data.items.find((i) => i._id === open.item._id) ?? open.item) : null;
    const panel =
        !open || !data ? null : open.type === "new" ? (
            <NewItemForm emoji={emoji} busy={busy} onSubmit={(v) => act(() => createFleaItem(v), "물건을 올렸어요!")} />
        ) : open.type === "mine" ? (
            <MineDetail
                key={cur._id}
                item={cur}
                phase={data.phase}
                emoji={emoji}
                busy={busy}
                onPrice={(price) => act(() => updateFleaPrice({ itemId: cur._id, price }), "가격을 바꿨어요.", { close: false })}
                onStock={(stock) => act(() => updateFleaStock({ itemId: cur._id, stock }), "수량을 바꿨어요.", { close: false })}
                onRemove={() => act(() => removeFleaItem({ itemId: cur._id }), "물건을 내렸어요.")}
                onAccept={(requestId) => act(() => acceptFleaRequest({ requestId }), "거래 완료! 돈이 들어왔어요 🎉", { close: false })}
                onReject={(requestId) => act(() => rejectFleaRequest({ requestId }), "신청을 거절했어요. 친구에게 돈이 돌아갔어요.", { close: false })}
            />
        ) : (
            <ItemDetail
                key={cur._id}
                item={cur}
                phase={data.phase}
                emoji={emoji}
                money={user?.money ?? 0}
                busy={busy}
                onRequest={() => act(() => requestFleaBuy({ itemId: cur._id }), "구매 신청 완료! 판 친구가 수락하면 내 가방에 들어와요.", { close: false })}
                onCancel={(requestId) => act(() => cancelFleaRequest({ requestId }), "신청을 취소하고 돌려받았어요.", { close: false })}
            />
        );

    return (
        <div className="min-h-[calc(100dvh-64px)] bg-orange-50 bg-[radial-gradient(circle_at_1px_1px,rgba(234,88,12,0.14)_1px,transparent_0)] bg-[length:22px_22px] pb-[48px] text-stone-800">
            <div className="mx-auto max-w-[1100px] px-[16px] pt-[20px]">
                {isLoading ? (
                    <div className="py-[80px] text-center text-stone-500">상점을 여는 중...</div>
                ) : isError || !data ? (
                    <div className="py-[80px] text-center text-stone-500">{error?.message || "알뜰시장을 불러오지 못했어요."}</div>
                ) : (
                    <Shop {...{ data, user, emoji, setOpen, pick, selectedId: cur?._id ?? (open?.type === "new" ? "new" : null), panel: wide ? panel : null, wide, tab, setTab, refresh }} />
                )}
            </div>

            {/* 좁은 화면(휴대폰)에서는 자세한 화면을 아래에서 올라오는 창으로 */}
            <AnimatePresence>{!wide && panel && <Sheet onClose={() => !busy && setOpen(null)}>{panel}</Sheet>}</AnimatePresence>
        </div>
    );
}

// 1024px 이상이면 목록 오른쪽에 자세한 화면 (태블릿 세로·휴대폰은 아래에서 올라오는 창)
function useWide() {
    const [wide, setWide] = useState(true);
    useEffect(() => {
        const mq = window.matchMedia("(min-width: 1024px)");
        const on = () => setWide(mq.matches);
        on();
        mq.addEventListener("change", on);
        return () => mq.removeEventListener("change", on);
    }, []);
    return wide;
}

function Shop({ data, user, emoji, setOpen, pick, selectedId, panel, wide, tab, setTab, refresh }) {
    const { phase, items } = data;
    const banner = BANNER[phase] ?? BANNER.off;
    const myIncoming = items.filter((i) => i.mine && i.status === "selling").reduce((n, i) => n + i.requests.length, 0);
    const myItems = items.filter((i) => i.mine);
    // 시장 탭: 모든 물건 / 내 물건 탭: 내가 올린 물건만 (관리하기)
    const visible = phase === "off" ? [] : tab === "mine" ? myItems : items;

    return (
        <>
            {/* HUD */}
            <div className="flex flex-wrap items-center justify-between gap-[12px]">
                <div className="flex items-center gap-[10px]">
                    <span className="text-[2rem]" aria-hidden="true">🏪</span>
                    <div>
                        <h1 className="text-[1.5rem] font-black tracking-tight">알뜰시장</h1>
                        <div className="text-[0.8rem] text-stone-500">단계: {PHASE_INFO[phase]?.label}</div>
                    </div>
                </div>
                <div className="flex items-center gap-[8px]">
                    {myIncoming > 0 && (
                        <span className="animate-pulse rounded-full bg-red-500 px-[12px] py-[6px] text-[0.85rem] font-bold text-white">
                            내 물건에 구매 신청 {myIncoming}건!
                        </span>
                    )}
                    <RefreshButton onClick={refresh} />
                    <div className="flex items-center gap-[6px] rounded-full bg-white px-[14px] py-[6px] shadow-sm ring-1 ring-orange-300">
                        <span>{emoji}</span>
                        <span className="font-black text-orange-600">{fmt(user?.money)}</span>
                    </div>
                    {phase === "prep" && (
                        <button
                            type="button"
                            onClick={() => setOpen({ type: "new" })}
                            className="rounded-full bg-gradient-to-b from-emerald-400 to-emerald-600 px-[16px] py-[7px] font-black text-emerald-950 shadow-[0_3px_0_#065f46] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
                        >
                            + 물건 올리기
                        </button>
                    )}
                </div>
            </div>

            <div className={`mt-[16px] rounded-xl bg-gradient-to-r ${banner.cls} px-[16px] py-[10px] text-center font-bold text-white shadow-[0_4px_0_rgba(194,65,12,0.35)]`}>
                {banner.text}
            </div>

            {/* 탭: 시장 / 내 가방 / 기록 */}
            <div className="mt-[16px] inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-orange-200" role="tablist">
                {[
                    ["market", "🏪 시장"],
                    ["mine", `🧺 내 물건${myItems.length ? ` ${myItems.length}` : ""}`],
                    ["bag", `🎒 내 가방${data.bag?.length ? ` ${data.bag.reduce((n, b) => n + (b.count ?? 1), 0)}` : ""}`],
                    ["log", "📜 기록"],
                ].map(([k, label]) => (
                    <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={tab === k}
                        onClick={() => setTab(k)}
                        className={`rounded-full px-[14px] py-[6px] text-[0.9rem] font-bold ${tab === k ? "bg-orange-500 text-white" : "text-stone-600 hover:bg-orange-50"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {tab === "bag" ? (
                <div className="mt-[14px]">
                    <BagView bag={data.bag ?? []} emoji={emoji} />
                </div>
            ) : tab === "log" ? (
                <div className="mt-[14px]">
                    <LogView log={data.log ?? []} emoji={emoji} />
                </div>
            ) : (
            // 넓은 화면: 목록과 자세한 화면을 화면 높이에 맞춰 같은 높이로, 목록은 안에서 스크롤
            <div className={`mt-[14px] ${wide ? "grid h-[calc(100dvh-360px)] min-h-[420px] grid-cols-[minmax(0,1fr)_380px] gap-[16px]" : ""}`}>
                {/* 왼쪽: 글자 목록 */}
                <FleaList
                    fill={wide}
                    maxHeight={wide ? undefined : "70dvh"}
                    items={visible}
                    emoji={emoji}
                    selectedId={selectedId}
                    onPick={pick}
                    emptyText={
                        phase === "off"
                            ? "선생님이 알뜰시장을 열면 여기에 물건이 보여요."
                            : tab === "mine"
                              ? phase === "prep"
                                  ? "아직 올린 물건이 없어요. [+ 물건 올리기]로 올려 보세요!"
                                  : "올린 물건이 없어요."
                              : phase === "prep"
                                ? "아직 올라온 물건이 없어요. 첫 물건을 올려 보세요!"
                                : "올라온 물건이 없어요."
                    }
                />

                {/* 오른쪽: 자세한 화면 (넓은 화면) */}
                {wide && (
                    <aside className="h-full overflow-y-auto overscroll-contain rounded-2xl border-2 border-orange-300 bg-[#fffaf3] p-[20px] shadow-[0_0_30px_rgba(249,115,22,0.18)]">
                        {panel ?? (
                            <div className="flex h-full flex-col items-center justify-center text-center text-stone-500">
                                <div className="text-[2.5rem]" aria-hidden="true">👈</div>
                                <div className="mt-[8px]">물건을 누르면 여기에 자세히 보여요.</div>
                            </div>
                        )}
                    </aside>
                )}
            </div>
            )}
            <p className="mt-[24px] text-center text-[0.75rem] text-stone-500">
                구매 신청을 하면 돈이 바로 빠져요. 신청을 취소하거나 판 친구가 거절하면 돌려받아요.
            </p>
        </>
    );
}


function Sheet({ children, onClose }) {
    return (
        <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-orange-950/50 p-[12px] min-[600px]:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
        >
            <motion.div
                className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl border-2 border-orange-300 bg-[#fffaf3] p-[20px] text-stone-800 shadow-[0_0_40px_rgba(249,115,22,0.3)]"
                initial={{ y: 40, scale: 0.96 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 40, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-end">
                    <button type="button" onClick={onClose} aria-label="닫기" className="-mr-[6px] -mt-[6px] rounded-full px-[10px] text-[1.4rem] text-stone-400 hover:bg-orange-100">
                        ×
                    </button>
                </div>
                {children}
            </motion.div>
        </motion.div>
    );
}

function ItemHead({ item, emoji }) {
    const r = rarityOf(item.price);
    // 그림은 왼쪽, 이름·설명·가격·판매자는 오른쪽 (칸이 낮아도 버튼까지 보이게 가로로)
    return (
        <div className="flex items-center gap-[14px]">
            <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center rounded-2xl bg-orange-50 ring-2 ring-orange-200">
                <div className={`absolute inset-2 rounded-2xl opacity-40 blur-xl ${r.glow}`} aria-hidden="true" />
                <span className="relative text-[3.4rem] leading-none">{item.icon}</span>
            </div>
            <div className="min-w-0 flex-1">
                <span className={`inline-block rounded-full px-[8px] py-[1px] text-[0.62rem] font-black tracking-wider ${r.band}`}>{r.label}</span>
                <h2 className="mt-[2px] truncate text-[1.25rem] font-black leading-tight">{item.name}</h2>
                {item.desc && <p className="truncate text-[0.85rem] text-stone-500">{item.desc}</p>}
                <div className="mt-[4px] flex items-center gap-[6px] text-[1.15rem] font-black text-orange-600">
                    <span>{emoji}</span>
                    {fmt(item.price)}
                </div>
                <div className="text-[0.78rem] text-stone-500">
                    판매: {item.sellerNumber ? `${item.sellerNumber}번 ` : ""}
                    {item.sellerNick} · {item.stock > 0 ? `남은 ${item.stock}개` : "다 팔림"}
                </div>
            </div>
        </div>
    );
}

const bigBtn = "w-full rounded-xl py-[12px] text-[1.05rem] font-black active:translate-y-[2px] active:shadow-none disabled:opacity-40";

function ItemDetail({ item, phase, emoji, money, busy, onRequest, onCancel }) {
    const sold = item.status === "sold";
    return (
        <div>
            <ItemHead item={item} emoji={emoji} />
            <div className="mt-[14px]">
                {sold ? (
                    <div className="rounded-xl bg-white py-[12px] text-center text-stone-600">
                        다 팔린 물건이에요.{item.boughtByMe ? ` 나도 ${item.boughtCount}개 샀어요 🎉` : ""}
                    </div>
                ) : phase !== "open" ? (
                    <div className="rounded-xl bg-white py-[12px] text-center text-stone-600">
                        {phase === "prep" ? "선생님이 시장을 시작하면 살 수 있어요." : "지금은 살 수 없어요."}
                    </div>
                ) : item.myRequestId ? (
                    <>
                        <div className="mb-[10px] rounded-xl bg-emerald-500/15 py-[10px] text-center text-emerald-700 ring-1 ring-emerald-400/40">
                            구매 신청 완료! {emoji} {fmt(item.price)}을(를) 맡겨 두었어요. 판 친구가 수락하기를 기다려요.
                        </div>
                        <button type="button" disabled={busy} onClick={() => onCancel(item.myRequestId)} className={`${bigBtn} bg-stone-200 text-stone-700 shadow-[0_3px_0_#a8a29e]`}>
                            신청 취소 (돌려받기)
                        </button>
                    </>
                ) : (
                    <>
                        <div className="mb-[10px] flex justify-between text-[0.85rem] text-stone-500">
                            <span>{`내 돈 ${emoji} ${fmt(money)}`}</span>
                            <span>신청한 친구 {item.requestCount}명</span>
                        </div>
                        <p className="mb-[8px] text-center text-[0.78rem] text-stone-500">신청하면 {emoji} {fmt(item.price)}이(가) 바로 빠져요. 취소하거나 거절되면 돌려받아요.</p>
                        <button
                            type="button"
                            disabled={busy || money < item.price}
                            onClick={onRequest}
                            className={`${bigBtn} bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow-[0_3px_0_#b45309]`}
                        >
                            {money < item.price ? "돈이 부족해요" : "구매 신청"}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}

function MineDetail({ item, phase, emoji, busy, onPrice, onStock, onRemove, onAccept, onReject }) {
    const [price, setPrice] = useState(String(item.price));
    const [stock, setStock] = useState(String(item.stock));
    const [confirmRemove, setConfirmRemove] = useState(false);
    const soldOut = item.status === "sold";
    const editable = phase === "prep" || phase === "open";
    const numInput = "w-0 flex-1 rounded-lg bg-white px-[10px] py-[8px] text-right font-bold outline-none ring-1 ring-orange-200 focus:ring-orange-400";
    const saveBtn = "rounded-lg bg-sky-500 px-[12px] py-[8px] text-[0.85rem] font-black text-sky-950 disabled:opacity-40";
    return (
        <div>
            <ItemHead item={item} emoji={emoji} />

            {soldOut && (
                <div className="mt-[14px] rounded-xl bg-emerald-500/15 py-[10px] text-center text-emerald-700 ring-1 ring-emerald-400/40">
                    다 팔렸어요 🎉 {editable ? "수량을 늘리면 다시 팔 수 있어요." : ""}
                </div>
            )}

            {/* 받은 구매 신청 (시작 단계) */}
            {!soldOut && phase === "open" && (
                <div className="mt-[14px]">
                    <div className="mb-[6px] text-[0.85rem] font-bold text-stone-600">
                        구매 신청 {item.requests.length}건 <span className="font-normal text-stone-400">· 남은 수량만큼 수락할 수 있어요</span>
                    </div>
                    {item.requests.length === 0 ? (
                        <div className="rounded-xl bg-white py-[12px] text-center text-[0.9rem] text-stone-500">아직 신청한 친구가 없어요.</div>
                    ) : (
                        <ul className="space-y-[6px]">
                            {item.requests.map((r) => (
                                <li key={r._id} className="flex items-center gap-[8px] rounded-xl bg-white px-[12px] py-[8px] ring-1 ring-orange-100">
                                    <span className="min-w-0 flex-1 truncate font-bold">{r.buyerNick}</span>
                                    <button type="button" disabled={busy} onClick={() => onReject(r._id)} className="rounded-lg px-[10px] py-[6px] text-[0.85rem] text-stone-600 ring-1 ring-orange-200 hover:bg-orange-50">
                                        거절
                                    </button>
                                    <button type="button" disabled={busy} onClick={() => onAccept(r._id)} className="rounded-lg bg-emerald-500 px-[12px] py-[6px] text-[0.85rem] font-black text-emerald-950 hover:bg-emerald-400">
                                        수락
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}

            {/* 가격·수량 바꾸기, 내리기 */}
            {editable && (
                <div className="mt-[14px] space-y-[8px] border-t border-orange-200 pt-[14px]">
                    {!soldOut && (
                        <form
                            className="flex items-center gap-[8px]"
                            onSubmit={(e) => {
                                e.preventDefault();
                                onPrice(Number(price));
                            }}
                        >
                            <span className="w-[34px] text-[0.85rem] text-stone-600">가격</span>
                            <input type="number" inputMode="numeric" min={FLEA_LIMITS.PRICE_MIN} max={FLEA_LIMITS.PRICE_MAX} value={price} onChange={(e) => setPrice(e.target.value)} className={`${numInput} text-orange-600`} />
                            <button type="submit" disabled={busy || Number(price) === item.price} className={saveBtn}>
                                바꾸기
                            </button>
                        </form>
                    )}
                    <form
                        className="flex items-center gap-[8px]"
                        onSubmit={(e) => {
                            e.preventDefault();
                            onStock(Number(stock));
                        }}
                    >
                        <span className="w-[34px] text-[0.85rem] text-stone-600">수량</span>
                        <input type="number" inputMode="numeric" min={FLEA_LIMITS.STOCK_MIN} max={FLEA_LIMITS.STOCK_MAX} value={stock} onChange={(e) => setStock(e.target.value)} className={`${numInput} text-stone-700`} />
                        <button type="submit" disabled={busy || Number(stock) === item.stock} className={saveBtn}>
                            바꾸기
                        </button>
                    </form>
                    {phase === "open" && item.requests.length > 0 && <p className="text-[0.75rem] text-stone-500">가격을 바꾸면 지금 들어온 신청은 모두 취소되고 돈은 돌려줘요.</p>}
                    {!soldOut &&
                        (confirmRemove ? (
                            <div className="flex gap-[8px]">
                                <button type="button" onClick={() => setConfirmRemove(false)} className="flex-1 rounded-lg py-[8px] text-[0.9rem] text-stone-600 ring-1 ring-orange-200">
                                    그대로 두기
                                </button>
                                <button type="button" disabled={busy} onClick={onRemove} className="flex-1 rounded-lg bg-red-500 py-[8px] text-[0.9rem] font-black text-white">
                                    정말 내리기
                                </button>
                            </div>
                        ) : (
                            <button type="button" onClick={() => setConfirmRemove(true)} className="w-full rounded-lg py-[8px] text-[0.9rem] text-red-500 ring-1 ring-red-400/40 hover:bg-red-500/10">
                                물건 내리기
                            </button>
                        ))}
                </div>
            )}

            {/* 판매 기록 */}
            {item.sales.length > 0 && (
                <div className="mt-[14px] border-t border-orange-200 pt-[12px]">
                    <div className="mb-[6px] text-[0.85rem] font-bold text-stone-600">판매 {item.sales.length}개</div>
                    <ul className="space-y-[4px] text-[0.85rem]">
                        {item.sales.map((x) => (
                            <li key={x._id} className="flex justify-between rounded-lg bg-white px-[10px] py-[6px] ring-1 ring-orange-100">
                                <span className="truncate">{who(x.buyer)}</span>
                                <span className="shrink-0 font-bold text-emerald-600">
                                    +{emoji} {fmt(x.price)} <span className="font-normal text-stone-400">{fmtDate(x.at)}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

function NewItemForm({ emoji, busy, onSubmit }) {
    const [icon, setIcon] = useState(FLEA_ICONS[0]);
    const [name, setName] = useState("");
    const [desc, setDesc] = useState("");
    const [price, setPrice] = useState("");
    const [stock, setStock] = useState("1");
    const r = rarityOf(Number(price) || 0);
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit({ icon, name, desc, price: Number(price), stock: Number(stock) });
            }}
        >
            <div className="mb-[12px] flex items-center gap-[12px]">
                <div className="flex h-[64px] w-[64px] shrink-0 items-center justify-center rounded-2xl bg-orange-50 ring-2 ring-orange-200">
                    <span className="text-[2.6rem] leading-none">{icon}</span>
                </div>
                <div>
                    <h2 className="text-[1.25rem] font-black">물건 올리기</h2>
                    <p className="text-[0.8rem] text-stone-500">그림을 고르고 이름과 가격을 정해요.</p>
                </div>
            </div>
            <div className="grid grid-cols-8 gap-[6px] sm:grid-cols-10 sm:gap-[4px]">
                {FLEA_ICONS.map((ic) => (
                    <button
                        key={ic}
                        type="button"
                        onClick={() => setIcon(ic)}
                        className={`aspect-square rounded-lg text-[1.25rem] ${ic === icon ? "bg-orange-200 ring-2 ring-orange-500" : "bg-white hover:bg-orange-50"}`}
                    >
                        {ic}
                    </button>
                ))}
            </div>
            <label className="mt-[14px] block text-[0.85rem] text-stone-600">물건 이름</label>
            <input
                value={name}
                maxLength={FLEA_LIMITS.NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-white px-[12px] py-[9px] text-right outline-none ring-1 ring-orange-200 focus:ring-orange-400"
            />
            <label className="mt-[10px] block text-[0.85rem] text-stone-600">설명 (선택)</label>
            <input
                value={desc}
                maxLength={FLEA_LIMITS.DESC_MAX}
                onChange={(e) => setDesc(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-white px-[12px] py-[9px] text-right outline-none ring-1 ring-orange-200 focus:ring-orange-400"
            />
            <label className="mt-[10px] block text-[0.85rem] text-stone-600">
                가격 {emoji} <span className="ml-[4px] text-[0.75rem] text-stone-500">({r.label})</span>
            </label>
            <input
                type="number"
                inputMode="numeric"
                min={FLEA_LIMITS.PRICE_MIN}
                max={FLEA_LIMITS.PRICE_MAX}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-white px-[12px] py-[9px] text-right font-bold text-orange-600 outline-none ring-1 ring-orange-200 focus:ring-orange-400"
            />
            <label className="mt-[10px] block text-[0.85rem] text-stone-600">수량 (몇 개 팔지)</label>
            <input
                type="number"
                inputMode="numeric"
                min={FLEA_LIMITS.STOCK_MIN}
                max={FLEA_LIMITS.STOCK_MAX}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-white px-[12px] py-[9px] text-right font-bold text-stone-700 outline-none ring-1 ring-orange-200 focus:ring-orange-400"
            />
            <button
                type="submit"
                disabled={busy || !name.trim() || !price || !stock}
                className="mt-[16px] w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-[12px] text-[1.05rem] font-black text-emerald-950 shadow-[0_3px_0_#065f46] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
            >
                올리기
            </button>
        </form>
    );
}

// 내 가방: 산 물건을 게임 인벤토리처럼 칸에 (빈 칸도 보여 줌)
function BagView({ bag, emoji }) {
    const [picked, setPicked] = useState(null);
    const slots = Math.max(12, Math.ceil(bag.length / 6) * 6);
    const cur = bag.find((b) => b._id === picked) ?? null;
    return (
        <div className="mx-auto max-w-[680px] rounded-2xl bg-gradient-to-b from-amber-100 to-orange-100 p-[14px] shadow-inner ring-2 ring-orange-300">
            <div className="mb-[10px] flex items-center justify-between">
                <span className="font-black text-orange-900">🎒 내 가방</span>
                <span className="text-[0.8rem] text-orange-900/60">산 물건 {bag.reduce((n, b) => n + b.count, 0)}개</span>
            </div>
            <div className="grid grid-cols-4 gap-[8px] sm:grid-cols-6">
                {Array.from({ length: slots }, (_, i) => {
                    const it = bag[i];
                    if (!it) return <div key={i} className="aspect-square rounded-xl border-2 border-dashed border-orange-200 bg-orange-50/60" />;
                    const r = rarityOf(it.price);
                    return (
                        <button
                            key={it._id}
                            type="button"
                            onClick={() => setPicked(it._id === picked ? null : it._id)}
                            title={it.name}
                            className={`relative flex aspect-square flex-col items-center justify-center rounded-xl bg-white ring-2 transition hover:-translate-y-[2px] ${r.ring} ${
                                picked === it._id ? "shadow-[0_0_0_3px_#f97316]" : "shadow-sm"
                            }`}
                        >
                            <span className="text-[2rem] leading-none">{it.icon}</span>
                            <span className="mt-[4px] w-full truncate px-[4px] text-center text-[0.7rem] font-bold text-stone-700">{it.name}</span>
                            {it.count > 1 && (
                                <span className="absolute right-[4px] top-[4px] rounded-full bg-orange-500 px-[6px] text-[0.68rem] font-black text-white">×{it.count}</span>
                            )}
                        </button>
                    );
                })}
            </div>
            {cur ? (
                <div className="mt-[12px] flex items-center gap-[12px] rounded-xl bg-white p-[12px] ring-1 ring-orange-200">
                    <span className="text-[2.4rem]">{cur.icon}</span>
                    <div className="min-w-0 flex-1">
                        <div className="truncate font-black">{cur.name}</div>
                        {cur.desc && <div className="truncate text-[0.8rem] text-stone-500">{cur.desc}</div>}
                        <div className="text-[0.8rem] text-stone-500">
                            {cur.seller.number ? `${cur.seller.number}번 ` : ""}
                            {cur.seller.nick}에게 {cur.count > 1 ? `${cur.count}개, 모두 ${emoji} ${fmt(cur.total)}` : `${emoji} ${fmt(cur.price)}`}에 샀어요 · {fmtDate(cur.soldAt)}
                        </div>
                    </div>
                </div>
            ) : bag.length === 0 ? (
                <p className="mt-[12px] text-center text-[0.85rem] text-orange-900/60">아직 산 물건이 없어요. 시장에서 마음에 드는 물건을 찾아보세요!</p>
            ) : (
                <p className="mt-[12px] text-center text-[0.8rem] text-orange-900/60">물건을 누르면 누구에게 샀는지 보여요.</p>
            )}
        </div>
    );
}

const REASON = {
    buyer: "내가 취소",
    seller: "판 친구가 거절",
    priceChanged: "가격이 바뀜",
    removed: "물건을 내림",
    phase: "시장 단계가 바뀜",
    soldToOther: "다른 친구에게 팔림",
    cleared: "시장을 비움",
    sellerGone: "판 친구가 없어짐",
};
const fmtDate = (d) => {
    if (!d) return "";
    const t = new Date(d);
    return `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};
const who = (p) => (p ? `${p.number ? `${p.number}번 ` : ""}${p.nick}` : "");

// 기록 종류: 구매(내가 산 것) · 판매(내가 판 것) · 신청(내가 낸 신청: 기다리는 중·환불) · 받은 신청(내 물건에 들어온 신청)
const logKind = (r) =>
    r.role === "seller" ? (r.status === "accepted" ? "sell" : "received") : r.status === "accepted" ? "buy" : "request";
const LOG_FILTERS = [
    ["all", "전체"],
    ["buy", "구매"],
    ["sell", "판매"],
    ["request", "신청"],
    ["received", "받은 신청"],
];
const RECEIVED_END = {
    seller: "내가 거절",
    buyer: "친구가 취소",
    soldToOther: "다른 친구에게 팖",
    priceChanged: "가격을 바꿔서 취소",
    removed: "물건을 내려서 취소",
    phase: "시장 단계가 바뀌어 취소",
    cleared: "시장을 비워서 취소",
    buyerGone: "친구 계정이 없어짐",
};

// 내 기록: 구매 신청(돈 빠짐) · 구매 완료 · 환불 · 판매 — 오른쪽 위에서 종류별로 골라 보기
function LogView({ log, emoji }) {
    const [filter, setFilter] = useState("all");
    const count = (k) => (k === "all" ? log.length : log.filter((r) => logKind(r) === k).length);
    const shown = filter === "all" ? log : log.filter((r) => logKind(r) === filter);
    return (
        <div>
            <div className="mb-[10px] flex justify-end">
                <div className="inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-orange-200" role="tablist" aria-label="기록 종류">
                    {LOG_FILTERS.map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={filter === k}
                            onClick={() => setFilter(k)}
                            className={`rounded-full px-[12px] py-[5px] text-[0.85rem] font-bold ${filter === k ? "bg-orange-500 text-white" : "text-stone-600 hover:bg-orange-50"}`}
                        >
                            {label} <span className={filter === k ? "text-white/80" : "text-stone-400"}>{count(k)}</span>
                        </button>
                    ))}
                </div>
            </div>
            {shown.length === 0 ? (
                <div className="rounded-2xl bg-white py-[60px] text-center text-stone-500 ring-1 ring-orange-200">
                    {log.length === 0 ? "아직 기록이 없어요." : "이 종류의 기록이 없어요."}
                </div>
            ) : (
        <ul className="divide-y divide-orange-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-orange-200">
            {shown.map((r) => {
                let title;
                let chip;
                let amount;
                if (r.role === "seller" && r.status === "accepted") {
                    title = `${who(r.buyer)}에게 팔았어요`;
                    chip = ["판매", "bg-emerald-500"];
                    amount = +r.price;
                } else if (r.role === "seller") {
                    // 내 물건에 받은 신청 (아직 기다리는 중이거나 끝난 것)
                    const pending = r.status === "pending";
                    title = pending ? `${who(r.buyer)}가 사고 싶대요 · 수락을 기다려요` : `${who(r.buyer)}의 신청 · ${RECEIVED_END[r.reason] ?? "끝남"}`;
                    chip = ["받은 신청", pending ? "bg-red-500" : "bg-stone-400"];
                    amount = pending ? "wait" : "none";
                } else if (r.status === "pending") {
                    title = `${who(r.seller)}에게 구매 신청 · 수락을 기다려요`;
                    chip = ["신청 중", "bg-amber-500"];
                    amount = -r.price;
                } else if (r.status === "accepted") {
                    title = `${who(r.seller)}에게 샀어요`;
                    chip = ["구매", "bg-orange-500"];
                    amount = -r.price;
                } else {
                    title = `환불 · ${REASON[r.reason] ?? "신청이 끝남"}`;
                    chip = ["환불", "bg-sky-500"];
                    amount = null; // 빠졌다가 돌려받음
                }
                return (
                    <li key={r._id} className="flex items-center gap-[12px] px-[14px] py-[10px]">
                        <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[1.3rem] ring-1 ring-orange-200">{r.itemIcon}</span>
                        <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-[6px]">
                                <Tag cls={`${chip[1]} text-white`}>{chip[0]}</Tag>
                                <span className="truncate font-bold">{r.itemName}</span>
                            </span>
                            <span className="block truncate text-[0.78rem] text-stone-500">
                                {title} · {fmtDate(r.decidedAt ?? r.createdAt)}
                            </span>
                        </span>
                        <span
                            className={`shrink-0 whitespace-nowrap text-right font-black ${
                                amount === null ? "text-sky-600" : amount === "wait" || amount === "none" ? "text-stone-400" : amount > 0 ? "text-emerald-600" : "text-red-500"
                            }`}
                        >
                            {amount === "wait" || amount === "none" ? (
                                <>
                                    <span className="block text-[0.7rem] font-bold">{amount === "wait" ? "수락하면 받아요" : "받지 않음"}</span>
                                    {emoji} {fmt(r.price)}
                                </>
                            ) : amount === null ? (
                                <>
                                    <span className="block text-[0.7rem] font-bold">돌려받음</span>
                                    {emoji} {fmt(r.price)}
                                </>
                            ) : (
                                `${amount > 0 ? "+" : "-"}${emoji} ${fmt(Math.abs(amount))}`
                            )}
                        </span>
                    </li>
                );
            })}
        </ul>
            )}
        </div>
    );
}
