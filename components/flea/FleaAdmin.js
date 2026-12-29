'use client'
// 선생님 알뜰시장 관리: 단계 바꾸기(닫힘 → 준비 → 시작 → 마감), 물건·신청 보기, 물건 내리기, 시장 비우기
import { useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { useFetchData, LIVE_REFRESH } from "@/hooks/useFetchData";
import { FLEA_PHASES, PHASE_INFO } from "@/lib/flea/fleaConfig";
import { setFleaPhase, teacherRemoveFleaItem, clearFleaMarket } from "@/server-action/actions/flea/flea.action";
import { useStudentNick } from "@/components/realNames/RealNamesProvider";
import FleaItemCard from "./FleaItemCard";
import FleaShop from "./FleaShop";

const fmt = (n) => Number(n ?? 0).toLocaleString("ko-KR");
const PHASE_STYLE = {
    off: "bg-gray-500",
    prep: "bg-sky-500",
    open: "bg-orange-500",
    closed: "bg-gray-700",
};

export default function FleaAdmin({ classId }) {
    const key = classId ? `/api/flea/${classId}` : null;
    const { data, isLoading, isError, error } = useFetchData(key, LIVE_REFRESH);
    const { data: classData } = useFetchData(classId ? `/api/classData/${classId}` : null);
    const nickOf = useStudentNick();
    const [busy, setBusy] = useState(false);
    const [picked, setPicked] = useState(null);
    const [confirmClear, setConfirmClear] = useState(false);
    const [studentView, setStudentView] = useState(false); // 학생 화면 미리보기
    const emoji = classData?.currencyEmoji ?? "🪙";

    const run = async (fn, ok) => {
        if (busy) return false;
        setBusy(true);
        try {
            const r = await fn();
            if (r?.result) {
                if (ok) toast.success(ok);
                return true;
            }
            toast.error(r?.message || "처리하지 못했어요.");
            return false;
        } finally {
            setBusy(false);
            mutate(key);
        }
    };

    const title = <h1 className="mb-[16px] text-[1.6rem] font-bold sm:text-[2.5rem]">알뜰시장 🏪</h1>;
    if (isLoading) return <>{title}<div className="py-10 text-center text-gray-500">불러오는 중...</div></>;
    if (isError || !data) return <>{title}<div className="py-10 text-center text-gray-500">{error?.message || "알뜰시장을 불러오지 못했어요."}</div></>;

    const { phase, items } = data;
    // 신청자·판매자 이름: 실명 보기가 켜져 있으면 실명
    const name = (userId, nick) => nickOf({ userId, profileNickname: nick });
    const selling = items.filter((i) => i.status === "selling");
    const sold = items.filter((i) => i.status === "sold");
    const pending = selling.reduce((n, i) => n + i.requests.length, 0);
    const total = sold.reduce((n, i) => n + (i.soldPrice ?? i.price), 0);
    const cur = picked ? items.find((i) => i._id === picked) : null;

    const changePhase = (p) => {
        if (p === phase) return;
        const warn = phase === "open" && pending > 0 ? `\n대기 중인 구매 신청 ${pending}건은 취소돼요.` : "";
        if (!window.confirm(`알뜰시장을 '${PHASE_INFO[p].label}' 단계로 바꿀까요?${warn}`)) return;
        run(() => setFleaPhase({ classId, phase: p }), `'${PHASE_INFO[p].label}' 단계로 바꿨어요.`);
    };

    return (
        <div>
            {/* 제목 + 오른쪽 위: 진행 단계 */}
            <div className="mb-[16px] flex flex-wrap items-center justify-between gap-[12px]">
                <h1 className="text-[1.6rem] font-bold sm:text-[2.5rem]">알뜰시장 🏪</h1>
                <div className="flex items-center gap-[8px]">
                    <span className="text-[0.9rem] font-semibold text-gray-600">진행 단계</span>
                    <div className="inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-black/10" role="tablist" aria-label="진행 단계">
                        {FLEA_PHASES.map((p) => (
                            <button
                                key={p}
                                type="button"
                                role="tab"
                                aria-selected={p === phase}
                                disabled={busy}
                                title={PHASE_INFO[p].desc}
                                onClick={() => changePhase(p)}
                                className={`rounded-full px-[14px] py-[6px] text-[0.9rem] font-semibold transition ${
                                    p === phase ? `${PHASE_STYLE[p]} text-white` : "text-gray-600 hover:bg-gray-100"
                                }`}
                            >
                                {PHASE_INFO[p].label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* 관리 화면 ↔ 학생 화면 미리보기 */}
            <div className="inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-black/10">
                {[
                    [false, "관리 화면"],
                    [true, "학생 화면 미리보기"],
                ].map(([v, label]) => (
                    <button
                        key={label}
                        type="button"
                        onClick={() => setStudentView(v)}
                        className={`rounded-full px-[14px] py-[6px] text-[0.9rem] font-semibold ${studentView === v ? "bg-orange-500 text-white" : "text-gray-600 hover:bg-gray-100"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>
            {studentView ? (
                <div className="mt-[12px]">
                    <p className="mb-[8px] text-[0.85rem] text-gray-600">학생들이 보는 화면이에요. 눌러 볼 수는 있지만 올리기·신청·수락은 실제로 처리되지 않아요.</p>
                    <FleaShop classId={classId} preview />
                </div>
            ) : (
            <>
            {/* 요약 */}
            <section className="mt-[16px] grid grid-cols-2 gap-[8px] sm:grid-cols-4">
                {[
                    ["판매 중", `${selling.length}개`],
                    ["대기 중인 신청", `${pending}건`],
                    ["거래 완료", `${sold.length}건`],
                    ["거래된 돈", `${emoji} ${fmt(total)}`],
                ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-white p-[12px] shadow-sm ring-1 ring-black/5">
                        <div className="text-[0.8rem] text-gray-500">{k}</div>
                        <div className="text-[1.3rem] font-bold">{v}</div>
                    </div>
                ))}
            </section>

            {/* 물건 목록 (학생 화면과 같은 카드) */}
            <section className="mt-[16px] rounded-2xl bg-slate-950 p-[16px]">
                {items.length === 0 ? (
                    <div className="py-[40px] text-center text-slate-400">{phase === "prep" ? "학생들이 물건을 올리면 여기에 보여요." : "올라온 물건이 없어요."}</div>
                ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-[12px]">
                        {items.map((it) => (
                            <FleaItemCard
                                key={it._id}
                                item={{ ...it, sellerNick: name(it.sellerId, it.sellerNick) }}
                                currencyEmoji={emoji}
                                badge={it.status === "selling" && it.requests.length ? it.requests.length : null}
                                onClick={() => setPicked(it._id)}
                            />
                        ))}
                    </div>
                )}
            </section>

            <div className="mt-[16px] flex justify-end">
                {confirmClear ? (
                    <div className="flex items-center gap-[8px] rounded-xl bg-red-50 px-[12px] py-[8px] text-[0.9rem]">
                        <span>물건과 신청을 모두 지울까요? (오간 돈과 거래 기록은 그대로)</span>
                        <button type="button" onClick={() => setConfirmClear(false)} className="rounded-lg px-[10px] py-[4px] ring-1 ring-gray-300">
                            취소
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                                if (await run(() => clearFleaMarket({ classId }), "시장을 비웠어요.")) setConfirmClear(false);
                            }}
                            className="rounded-lg bg-red-500 px-[10px] py-[4px] font-bold text-white"
                        >
                            비우기
                        </button>
                    </div>
                ) : (
                    <button type="button" onClick={() => setConfirmClear(true)} className="rounded-lg px-[12px] py-[6px] text-[0.9rem] text-red-500 ring-1 ring-red-300 hover:bg-red-50">
                        시장 비우기
                    </button>
                )}
            </div>

            </>
            )}

            {/* 물건 자세히 */}
            {cur && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-[16px]" onClick={() => setPicked(null)}>
                    <div className="w-full max-w-[420px] rounded-2xl bg-white p-[20px] shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center gap-[12px]">
                            <span className="text-[3rem]">{cur.icon}</span>
                            <div className="min-w-0">
                                <div className="truncate text-[1.2rem] font-bold">{cur.name}</div>
                                <div className="text-[0.9rem] text-gray-500">{cur.desc}</div>
                            </div>
                        </div>
                        <dl className="mt-[12px] grid grid-cols-[80px_1fr] gap-y-[4px] text-[0.95rem]">
                            <dt className="text-gray-500">판 학생</dt>
                            <dd>{name(cur.sellerId, cur.sellerNick)}</dd>
                            <dt className="text-gray-500">가격</dt>
                            <dd>
                                {emoji} {fmt(cur.status === "sold" ? cur.soldPrice ?? cur.price : cur.price)}
                            </dd>
                            <dt className="text-gray-500">상태</dt>
                            <dd>{cur.status === "sold" ? `팔림 → ${name(cur.buyerId, cur.buyerNick)}` : "판매 중"}</dd>
                        </dl>
                        {cur.status === "selling" && (
                            <>
                                <div className="mt-[12px] text-[0.9rem] font-bold">구매 신청 {cur.requests.length}건</div>
                                <ul className="mt-[4px] space-y-[2px] text-[0.9rem] text-gray-700">
                                    {cur.requests.map((r) => (
                                        <li key={r._id}>· {name(r.buyerId, r.buyerNick)}</li>
                                    ))}
                                </ul>
                            </>
                        )}
                        <div className="mt-[16px] flex justify-end gap-[8px]">
                            {cur.status === "selling" && (
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={async () => {
                                        if (!window.confirm(`'${cur.name}'을(를) 내릴까요? 들어온 신청은 취소돼요.`)) return;
                                        if (await run(() => teacherRemoveFleaItem({ classId, itemId: cur._id }), "물건을 내렸어요.")) setPicked(null);
                                    }}
                                    className="rounded-lg px-[12px] py-[6px] text-red-500 ring-1 ring-red-300 hover:bg-red-50"
                                >
                                    물건 내리기
                                </button>
                            )}
                            <button type="button" onClick={() => setPicked(null)} className="rounded-lg bg-gray-800 px-[14px] py-[6px] text-white">
                                닫기
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
