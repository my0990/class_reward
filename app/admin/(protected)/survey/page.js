import { requireAdminPage } from "@/lib/auth/actionAuth";
import { getSurveyResultsService } from "@/server-action/service/survey/survey.service";
import { SURVEY_TITLE } from "@/lib/survey/surveyConfig";

export const dynamic = "force-dynamic";

const fmt = (iso) =>
  iso ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "";

function Bar({ label, count, max }) {
  const pct = max ? Math.round((count / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="w-[160px] shrink-0 truncate text-slate-700" title={label}>
        {label}
      </span>
      <div className="h-3 flex-1 rounded-full bg-slate-100">
        <div className="h-3 rounded-full bg-orange-400" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right tabular-nums text-slate-600">{count}</span>
    </div>
  );
}

export default async function AdminSurveyPage() {
  await requireAdminPage();
  const r = await getSurveyResultsService();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold">설문 결과</h1>
        <span className="text-sm text-slate-500">
          {SURVEY_TITLE} ({r.surveyId}) · 응답 <b className="text-slate-800">{r.total}</b>명
        </span>
      </div>

      {r.questions.map((q, i) => (
        <section key={q.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-bold">
              {q.badge ? `${q.badge} · ${q.label}` : `${i + 1}. ${q.label}`}
            </h2>
            <span className="text-xs text-slate-500">{q.answered}명 답함</span>
          </div>

          {q.type === "scale" && (
            <div className="mt-3 space-y-1.5">
              <div className="text-sm text-slate-600">
                평균 <b className="text-lg text-slate-900">{q.avg == null ? "-" : q.avg.toFixed(2)}</b> / 5
              </div>
              {[5, 4, 3, 2, 1].map((n) => (
                <Bar key={n} label={`${n}점${n === 5 ? ` (${q.high})` : n === 1 ? ` (${q.low})` : ""}`} count={q.counts[n - 1]} max={Math.max(...q.counts, 1)} />
              ))}
            </div>
          )}

          {q.type === "multi" && (
            <div className="mt-3 space-y-1.5">
              {q.counts.map((c) => (
                <Bar key={c.option} label={c.option} count={c.count} max={Math.max(...q.counts.map((x) => x.count), 1)} />
              ))}
            </div>
          )}

          {q.type === "text" && (
            <ul className="mt-3 max-h-[420px] space-y-2 overflow-y-auto">
              {q.texts.length === 0 ? (
                <li className="text-sm text-slate-400">아직 없어요</li>
              ) : (
                q.texts.map((t, k) => (
                  <li key={k} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <p className="whitespace-pre-wrap text-slate-800">{t.text}</p>
                    <span className="text-xs text-slate-400">{fmt(t.at)}</span>
                  </li>
                ))
              )}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
