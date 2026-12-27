// 관리자 대시보드 '기능 사용량'
// ① 오늘·이번 주(월~일)·이번 달 사용 횟수와 쓴 반 수 (admins.feature_usage — 기능을 쓸 때마다 +1)
import { connectDB } from "@/lib/mongodb";
import { dayKey, weekKeyOfDay } from "@/lib/stats/dailyUsage";
import { FEATURES, FEATURE_KEYS } from "@/lib/stats/featureList";

const DAY = 24 * 60 * 60 * 1000;

/** 오늘을 포함한 최근 n일의 날짜 키 (오래된 것부터) */
const lastDays = (now, n) => Array.from({ length: n }, (_, i) => dayKey(new Date(now.getTime() - (n - 1 - i) * DAY)));

/**
 * @param {{ client?: import("mongodb").MongoClient, now?: Date }} [p]
 */
export async function getFeatureUsageService({ client, now = new Date() } = {}) {
  const c = client ?? (await connectDB);
  const admins = c.db("admins");
  const data = c.db("data");

  const days30 = lastDays(now, 30);
  const days7 = new Set(days30.slice(-7));
  const todayKey = dayKey(now);
  const weekStart = weekKeyOfDay(todayKey); // 이번 주 월요일
  const monthStart = `${todayKey.slice(0, 7)}-01`;
  const from = [days30[0], monthStart, weekStart].sort()[0]; // 31일까지 있는 달도 이번 달 전체가 들어오게

  // 비회원 도구 방문 추이(일·주·월 꺾은선)용: 최근 1년 남짓의 guest_ 기록만 따로
  const guestFrom = dayKey(new Date(now.getTime() - 380 * DAY));
  const [docs, activeClassDocs, guestDocs] = await Promise.all([
    admins.collection("feature_usage").find({ day: { $gte: from } }, { projection: { day: 1, feature: 1, count: 1, classes: 1 } }).toArray(),
    data.collection("classes").find({ deletedAt: { $exists: false } }, { projection: { _id: 1 } }).toArray(),
    admins
      .collection("feature_usage")
      .find({ day: { $gte: guestFrom }, feature: { $regex: "^guest_" } }, { projection: { _id: 0, day: 1, feature: 1, count: 1 } })
      .toArray(),
  ]);

  const days30Set = new Set(days30);
  const inPeriod = { day: (d) => d === todayKey, week: (d) => d >= weekStart && d <= todayKey, month: (d) => d >= monthStart && d <= todayKey };
  const items = FEATURE_KEYS.map((key) => {
    const byDay = new Map();
    const cls7 = new Set();
    const cls30 = new Set();
    let c7 = 0;
    let c30 = 0;
    const count = { day: 0, week: 0, month: 0 };
    const cls = { day: new Set(), week: new Set(), month: new Set() };
    for (const d of docs) {
      if (d.feature !== key) continue;
      for (const k of ["day", "week", "month"]) {
        if (!inPeriod[k](d.day)) continue;
        count[k] += d.count ?? 0;
        for (const id of d.classes ?? []) cls[k].add(id);
      }
      if (!days30Set.has(d.day)) continue;
      byDay.set(d.day, (byDay.get(d.day) ?? 0) + (d.count ?? 0));
      c30 += d.count ?? 0;
      for (const id of d.classes ?? []) cls30.add(id);
      if (days7.has(d.day)) {
        c7 += d.count ?? 0;
        for (const id of d.classes ?? []) cls7.add(id);
      }
    }
    return {
      key,
      label: FEATURES[key].label,
      client: Boolean(FEATURES[key].client),
      guest: Boolean(FEATURES[key].guest),
      hidden: Boolean(FEATURES[key].hidden),
      count7: c7,
      count30: c30,
      classes7: cls7.size,
      classes30: cls30.size,
      // 오늘·이번 주·이번 달 (관리자 화면의 일/주/월)
      today: count.day,
      thisWeek: count.week,
      thisMonth: count.month,
      classes: { day: cls.day.size, week: cls.week.size, month: cls.month.size },
      series: days30.map((day) => ({ day, count: byDay.get(day) ?? 0 })),
    };
  });

  const activeIds = activeClassDocs.map((d) => d._id);

  // 비회원 도구 요약: 도구마다 오늘·어제·이번 주·지난주·이번 달 방문자 + 최근 14일 일별 방문자
  const sumOf = (feature, pred) => docs.filter((d) => d.feature === feature && pred(d.day)).reduce((a, d) => a + (d.count ?? 0), 0);
  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - DAY));
  const thisWeek = weekKeyOfDay(today);
  const lastWeek = weekKeyOfDay(dayKey(new Date(now.getTime() - 7 * DAY)));
  const days14 = days30.slice(-14);

  // 방문 추이: 일별 최근 30일 · 주별 최근 12주(월요일 시작) · 월별 최근 12달. 기록을 시작하기 전 기간은 null(선을 비움)
  const weeks12 = Array.from({ length: 12 }, (_, i) => weekKeyOfDay(dayKey(new Date(now.getTime() - (11 - i) * 7 * DAY))));
  const months12 = Array.from({ length: 12 }, (_, i) => {
    const y = Number(today.slice(0, 4));
    const m = Number(today.slice(5, 7)) - (11 - i);
    const yy = y + Math.floor((m - 1) / 12);
    const mm = ((((m - 1) % 12) + 12) % 12) + 1;
    return `${yy}-${String(mm).padStart(2, "0")}-01`;
  });
  const guestSum = (feature, pred) => guestDocs.filter((d) => d.feature === feature && pred(d.day)).reduce((a, d) => a + (d.count ?? 0), 0);
  const firstDayOf = (name) => {
    const ds = guestDocs.filter((d) => d.feature === `guest_${name}_visit` || d.feature === `guest_${name}_weekly`).map((d) => d.day);
    return ds.length ? ds.reduce((m, d) => (d < m ? d : m)) : null;
  };
  const trendOf = (name) => {
    const first = firstDayOf(name);
    if (!first) return null;
    const firstWeek = weekKeyOfDay(first);
    const firstMonth = `${first.slice(0, 7)}-01`;
    return {
      day: days30.map((day) => ({ key: day, value: day < first ? null : guestSum(`guest_${name}_visit`, (d) => d === day) })),
      // 주별: 주간 방문자 (같은 브라우저는 주에 1번)
      week: weeks12.map((w) => ({ key: w, value: w < firstWeek ? null : guestSum(`guest_${name}_weekly`, (d) => weekKeyOfDay(d) === w) })),
      // 월별: 날마다 방문자의 합
      month: months12.map((m) => ({ key: m, value: m < firstMonth ? null : guestSum(`guest_${name}_visit`, (d) => d.slice(0, 7) === m.slice(0, 7)) })),
    };
  };

  const guestTool = (name, actions) => ({
    trend: trendOf(name),
    today: sumOf(`guest_${name}_visit`, (d) => d === today),
    yesterday: sumOf(`guest_${name}_visit`, (d) => d === yesterday),
    thisWeek: sumOf(`guest_${name}_weekly`, (d) => weekKeyOfDay(d) === thisWeek),
    lastWeek: sumOf(`guest_${name}_weekly`, (d) => weekKeyOfDay(d) === lastWeek),
    thisMonth: sumOf(`guest_${name}_visit`, (d) => d >= monthStart && d <= today), // 날마다 방문자의 합 (같은 사람이 여러 날 오면 여러 번)
    daily: days14.map((day) => ({ day, count: sumOf(`guest_${name}_visit`, (d) => d === day) })),
    actions: actions.map(([key, label]) => ({ key, label, today: sumOf(key, (d) => d === today), week: sumOf(key, (d) => weekKeyOfDay(d) === thisWeek), month: sumOf(key, (d) => d >= monthStart && d <= today) })),
  });
  const guest = {
    timer: guestTool("timer", [["guest_timer_start", "시작"]]),
    seat: guestTool("seat", [["guest_seat_shuffle", "섞기"], ["guest_seat_save", "저장"], ["guest_seat_print", "인쇄"]]),
    sudoku: guestTool("sudoku", [["guest_sudoku_clear", "완성"]]),
    random: guestTool("random", [["guest_random_pick", "뽑기"]]),
    demo: guestTool("demo", [["guest_demo_send", "보내기"], ["guest_demo_take", "빼앗기"], ["guest_demo_signup", "가입 클릭"]]),
    signups: {
      today: sumOf("guest_signup_click", (d) => d === today),
      week: sumOf("guest_signup_click", (d) => weekKeyOfDay(d) === thisWeek),
      month: sumOf("guest_signup_click", (d) => d >= monthStart && d <= today),
    },
  };

  return {
    guest,
    since: docs.length ? docs.reduce((m, d) => (d.day < m ? d.day : m), docs[0].day) : null,
    activeClasses: activeIds.length,
    items,
  };
}
