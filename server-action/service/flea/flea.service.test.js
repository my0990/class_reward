import { describe, it, expect, vi, beforeEach } from "vitest";
import { ObjectId } from "mongodb";
import { setupTestMongo, makeScope, seedStudent, seedClassData } from "@/test/helpers/testMongo";
import { FLEA_CLASS_IDS } from "@/lib/flea/fleaConfig";

vi.mock("@/lib/mongodb", async () => (await import("@/test/helpers/testMongo")).mongodbMock);

const svc = await import("./flea.service.js");

const mongo = setupTestMongo();
// 알뜰시장 학급 (학급 id로만 켜짐)
const scope = makeScope();
scope.classObjectId = new ObjectId(FLEA_CLASS_IDS[0]);
scope.classId = FLEA_CLASS_IDS[0];
const other = makeScope(); // 알뜰시장 학급이 아님
const S = { teacher_id: scope.teacher_id, classId: scope.classId };
const col = (n) => mongo.db.collection(n);
const money = async (userId) => (await col("user_data").findOne({ userId })).money;
const reqStatus = async (id) => (await col("flea_requests").findOne({ _id: new ObjectId(id) })).status;

const phase = (p) => svc.setFleaPhaseService({ ...S, phase: p });
const create = (userId, input = {}) =>
  svc.createFleaItemService({ ...S, userId, input: { name: "연필", desc: "새것", price: 30, icon: "✏️", ...input } });
const ask = (userId, itemId) => svc.requestFleaBuyService({ ...S, userId, itemId });
const view = (userId) => svc.getFleaViewService({ ...S, viewer: userId ? { role: "student", userId } : { role: "teacher" } });

// 준비 단계에서 test1이 물건을 올리고 시작 단계로
async function openWithItem(input) {
  await phase("prep");
  const { itemId } = await create("test1", input);
  await phase("open");
  return itemId;
}

beforeEach(async () => {
  await seedClassData(mongo.db, scope, { classId: scope.classObjectId, uniqueNickname: "abc0" });
  await seedClassData(mongo.db, other, { uniqueNickname: "test" }); // 아이디 앞부분이 test여도 안 됨
  await seedStudent(mongo.db, scope, { userId: "test1", money: 100, profileNickname: "귤1", classNumber: 1 });
  await seedStudent(mongo.db, scope, { userId: "test2", money: 100, profileNickname: "귤2", classNumber: 2 });
  await seedStudent(mongo.db, scope, { userId: "test3", money: 10, profileNickname: "귤3", classNumber: 3 });
});

describe("알뜰시장 단계·권한", () => {
  it("test 학급만 쓸 수 있음", async () => {
    await expect(svc.setFleaPhaseService({ teacher_id: other.teacher_id, classId: other.classId, phase: "prep" })).rejects.toThrow("쓸 수 없어요");
    expect(await svc.isFleaEnabledService(S)).toBe(true);
    expect(await svc.isFleaEnabledService({ teacher_id: other.teacher_id, classId: other.classId })).toBe(false);
  });

  it("처음은 닫힘, 준비에서만 올리기, 시작에서만 신청", async () => {
    expect((await view()).phase).toBe("off");
    await expect(create("test1")).rejects.toThrow("준비 단계");
    await phase("prep");
    const { itemId } = await create("test1");
    await expect(ask("test2", itemId)).rejects.toThrow("아직 살 수 없어요");
    await phase("open");
    await expect(create("test1")).rejects.toThrow("준비 단계");
    await ask("test2", itemId);
  });

  it("물건 검사: 이름·가격·수량 (올리는 개수 제한은 없음)", async () => {
    await phase("prep");
    await expect(create("test1", { name: " " })).rejects.toThrow("이름");
    await expect(create("test1", { price: 0 })).rejects.toThrow("가격");
    await expect(create("test1", { price: 1.5 })).rejects.toThrow("가격");
    await expect(create("test1", { stock: 0 })).rejects.toThrow("수량");
    for (let i = 0; i < 12; i++) await create("test1");
    expect(await col("flea_items").countDocuments({ sellerId: "test1" })).toBe(12);
  });
});

