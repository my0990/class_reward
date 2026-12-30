'use client'
// 선생님 알뜰시장 관리: 단계 바꾸기(닫힘 → 준비 → 시작 → 마감)
// 탭: 아이템 관리(물건·신청 보기, 내리기, 시장 비우기) / 기록(학생들의 구매 신청·거래·환불)
import { useState } from "react";
import { mutate } from "swr";
import toast from "react-hot-toast";
import { useFetchData, LIVE_REFRESH } from "@/hooks/useFetchData";
import { FLEA_PHASES, PHASE_INFO } from "@/lib/flea/fleaConfig";
import { setFleaPhase, teacherRemoveFleaItem, clearFleaMarket } from "@/server-action/actions/flea/flea.action";
import { useStudentNick } from "@/components/realNames/RealNamesProvider";
import FleaList from "./FleaList";
import RefreshButton from "@/components/ui/common/RefreshButton";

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
    const [tab, setTab] = useState("items"); // items | log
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
    const pending = selling.reduce((n, i) => n + i.requests.length, 0);
    // 거래: 물건마다 팔린 기록(수량 여러 개면 여러 번)
    const allSales = items.flatMap((i) => i.sales ?? []);
    const total = allSales.reduce((n, x) => n + (x.price ?? 0), 0);
    const who = (p) => (p ? `${p.number ? `${p.number}번 ` : ""}${name(p.id, p.nick)}` : "");
    const cur = picked ? items.find((i) => i._id === picked) : null;

    const changePhase = (p) => {
        if (p === phase) return;
        const warn = phase === "open" && pending > 0 ? `\n대기 중인 구매 신청 ${pending}건은 취소되고 돈은 돌려줘요.` : "";
        if (!window.confirm(`알뜰시장을 '${PHASE_INFO[p].label}' 단계로 바꿀까요?${warn}`)) return;
        run(() => setFleaPhase({ classId, phase: p }), `'${PHASE_INFO[p].label}' 단계로 바꿨어요.`);
    };

    return (
        <div>
            {/* 제목 + 오른쪽 위: 진행 단계 */}
            <div className="mb-[16px] flex flex-wrap items-center justify-between gap-[12px]">
                <h1 className="text-[1.6rem] font-bold sm:text-[2.5rem]">알뜰시장 🏪</h1>
                <div className="flex items-center gap-[8px]">
                    <RefreshButton onClick={() => mutate(key)} className="mr-[8px]" />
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

            {/* 탭: 아이템 관리 / 기록 */}
            <div className="mb-[12px] inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-black/10" role="tablist">
                {[
                    ["items", "아이템 관리"],
                    ["log", `기록 ${data.log?.length ?? 0}`],
                ].map(([k, label]) => (
                    <button
                        key={k}
                        type="button"
                        role="tab"
                        aria-selected={tab === k}
                        onClick={() => setTab(k)}
                        className={`rounded-full px-[16px] py-[6px] text-[0.9rem] font-semibold ${tab === k ? "bg-orange-500 text-white" : "text-gray-600 hover:bg-gray-100"}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {tab === "log" ? (
                <TeacherLog log={data.log ?? []} emoji={emoji} name={name} />
            ) : (
            <>
            {/* 요약 */}
            <section className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
                {[
                    ["판매 중", `${selling.length}개`],
                    ["대기 중인 신청", `${pending}건`],
                    ["거래 완료", `${allSales.length}건`],
                    ["거래된 돈", `${emoji} ${fmt(total)}`],
                ].map(([k, v]) => (
                    <div key={k} className="rounded-xl bg-white p-[12px] shadow-sm ring-1 ring-black/5">
                        <div className="text-[0.8rem] text-gray-500">{k}</div>
                        <div className="text-[1.3rem] font-bold">{v}</div>
                    </div>
                ))}
            </section>

            {/* 물건 목록 (학생 화면과 같은 글자 목록) */}
            <section className="mt-[16px]">
                <FleaList
                    maxHeight="60vh"
                    items={items}
                    emoji={emoji}
                    teacher
                    selectedId={picked}
                    onPick={(it) => setPicked(it._id)}
                    sellerTitle="판 학생"
                    sellerLabelOf={(it) => `${it.sellerNumber ? `${it.sellerNumber}번 ` : ""}${name(it.sellerId, it.sellerNick)}`}
                    emptyText={phase === "prep" ? "학생들이 물건을 올리면 여기에 보여요." : "올라온 물건이 없어요."}
                />
            </section>

            <div className="mt-[16px] flex justify-end">
                {confirmClear ? (
                    <div className="flex items-center gap-[8px] rounded-xl bg-red-50 px-[12px] py-[8px] text-[0.9rem]">
                        <span>시장을 비울까요? 대기 중인 신청은 환불되고, 학생들이 산 물건(내 가방)과 기록은 남아요.</span>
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
                                {emoji} {fmt(cur.price)}
                            </dd>
                            <dt className="text-gray-500">수량</dt>
                            <dd>
                                남은 {cur.stock}개 · 팔린 {cur.soldCount}개{cur.status === "sold" ? " (다 팔림)" : ""}
                            </dd>
                        </dl>
                        {cur.sales?.length > 0 && (
                            <>
                                <div className="mt-[12px] text-[0.9rem] font-bold">산 학생</div>
                                <ul className="mt-[4px] max-h-[140px] space-y-[2px] overflow-y-auto text-[0.9rem] text-gray-700">
                                    {cur.sales.map((x) => (
                                        <li key={x._id}>
                                            · {who(x.buyer)} <span className="text-gray-400">{emoji} {fmt(x.price)}</span>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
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
                                        if (!window.confirm(`'${cur.name}'을(를) 내릴까요? 들어온 신청은 취소되고 돈은 돌려줘요.`)) return;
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

const REASON = {
    buyer: "학생이 취소",
    seller: "판 학생이 거절",
    priceChanged: "가격 변경",
    removed: "물건 내림",
    phase: "단계 변경",
    soldToOther: "다른 학생에게 팔림",
    cleared: "시장 비우기",
    sellerGone: "판 학생 계정 삭제",
    buyerGone: "산 학생 계정 삭제",
};
const LOG_FILTERS = [
    ["all", "전체"],
    ["accepted", "거래 완료"],
    ["pending", "신청 중"],
    ["refund", "취소·환불"],
];
const kindOf = (r) => (r.status === "accepted" ? "accepted" : r.status === "pending" ? "pending" : "refund");
const fmtDate = (d) => {
    if (!d) return "";
    const t = new Date(d);
    return `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
};

// 학생들의 구매 신청 · 거래 · 취소/환불 기록 (최신순)
function TeacherLog({ log, emoji, name }) {
    const [filter, setFilter] = useState("all");
    const who = (p) => (p ? `${p.number ? `${p.number}번 ` : ""}${name(p.id, p.nick)}` : "");
    const count = (k) => (k === "all" ? log.length : log.filter((r) => kindOf(r) === k).length);
    const shown = filter === "all" ? log : log.filter((r) => kindOf(r) === filter);
    const CHIP = {
        accepted: ["거래 완료", "bg-emerald-500"],
        pending: ["신청 중", "bg-amber-500"],
        refund: ["취소·환불", "bg-sky-500"],
    };
    return (
        <div>
            <div className="mb-[10px] flex justify-end">
                <div className="inline-flex rounded-full bg-white p-[3px] shadow-sm ring-1 ring-black/10" role="tablist" aria-label="기록 종류">
                    {LOG_FILTERS.map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={filter === k}
                            onClick={() => setFilter(k)}
                            className={`rounded-full px-[12px] py-[5px] text-[0.85rem] font-semibold ${filter === k ? "bg-orange-500 text-white" : "text-gray-600 hover:bg-gray-100"}`}
                        >
                            {label} <span className={filter === k ? "text-white/80" : "text-gray-400"}>{count(k)}</span>
                        </button>
                    ))}
                </div>
            </div>
            {shown.length === 0 ? (
                <div className="rounded-2xl bg-white py-[60px] text-center text-gray-500 shadow-sm ring-1 ring-black/5">{log.length === 0 ? "아직 기록이 없어요." : "이 종류의 기록이 없어요."}</div>
            ) : (
                <ul className="divide-y divide-orange-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-orange-200">
                    {shown.map((r) => {
                        const k = kindOf(r);
                        return (
                            <li key={r._id} className="flex items-center gap-[12px] px-[14px] py-[10px]">
                                <span className="flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[1.3rem] ring-1 ring-orange-200">{r.itemIcon}</span>
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-[6px]">
                                        <span className={`shrink-0 rounded-full px-[7px] py-[1px] text-[0.68rem] font-bold text-white ${CHIP[k][1]}`}>{CHIP[k][0]}</span>
                                        <span className="truncate font-bold">{r.itemName}</span>
                                    </span>
                                    <span className="block truncate text-[0.8rem] text-gray-500">
                                        산 학생 {who(r.buyer)} · 판 학생 {who(r.seller)}
                                        {k === "refund" ? ` · ${REASON[r.reason] ?? "취소"}` : ""}
                                    </span>
                                </span>
                                <span className="shrink-0 text-right">
                                    <span className={`block whitespace-nowrap font-bold ${k === "refund" ? "text-gray-400 line-through" : "text-orange-600"}`}>
                                        {emoji} {Number(r.price ?? 0).toLocaleString("ko-KR")}
                                    </span>
                                    <span className="block text-[0.72rem] text-gray-400">
                                        {k === "pending" ? `신청 ${fmtDate(r.createdAt)}` : fmtDate(r.decidedAt ?? r.createdAt)}
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
