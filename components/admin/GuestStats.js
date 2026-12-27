"use client";
// 관리자 대시보드: 비회원 도구 방문자 (도구마다 따로) + 방문 추이 꺾은선 (일·주·월)
// - 일일 방문자: 같은 브라우저는 하루 1번 / 주간 방문자: 같은 브라우저는 주(월~일) 1번
// - 오늘·이번 주·이번 달 (이번 달은 날마다 방문자의 합)

import { useState } from "react";
import { LineChart } from "./UsageTrends";

/** 지난번과 비교: ▲3 / ▼2 / – */
function Diff({ now, before }) {
  const d = now - before;
  if (!before && !now) return <span className="text-slate-400">–</span>;
  if (d === 0) return <span className="text-slate-400">어제와 같음</span>;
  return <span className={d > 0 ? "text-emerald-600" : "text-rose-500"}>{d > 0 ? `▲${d}` : `▼${-d}`}</span>;
}

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-2xl font-bold tabular-nums text-slate-900">{value.toLocaleString()}<span className="ml-0.5 text-sm font-normal text-slate-500">명</span></div>
      <div className="text-xs">{sub}</div>
    </div>
  );
}

function ToolCard({ icon, title, path, data }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h4 className="font-semibold">
          {icon} {title}
        </h4>
        <a href={path} target="_blank" rel="noopener noreferrer" className="text-xs text-slate-400 hover:underline">
          {path}
        </a>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="오늘 방문자" value={data.today} sub={<>어제 {data.yesterday}명 · <Diff now={data.today} before={data.yesterday} /></>} />
        <Stat
          label="이번 주 방문자"
          value={data.thisWeek}
          sub={
            <span className="text-slate-500">
              지난주 {data.lastWeek}명
            </span>
          }
        />
        <Stat label="이번 달 방문" value={data.thisMonth ?? 0} sub={<span className="text-slate-500">날마다 방문자 합</span>} />
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {data.actions.map((a) => `${a.label} 오늘 ${a.today} · 이번 주 ${a.week} · 이번 달 ${a.month ?? 0}`).join("  |  ")}
      </p>
    </div>
  );
}

const TOOLS = [
  { key: "timer", icon: "⏱️", title: "타이머", path: "/tools/timer" },
  { key: "seat", icon: "🪑", title: "자리 바꾸기", path: "/tools/seat" },
  { key: "sudoku", icon: "🧩", title: "스도쿠", path: "/tools/sudoku" },
  { key: "random", icon: "🎲", title: "번호 뽑기", path: "/tools/random" },
  { key: "demo", icon: "🎁", title: "체험하기", path: "/demo" },
];
const PERIODS = [
  { id: "day", label: "일별" },
  { id: "week", label: "주별" },
  { id: "month", label: "월별" },
];

/** 비회원 도구 방문 추이: 도구마다 꺾은선 하나, 위의 일/주/월 버튼으로 함께 바뀜 */
function GuestTrends({ guest }) {
  const [period, setPeriod] = useState("day");
  const tools = TOOLS.filter((t) => guest[t.key]?.trend);
  if (tools.length === 0) return null;
  return (
    <div className="mt-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">비회원 도구 방문 추이</h3>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-sm" role="tablist">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`rounded-md px-3 py-1 ${period === p.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <p className="text-xs text-slate-500">
        일별 최근 30일(일일 방문자) · 주별 최근 12주(주간 방문자) · 월별 최근 12달(날마다 방문자의 합). 기록을 시작하기 전 기간은 비워 둡니다.
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {tools.map((t) => {
          const d = guest[t.key];
          return (
            <LineChart
              key={t.key}
              title={`${t.icon} ${t.title}`}
              unit={period === "month" ? "번" : "명"}
              period={period}
              points={d.trend[period]}
              summary={[
                { label: "오늘", value: `${d.today.toLocaleString()}명` },
                { label: "이번 주", value: `${d.thisWeek.toLocaleString()}명` },
                { label: "이번 달", value: `${(d.thisMonth ?? 0).toLocaleString()}번` },
              ]}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function GuestStats({ guest }) {
  if (!guest) return null;
  return (
    <div className="mt-5">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold text-slate-700">비회원 도구 방문자</h3>
        <span className="text-xs text-slate-500">
          가입하기 클릭 오늘 {guest.signups.today} · 이번 주 {guest.signups.week} · 이번 달 {guest.signups.month ?? 0}
        </span>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <ToolCard icon="⏱️" title="타이머" path="/tools/timer" data={guest.timer} />
        <ToolCard icon="🪑" title="자리 바꾸기" path="/tools/seat" data={guest.seat} />
        {guest.sudoku && <ToolCard icon="🧩" title="스도쿠" path="/tools/sudoku" data={guest.sudoku} />}
        {guest.random && <ToolCard icon="🎲" title="번호 뽑기" path="/tools/random" data={guest.random} />}
        {guest.demo && <ToolCard icon="🎁" title="체험하기" path="/demo" data={guest.demo} />}
      </div>
      <GuestTrends guest={guest} />
      <p className="mt-1 text-xs text-slate-500">
        ※ 같은 브라우저는 하루 1번(일일), 한 주(월~일) 1번(주간)만 셉니다. 이름·IP는 남기지 않습니다. 주간 방문자는 이 기능을 배포한 주부터 정확해요.
      </p>
    </div>
  );
}
