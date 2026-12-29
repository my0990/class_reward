// 알뜰시장: 학생끼리 물건 사고팔기 (설정·단계는 lib/flea/fleaConfig.js)
//
// data.flea_items    { teacher_id, classId, sellerId, name, desc, price, icon,
//                      status: "selling" | "sold" | "removed", buyerId?, soldPrice?, soldAt?, removedBy?, createdAt, updatedAt }
// data.flea_requests { teacher_id, classId, itemId, sellerId, buyerId, price(신청할 때 가격),
//                      status: "pending" | "accepted" | "rejected" | "cancelled", reason?, createdAt, decidedAt? }
//
// 신청할 때는 돈이 빠지지 않는다. 판 학생이 수락하는 순간 한 번에(트랜잭션)
//   물건 → 팔림, 산 학생 돈 -가격, 판 학생 돈 +가격, 두 학생 거래 기록, 같은 물건의 다른 신청은 거절.
import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { isFleaClass, FLEA_PHASES, FLEA_LIMITS, cleanFleaItem, checkPrice } from "@/lib/flea/fleaConfig";

export class FleaError extends Error {}
const fail = (m) => {
  throw new FleaError(m);
};

function toScope({ teacher_id, classId }) {
  try {
    return { teacher_id: ObjectId.createFromHexString(String(teacher_id)), classId: ObjectId.createFromHexString(String(classId)) };
  } catch {
    fail("잘못된 학급 정보입니다.");
  }
}
function toOid(id, what = "물건") {
  try {
    return ObjectId.createFromHexString(String(id));
  } catch {
    fail(`${what} 정보가 올바르지 않아요.`);
  }
}

async function dbs() {
  const client = await connectDB;
  const data = client.db("data");
  return { client, data, items: data.collection("flea_items"), reqs: data.collection("flea_requests") };
}

/** 이 학급이 알뜰시장을 쓸 수 있는지 확인하고 지금 단계를 돌려준다 */
async function loadPhase(data, scope, session) {
  const cd = await data.collection("class_data").findOne(scope, { session, projection: { classId: 1, uniqueNickname: 1, fleaMarket: 1 } });
  if (!cd || !isFleaClass(cd)) fail("이 학급은 알뜰시장을 쓸 수 없어요.");
  return FLEA_PHASES.includes(cd.fleaMarket?.phase) ? cd.fleaMarket.phase : "off";
}

/** 알뜰시장을 쓸 수 있는 학급인지 (메뉴 표시용) */
export async function isFleaEnabledService({ teacher_id, classId }) {
  const scope = toScope({ teacher_id, classId });
  const { data } = await dbs();
  const cd = await data.collection("class_data").findOne(scope, { projection: { classId: 1, uniqueNickname: 1 } });
  return Boolean(cd && isFleaClass(cd));
}

const cancelPending = (reqs, filter, reason, now, session) =>
  reqs.updateMany({ ...filter, status: "pending" }, { $set: { status: "cancelled", reason, decidedAt: now } }, { session });

// ---------------------------------------------------------------- 보기

/**
 * 화면용 목록 (한 번에 전부)
 * viewer: { role: "student", userId } | { role: "teacher" }
 * - 판매 중 먼저(최신순), 그다음 팔린 것. 내린 물건은 빼고.
 * - 신청 목록(누가 신청했는지)은 판 학생 본인과 선생님에게만.
 */
