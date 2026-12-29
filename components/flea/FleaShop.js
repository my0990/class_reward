'use client'
// 학생 알뜰시장 화면 — 게임 상점처럼
// - 모든 물건을 글자 목록으로 (판매 중 → 팔린 것), 누르면 오른쪽에 자세히 (휴대폰은 아래에서 올라오는 창)
// - 남의 물건: 눌러서 [구매 신청] / [신청 취소]  (돈은 판 친구가 수락할 때 빠짐)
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
    createFleaItem, updateFleaPrice, removeFleaItem, requestFleaBuy, cancelFleaRequest, acceptFleaRequest, rejectFleaRequest,
} from "@/server-action/actions/flea/flea.action";
import { rarityOf } from "./fleaRarity";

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
                onRemove={() => act(() => removeFleaItem({ itemId: cur._id }), "물건을 내렸어요.")}
                onAccept={(requestId) => act(() => acceptFleaRequest({ requestId }), "거래 완료! 돈이 들어왔어요 🎉", { close: false })}
                onReject={(requestId) => act(() => rejectFleaRequest({ requestId }), "신청을 거절했어요.", { close: false })}
            />
        ) : (
            <ItemDetail
                key={cur._id}
                item={cur}
                phase={data.phase}
                emoji={emoji}
                money={user?.money ?? 0}
                busy={busy}
                onRequest={() => act(() => requestFleaBuy({ itemId: cur._id }), "구매 신청 완료! 판 친구가 수락하면 거래돼요.", { close: false })}
                onCancel={(requestId) => act(() => cancelFleaRequest({ requestId }), "신청을 취소했어요.", { close: false })}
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
                    <Shop {...{ data, user, emoji, setOpen, pick, selectedId: cur?._id ?? (open?.type === "new" ? "new" : null), panel: wide ? panel : null, wide }} />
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

function Shop({ data, user, emoji, setOpen, pick, selectedId, panel, wide }) {
    const { phase, items } = data;
    const banner = BANNER[phase] ?? BANNER.off;
    const myIncoming = items.filter((i) => i.mine && i.status === "selling").reduce((n, i) => n + i.requests.length, 0);
    const mySelling = items.filter((i) => i.mine && i.status === "selling").length;
    const visible = phase === "off" ? [] : items;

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
                    <div className="flex items-center gap-[6px] rounded-full bg-white px-[14px] py-[6px] shadow-sm ring-1 ring-orange-300">
                        <span>{emoji}</span>
                        <span className="font-black text-orange-600">{fmt(user?.money)}</span>
                    </div>
                    {phase === "prep" && (
                        <button
                            type="button"
                            onClick={() => setOpen({ type: "new" })}
                            disabled={mySelling >= FLEA_LIMITS.ITEMS_PER_STUDENT}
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

            <div className={`mt-[20px] ${wide ? "grid grid-cols-[minmax(0,1fr)_380px] items-start gap-[16px]" : ""}`}>
                {/* 왼쪽: 글자 목록 */}
                <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-orange-200">
                    <div className={`${ROW_GRID} border-b border-orange-100 bg-orange-100/60 px-[14px] py-[8px] text-[0.8rem] font-bold text-orange-900/70`}>
                        <span>이름 ({visible.length}개)</span>
                        <span className="text-right">가격</span>
                        <span className="hidden sm:block">설명</span>
                        <span className="text-right">파는 친구</span>
                    </div>
                    {visible.length === 0 ? (
                        <div className="py-[60px] text-center text-stone-500">
                            {phase === "off" ? "선생님이 알뜰시장을 열면 여기에 물건이 보여요." : phase === "prep" ? "아직 올라온 물건이 없어요. 첫 물건을 올려 보세요!" : "올라온 물건이 없어요."}
                        </div>
                    ) : (
                        <ul className="divide-y divide-orange-100">
                            {visible.map((it) => (
                                <li key={it._id}>
                                    <FleaRow item={it} emoji={emoji} selected={selectedId === it._id} onClick={() => pick(it)} />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* 오른쪽: 자세한 화면 (넓은 화면) */}
                {wide && (
                    <aside className="sticky top-[16px] rounded-2xl border-2 border-orange-300 bg-[#fffaf3] p-[20px] shadow-[0_0_30px_rgba(249,115,22,0.18)]">
                        {panel ?? (
                            <div className="py-[60px] text-center text-stone-500">
                                <div className="text-[2.5rem]" aria-hidden="true">👈</div>
                                <div className="mt-[8px]">물건을 누르면 여기에 자세히 보여요.</div>
                            </div>
                        )}
                    </aside>
                )}
            </div>
            <p className="mt-[24px] text-center text-[0.75rem] text-stone-500">
                구매 신청을 해도 돈은 바로 빠지지 않아요. 판 친구가 수락하는 순간 돈이 옮겨져요.
            </p>
        </>
    );
}

// 목록 한 줄: 이름 · 가격 · 설명 · 파는 친구(번호 별명)
// 좁은 화면(640px 미만)에서는 설명 칸을 숨긴다
const ROW_GRID =
    "grid grid-cols-[minmax(0,1fr)_72px_minmax(0,96px)] items-center gap-[10px] sm:grid-cols-[minmax(0,1.3fr)_80px_minmax(0,1.4fr)_minmax(0,1fr)]";

function FleaRow({ item, emoji, selected, onClick }) {
    const r = rarityOf(item.price);
    const sold = item.status === "sold";
    const incoming = item.mine && !sold ? item.requests.length : 0;
    const seller = item.sellerNumber ? `${item.sellerNumber}번 ${item.sellerNick}` : item.sellerNick;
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
                <span className={`flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[1.3rem] ring-2 ${r.ring}`}>
                    {item.icon}
                </span>
                <span className="min-w-0">
                    <span className={`block truncate font-bold ${sold ? "line-through decoration-2" : ""}`}>{item.name}</span>
                    <span className="flex flex-wrap gap-[4px]">
                        {item.mine && <Tag cls="bg-orange-500 text-white">내 물건</Tag>}
                        {incoming > 0 && <Tag cls="bg-red-500 text-white">신청 {incoming}</Tag>}
                        {item.myRequestId && <Tag cls="bg-emerald-500 text-white">신청함</Tag>}
                        {item.boughtByMe && <Tag cls="bg-emerald-500 text-white">내가 삼</Tag>}
                        {sold && !item.boughtByMe && <Tag cls="bg-stone-400 text-white">판매 완료</Tag>}
                    </span>
                </span>
            </span>
            {/* 가격 */}
            <span className="whitespace-nowrap text-right font-black text-orange-600">
                {emoji} {fmt(sold ? item.soldPrice ?? item.price : item.price)}
            </span>
            {/* 설명 */}
            <span className="hidden truncate text-[0.85rem] text-stone-500 sm:block">{item.desc || "-"}</span>
            {/* 파는 친구 */}
            <span className="truncate text-right text-[0.85rem] text-stone-600">{seller}</span>
        </button>
    );
}

const Tag = ({ cls, children }) => <span className={`shrink-0 rounded-full px-[7px] py-[1px] text-[0.68rem] font-bold ${cls}`}>{children}</span>;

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
    return (
        <div className="flex flex-col items-center text-center">
            <span className={`rounded-full px-[10px] py-[2px] text-[0.7rem] font-black tracking-wider ${r.band}`}>{r.label}</span>
            <div className="relative my-[14px] flex h-[120px] w-[120px] items-center justify-center rounded-2xl bg-orange-50 ring-2 ring-orange-200">
                <div className={`absolute inset-2 rounded-2xl opacity-40 blur-xl ${r.glow}`} aria-hidden="true" />
                <span className="relative text-[4.5rem] leading-none">{item.icon}</span>
            </div>
            <h2 className="text-[1.4rem] font-black">{item.name}</h2>
            {item.desc && <p className="mt-[2px] text-[0.9rem] text-stone-500">{item.desc}</p>}
            <div className="mt-[8px] flex items-center gap-[6px] text-[1.3rem] font-black text-orange-600">
                <span>{emoji}</span>
                {fmt(item.status === "sold" ? item.soldPrice ?? item.price : item.price)}
            </div>
            <div className="mt-[2px] text-[0.8rem] text-stone-500">판매: {item.sellerNumber ? `${item.sellerNumber}번 ` : ""}{item.sellerNick}</div>
        </div>
    );
}

const bigBtn = "w-full rounded-xl py-[12px] text-[1.05rem] font-black active:translate-y-[2px] active:shadow-none disabled:opacity-40";

function ItemDetail({ item, phase, emoji, money, busy, onRequest, onCancel }) {
    const sold = item.status === "sold";
    return (
        <div>
            <ItemHead item={item} emoji={emoji} />
            <div className="mt-[18px]">
                {sold ? (
                    <div className="rounded-xl bg-white py-[12px] text-center text-stone-600">{item.boughtByMe ? "내가 산 물건이에요 🎉" : "이미 팔린 물건이에요."}</div>
                ) : phase !== "open" ? (
                    <div className="rounded-xl bg-white py-[12px] text-center text-stone-600">
                        {phase === "prep" ? "선생님이 시장을 시작하면 살 수 있어요." : "지금은 살 수 없어요."}
                    </div>
                ) : item.myRequestId ? (
                    <>
                        <div className="mb-[10px] rounded-xl bg-emerald-500/15 py-[10px] text-center text-emerald-700 ring-1 ring-emerald-400/40">
                            구매 신청 완료! 판 친구가 수락하기를 기다려요.
                        </div>
                        <button type="button" disabled={busy} onClick={() => onCancel(item.myRequestId)} className={`${bigBtn} bg-stone-200 text-stone-700 shadow-[0_3px_0_#a8a29e]`}>
                            신청 취소
                        </button>
                    </>
                ) : (
                    <>
                        <div className="mb-[10px] flex justify-between text-[0.85rem] text-stone-500">
                            <span>{`내 돈 ${emoji} ${fmt(money)}`}</span>
                            <span>신청한 친구 {item.requestCount}명</span>
                        </div>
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

function MineDetail({ item, phase, emoji, busy, onPrice, onRemove, onAccept, onReject }) {
    const [price, setPrice] = useState(String(item.price));
    const [confirmRemove, setConfirmRemove] = useState(false);
    const sold = item.status === "sold";
    const canEdit = !sold && (phase === "prep" || phase === "open");
    return (
        <div>
            <ItemHead item={item} emoji={emoji} />
            {sold ? (
                <div className="mt-[18px] rounded-xl bg-emerald-500/15 py-[12px] text-center text-emerald-700 ring-1 ring-emerald-400/40">
                    {item.buyerNick}에게 팔았어요 🎉
                </div>
            ) : (
                <>
                    {phase === "open" && (
                        <div className="mt-[18px]">
                            <div className="mb-[6px] text-[0.85rem] font-bold text-stone-600">구매 신청 {item.requests.length}건</div>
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

                    {canEdit && (
                        <div className="mt-[18px] space-y-[10px] border-t border-orange-200 pt-[14px]">
                            <form
                                className="flex items-center gap-[8px]"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    onPrice(Number(price));
                                }}
                            >
                                <span className="text-[0.85rem] text-stone-600">가격</span>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={FLEA_LIMITS.PRICE_MIN}
                                    max={FLEA_LIMITS.PRICE_MAX}
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    className="w-0 flex-1 rounded-lg bg-white px-[10px] py-[8px] text-right font-bold text-orange-600 outline-none ring-1 ring-orange-200 focus:ring-orange-400"
                                />
                                <button type="submit" disabled={busy || Number(price) === item.price} className="rounded-lg bg-sky-500 px-[12px] py-[8px] text-[0.85rem] font-black text-sky-950 disabled:opacity-40">
                                    바꾸기
                                </button>
                            </form>
                            {phase === "open" && item.requests.length > 0 && (
                                <p className="text-[0.75rem] text-stone-500">가격을 바꾸면 지금 들어온 신청은 모두 취소돼요.</p>
                            )}
                            {confirmRemove ? (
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
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}

function NewItemForm({ emoji, busy, onSubmit }) {
    const [icon, setIcon] = useState(FLEA_ICONS[0]);
    const [name, setName] = useState("");
    const [desc, setDesc] = useState("");
    const [price, setPrice] = useState("");
    const r = rarityOf(Number(price) || 0);
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit({ icon, name, desc, price: Number(price) });
            }}
        >
            <h2 className="text-center text-[1.3rem] font-black">물건 올리기</h2>
            <div className="mx-auto my-[12px] flex h-[96px] w-[96px] items-center justify-center rounded-2xl bg-orange-50 ring-2 ring-orange-200">
                <span className="text-[3.6rem] leading-none">{icon}</span>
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
            <button
                type="submit"
                disabled={busy || !name.trim() || !price}
                className="mt-[16px] w-full rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-[12px] text-[1.05rem] font-black text-emerald-950 shadow-[0_3px_0_#065f46] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
            >
                올리기
            </button>
        </form>
    );
}
