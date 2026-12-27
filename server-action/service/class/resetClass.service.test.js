import { describe, it, expect, vi, beforeEach } from "vitest";
import { hashSync } from "bcryptjs";
import { setupTestMongo, makeScope, seedStudent, seedClassData } from "@/test/helpers/testMongo";
import { DEFAULT_PROFILE_URLS } from "@/config/defaultProfiles";

vi.mock("@/lib/mongodb", async () => (await import("@/test/helpers/testMongo")).mongodbMock);

const { resetClassService } = await import("./resetClass.service.js");

const mongo = setupTestMongo();
const scope = makeScope();
const other = makeScope(); // 다른 교사의 학급 (건드리면 안 됨)
const PW = "teacher-pw";
const users = () => mongo.client.db("user").collection("users");
const col = (n) => mongo.db.collection(n);

async function seed(s, prefix) {
  await users().insertOne({ _id: s.teacherObjectId, role: "teacher", email: `${prefix}@t.test`, passwordHash: hashSync(PW, 4) });
  await seedClassData(mongo.db, s, { itemList: [{ itemId: "i1" }], studentAccounts: { 1: "생성됨", 2: "생성됨" }, seatPlan: { layout: { rows: 2 }, current: { assignment: {} }, history: [{}], rules: { fixed: {} } }, profileImgStorage: { a: { url: "https://img/a.png", price: 10 } }, profileImgOrder: ["a"] });
  for (const n of [1, 2]) {
    const userId = `${prefix}${n}`;
    await seedStudent(mongo.db, s, { userId, money: 50, exp: 30, titles: [{ id: "t" }], profileTitle: "용사", itemList: [{ itemId: "x" }], profileImgStorage: { a: "https://img/a.png" }, profileUrl: n === 1 ? "https://img/a.png" : DEFAULT_PROFILE_URLS[0] });
    await users().insertOne({ userId, role: "student", teacher_id: s.teacherObjectId, classId: s.classObjectId });
    await col("history").insertOne({ userId, teacher_id: s.teacherObjectId, classId: s.classObjectId });
    await col("requests").insertOne({ userId, type: n === 1 ? "quest" : "currency", teacher_id: s.teacherObjectId, classId: s.classObjectId });
  }
  await col("quest").insertOne({ teacher_id: s.teacherObjectId, classId: s.classObjectId, finished: [`${prefix}1`], pending: [`${prefix}2`] });
  await col("history").insertOne({ userId: `${prefix}1`, name: "예전 형식(학급 id 없음)" });
  await col("thermometer").insertOne({ teacher_id: s.teacherObjectId, classId: s.classObjectId, manualDegree: 40, donators: { [`${prefix}1`]: 10 }, requireCurrency: 100 });
}

beforeEach(async () => {
  await users().deleteMany({});
  await mongo.client.db("user").collection("login_attempts").deleteMany({});
  for (const n of ["user_data", "class_data", "history", "requests", "quest", "thermometer"]) await col(n).deleteMany({});
  await seed(scope, "우리");
  await seed(other, "남의");
});

const reset = (targets, password = PW) => resetClassService({ teacher_id: scope.teacher_id, classId: scope.classId, password, targets });

describe("학급 초기화", () => {
  it("비밀번호가 틀리면 아무것도 바꾸지 않음", async () => {
    await expect(reset(["quests"], "wrong")).rejects.toThrow("비밀번호");
    expect(await col("quest").countDocuments({ classId: scope.classObjectId })).toBe(1);
  });

  it("고른 항목이 없거나 모르는 항목뿐이면 안내", async () => {
    await expect(reset([])).rejects.toThrow("골라");
    await expect(reset(["drop_database"])).rejects.toThrow("골라");
  });

  it("퀘스트·온도계: 고른 것만, 우리 반만", async () => {
    const r = await reset(["quests", "thermometer"]);
    expect(r.done.sort()).toEqual(["quests", "thermometer"]);
    expect(await col("quest").countDocuments({ classId: scope.classObjectId })).toBe(0);
    expect(await col("requests").countDocuments({ classId: scope.classObjectId, type: "quest" })).toBe(0);
    expect(await col("requests").countDocuments({ classId: scope.classObjectId, type: "currency" })).toBe(1);
    const t = await col("thermometer").findOne({ classId: scope.classObjectId });
    expect(t).toMatchObject({ manualDegree: 0, donators: {}, requireCurrency: 100 });
    expect((await col("user_data").findOne({ userId: "우리1" })).money).toBe(50); // 학생은 그대로
    expect(await col("quest").countDocuments({ classId: other.classObjectId })).toBe(1);
    expect((await col("thermometer").findOne({ classId: other.classObjectId })).manualDegree).toBe(40);
  });

  it("예전 항목 이름(money 등)은 받지 않음", async () => {
    await expect(reset(["money", "history"])).rejects.toThrow("골라");
  });

  it("프로필 이미지: 등록·구매 이미지를 지우고 산 이미지를 쓰던 학생은 기본 그림으로", async () => {
    const r = await reset(["profileImages"]);
    expect(r.counts.profileImages).toBe(1);
    const cd = await col("class_data").findOne({ classId: scope.classObjectId });
    expect(cd).toMatchObject({ profileImgStorage: {}, profileImgOrder: [] });
    const s1 = await col("user_data").findOne({ userId: "우리1" });
    expect(s1.profileImgStorage).toEqual({});
    expect(DEFAULT_PROFILE_URLS).toContain(s1.profileUrl);
    expect((await col("user_data").findOne({ userId: "우리2" })).profileUrl).toBe(DEFAULT_PROFILE_URLS[0]);
    expect((await col("user_data").findOne({ userId: "남의1" })).profileUrl).toBe("https://img/a.png");
  });

  it("학생 계정 전체 삭제: 계정·기록·신청을 지우고 번호를 다시 만들 수 있게", async () => {
    await reset(["students"]);
    expect(await col("user_data").countDocuments({ classId: scope.classObjectId })).toBe(0);
    expect(await users().countDocuments({ classId: scope.classObjectId, role: "student" })).toBe(0);
    expect(await col("history").countDocuments({ classId: scope.classObjectId })).toBe(0);
    expect(await col("requests").countDocuments({ classId: scope.classObjectId })).toBe(0);
    expect((await col("class_data").findOne({ classId: scope.classObjectId })).studentAccounts).toEqual({});
    expect(await col("history").countDocuments({ userId: "우리1" })).toBe(0); // 예전 형식 기록까지
    expect(await col("history").countDocuments({ userId: "남의1" })).toBe(2);
    const q = await col("quest").findOne({ classId: scope.classObjectId });
    expect(q).toMatchObject({ finished: [], pending: [] }); // 퀘스트는 남고 완료·대기 학생만 비움
    const seat = (await col("class_data").findOne({ classId: scope.classObjectId })).seatPlan;
    expect(seat).toEqual({ layout: { rows: 2 } }); // 책상 배치만 남음
    expect((await col("thermometer").findOne({ classId: scope.classObjectId })).donators).toEqual({});
    expect(await users().countDocuments({ classId: other.classObjectId, role: "student" })).toBe(2);
  });
});
