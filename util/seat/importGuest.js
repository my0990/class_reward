// 비회원 자리 바꾸기(이 브라우저에 저장된 것) → 선생님 학급으로 가져오기 위한 변환
// 학생 이름은 가져오지 않는다: 비회원 명단의 번호(n3 = 3번)를 학급의 같은 번호 학생과 짝지어
// 책상 배치·조건·지난 자리 기록만 학급 학생 userId로 바꾼다. (서버에는 학급 학생 userId만 간다)
import { SEAT_HISTORY_MAX } from "./seatPlan";

/** 비회원 데이터에 가져올 게 있는지 (배치를 저장했거나 섞어서 저장한 기록이 있음) */
export function hasGuestPlan(guest) {
  return Boolean(guest?.plan?.layout);
}

/**
 * @param {{ roster: {userId, classNumber}[], plan: { layout, rules, current, history } }} guest
 * @param {{ userId, classNumber }[]} classStudents 학급 학생 (선생님 화면의 학생 목록)
 * @returns {{ layout, rules, current, history, matched, missing: number[], summary }}
 */
export function mapGuestPlan(guest, classStudents) {
  const plan = guest?.plan ?? {};
  const byNumber = new Map(classStudents.map((s) => [Number(s.classNumber), s.userId]));
  const numOf = new Map((guest?.roster ?? []).map((s) => [s.userId, Number(s.classNumber)]));
  const missing = new Set();
  const map = (gid) => {
    const n = numOf.get(gid) ?? Number(String(gid).replace(/^n/, ""));
    const uid = byNumber.get(n);
    if (!uid && Number.isFinite(n)) missing.add(n);
    return uid ?? null;
  };

  const r = plan.rules ?? {};
  const fixed = {};
  for (const [g, seat] of Object.entries(r.fixed ?? {})) {
    const u = map(g);
    if (u) fixed[u] = seat;
  }
  const groups = (r.groups ?? []).map((g) => ({ ...g, userIds: (g.userIds ?? []).map(map).filter(Boolean) }));
  const apart = (r.apart ?? []).map(([a, b]) => [map(a), map(b)]).filter(([a, b]) => a && b && a !== b);
  const rules = { fixed, groups, apart, avoidPrevPartner: r.avoidPrevPartner !== false, excluded: [] };

  const mapRecord = (rec) => {
    if (!rec?.assignment) return null;
    const assignment = {};
    for (const [seat, g] of Object.entries(rec.assignment)) {
      const u = map(g);
      if (u) assignment[seat] = u;
    }
    return { assignment, layout: rec.layout ?? plan.layout, confirmedAt: rec.confirmedAt };
  };
  const current = mapRecord(plan.current);
  const history = (plan.history ?? []).map(mapRecord).filter(Boolean).slice(0, SEAT_HISTORY_MAX);
  const rosterNumbers = [...numOf.values()];

  return {
    layout: plan.layout ?? null,
    rules,
    current,
    history,
    matched: rosterNumbers.filter((n) => byNumber.has(n)).length,
    missing: [...missing].sort((a, b) => a - b),
    summary: {
      rows: plan.layout?.rows ?? 0,
      cols: plan.layout?.cols ?? 0,
      apart: apart.length,
      groups: groups.filter((g) => g.seats?.length).length,
      fixed: Object.keys(fixed).length,
      records: (current ? 1 : 0) + history.length,
    },
  };
}
