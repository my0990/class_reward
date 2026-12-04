// 관리자 대시보드 통계 — 개인 정보 없이 "개수"만 모은다 (교사 목록은 보여주지 않음)
import { connectDB } from "@/lib/mongodb";
import { EMAIL_LIMITS } from "@/server-action/service/auth/emailCode.service";
import { weekKey, weekKeyOfDay, monthKey } from "@/lib/stats/dailyUsage";

export const DASHBOARD_DAYS = 30;
export const USAGE_WEEKS = 12;
export const USAGE_MONTHS = 12;
/** ab***@gmail.com — 관리자 화면에 이메일 전체를 늘 띄워 두지 않게 (계정 도우미에서 찾을 때만 전체) */
export function maskEmail(email) {
  const e = String(email ?? "");
  const at = e.indexOf("@");
  if (at < 1) return e ? "***" : "";
  const id = e.slice(0, at);
  return `${id.slice(0, Math.min(2, id.length))}${"*".repeat(Math.max(3, id.length - 2))}${e.slice(at)}`;
}

const DAY = 24 * 60 * 60 * 1000;
const TZ = "Asia/Seoul";

/** now 기준 최근 n일의 한국 날짜 키 ["2026-09-06", ..., "2026-10-05"] */
export function lastDayKeys(now, n = DASHBOARD_DAYS) {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  return Array.from({ length: n }, (_, i) => fmt.format(new Date(now.getTime() - (n - 1 - i) * DAY)));
}

const shiftDayKey = (key, days) => new Date(Date.parse(`${key}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

/** 최근 n주의 월요일 키 (이번 주가 마지막) */
export function lastWeekKeys(now, n = USAGE_WEEKS) {
  const w = weekKey(now);
  return Array.from({ length: n }, (_, i) => shiftDayKey(w, -(n - 1 - i) * 7));
}

/** 최근 n달의 "YYYY-MM" (이번 달이 마지막) */
export function lastMonthKeys(now, n = USAGE_MONTHS) {
  const [y, m] = monthKey(now).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const t = y * 12 + (m - 1) - (n - 1 - i);
    return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`;
  });
}

const USAGE_FIELDS = ["teachers", "students", "kioskUses"];

/**
 * 일·주·월별 이용 숫자. 기록을 시작하기 전 기간은 0이 아니라 null (그래프에서 비워 둠).
 * - 일별: daily_usage
 * - 주·월별 교사·학생: period_usage (그 기간에 접속한 '사람 수', 중복 없음)
 * - 주·월별 키오스크: 일별 사용 횟수의 합
 */
export function buildUsageSeries({ dayKeys, weekKeys, monthKeys, dailyDocs, periodDocs, firstDay }) {
  const daily = new Map(dailyDocs.map((d) => [d._id, d]));
  const period = new Map(periodDocs.map((d) => [d._id, d]));
  const kioskSum = new Map();
  for (const d of dailyDocs) {
    for (const k of [`w:${weekKeyOfDay(d._id)}`, `m:${d._id.slice(0, 7)}`]) {
      kioskSum.set(k, (kioskSum.get(k) ?? 0) + (d.kioskUses ?? 0));
    }
  }

  const day = dayKeys.map((key) => {
    const tracked = firstDay != null && key >= firstDay;
    const doc = daily.get(key);
    return { key, ...Object.fromEntries(USAGE_FIELDS.map((f) => [f, tracked ? doc?.[f] ?? 0 : null])) };
  });

  const byPeriod = (prefix, keys, firstKey) =>
    keys.map((key) => {
      const doc = period.get(`${prefix}:${key}`);
      const kioskTracked = firstKey != null && key >= firstKey;
      return {
        key,
        teachers: doc ? doc.teachers ?? 0 : null,
        students: doc ? doc.students ?? 0 : null,
        kioskUses: kioskTracked ? kioskSum.get(`${prefix}:${key}`) ?? 0 : null,
      };
    });

  return {
    day,
    week: byPeriod("w", weekKeys, firstDay && weekKeyOfDay(firstDay)),
    month: byPeriod("m", monthKeys, firstDay && firstDay.slice(0, 7)),
  };
}

