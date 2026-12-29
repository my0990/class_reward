import { describe, it, expect, vi, beforeEach } from "vitest";
import { setupTestMongo, makeScope, seedStudent, seedClassData } from "@/test/helpers/testMongo";

vi.mock("@/lib/mongodb", async () => (await import("@/test/helpers/testMongo")).mongodbMock);

const svc = await import("./flea.service.js");

const mongo = setupTestMongo();
const scope = makeScope();
const other = makeScope(); // 알뜰시장 학급이 아님
const S = { teacher_id: scope.teacher_id, classId: scope.classId };
const col = (n) => mongo.db.collection(n);
const money = async (userId) => (await col("user_data").findOne({ userId })).money;

const phase = (p) => svc.setFleaPhaseService({ ...S, phase: p });
const create = (userId, input = {}) =>
  svc.createFleaItemService({ ...S, userId, input: { name: "연필", desc: "새것", price: 30, icon: "✏️", ...input } });

beforeEach(async () => {
  await seedClassData(mongo.db, scope, { uniqueNickname: "test" });
  await seedClassData(mongo.db, other, { uniqueNickname: "abc" });
  await seedStudent(mongo.db, scope, { userId: "test1", money: 100, profileNickname: "귤1", classNumber: 1 });
  await seedStudent(mongo.db, scope, { userId: "test2", money: 100, profileNickname: "귤2" });
  await seedStudent(mongo.db, scope, { userId: "test3", money: 10, profileNickname: "귤3" });
});