describe("알뜰시장 돈 흐름 (신청할 때 빠지고, 취소·거절되면 돌려받음)", () => {
  it("신청하면 바로 빠지고 기록이 남음, 돈이 부족하면 신청 안 됨", async () => {
    const itemId = await openWithItem({ price: 30 });
    await expect(ask("test1", itemId)).rejects.toThrow("내 물건");
    await expect(ask("test3", itemId)).rejects.toThrow("돈이 부족");
    expect(await money("test3")).toBe(10);
    const a = await ask("test2", itemId);
    expect(a.money).toBe(70);
    expect(await money("test2")).toBe(70);
    await expect(ask("test2", itemId)).rejects.toThrow("이미 신청");
    expect(await money("test2")).toBe(70); // 두 번 빠지지 않음
    const h = await col("history").findOne({ userId: "test2", kind: "flea" });
    expect(h).toMatchObject({ type: "출금", amount: 30, balance: 70, name: "알뜰시장 구매 신청: 연필" });
  });

  it("수락: 맡긴 돈이 판 학생에게, 다른 신청은 거절되고 환불", async () => {
    const itemId = await openWithItem({ price: 30 });
    const a = await ask("test2", itemId);
    await col("user_data").updateOne({ userId: "test3" }, { $set: { money: 50 } });
    const b = await ask("test3", itemId);
    expect(await money("test3")).toBe(20);

    // 신청자 목록은 판 학생에게만
    const sellerView = await view("test1");
    expect(sellerView.items[0].requests.map((r) => r.buyerNick)).toEqual(["귤2", "귤3"]);
    const buyerView = await view("test2");
    expect(buyerView.items[0]).toMatchObject({ requests: [], requestCount: 2, myRequestId: a.requestId, sellerNick: "귤1", sellerNumber: 1 });

    await expect(svc.acceptFleaRequestService({ ...S, userId: "test3", requestId: a.requestId })).rejects.toThrow("이미 처리");
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: a.requestId });
    expect(await money("test1")).toBe(130);
    expect(await money("test2")).toBe(70);
    expect(await money("test3")).toBe(50); // 환불
    expect(await reqStatus(b.requestId)).toBe("rejected");
    await expect(svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: b.requestId })).rejects.toThrow("이미 처리");

    // 내 가방·기록
    const v = await view("test2");
    expect(v.items[0]).toMatchObject({ status: "sold", stock: 0, boughtByMe: true, boughtCount: 1 });
    expect(v.bag).toHaveLength(1);
    expect(v.bag[0]).toMatchObject({ name: "연필", price: 30, count: 1, desc: "새것", seller: { nick: "귤1", number: 1 } });
    expect(sellerView.items[0].sales).toEqual([]); // (수락 전에 받아 둔 화면)
    expect((await view("test1")).items[0].sales.map((x) => x.buyer.nick)).toEqual(["귤2"]);
    expect(v.log[0]).toMatchObject({ role: "buyer", status: "accepted", itemName: "연필", price: 30 });
    const sv = await view("test1");
    // 판 학생 기록: 받은 신청 2개 (하나는 판매, 하나는 다른 친구에게 팔려 거절)
    expect(sv.log.map((r) => [r.role, r.status]).sort()).toEqual([
      ["seller", "accepted"],
      ["seller", "rejected"],
    ]);
    const v3 = await view("test3");
    expect(v3.log[0]).toMatchObject({ role: "buyer", status: "rejected", reason: "soldToOther" });
    expect(v3.bag).toHaveLength(0);
  });

  it("취소·거절·가격 변경·내리기·단계 변경 때마다 환불", async () => {
    await phase("prep");
    const { itemId } = await create("test1");
    const { itemId: id2 } = await create("test1");
    await phase("open");

    const a = await ask("test2", itemId);
    await svc.cancelFleaRequestService({ ...S, userId: "test2", requestId: a.requestId });
    expect(await money("test2")).toBe(100);
    await expect(svc.cancelFleaRequestService({ ...S, userId: "test2", requestId: a.requestId })).rejects.toThrow("이미 처리");
    expect(await money("test2")).toBe(100); // 두 번 환불 안 됨

    const b = await ask("test2", itemId);
    await expect(svc.rejectFleaRequestService({ ...S, userId: "test3", requestId: b.requestId })).rejects.toThrow("이미 처리");
    await svc.rejectFleaRequestService({ ...S, userId: "test1", requestId: b.requestId });
    expect(await money("test2")).toBe(100);

    await ask("test2", itemId);
    await svc.updateFleaPriceService({ ...S, userId: "test1", itemId, price: 40 });
    expect(await money("test2")).toBe(100);
    await expect(svc.updateFleaPriceService({ ...S, userId: "test2", itemId, price: 1 })).rejects.toThrow("내가 파는");

    await ask("test2", id2);
    await svc.removeFleaItemService({ ...S, userId: "test1", itemId: id2 });
    expect(await money("test2")).toBe(100);

    await ask("test2", itemId);
    expect(await money("test2")).toBe(60);
    await phase("closed");
    expect(await money("test2")).toBe(100);
    expect(await col("flea_requests").countDocuments({ status: "pending" })).toBe(0);
    const refunds = await col("history").countDocuments({ userId: "test2", type: "입금", kind: "flea" });
    expect(refunds).toBe(5);
    expect((await view()).items.map((i) => i._id)).toEqual([itemId]); // 내린 물건은 안 보임
  });

  it("수량: 1개씩 팔리고, 다 팔리면 남은 신청은 환불, 수량을 늘리면 다시 판매", async () => {
    const itemId = await openWithItem({ price: 10, stock: 2 });
    await col("user_data").updateOne({ userId: "test3" }, { $set: { money: 100 } });
    const a = await ask("test2", itemId);
    const b = await ask("test3", itemId);
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: a.requestId });
    let it = (await view("test1")).items[0];
    expect(it).toMatchObject({ status: "selling", stock: 1, soldCount: 1, requestCount: 1 }); // 남은 신청은 그대로
    // 산 학생이 같은 물건을 또 신청할 수 있음
    const c = await ask("test2", itemId);
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: b.requestId });
    it = (await view("test1")).items[0];
    expect(it).toMatchObject({ status: "sold", stock: 0, soldCount: 2, requestCount: 0 });
    expect(await reqStatus(c.requestId)).toBe("rejected"); // 다 팔려서 환불
    expect(await money("test1")).toBe(120);
    expect(await money("test2")).toBe(90);
    expect(await money("test3")).toBe(90);
    await expect(ask("test2", itemId)).rejects.toThrow("다 팔렸");
    // 수량을 늘리면 다시 판매 중
    await expect(svc.updateFleaStockService({ ...S, userId: "test2", itemId, stock: 3 })).rejects.toThrow("내가 파는");
    await expect(svc.updateFleaStockService({ ...S, userId: "test1", itemId, stock: 0 })).rejects.toThrow("수량");
    await svc.updateFleaStockService({ ...S, userId: "test1", itemId, stock: 3 });
    expect((await view("test2")).items[0]).toMatchObject({ status: "selling", stock: 3, boughtCount: 1 });
    const d = await ask("test2", itemId);
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: d.requestId });
    const bag = (await view("test2")).bag;
    expect(bag).toHaveLength(1);
    expect(bag[0]).toMatchObject({ count: 2, total: 20 }); // 같은 물건 2개는 한 칸에
  });

  it("수락할 때 이미 팔렸으면 아무것도 바뀌지 않음", async () => {
    const itemId = await openWithItem({ price: 30 });
    const a = await ask("test2", itemId);
    await col("flea_items").updateOne({}, { $set: { status: "sold" } });
    await expect(svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: a.requestId })).rejects.toThrow("이미 다 팔렸");
    expect(await money("test1")).toBe(100);
    expect(await reqStatus(a.requestId)).toBe("pending");
  });

  it("선생님 내리기·시장 비우기도 환불, 비워도 내 가방은 남음", async () => {
    await phase("prep");
    const { itemId } = await create("test1");
    const { itemId: id2 } = await create("test1", { name: "지우개", price: 20 });
    await phase("open");
    await ask("test2", itemId);
    await svc.teacherRemoveFleaItemService({ ...S, itemId });
    expect(await money("test2")).toBe(100);

    const b = await ask("test2", id2);
    await svc.acceptFleaRequestService({ ...S, userId: "test1", requestId: b.requestId });
    const { itemId: id3 } = await (async () => {
      await phase("prep");
      const r = await create("test1", { name: "공책", price: 10 });
      await phase("open");
      return r;
    })();
    await ask("test2", id3);
    expect(await money("test2")).toBe(70);
    await svc.clearFleaMarketService(S);
    expect(await money("test2")).toBe(80);
    const v = await view("test2");
    expect(v.items).toHaveLength(0);
    expect(v.bag.map((x) => x.name)).toEqual(["지우개"]);
    expect(v.log.length).toBeGreaterThan(0);
  });

  it("판 학생 계정이 지워지면 그 물건의 신청은 환불", async () => {
    const itemId = await openWithItem({ price: 30 });
    await ask("test2", itemId);
    const client = mongo.client;
    const session = client.startSession();
    await session.withTransaction(async () => {
      await svc.fleaOnStudentDeleted({ scope: { teacher_id: scope.teacherObjectId, classId: scope.classObjectId }, userId: "test1", session });
    });
    await session.endSession();
    expect(await money("test2")).toBe(100);
    expect((await col("flea_items").findOne({})).status).toBe("removed");
  });
});
