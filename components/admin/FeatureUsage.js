"use client";
// 관리자 대시보드: 기능 사용량 — 오늘·이번 주·이번 달 사용 횟수와 쓴 반 수 (많이 쓴 순)
// 위의 일/주/월 버튼: 정렬 기준과 '쓴 반'의 기간, 고른 기간 칸을 진하게
import { useState } from "react";
import GuestStats from "./GuestStats";

const PERIODS = [
  { id: "day", label: "일", col: "today", head: "오늘" },
  { id: "week", label: "주", col: "thisWeek", head: "이번 주" },
  { id: "month", label: "월", col: "thisMonth", head: "이번 달" },
];

export default function FeatureUsage({ usage }) {
  const [period, setPeriod] = useState("day");
  const p = PERIODS.find((x) => x.id === period);
  const memberItems = usage.items.filter((i) => !i.guest);
  const rows = [...memberItems].sort((a, b) => b[p.col] - a[p.col] || b.thisMonth - a.thisMonth);
  const nothing = memberItems.every((i) => !i.thisMonth && !i.count30);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">기능 사용량</h2>
        <div className="inline-flex rounded-lg border border-slate-300 p-0.5 text-sm" role="tablist" aria-label="기간">
          {PERIODS.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={period === x.id}
              onClick={() => setPeriod(x.id)}
              className={`rounded-md px-3 py-1 ${period === x.id ? "bg-slate-900 font-semibold text-white" : "text-slate-600"}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {nothing ? (
        <p className="mb-3 text-sm text-slate-500">아직 쌓인 기록이 없습니다. 이 기능을 배포한 뒤부터 셉니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 font-medium">기능</th>
                {PERIODS.map((x) => (
                  <th key={x.id} className={`py-2 text-right font-medium ${x.id === period ? "text-slate-900" : ""}`}>
                    {x.head}
                  </th>
                ))}
                <th className="py-2 pl-4 text-right font-medium">쓴 반 ({p.head})</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.key} className={r[p.col] === 0 ? "text-slate-400" : ""}>
                  <td className="py-2">
                    {r.label}
                    {r.client && <span className="ml-1 text-xs text-slate-400">화면</span>}
                  </td>
                  {PERIODS.map((x) => (
                    <td key={x.id} className={`py-2 text-right tabular-nums ${x.id === period ? "font-semibold" : ""}`}>
                      {r[x.col].toLocaleString()}
                    </td>
                  ))}
                  <td className="py-2 pl-4 text-right tabular-nums">
                    {r.classes[period]}
                    {usage.activeClasses ? <span className="text-slate-400"> / {usage.activeClasses}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 비회원 도구 (로그인 없이 쓰는 /tools/...): 도구마다 오늘·이번 주·이번 달 방문자 */}
      <GuestStats guest={usage.guest} />

      <p className="mt-3 text-xs text-slate-500">
        ※ 이번 주는 월요일부터, 이번 달은 1일부터 셉니다. 같은 날 같은 기능은 횟수만 셉니다. 누가 썼는지는 남기지 않고, 쓴 반의 개수만 보여줍니다.
        &apos;화면&apos;은 브라우저에서만 도는 기능입니다(번호 뽑기·타이머 등).
        {usage.since ? ` 기록 시작: ${usage.since}` : ""}
      </p>
    </section>
  );
}
