// 알뜰시장 액션 권한: 단계 바꾸기는 그 반 담임만, 물건 올리기는 학생 본인 세션만
import { describe, it, expect, vi, beforeEach } from "vitest";
import { ObjectId } from "mongodb";
import { setupTestMongo, makeScope, seedStudent, seedClassData } from "@/test/helpers/testMongo";
import { FLEA_CLASS_IDS } from "@/lib/flea/fleaConfig";

vi.mock("next-auth", () => ({ getServerSession: vi.fn() }));
vi.mock("@/app/api/auth/[...nextauth]/route", () => ({ authOptions: {} }));
vi.mock("@/lib/mongodb", async () => (await import("@/test/helpers/testMongo")).mongodbMock);

const { getServerSession } = await import("next-auth");
const act = await import("./flea.action.js");

const mongo = setupTestMongo();
// 알뜰시장 학급 (학급 id로만 켜짐)
const scope = makeScope();
scope.classObjectId = new ObjectId(FLEA_CLASS_IDS[0]);
scope.classId = FLEA_CLASS_IDS[0];
const other = makeScope();

const asTeacher = (s = scope) => getServerSession.mockResolvedValue({ user: { role: "teacher", _id: s.teacher_id } });
const asStudent = (userId = "test1", s = scope) =>
  getServerSession.mockResolvedValue({
    user: { role: "student", _id: new ObjectId().toHexString(), userId, teacher_id: s.teacher_id, classId: s.classId },
  });

beforeEach(async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getServerSession.mockReset();
  for (const s of [scope, other]) {
    await mongo.db.collection("classes").insertOne({ _id: s.classObjectId, teacher_id: s.teacherObjectId, className: "반" });
  }
  await seedClassData(mongo.db, scope, { classId: scope.classObjectId, uniqueNickname: "abc0" });
  await seedClassData(mongo.db, other, { uniqueNickname: "test" }); // 아이디 앞부분이 test여도 안 됨
  await seedStudent(mongo.db, scope, { userId: "test1", money: 10 });
});

const phaseOf = async () => (await mongo.db.collection("class_data").findOne({ classId: scope.classObjectId })).fleaMarket?.phase;

describe("알뜰시장 액션 권한", () => {
  it("단계 바꾸기: 학생·다른 선생님은 안 됨, 담임은 됨", async () => {
    asStudent();
    expect((await act.setFleaPhase({ classId: scope.classId, phase: "open" })).result).toBe(false);
    asTeacher(other);
    expect((await act.setFleaPhase({ classId: scope.classId, phase: "open" })).result).toBe(false);
    expect(await phaseOf()).toBeUndefined();
    asTeacher();
    expect((await act.setFleaPhase({ classId: scope.classId, phase: "prep" })).result).toBe(true);
    expect(await phaseOf()).toBe("prep");
  });

  it("물건 올리기: 선생님 세션은 안 되고 학생은 됨, 다른 반 학생은 쓸 수 없음", async () => {
    asTeacher();
    await act.setFleaPhase({ classId: scope.classId, phase: "prep" });
    expect((await act.createFleaItem({ name: "a", price: 1 })).result).toBe(false);
    asStudent();
    const r = await act.createFleaItem({ name: "연필", price: 3, icon: "✏️" });
    expect(r).toMatchObject({ result: true });
    asStudent("abc1", other);
    expect(await act.createFleaItem({ name: "연필", price: 3 })).toMatchObject({ result: false, message: "이 학급은 알뜰시장을 쓸 수 없어요." });
  });
});
