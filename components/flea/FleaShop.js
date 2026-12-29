'use client'
// 학생 알뜰시장 화면 — 게임 상점처럼
// - 모든 물건을 한 목록에 (판매 중 → 팔린 것)
// - 남의 물건: 눌러서 [구매 신청] / [신청 취소]  (돈은 판 친구가 수락할 때 빠짐)
// - 내 물건: 눌러서 가격 바꾸기·내리기, 들어온 신청 [수락] / [거절]
// - 준비 단계에서만 [+ 물건 올리기]
import { useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "framer-motion";
import { useFetchData } from "@/hooks/useFetchData";
import { useLiveInterval } from "@/hooks/useLiveInterval";
import { FLEA_ICONS, FLEA_LIMITS, PHASE_INFO } from "@/lib/flea/fleaConfig";
import {
    createFleaItem, updateFleaPrice, removeFleaItem, requestFleaBuy, cancelFleaRequest, acceptFleaRequest, rejectFleaRequest,
} from "@/server-action/actions/flea/flea.action";
import FleaItemCard from "./FleaItemCard";
import { rarityOf } from "./fleaRarity";

const fmt = (n) => Number(n ?? 0).toLocaleString("ko-KR");

const BANNER = {
    off: { text: "알뜰시장이 아직 열리지 않았어요", cls: "from-slate-700 to-slate-600" },
    prep: { text: "준비 중! 팔 물건을 올려 주세요", cls: "from-sky-600 to-indigo-600" },
    open: { text: "알뜰시장 오픈! 사고 싶은 물건에 신청하세요", cls: "from-amber-500 to-orange-600" },
    closed: { text: "알뜰시장이 끝났어요", cls: "from-slate-700 to-slate-600" },
};

export default function FleaShop({ classId, preview = false }) {
    // preview: 선생님이 학생 화면을 미리 보기 (눌러 볼 수는 있지만 실제로 처리하지 않음)
    const fleaKey = classId ? `/api/flea/${classId}` : null;
    const interval = useLiveInterval(20_000, 0, { onWake: () => mutate(fleaKey) });
    const { data, isLoading, isError, error } = useFetchData(fleaKey, { refreshInterval: interval, revalidateOnFocus: true });
    const { data: classData } = useFetchData(classId ? `/api/classData/${classId}` : null);
    const { data: user } = useFetchData(preview ? null : "/api/user", { refreshInterval: interval, revalidateOnFocus: true });
    const [open, setOpen] = useState(null); // { type: "item"|"mine"|"new", item }
    const [busy, setBusy] = useState(false);

    const emoji = classData?.currencyEmoji ?? "🪙";
    const refresh = () => Promise.all([mutate(fleaKey), mutate("/api/user")]);
    const act = async (fn, okMsg, { close = true } = {}) => {
        if (busy) return;
        if (preview) {
            toast("미리보기에서는 실제로 처리하지 않아요. 학생 계정으로 해 보세요.", { icon: "👀" });
            return;
        }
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

    return (
        <div className="min-h-[calc(100dvh-64px)] rounded-xl bg-slate-950 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)] bg-[length:22px_22px] pb-[48px] text-white">
            <div className="mx-auto max-w-[1100px] px-[16px] pt-[20px]">
                {isLoading ? (
                    <div className="py-[80px] text-center text-slate-400">상점을 여는 중...</div>
                ) : isError || !data ? (
                    <div className="py-[80px] text-center text-slate-400">{error?.message || "알뜰시장을 불러오지 못했어요."}</div>
                ) : (
                    <Shop {...{ data, user, emoji, setOpen, preview }} />
                )}
            </div>

            <AnimatePresence>
                {open && data && (
                    <Sheet onClose={() => !busy && setOpen(null)}>
                        {open.type === "new" ? (
                            <NewItemForm emoji={emoji} busy={busy} onSubmit={(v) => act(() => createFleaItem(v), "물건을 올렸어요!")} />
                        ) : open.type === "mine" ? (
                            <MineDetail
                                item={data.items.find((i) => i._id === open.item._id) ?? open.item}
                                phase={data.phase}
                                emoji={emoji}
                                busy={busy}
                                onPrice={(price) => act(() => updateFleaPrice({ itemId: open.item._id, price }), "가격을 바꿨어요.")}
                                onRemove={() => act(() => removeFleaItem({ itemId: open.item._id }), "물건을 내렸어요.")}
                                onAccept={(requestId) => act(() => acceptFleaRequest({ requestId }), "거래 완료! 돈이 들어왔어요 🎉")}
                                onReject={(requestId) => act(() => rejectFleaRequest({ requestId }), "신청을 거절했어요.", { close: false })}
                            />
                        ) : (
                            <ItemDetail
                                item={data.items.find((i) => i._id === open.item._id) ?? open.item}
                                phase={data.phase}
                                emoji={emoji}
                                money={user?.money ?? 0}
                                preview={preview}
                                busy={busy}
                                onRequest={() => act(() => requestFleaBuy({ itemId: open.item._id }), "구매 신청 완료! 판 친구가 수락하면 거래돼요.")}
                                onCancel={(requestId) => act(() => cancelFleaRequest({ requestId }), "신청을 취소했어요.")}
                            />
                        )}
                    </Sheet>
                )}
            </AnimatePresence>
        </div>
    );
}

function Shop({ data, user, emoji, setOpen, preview }) {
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
                        <div className="text-[0.8rem] text-slate-400">단계: {PHASE_INFO[phase]?.label}</div>
                    </div>
                </div>
                <div className="flex items-center gap-[8px]">
                    {myIncoming > 0 && (
                        <span className="animate-pulse rounded-full bg-red-500/90 px-[12px] py-[6px] text-[0.85rem] font-bold">
                            내 물건에 구매 신청 {myIncoming}건!
                        </span>
                    )}
                    <div className="flex items-center gap-[6px] rounded-full bg-slate-800 px-[14px] py-[6px] ring-1 ring-amber-400/50">
                        <span>{emoji}</span>
                        <span className="font-black text-amber-300">{preview ? "미리보기" : fmt(user?.money)}</span>
                    </div>
                    {(phase === "prep" || preview) && (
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

            <div className={`mt-[16px] rounded-xl bg-gradient-to-r ${banner.cls} px-[16px] py-[10px] text-center font-bold shadow-lg`}>
                {banner.text}
            </div>

            {visible.length === 0 ? (
                <div className="py-[80px] text-center text-slate-500">
                    {phase === "off" ? "선생님이 알뜰시장을 열면 여기에 물건이 보여요." : phase === "prep" ? "아직 올라온 물건이 없어요. 첫 물건을 올려 보세요!" : "올라온 물건이 없어요."}
                </div>
            ) : (
                <div className="mt-[20px] grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-[14px]">
                    {visible.map((it) => (
                        <FleaItemCard
                            key={it._id}
                            item={it}
                            currencyEmoji={emoji}
                            badge={it.mine && it.status === "selling" && it.requests.length ? it.requests.length : it.myRequestId ? "신청함" : null}
                            badgeTone={it.myRequestId ? "green" : "red"}
                            onClick={() => setOpen({ type: it.mine ? "mine" : "item", item: it })}
                        />
                    ))}
                </div>
            )}
            <p className="mt-[24px] text-center text-[0.75rem] text-slate-500">
                구매 신청을 해도 돈은 바로 빠지지 않아요. 판 친구가 수락하는 순간 돈이 옮겨져요.
            </p>
        </>
    );
}

function Sheet({ children, onClose }) {
    return (
        <motion.div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-[12px] min-[600px]:items-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
        >
            <motion.div
                className="max-h-[90dvh] w-full max-w-[440px] overflow-y-auto rounded-2xl border-2 border-amber-400/60 bg-slate-900 p-[20px] text-white shadow-[0_0_40px_rgba(251,191,36,0.25)]"
                initial={{ y: 40, scale: 0.96 }}
                animate={{ y: 0, scale: 1 }}
                exit={{ y: 40, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 380, damping: 30 }}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex justify-end">
                    <button type="button" onClick={onClose} aria-label="닫기" className="-mr-[6px] -mt-[6px] rounded-full px-[10px] text-[1.4rem] text-slate-400 hover:bg-white/10">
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
            <div className="relative my-[14px] flex h-[120px] w-[120px] items-center justify-center rounded-2xl bg-slate-950 ring-2 ring-white/10">
                <div className={`absolute inset-2 rounded-2xl opacity-50 blur-xl ${r.glow}`} aria-hidden="true" />
                <span className="relative text-[4.5rem] leading-none">{item.icon}</span>
            </div>
            <h2 className="text-[1.4rem] font-black">{item.name}</h2>
            {item.desc && <p className="mt-[2px] text-[0.9rem] text-slate-300">{item.desc}</p>}
            <div className="mt-[8px] flex items-center gap-[6px] text-[1.3rem] font-black text-amber-300">
                <span>{emoji}</span>
                {fmt(item.status === "sold" ? item.soldPrice ?? item.price : item.price)}
            </div>
            <div className="mt-[2px] text-[0.8rem] text-slate-400">판매: {item.sellerNick}</div>
        </div>
    );
}

const bigBtn = "w-full rounded-xl py-[12px] text-[1.05rem] font-black active:translate-y-[2px] active:shadow-none disabled:opacity-40";

function ItemDetail({ item, phase, emoji, money, busy, onRequest, onCancel, preview }) {
    const sold = item.status === "sold";
    return (
        <div>
            <ItemHead item={item} emoji={emoji} />
            <div className="mt-[18px]">
                {sold ? (
                    <div className="rounded-xl bg-slate-800 py-[12px] text-center text-slate-300">{item.boughtByMe ? "내가 산 물건이에요 🎉" : "이미 팔린 물건이에요."}</div>
                ) : phase !== "open" ? (
                    <div className="rounded-xl bg-slate-800 py-[12px] text-center text-slate-300">
                        {phase === "prep" ? "선생님이 시장을 시작하면 살 수 있어요." : "지금은 살 수 없어요."}
                    </div>
                ) : item.myRequestId ? (
                    <>
                        <div className="mb-[10px] rounded-xl bg-emerald-500/15 py-[10px] text-center text-emerald-300 ring-1 ring-emerald-400/40">
                            구매 신청 완료! 판 친구가 수락하기를 기다려요.
                        </div>
                        <button type="button" disabled={busy} onClick={() => onCancel(item.myRequestId)} className={`${bigBtn} bg-slate-700 text-slate-200 shadow-[0_3px_0_#1e293b]`}>
                            신청 취소
                        </button>
                    </>
                ) : (
                    <>
                        <div className="mb-[10px] flex justify-between text-[0.85rem] text-slate-400">
                            <span>{preview ? "미리보기" : `내 돈 ${emoji} ${fmt(money)}`}</span>
                            <span>신청한 친구 {item.requestCount}명</span>
                        </div>
                        <button
                            type="button"
                            disabled={busy || (!preview && money < item.price)}
                            onClick={onRequest}
                            className={`${bigBtn} bg-gradient-to-b from-amber-300 to-amber-500 text-amber-950 shadow-[0_3px_0_#b45309]`}
                        >
                            {!preview && money < item.price ? "돈이 부족해요" : "구매 신청"}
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
                <div className="mt-[18px] rounded-xl bg-emerald-500/15 py-[12px] text-center text-emerald-300 ring-1 ring-emerald-400/40">
                    {item.buyerNick}에게 팔았어요 🎉
                </div>
            ) : (
                <>
                    {phase === "open" && (
                        <div className="mt-[18px]">
                            <div className="mb-[6px] text-[0.85rem] font-bold text-slate-300">구매 신청 {item.requests.length}건</div>
                            {item.requests.length === 0 ? (
                                <div className="rounded-xl bg-slate-800 py-[12px] text-center text-[0.9rem] text-slate-400">아직 신청한 친구가 없어요.</div>
                            ) : (
                                <ul className="space-y-[6px]">
                                    {item.requests.map((r) => (
                                        <li key={r._id} className="flex items-center gap-[8px] rounded-xl bg-slate-800 px-[12px] py-[8px]">
                                            <span className="min-w-0 flex-1 truncate font-bold">{r.buyerNick}</span>
                                            <button type="button" disabled={busy} onClick={() => onReject(r._id)} className="rounded-lg px-[10px] py-[6px] text-[0.85rem] text-slate-300 ring-1 ring-slate-600 hover:bg-slate-700">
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
                        <div className="mt-[18px] space-y-[10px] border-t border-white/10 pt-[14px]">
                            <form
                                className="flex items-center gap-[8px]"
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    onPrice(Number(price));
                                }}
                            >
                                <span className="text-[0.85rem] text-slate-300">가격</span>
                                <input
                                    type="number"
                                    inputMode="numeric"
                                    min={FLEA_LIMITS.PRICE_MIN}
                                    max={FLEA_LIMITS.PRICE_MAX}
                                    value={price}
                                    onChange={(e) => setPrice(e.target.value)}
                                    className="w-0 flex-1 rounded-lg bg-slate-800 px-[10px] py-[8px] text-right font-bold text-amber-300 outline-none ring-1 ring-slate-600 focus:ring-amber-400"
                                />
                                <button type="submit" disabled={busy || Number(price) === item.price} className="rounded-lg bg-sky-500 px-[12px] py-[8px] text-[0.85rem] font-black text-sky-950 disabled:opacity-40">
                                    바꾸기
                                </button>
                            </form>
                            {phase === "open" && item.requests.length > 0 && (
                                <p className="text-[0.75rem] text-slate-400">가격을 바꾸면 지금 들어온 신청은 모두 취소돼요.</p>
                            )}
                            {confirmRemove ? (
                                <div className="flex gap-[8px]">
                                    <button type="button" onClick={() => setConfirmRemove(false)} className="flex-1 rounded-lg py-[8px] text-[0.9rem] text-slate-300 ring-1 ring-slate-600">
                                        그대로 두기
                                    </button>
                                    <button type="button" disabled={busy} onClick={onRemove} className="flex-1 rounded-lg bg-red-500 py-[8px] text-[0.9rem] font-black">
                                        정말 내리기
                                    </button>
                                </div>
                            ) : (
                                <button type="button" onClick={() => setConfirmRemove(true)} className="w-full rounded-lg py-[8px] text-[0.9rem] text-red-300 ring-1 ring-red-400/40 hover:bg-red-500/10">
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
            <div className="mx-auto my-[12px] flex h-[96px] w-[96px] items-center justify-center rounded-2xl bg-slate-950 ring-2 ring-white/10">
                <span className="text-[3.6rem] leading-none">{icon}</span>
            </div>
            <div className="grid grid-cols-8 gap-[6px] sm:grid-cols-10 sm:gap-[4px]">
                {FLEA_ICONS.map((ic) => (
                    <button
                        key={ic}
                        type="button"
                        onClick={() => setIcon(ic)}
                        className={`aspect-square rounded-lg text-[1.25rem] ${ic === icon ? "bg-amber-400/30 ring-2 ring-amber-400" : "bg-slate-800 hover:bg-slate-700"}`}
                    >
                        {ic}
                    </button>
                ))}
            </div>
            <label className="mt-[14px] block text-[0.85rem] text-slate-300">물건 이름</label>
            <input
                value={name}
                maxLength={FLEA_LIMITS.NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-slate-800 px-[12px] py-[9px] outline-none ring-1 ring-slate-600 focus:ring-amber-400"
            />
            <label className="mt-[10px] block text-[0.85rem] text-slate-300">설명 (선택)</label>
            <input
                value={desc}
                maxLength={FLEA_LIMITS.DESC_MAX}
                onChange={(e) => setDesc(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-slate-800 px-[12px] py-[9px] outline-none ring-1 ring-slate-600 focus:ring-amber-400"
            />
            <label className="mt-[10px] block text-[0.85rem] text-slate-300">
                가격 {emoji} <span className="ml-[4px] text-[0.75rem] text-slate-500">({r.label})</span>
            </label>
            <input
                type="number"
                inputMode="numeric"
                min={FLEA_LIMITS.PRICE_MIN}
                max={FLEA_LIMITS.PRICE_MAX}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="mt-[4px] w-full rounded-lg bg-slate-800 px-[12px] py-[9px] text-right font-bold text-amber-300 outline-none ring-1 ring-slate-600 focus:ring-amber-400"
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