export async function getFleaViewService({ teacher_id, classId, viewer }) {
  const scope = toScope({ teacher_id, classId });
  const { data, items, reqs } = await dbs();
  const phase = await loadPhase(data, scope);

  const [list, pending, students] = await Promise.all([
    items.find({ ...scope, status: { $in: ["selling", "sold"] } }).sort({ createdAt: -1 }).limit(500).toArray(),
    reqs.find({ ...scope, status: "pending" }).sort({ createdAt: 1 }).toArray(),
    data
      .collection("user_data")
      .find({ ...scope, role: "student" }, { projection: { userId: 1, profileNickname: 1, classNumber: 1 } })
      .toArray(),
  ]);
  const nick = new Map(students.map((s) => [s.userId, s.profileNickname || s.userId]));
  const numberOf = new Map(students.map((s) => [s.userId, Number.isInteger(s.classNumber) ? s.classNumber : null]));
  const isTeacher = viewer?.role === "teacher";
  const me = isTeacher ? null : String(viewer?.userId ?? "");

  const byItem = new Map();
  for (const r of pending) {
    const k = String(r.itemId);
    if (!byItem.has(k)) byItem.set(k, []);
    byItem.get(k).push(r);
  }

  const out = list
    .map((it) => {
      const rs = byItem.get(String(it._id)) ?? [];
      const mine = !isTeacher && it.sellerId === me;
      const myReq = me ? rs.find((r) => r.buyerId === me) : null;
      return {
        _id: String(it._id),
        name: it.name,
        desc: it.desc ?? "",
        price: it.price,
        icon: it.icon,
        status: it.status,
        sellerId: it.sellerId,
        sellerNick: nick.get(it.sellerId) ?? it.sellerId,
        sellerNumber: numberOf.get(it.sellerId) ?? null,
        mine,
        requestCount: rs.length,
        myRequestId: myReq ? String(myReq._id) : null,
        // 누가 신청했는지는 판 학생 본인과 선생님만
        requests:
          mine || isTeacher
            ? rs.map((r) => ({ _id: String(r._id), buyerId: r.buyerId, buyerNick: nick.get(r.buyerId) ?? r.buyerId, price: r.price, createdAt: r.createdAt }))
            : [],
        // 누가 샀는지도 판 학생·산 학생·선생님만
        buyerNick:
          it.status === "sold" && (isTeacher || mine || it.buyerId === me) ? nick.get(it.buyerId) ?? it.buyerId : null,
        buyerId: it.status === "sold" && (isTeacher || mine || it.buyerId === me) ? it.buyerId : null,
        boughtByMe: it.status === "sold" && !!me && it.buyerId === me,
        soldPrice: it.soldPrice ?? null,
        createdAt: it.createdAt,
      };
    })
    .sort((a, b) => (a.status === b.status ? 0 : a.status === "selling" ? -1 : 1));

  return { phase, items: out, limits: FLEA_LIMITS };
}

// ---------------------------------------------------------------- 선생님

/** 단계 바꾸기. 시작(open)에서 벗어나면 대기 중인 신청은 모두 취소 */
export async function setFleaPhaseService({ teacher_id, classId, phase, now = new Date() }) {
  if (!FLEA_PHASES.includes(phase)) fail("단계가 올바르지 않아요.");
  const scope = toScope({ teacher_id, classId });
  const { data, reqs } = await dbs();
  await loadPhase(data, scope);
  await data.collection("class_data").updateOne(scope, { $set: { fleaMarket: { phase, updatedAt: now } } });
  let cancelled = 0;
  if (phase !== "open") cancelled = (await cancelPending(reqs, scope, "phase", now)).modifiedCount;
  return { phase, cancelled };
}