describe("알뜰시장", () => {
  it("test 학급만 쓸 수 있음", async () => {
    await expect(svc.setFleaPhaseService({ teacher_id: other.teacher_id, classId: other.classId, phase: "prep" })).rejects.toThrow("쓸 수 없어요");
    expect(await svc.isFleaEnabledService(S)).toBe(true);
    expect(await svc.isFleaEnabledService({ teacher_id: other.teacher_id, classId: other.classId })).toBe(false);
  });

  it("단계: 처음은 닫힘, 준비에서만 올리기, 시작에서만 신청", async () => {
    expect((await svc.getFleaViewService({ ...S, viewer: { role: "teacher" } })).phase).toBe("off");
    await expect(create("test1")).rejects.toThrow("준비 단계");
    await phase("prep");
    const { itemId } = await create("test1");
    await expect(svc.requestFleaBuyService({ ...S, userId: "test2", itemId })).rejects.toThrow("아직 살 수 없어요");
    await phase("open");
    await expect(create("test1")).rejects.toThrow("준비 단계");
    await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
  });

  it("물건 검사: 이름·가격·개수 제한", async () => {
    await phase("prep");
    await expect(create("test1", { name: " " })).rejects.toThrow("이름");
    await expect(create("test1", { price: 0 })).rejects.toThrow("가격");
    await expect(create("test1", { price: 1.5 })).rejects.toThrow("가격");
    for (let i = 0; i < 10; i++) await create("test1");
    await expect(create("test1")).rejects.toThrow("10개");
  });

  it("거래: 수락하면 돈이 옮겨지고 기록이 남고 다른 신청은 거절", async () => {
    await phase("prep");
    const { itemId } = await create("test1", { price: 30 });
    await phase("open");
    await expect(svc.requestFleaBuyService({ ...S, userId: "test1", itemId })).rejects.toThrow("내 물건");
    await expect(svc.requestFleaBuyService({ ...S, userId: "test3", itemId })).rejects.toThrow("돈이 부족");
    const a = await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await expect(svc.requestFleaBuyService({ ...S, userId: "test2", itemId })).rejects.toThrow("이미 신청");
    await col("user_data").updateOne({ userId: "test3" }, { $set: { money: 50 } });
    const b = await svc.requestFleaBuyService({ ...S, userId: "test3", itemId });

    // 신청자 목록은 판 학생에게만
    const sellerView = await svc.getFleaViewService({ ...S, viewer: { role: "student", userId: "test1" } });
    expect(sellerView.items[0].requests.map((r) => r.buyerNick)).toEqual(["귤2", "귤3"]);
    const buyerView = await svc.getFleaViewService({ ...S, viewer: { role: "student", userId: "test2" } });
    expect(buyerView.items[0]).toMatchObject({ requests: [], requestCount: 2, myRequestId: a.requestId, sellerNick: "귤1", sellerNumber: 1 });

    // 다른 학생은 수락 못 함
    await expect(svc.acceptFleaRequestService({ ...S, userId: "test3", requestId: a.requestId })).rejects.toThrow("이미 처리");
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: a.requestId });
    expect(await money("test1")).toBe(130);
    expect(await money("test2")).toBe(70);
    expect(await money("test3")).toBe(50);
    expect((await col("flea_requests").findOne({ _id: new (await import("mongodb")).ObjectId(b.requestId) })).status).toBe("rejected");
    const h = await col("history").find({ kind: "flea" }).sort({ type: 1 }).toArray();
    expect(h.map((x) => [x.userId, x.type, x.amount, x.balance])).toEqual([
      ["test2", "출금", 30, 70],
      ["test1", "입금", 30, 130],
    ]);
    // 두 번 수락 안 됨
    await expect(svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: b.requestId })).rejects.toThrow("이미 처리");
    const v = await svc.getFleaViewService({ ...S, viewer: { role: "student", userId: "test2" } });
    expect(v.items[0]).toMatchObject({ status: "sold", boughtByMe: true, buyerNick: "귤2" });
  });

  it("수락할 때 산 학생 돈이 부족하면 아무것도 바뀌지 않음", async () => {
    await phase("prep");
    const { itemId } = await create("test1", { price: 30 });
    await phase("open");
    const a = await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await col("user_data").updateOne({ userId: "test2" }, { $set: { money: 5 } });
    await expect(svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: a.requestId })).rejects.toThrow("돈이 부족");
    expect(await money("test1")).toBe(100);
    expect((await col("flea_items").findOne({})).status).toBe("selling");
    expect(await col("history").countDocuments({})).toBe(0);
  });

  it("가격을 바꾸거나 내리거나 단계를 바꾸면 대기 신청 취소", async () => {
    await phase("prep");
    const { itemId } = await create("test1");
    const { itemId: id2 } = await create("test1");
    await phase("open");
    await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await svc.updateFleaPriceService({ ...S, userId: "test1", itemId, price: 40 });
    expect(await col("flea_requests").countDocuments({ status: "pending" })).toBe(0);
    await expect(svc.updateFleaPriceService({ ...S, userId: "test2", itemId, price: 1 })).rejects.toThrow("내가 파는");

    await svc.requestFleaBuyService({ ...S, userId: "test2", itemId: id2 });
    await svc.removeFleaItemService({ ...S, userId: "test1", itemId: id2 });
    expect(await col("flea_requests").countDocuments({ status: "pending" })).toBe(0);

    await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await phase("closed");
    expect(await col("flea_requests").countDocuments({ status: "pending" })).toBe(0);
    const v = await svc.getFleaViewService({ ...S, viewer: { role: "teacher" } });
    expect(v.items.map((i) => i._id)).toEqual([itemId]); // 내린 물건은 안 보임
  });

  it("신청 취소·거절, 선생님 내리기, 시장 비우기", async () => {
    await phase("prep");
    const { itemId } = await create("test1");
    await phase("open");
    const a = await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await svc.cancelFleaRequestService({ ...S, userId: "test2", requestId: a.requestId });
    const b = await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await svc.rejectFleaRequestService({ ...S, userId: "test1", requestId: b.requestId });
    await svc.requestFleaBuyService({ ...S, userId: "test2", itemId });
    await svc.teacherRemoveFleaItemService({ ...S, itemId });
    expect(await col("flea_requests").countDocuments({ status: "pending" })).toBe(0);
    await svc.clearFleaMarketService(S);
    expect(await col("flea_items").countDocuments({})).toBe(0);
    expect(await col("flea_requests").countDocuments({})).toBe(0);
  });
});