/**
 * 가입한 교사 수(누적) — 일·주·월 끝 시점마다 그때까지 가입한 교사 수
 * signupDays: [{ _id: "2026-11-03" | null, n }] (null = 가입 날짜가 없는 예전 계정 → 처음부터 있던 것으로)
 * 탈퇴한 계정은 DB에 없으므로 '지금 남아 있는 계정' 기준이다
 */
export function buildSignupSeries({ dayKeys, weekKeys, monthKeys, signupDays }) {
  const base = signupDays.filter((d) => !d._id).reduce((a, d) => a + d.n, 0);
  const dated = signupDays.filter((d) => d._id).sort((a, b) => (a._id < b._id ? -1 : 1));
  const upTo = (lastDay) => base + dated.reduce((a, d) => (d._id <= lastDay ? a + d.n : a), 0);
  const weekEnd = (key) => shiftDayKey(key, 6);
  return {
    day: dayKeys.map((key) => ({ key, teachersTotal: upTo(key) })),
    week: weekKeys.map((key) => ({ key, teachersTotal: upTo(weekEnd(key)) })),
    month: monthKeys.map((key) => ({ key, teachersTotal: upTo(`${key}-31`) })),
  };
}

/** 한국 날짜 key의 0시(UTC Date) */
function kstMidnight(key) {
  return new Date(`${key}T00:00:00+09:00`);
}

async function countByDay(col, field, keys, match = {}) {
  const rows = await col
    .aggregate([
      { $match: { ...match, [field]: { $gte: kstMidnight(keys[0]), $type: "date" } } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: `$${field}`, timezone: TZ } }, n: { $sum: 1 } } },
    ])
    .toArray();
  const map = new Map(rows.map((r) => [r._id, r.n]));
  return keys.map((date) => ({ date, count: map.get(date) ?? 0 }));
}

/** 이용자 추이 행마다 가입한 교사 누적(teachersTotal)을 붙인다 */
const withSignups = (usage, signups) =>
  Object.fromEntries(Object.entries(usage).map(([p, rows]) => [p, rows.map((r, i) => ({ ...r, teachersTotal: signups[p][i]?.teachersTotal ?? null }))]));

