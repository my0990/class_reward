import { describe, it, expect, vi, beforeEach } from "vitest";
import { ObjectId } from "mongodb";

vi.mock("@/lib/mongodb", async () => (await import("@/test/helpers/testMongo")).mongodbMock);
const { setupTestMongo } = await import("@/test/helpers/testMongo");
const { recordFeatureUse } = await import("./featureUsage.js");
const { getFeatureUsageService } = await import("@/server-action/service/admin/featureUsage.service.js");

const mongo = setupTestMongo();
const NOW = new Date("2026-10-27T03:00:00Z"); // 한국 10/27 낮
const DAY = 24 * 60 * 60 * 1000;
const admins = () => mongo.client.db("admins");
const A = new ObjectId().toHexString();
const B = new ObjectId().toHexString();

beforeEach(async () => {
  for (const db of [admins(), mongo.client.db("user")]) {
    const cols = await db.collections();
    await Promise.all(cols.map((c) => c.deleteMany({})));
  }
});

describe("기능 사용 세기", () => {
  it("하루·기능마다 한 문서: 횟수 +1, 쓴 반 id만 모은다", async () => {
    const db = admins();
    await recordFeatureUse("seat_confirm", { classId: A, db, now: NOW });
    await recordFeatureUse("seat_confirm", { classId: A, db, now: NOW });
    await recordFeatureUse("seat_confirm", { classId: B, db, now: NOW });
    const docs = await db.collection("feature_usage").find().toArray();
    expect(docs).toHaveLength(1);
    expect(docs[0]).toMatchObject({ _id: "2026-10-27:seat_confirm", day: "2026-10-27", feature: "seat_confirm", count: 3 });
    expect(docs[0].classes.sort()).toEqual([A, B].sort());
  });

  it("모르는 기능·이상한 학급 id는 거른다", async () => {
    const db = admins();
    expect((await recordFeatureUse("hack", { db, now: NOW })).skipped).toBe("unknown");
    await recordFeatureUse("timer_start", { classId: "x", db, now: NOW });
    const d = await db.collection("feature_usage").findOne();
    expect(d.count).toBe(1);
    expect(d.classes).toBeUndefined();
  });

  it("개발·테스트 환경에서는 DB를 안 주면 세지 않는다", async () => {
    expect((await recordFeatureUse("timer_start", { classId: A })).skipped).toBe("disabled");
  });
});

describe("관리자 '기능 사용량'", () => {
  it("오늘·이번 주·이번 달 횟수와 쓴 반 수 (+ 7일·30일)", async () => {
    const db = admins();
    await recordFeatureUse("random_pick", { classId: A, db, now: NOW });
    await recordFeatureUse("random_pick", { classId: B, db, now: new Date(NOW.getTime() - 10 * DAY) });
    await recordFeatureUse("random_pick", { classId: B, db, now: new Date(NOW.getTime() - 40 * DAY) }); // 30일 밖

    const data = mongo.client.db("data");
    const ca = ObjectId.createFromHexString(A);
    const cb = ObjectId.createFromHexString(B);
    await data.collection("classes").insertMany([{ _id: ca }, { _id: cb }, { _id: new ObjectId(), deletedAt: NOW }]);
    await data.collection("class_data").insertMany([
      { classId: ca, seatPlan: { current: { assignment: {} } }, itemList: [{ name: "연필" }] },
      { classId: cb, itemList: [] },
    ]);
    await data.collection("quest").insertMany([{ classId: ca }, { classId: ca }, { classId: cb }]);
    await mongo.client.db("user").collection("kiosk_devices").insertMany([{ classId: ca }, { classId: cb, revokedAt: NOW }]);

    const r = await getFeatureUsageService({ client: mongo.client, now: NOW });
    const rp = r.items.find((i) => i.key === "random_pick");
    expect(rp).toMatchObject({ count7: 1, count30: 2, classes7: 1, classes30: 2 });
    expect(rp.series).toHaveLength(30);
    expect(rp.series.at(-1)).toEqual({ day: "2026-10-27", count: 1 });
    expect(r.items.find((i) => i.key === "seat_confirm").count30).toBe(0);
    expect(r.activeClasses).toBe(2);
    // NOW = 2026-10-27(화): 오늘 1번(A), 이번 주(10/26~) 1번, 이번 달(10/1~) 2번(A·B)
    expect(rp).toMatchObject({ today: 1, thisWeek: 1, thisMonth: 2, classes: { day: 1, week: 1, month: 2 } });
    expect(r.adoption).toBeUndefined();
  });

  it("비회원 도구: 도구마다 오늘·어제·이번 주·지난주 방문자, 14일 일별", async () => {
    const db = admins();
    const at = (days) => new Date(NOW.getTime() - days * DAY); // NOW = 2026-10-27(화)
    for (let i = 0; i < 3; i++) await recordFeatureUse("guest_timer_visit", { db, now: NOW });
    await recordFeatureUse("guest_timer_visit", { db, now: at(1) });
    await recordFeatureUse("guest_timer_weekly", { db, now: NOW }); // 이번 주(10/26~)
    await recordFeatureUse("guest_timer_weekly", { db, now: at(1) });
    await recordFeatureUse("guest_timer_weekly", { db, now: at(7) }); // 지난주
    await recordFeatureUse("guest_seat_visit", { db, now: NOW });
    await recordFeatureUse("guest_seat_shuffle", { db, now: NOW });

    const { guest } = await getFeatureUsageService({ client: mongo.client, now: NOW });
    expect(guest.timer).toMatchObject({ today: 3, yesterday: 1, thisWeek: 2, lastWeek: 1, thisMonth: 4 });
    expect(guest.timer.daily).toHaveLength(14);
    expect(guest.timer.daily.at(-1)).toEqual({ day: "2026-10-27", count: 3 });
    expect(guest.seat).toMatchObject({ today: 1, yesterday: 0, thisWeek: 0 });
    expect(guest.seat.actions.find((a) => a.key === "guest_seat_shuffle")).toMatchObject({ today: 1, week: 1, month: 1 });

    // 방문 추이 (꺾은선): 일별 30일·주별 12주·월별 12달, 기록 시작 전은 null
    const t = guest.timer.trend;
    expect(t.day).toHaveLength(30);
    expect(t.day.at(-1)).toEqual({ key: "2026-10-27", value: 3 });
    expect(t.day.at(-2)).toEqual({ key: "2026-10-26", value: 1 });
    expect(t.day[0].value).toBeNull();
    expect(t.week).toHaveLength(12);
    expect(t.week.at(-1)).toEqual({ key: "2026-10-26", value: 2 });
    expect(t.week.at(-2)).toEqual({ key: "2026-10-19", value: 1 });
    expect(t.month).toHaveLength(12);
    expect(t.month.at(-1)).toEqual({ key: "2026-10-01", value: 4 });
    expect(t.month.at(-2).value).toBeNull();
    expect(guest.sudoku.trend).toBeNull(); // 기록이 없는 도구
  });
});