/** 선생님이 물건 내리기 (어느 단계든) */
export async function teacherRemoveFleaItemService({ teacher_id, classId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const { data, items, reqs } = await dbs();
  await loadPhase(data, scope);
  const r = await items.updateOne({ ...scope, _id, status: "selling" }, { $set: { status: "removed", removedBy: "teacher", updatedAt: now } });
  if (r.matchedCount === 0) fail("판매 중인 물건이 아니에요.");
  await cancelPending(reqs, { ...scope, itemId: _id }, "removed", now);
  return { ok: true };
}

/** 시장 비우기: 물건·신청을 모두 지운다 (거래로 오간 돈과 거래 기록은 그대로) */
export async function clearFleaMarketService({ teacher_id, classId }) {
  const scope = toScope({ teacher_id, classId });
  const { data, items, reqs } = await dbs();
  await loadPhase(data, scope);
  const a = await items.deleteMany(scope);
  await reqs.deleteMany(scope);
  return { items: a.deletedCount };
}

// ---------------------------------------------------------------- 학생: 파는 쪽

/** 물건 올리기 (준비 단계만) */
export async function createFleaItemService({ teacher_id, classId, userId, input, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const { value, error } = cleanFleaItem(input);
  if (error) fail(error);
  const { data, items } = await dbs();
  const phase = await loadPhase(data, scope);
  if (phase !== "prep") fail("물건은 준비 단계에서만 올릴 수 있어요.");
  const count = await items.countDocuments({ ...scope, sellerId: userId, status: "selling" });
  if (count >= FLEA_LIMITS.ITEMS_PER_STUDENT) fail(`물건은 ${FLEA_LIMITS.ITEMS_PER_STUDENT}개까지 올릴 수 있어요.`);
  const doc = { ...scope, sellerId: userId, ...value, status: "selling", createdAt: now, updatedAt: now };
  const r = await items.insertOne(doc);
  return { itemId: String(r.insertedId) };
}

/** 가격 바꾸기 (준비·시작 단계). 시작 단계에서 바꾸면 그 물건의 대기 신청은 취소 */
export async function updateFleaPriceService({ teacher_id, classId, userId, itemId, price, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const p = Number(price);
  const err = checkPrice(p);
  if (err) fail(err);
  const _id = toOid(itemId);
  const { data, items, reqs } = await dbs();
  const phase = await loadPhase(data, scope);
  if (phase !== "prep" && phase !== "open") fail("지금은 가격을 바꿀 수 없어요.");
  const r = await items.updateOne({ ...scope, _id, sellerId: userId, status: "selling" }, { $set: { price: p, updatedAt: now } });
  if (r.matchedCount === 0) fail("내가 파는 물건만 가격을 바꿀 수 있어요.");
  const c = await cancelPending(reqs, { ...scope, itemId: _id }, "priceChanged", now);
  return { cancelled: c.modifiedCount };
}

/** 내 물건 내리기 (준비·시작 단계) */
export async function removeFleaItemService({ teacher_id, classId, userId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const { data, items, reqs } = await dbs();
  const phase = await loadPhase(data, scope);
  if (phase !== "prep" && phase !== "open") fail("지금은 물건을 내릴 수 없어요.");
  const r = await items.updateOne(
    { ...scope, _id, sellerId: userId, status: "selling" },
    { $set: { status: "removed", removedBy: "seller", updatedAt: now } }
  );
  if (r.matchedCount === 0) fail("내가 파는 물건만 내릴 수 있어요.");
  await cancelPending(reqs, { ...scope, itemId: _id }, "removed", now);
  return { ok: true };
}

/** 신청 거절 (판 학생) */
export async function rejectFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const { reqs } = await dbs();
  const r = await reqs.updateOne(
    { ...scope, _id, sellerId: userId, status: "pending" },
    { $set: { status: "rejected", reason: "seller", decidedAt: now } }
  );
  if (r.matchedCount === 0) fail("이미 처리된 신청이에요.");
  return { ok: true };
}

/**
 * 신청 수락 = 거래 (판 학생, 시작 단계만)
 * 한 트랜잭션: 신청 → 수락, 물건 → 팔림, 돈 옮기기, 거래 기록 2개, 같은 물건의 다른 신청 → 거절
 */
export async function acceptFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const { client, data, items, reqs } = await dbs();
  const users = data.collection("user_data");
  const history = data.collection("history");
  const session = client.startSession();
  let result = null;
  try {
    await session.withTransaction(async () => {
      const phase = await loadPhase(data, scope, session);
      if (phase !== "open") fail("거래는 시작 단계에서만 할 수 있어요.");

      const req = await reqs.findOne({ ...scope, _id, sellerId: userId }, { session });
      if (!req || req.status !== "pending") fail("이미 처리된 신청이에요.");

      // 신청한 가격 그대로일 때만 (가격을 바꾸면 신청이 취소되지만 한 번 더 확인)
      const sold = await items.updateOne(
        { ...scope, _id: req.itemId, sellerId: userId, status: "selling", price: req.price },
        { $set: { status: "sold", buyerId: req.buyerId, soldPrice: req.price, soldAt: now, updatedAt: now } },
        { session }
      );
      if (sold.matchedCount === 0) fail("이미 팔렸거나 가격이 바뀐 물건이에요.");
      const item = await items.findOne({ _id: req.itemId }, { session, projection: { name: 1 } });

      const price = req.price;
      const buyer = await users.findOneAndUpdate(
        { ...scope, role: "student", userId: req.buyerId, money: { $gte: price } },
        { $inc: { money: -price } },
        { session, returnDocument: "after", projection: { money: 1 } }
      );
      if (!buyer) fail("산다고 한 친구의 돈이 부족해요.");
      const seller = await users.findOneAndUpdate(
        { ...scope, role: "student", userId },
        { $inc: { money: price } },
        { session, returnDocument: "after", projection: { money: 1 } }
      );
      if (!seller) fail("학생 정보를 찾을 수 없어요.");

      const base = { ...scope, amount: price, date: now, expiresAfter: now, kind: "flea" };
      await history.insertMany(
        [
          { ...base, userId: req.buyerId, type: "출금", balance: buyer.money, name: `알뜰시장 구입: ${item?.name ?? ""}` },
          { ...base, userId, type: "입금", balance: seller.money, name: `알뜰시장 판매: ${item?.name ?? ""}` },
        ],
        { session }
      );

      await reqs.updateOne({ _id }, { $set: { status: "accepted", decidedAt: now } }, { session });
      await reqs.updateMany(
        { ...scope, itemId: req.itemId, status: "pending", _id: { $ne: _id } },
        { $set: { status: "rejected", reason: "soldToOther", decidedAt: now } },
        { session }
      );
      result = { itemId: String(req.itemId), buyerId: req.buyerId, price };
    });
  } finally {
    await session.endSession();
  }
  return result;
}

// ---------------------------------------------------------------- 학생: 사는 쪽

/** 사기 신청 (시작 단계, 돈은 수락될 때 빠짐) */
export async function requestFleaBuyService({ teacher_id, classId, userId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const { data, items, reqs } = await dbs();
  const phase = await loadPhase(data, scope);
  if (phase !== "open") fail("아직 살 수 없어요. 선생님이 시장을 시작하면 살 수 있어요.");
  const item = await items.findOne({ ...scope, _id });
  if (!item || item.status !== "selling") fail("이미 팔렸거나 내린 물건이에요.");
  if (item.sellerId === userId) fail("내 물건은 살 수 없어요.");
  const me = await data.collection("user_data").findOne({ ...scope, role: "student", userId }, { projection: { money: 1 } });
  if (!me) fail("학생 정보를 찾을 수 없어요.");
  if ((me.money ?? 0) < item.price) fail("돈이 부족해요.");
  const dup = await reqs.findOne({ ...scope, itemId: _id, buyerId: userId, status: "pending" }, { projection: { _id: 1 } });
  if (dup) fail("이미 신청했어요. 판 친구가 수락하기를 기다려요.");
  try {
    const r = await reqs.insertOne({ ...scope, itemId: _id, sellerId: item.sellerId, buyerId: userId, price: item.price, status: "pending", createdAt: now });
    return { requestId: String(r.insertedId) };
  } catch (e) {
    if (e?.code === 11000) fail("이미 신청했어요. 판 친구가 수락하기를 기다려요.");
    throw e;
  }
}

/** 내 신청 취소 */
export async function cancelFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const { reqs } = await dbs();
  const r = await reqs.updateOne({ ...scope, _id, buyerId: userId, status: "pending" }, { $set: { status: "cancelled", reason: "buyer", decidedAt: now } });
  if (r.matchedCount === 0) fail("이미 처리된 신청이에요.");
  return { ok: true };
}