export async function getDashboardStatsService({ now = new Date() } = {}) {
  const client = await connectDB;
  const users = client.db("user").collection("users");
  const data = client.db("data");
  const admins = client.db("admins");
  const keys = lastDayKeys(now);
  const weekKeys = lastWeekKeys(now);
  const monthKeys = lastMonthKeys(now);
  const since = (ms) => new Date(now.getTime() - ms);

  const [
    teachers,
    students,
    activeClasses,
    trashedClasses,
    activeTeachers7d,
    activeTeachers30d,
    activeStudents7d,
    emailsLast24h,
    notices,
    signupsByDay,
    historyByDay,
    recentAudit,
    recentTeachers,
    signups7d,
    signups30d,
    dailyDocs,
    firstDailyDoc,
    periodDocs,
    signupDays,
  ] = await Promise.all([
    users.countDocuments({ role: "teacher" }),
    users.countDocuments({ role: "student", disabled: { $ne: true } }),
    data.collection("classes").countDocuments({ deletedAt: { $exists: false } }),
    data.collection("classes").countDocuments({ deletedAt: { $exists: true } }),
    users.countDocuments({ role: "teacher", lastSeenAt: { $gte: since(7 * DAY) } }),
    users.countDocuments({ role: "teacher", lastSeenAt: { $gte: since(30 * DAY) } }),
    users.countDocuments({ role: "student", lastSeenAt: { $gte: since(7 * DAY) } }),
    client.db("user").collection("email_send_log").countDocuments({ sentAt: { $gte: since(DAY) } }),
    admins.collection("notices").countDocuments(),
    countByDay(users, "createdAt", keys, { role: "teacher" }),
    countByDay(data.collection("history"), "expiresAfter", keys),
    admins.collection("audit_log").find().sort({ at: -1 }).limit(10).toArray(),
    // 새로 가입한 선생님 (최근 10명). 이메일은 화면에서 가려서 보여 준다 (maskEmail)
    users.find({ role: "teacher" }, { projection: { email: 1, createdAt: 1, lastSeenAt: 1 } }).sort({ createdAt: -1 }).limit(10).toArray(),
    users.countDocuments({ role: "teacher", createdAt: { $gte: since(7 * DAY) } }),
    users.countDocuments({ role: "teacher", createdAt: { $gte: since(30 * DAY) } }),
    // 이용 숫자 (lib/stats/dailyUsage가 쌓는 숫자). 12달치여도 문서 365개 이하
    admins.collection("daily_usage").find({ _id: { $gte: `${monthKeys[0]}-01` } }).toArray(),
    admins.collection("daily_usage").find({}, { projection: { _id: 1 } }).sort({ _id: 1 }).limit(1).toArray(),
    admins
      .collection("period_usage")
      .find({ _id: { $in: [...weekKeys.map((k) => `w:${k}`), ...monthKeys.map((k) => `m:${k}`)] } })
      .toArray(),
    // 가입한 교사 누적 그래프용: 가입한 날짜별 수 (이메일 등은 읽지 않음)
    users
      .aggregate([
        { $match: { role: "teacher" } },
        {
          $group: {
            _id: { $cond: [{ $eq: [{ $type: "$createdAt" }, "date"] }, { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } }, null] },
            n: { $sum: 1 },
          },
        },
      ])
      .toArray(),
  ]);

  // 새 가입자마다 만든 학급 수·학생 수 (시작을 잘 했는지 보기)
  const recentIds = recentTeachers.map((t) => t._id);
  const [classCounts, studentCounts] = recentIds.length
    ? await Promise.all([
        data.collection("classes").aggregate([{ $match: { teacher_id: { $in: recentIds }, deletedAt: { $exists: false } } }, { $group: { _id: "$teacher_id", n: { $sum: 1 } } }]).toArray(),
        data.collection("user_data").aggregate([{ $match: { teacher_id: { $in: recentIds }, role: "student" } }, { $group: { _id: "$teacher_id", n: { $sum: 1 } } }]).toArray(),
      ])
    : [[], []];
  const countOf = (rows) => new Map(rows.map((r) => [String(r._id), r.n]));
  const classesBy = countOf(classCounts);
  const studentsBy = countOf(studentCounts);
  const todayKey = keys[keys.length - 1];

  return {
    generatedAt: now.toISOString(),
    newSignups: {
      today: signupsByDay.find((d) => d.date === todayKey)?.count ?? 0,
      week: signups7d,
      month: signups30d,
      recent: recentTeachers.map((t) => ({
        id: t._id.toString(),
        email: maskEmail(t.email),
        createdAt: t.createdAt ? new Date(t.createdAt).toISOString() : null,
        lastSeenAt: t.lastSeenAt ? new Date(t.lastSeenAt).toISOString() : null,
        classes: classesBy.get(String(t._id)) ?? 0,
        students: studentsBy.get(String(t._id)) ?? 0,
      })),
    },
    totals: { teachers, students, activeClasses, trashedClasses, notices },
    active: { teachers7d: activeTeachers7d, teachers30d: activeTeachers30d, students7d: activeStudents7d },
    email: { last24h: emailsLast24h, dailyLimit: EMAIL_LIMITS.GLOBAL_PER_DAY },
    signupsByDay,
    historyByDay,
    usage: withSignups(
      buildUsageSeries({
        dayKeys: keys,
        weekKeys,
        monthKeys,
        dailyDocs,
        periodDocs,
        firstDay: firstDailyDoc[0]?._id ?? null,
      }),
      buildSignupSeries({ dayKeys: keys, weekKeys, monthKeys, signupDays })
    ),
    recentAudit: recentAudit.map((a) => ({
      _id: a._id.toString(),
      at: new Date(a.at).toISOString(),
      adminEmail: a.adminEmail,
      action: a.action,
      detail: a.detail ?? null,
    })),
  };
}
