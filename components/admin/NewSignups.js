// 관리자 대시보드: 새로 가입한 선생님 (오늘·7일·30일 수 + 최근 10명)
// 이메일은 가려서 보여 준다. 전체가 필요하면 '계정 도우미'에서 찾는다.
const fmt = (iso) =>
  iso
    ? new Intl.DateTimeFormat("ko-KR", { timeZone: "Asia/Seoul", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))
    : "–";
const ago = (iso, now) => {
  if (!iso) return "접속 기록 없음";
  const m = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(1, m)}분 전`;
  if (m < 60 * 24) return `${Math.floor(m / 60)}시간 전`;
  return `${Math.floor(m / 1440)}일 전`;
};

export default function NewSignups({ data, generatedAt }) {
  if (!data) return null;
  const now = new Date(generatedAt).getTime();
  const isNew = (iso) => iso && now - new Date(iso).getTime() < 24 * 60 * 60 * 1000;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">새로 가입한 선생님</h2>
        <div className="flex gap-4 text-sm">
          <span>
            오늘 <b className="text-lg tabular-nums text-orange-600">{data.today}</b>명
          </span>
          <span>
            7일 <b className="tabular-nums">{data.week}</b>명
          </span>
          <span>
            30일 <b className="tabular-nums">{data.month}</b>명
          </span>
        </div>
      </div>
      {data.recent.length === 0 ? (
        <p className="text-sm text-slate-500">아직 가입한 선생님이 없습니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-500">
                <th className="py-2 font-medium">이메일</th>
                <th className="py-2 font-medium">가입</th>
                <th className="py-2 text-right font-medium">학급</th>
                <th className="py-2 text-right font-medium">학생</th>
                <th className="py-2 pl-4 font-medium">최근 접속</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recent.map((t) => (
                <tr key={t.id}>
                  <td className="py-2">
                    <code className="text-slate-700">{t.email}</code>
                    {isNew(t.createdAt) && <span className="ml-2 rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-bold text-white">NEW</span>}
                  </td>
                  <td className="py-2 tabular-nums text-slate-600">{fmt(t.createdAt)}</td>
                  {/* 학급을 아직 안 만들었으면 흐리게 → 시작에서 막힌 선생님 */}
                  <td className={`py-2 text-right tabular-nums ${t.classes ? "" : "text-rose-500"}`}>{t.classes}</td>
                  <td className={`py-2 text-right tabular-nums ${t.students ? "" : "text-slate-400"}`}>{t.students}</td>
                  <td className="py-2 pl-4 text-slate-600">{ago(t.lastSeenAt, now)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-500">
        ※ 최근 10명. 이메일은 가려서 보여 줍니다 (전체는 &apos;계정 도우미&apos;에서). 학급이 0이면 빨간색 — 가입만 하고 시작하지 못한 선생님이에요.
      </p>
    </section>
  );
}
