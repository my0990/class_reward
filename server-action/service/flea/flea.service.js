// 알뜰시장: 학생끼리 물건 사고팔기 (설정·단계는 lib/flea/fleaConfig.js)
//
// data.flea_items    { teacher_id, classId, sellerId, name, desc, price, icon,
//                      status: "selling" | "sold" | "removed", buyerId?, soldPrice?, soldAt?, removedBy?,
//                      archived?(시장 비우기), createdAt, updatedAt }
// data.flea_requests { teacher_id, classId, itemId, itemName, itemIcon, sellerId, buyerId, price(신청할 때 가격),
//                      status: "pending" | "accepted" | "rejected" | "cancelled", reason?, archived?, createdAt, decidedAt? }
//
// 돈 흐름 (맡겨 두기):
//   구매 신청  → 산 학생 돈 -가격 (신청에 맡겨 둠)            · 거래 기록 "알뜰시장 구매 신청"
//   취소·거절  → 맡긴 돈을 산 학생에게 돌려줌                 · 거래 기록 "알뜰시장 환불"
//   수락       → 맡긴 돈을 판 학생에게 (+가격), 남은 수량 -1   · 거래 기록 "알뜰시장 판매"
//   수량이 0이 되면 물건 → 다 팔림(sold), 남은 대기 신청은 거절 + 환불. 모두 트랜잭션.
// 수량: flea_items.stock (예전 물건은 없으면 1개). 한 번 신청에 1개씩. 산 물건(내 가방)은 수락된 신청으로 센다.
// 신청이 취소·환불되는 경우: 산 학생이 취소, 판 학생이 거절, 가격 변경, 물건 내림(학생·선생님),
//   시작 단계에서 다른 단계로, 다른 친구에게 팔림, 시장 비우기, 판 학생 계정 삭제
import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { isFleaClass, FLEA_PHASES, FLEA_LIMITS, cleanFleaItem, checkPrice, checkStock, stockOf } from "@/lib/flea/fleaConfig";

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
  return {
    client,
    data,
    items: data.collection("flea_items"),
    reqs: data.collection("flea_requests"),
    users: data.collection("user_data"),
    history: data.collection("history"),
  };
}

/** 트랜잭션으로 fn(session) 실행 */
async function withTx(client, fn) {
  const session = client.startSession();
  let out;
  try {
    await session.withTransaction(async () => {
      out = await fn(session);
    });
  } finally {
    await session.endSession();
  }
  return out;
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

const fleaHistory = (scope, { userId, type, amount, balance, name, now }) => ({
  ...scope,
  userId,
  type,
  amount,
  balance,
  name,
  date: now,
  expiresAfter: now,
  kind: "flea",
});

/**
 * 대기 중인 신청을 끝내고 맡긴 돈을 산 학생에게 돌려준다 (트랜잭션 안에서)
 * status: "cancelled" | "rejected", reason: buyer | seller | priceChanged | removed | phase | soldToOther | cleared | sellerGone
 */
async function refundPending(ctx, scope, filter, { status, reason, now, session }) {
  const { reqs, users, history } = ctx;
  const list = await reqs.find({ ...scope, ...filter, status: "pending" }, { session }).toArray();
  for (const r of list) {
    const u = await reqs.updateOne({ _id: r._id, status: "pending" }, { $set: { status, reason, decidedAt: now } }, { session });
    if (u.modifiedCount === 0) continue;
    if (!r.escrow) continue; // 돈을 맡기기 전(예전 방식) 신청은 돌려줄 돈이 없음
    const buyer = await users.findOneAndUpdate(
      { ...scope, role: "student", userId: r.buyerId },
      { $inc: { money: r.price } },
      { session, returnDocument: "after", projection: { money: 1 } }
    );
    if (buyer) {
      await history.insertOne(
        fleaHistory(scope, { userId: r.buyerId, type: "입금", amount: r.price, balance: buyer.money, name: `알뜰시장 환불: ${r.itemName ?? ""}`, now }),
        { session }
      );
    }
  }
  return list.length;
}

// ---------------------------------------------------------------- 보기

/**
 * 화면용 (한 번에 전부)
 * viewer: { role: "student", userId } | { role: "teacher" }
 * - items: 시장 목록. 판매 중 먼저(최신순), 그다음 팔린 것. 내린 물건·비운 물건은 빼고.
 *   신청자 이름은 판 학생 본인과 선생님에게만.
 * - bag (학생): 내가 산 물건 (시장을 비워도 남음)
 * - log (학생): 내가 낸 신청(구매·환불)과 내 물건에 받은 신청(판매·거절·취소) / (선생님): 학급 전체 거래
 */
export async function getFleaViewService({ teacher_id, classId, viewer }) {
  const scope = toScope({ teacher_id, classId });
  const { data, items, reqs, users } = await dbs();
  const phase = await loadPhase(data, scope);
  const isTeacher = viewer?.role === "teacher";
  const me = isTeacher ? null : String(viewer?.userId ?? "");

  const [list, pending, sales, students, myBuys, logDocs] = await Promise.all([
    items.find({ ...scope, status: { $in: ["selling", "sold"] }, archived: { $ne: true } }).sort({ createdAt: -1 }).limit(500).toArray(),
    reqs.find({ ...scope, status: "pending" }).sort({ createdAt: 1 }).toArray(),
    reqs.find({ ...scope, status: "accepted", archived: { $ne: true } }).sort({ decidedAt: -1 }).toArray(), // 시장에 있는 물건의 판매
    users.find({ ...scope, role: "student" }, { projection: { userId: 1, profileNickname: 1, classNumber: 1 } }).toArray(),
    me ? reqs.find({ ...scope, status: "accepted", buyerId: me }).sort({ decidedAt: -1 }).limit(300).toArray() : [], // 내 가방 (비워도 남음)
    reqs
      .find(isTeacher ? scope : { ...scope, $or: [{ buyerId: me }, { sellerId: me }] }) // 학생: 내가 낸 신청 + 내 물건에 받은 신청
      .sort({ createdAt: -1 })
      .limit(isTeacher ? 300 : 150)
      .toArray(),
  ]);
  const nick = new Map(students.map((s) => [s.userId, s.profileNickname || s.userId]));
  const numberOf = new Map(students.map((s) => [s.userId, Number.isInteger(s.classNumber) ? s.classNumber : null]));
  const who = (id) => ({ id, nick: nick.get(id) ?? id, number: numberOf.get(id) ?? null });
  const group = (arr) => {
    const m = new Map();
    for (const r of arr) {
      const k = String(r.itemId);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(r);
    }
    return m;
  };
  const pendingBy = group(pending);
  const salesBy = group(sales);

  const out = list
    .map((it) => {
      const rs = pendingBy.get(String(it._id)) ?? [];
      const sold = salesBy.get(String(it._id)) ?? [];
      const mine = !isTeacher && it.sellerId === me;
      const myReq = me ? rs.find((r) => r.buyerId === me) : null;
      const boughtCount = me ? sold.filter((r) => r.buyerId === me).length : 0;
      return {
        _id: String(it._id),
        name: it.name,
        desc: it.desc ?? "",
        price: it.price,
        icon: it.icon,
        status: it.status, // selling | sold(다 팔림)
        stock: stockOf(it), // 남은 수량
        soldCount: sold.length,
        sellerId: it.sellerId,
        sellerNick: nick.get(it.sellerId) ?? it.sellerId,
        sellerNumber: numberOf.get(it.sellerId) ?? null,
        mine,
        requestCount: rs.length,
        myRequestId: myReq ? String(myReq._id) : null,
        // 누가 신청했는지·누가 샀는지는 판 학생 본인과 선생님만
        requests:
          mine || isTeacher
            ? rs.map((r) => ({ _id: String(r._id), buyerId: r.buyerId, buyerNick: nick.get(r.buyerId) ?? r.buyerId, price: r.price, createdAt: r.createdAt }))
            : [],
        sales: mine || isTeacher ? sold.map((r) => ({ _id: String(r._id), buyer: who(r.buyerId), price: r.price, at: r.decidedAt })) : [],
        boughtByMe: boughtCount > 0,
        boughtCount,
        createdAt: it.createdAt,
      };
    })
    .sort((a, b) => (a.status === b.status ? 0 : a.status === "selling" ? -1 : 1));

  // 내 가방: 산 물건을 물건별로 묶어서 (몇 개 샀는지)
  const bagMap = new Map();
  for (const r of myBuys) {
    const k = String(r.itemId);
    const b = bagMap.get(k);
    if (b) {
      b.count += 1;
      b.total += r.price;
    } else {
      bagMap.set(k, { _id: k, name: r.itemName ?? "", icon: r.itemIcon ?? "🎁", price: r.price, total: r.price, count: 1, soldAt: r.decidedAt, seller: who(r.sellerId), desc: "" });
    }
  }
  if (bagMap.size) {
    const descs = await items
      .find({ _id: { $in: [...bagMap.keys()].map((k) => ObjectId.createFromHexString(k)) } }, { projection: { desc: 1 } })
      .toArray();
    for (const d of descs) bagMap.get(String(d._id)).desc = d.desc ?? "";
  }
  const bag = [...bagMap.values()];

  const log = logDocs.map((r) => ({
    _id: String(r._id),
    itemName: r.itemName ?? "",
    itemIcon: r.itemIcon ?? "🎁",
    price: r.price,
    status: r.status,
    reason: r.reason ?? null,
    createdAt: r.createdAt,
    decidedAt: r.decidedAt ?? null,
    role: isTeacher ? "teacher" : r.buyerId === me ? "buyer" : "seller",
    buyer: who(r.buyerId),
    seller: who(r.sellerId),
  }));

  return { phase, items: out, bag, log, limits: FLEA_LIMITS };
}

// ---------------------------------------------------------------- 선생님

/** 단계 바꾸기. 시작(open)에서 벗어나면 대기 중인 신청은 모두 취소 + 환불 */
export async function setFleaPhaseService({ teacher_id, classId, phase, now = new Date() }) {
  if (!FLEA_PHASES.includes(phase)) fail("단계가 올바르지 않아요.");
  const scope = toScope({ teacher_id, classId });
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    await loadPhase(ctx.data, scope, session);
    await ctx.data.collection("class_data").updateOne(scope, { $set: { fleaMarket: { phase, updatedAt: now } } }, { session });
    const cancelled = phase === "open" ? 0 : await refundPending(ctx, scope, {}, { status: "cancelled", reason: "phase", now, session });
    return { phase, cancelled };
  });
}

/** 선생님이 물건 내리기 (어느 단계든) */
export async function teacherRemoveFleaItemService({ teacher_id, classId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    await loadPhase(ctx.data, scope, session);
    const r = await ctx.items.updateOne({ ...scope, _id, status: "selling" }, { $set: { status: "removed", removedBy: "teacher", updatedAt: now } }, { session });
    if (r.matchedCount === 0) fail("판매 중인 물건이 아니에요.");
    await refundPending(ctx, scope, { itemId: _id }, { status: "cancelled", reason: "removed", now, session });
    return { ok: true };
  });
}

/**
 * 시장 비우기: 대기 신청은 환불하고, 물건·신청을 시장에서 치운다 (archived).
 * 산 물건(내 가방)과 기록은 학생에게 그대로 남는다.
 */
export async function clearFleaMarketService({ teacher_id, classId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    await loadPhase(ctx.data, scope, session);
    await refundPending(ctx, scope, {}, { status: "cancelled", reason: "cleared", now, session });
    await ctx.items.updateMany({ ...scope, status: "selling" }, { $set: { status: "removed", removedBy: "teacher", updatedAt: now } }, { session });
    const a = await ctx.items.updateMany({ ...scope, archived: { $ne: true } }, { $set: { archived: true } }, { session });
    await ctx.reqs.updateMany({ ...scope, archived: { $ne: true } }, { $set: { archived: true } }, { session });
    return { items: a.modifiedCount };
  });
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
  const doc = { ...scope, sellerId: userId, ...value, status: "selling", createdAt: now, updatedAt: now };
  const r = await items.insertOne(doc);
  return { itemId: String(r.insertedId) };
}

/** 가격 바꾸기 (준비·시작 단계). 들어온 신청은 취소 + 환불 */
export async function updateFleaPriceService({ teacher_id, classId, userId, itemId, price, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const p = Number(price);
  const err = checkPrice(p);
  if (err) fail(err);
  const _id = toOid(itemId);
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    const phase = await loadPhase(ctx.data, scope, session);
    if (phase !== "prep" && phase !== "open") fail("지금은 가격을 바꿀 수 없어요.");
    const r = await ctx.items.updateOne({ ...scope, _id, sellerId: userId, status: "selling" }, { $set: { price: p, updatedAt: now } }, { session });
    if (r.matchedCount === 0) fail("내가 파는 물건만 가격을 바꿀 수 있어요.");
    const cancelled = await refundPending(ctx, scope, { itemId: _id }, { status: "cancelled", reason: "priceChanged", now, session });
    return { cancelled };
  });
}

/** 수량 바꾸기 (준비·시작 단계). 다 팔린 물건도 수량을 늘리면 다시 판매 중으로 */
export async function updateFleaStockService({ teacher_id, classId, userId, itemId, stock, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const st = Number(stock);
  const err = checkStock(st);
  if (err) fail(err);
  const _id = toOid(itemId);
  const ctx = await dbs();
  const phase = await loadPhase(ctx.data, scope);
  if (phase !== "prep" && phase !== "open") fail("지금은 수량을 바꿀 수 없어요.");
  const r = await ctx.items.updateOne(
    { ...scope, _id, sellerId: userId, status: { $in: ["selling", "sold"] }, archived: { $ne: true } },
    { $set: { stock: st, status: "selling", updatedAt: now } }
  );
  if (r.matchedCount === 0) fail("내가 파는 물건만 수량을 바꿀 수 있어요.");
  return { stock: st };
}

/** 내 물건 내리기 (준비·시작 단계). 들어온 신청은 취소 + 환불 */
export async function removeFleaItemService({ teacher_id, classId, userId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    const phase = await loadPhase(ctx.data, scope, session);
    if (phase !== "prep" && phase !== "open") fail("지금은 물건을 내릴 수 없어요.");
    const r = await ctx.items.updateOne(
      { ...scope, _id, sellerId: userId, status: "selling" },
      { $set: { status: "removed", removedBy: "seller", updatedAt: now } },
      { session }
    );
    if (r.matchedCount === 0) fail("내가 파는 물건만 내릴 수 있어요.");
    await refundPending(ctx, scope, { itemId: _id }, { status: "cancelled", reason: "removed", now, session });
    return { ok: true };
  });
}

/** 신청 거절 (판 학생) → 산 학생에게 환불 */
export async function rejectFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    const n = await refundPending(ctx, scope, { _id, sellerId: userId }, { status: "rejected", reason: "seller", now, session });
    if (n === 0) fail("이미 처리된 신청이에요.");
    return { ok: true };
  });
}

/**
 * 신청 수락 = 거래 (판 학생, 시작 단계만)
 * 맡긴 돈을 판 학생에게, 물건 → 팔림, 같은 물건의 다른 신청은 거절 + 환불
 */
export async function acceptFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    const phase = await loadPhase(ctx.data, scope, session);
    if (phase !== "open") fail("거래는 시작 단계에서만 할 수 있어요.");

    const req = await ctx.reqs.findOne({ ...scope, _id, sellerId: userId }, { session });
    if (!req || req.status !== "pending") fail("이미 처리된 신청이에요.");
    if (!req.escrow) fail("예전 방식의 신청이에요. 거절하고 친구에게 다시 신청해 달라고 해 주세요.");

    // 남은 수량에서 1개 (0이 되면 다 팔림)
    const item = await ctx.items.findOne({ ...scope, _id: req.itemId, sellerId: userId }, { session });
    const left = stockOf(item);
    if (!item || item.status !== "selling" || item.price !== req.price || left < 1) fail("이미 다 팔렸거나 가격이 바뀐 물건이에요.");
    const soldOut = left - 1 <= 0;
    const upd = await ctx.items.updateOne(
      { _id: item._id, status: "selling", price: req.price, ...(Number.isInteger(item.stock) ? { stock: item.stock } : { stock: { $exists: false } }) },
      { $set: { stock: left - 1, updatedAt: now, ...(soldOut ? { status: "sold", soldAt: now } : {}) } },
      { session }
    );
    if (upd.matchedCount === 0) fail("이미 다 팔렸거나 가격이 바뀐 물건이에요.");

    const ok = await ctx.reqs.updateOne({ _id, status: "pending" }, { $set: { status: "accepted", decidedAt: now } }, { session });
    if (ok.modifiedCount === 0) fail("이미 처리된 신청이에요.");

    // 맡겨 둔 돈을 판 학생에게
    const seller = await ctx.users.findOneAndUpdate(
      { ...scope, role: "student", userId },
      { $inc: { money: req.price } },
      { session, returnDocument: "after", projection: { money: 1 } }
    );
    if (!seller) fail("학생 정보를 찾을 수 없어요.");
    await ctx.history.insertOne(
      fleaHistory(scope, { userId, type: "입금", amount: req.price, balance: seller.money, name: `알뜰시장 판매: ${req.itemName ?? ""}`, now }),
      { session }
    );

    // 다 팔렸으면 남은 대기 신청은 거절 + 환불
    if (soldOut) await refundPending(ctx, scope, { itemId: req.itemId }, { status: "rejected", reason: "soldToOther", now, session });
    return { itemId: String(req.itemId), buyerId: req.buyerId, price: req.price, left: left - 1 };
  });
}

// ---------------------------------------------------------------- 학생: 사는 쪽

/** 사기 신청 (시작 단계): 신청하는 순간 돈이 빠져 맡겨진다 */
export async function requestFleaBuyService({ teacher_id, classId, userId, itemId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(itemId);
  const ctx = await dbs();
  try {
    return await withTx(ctx.client, async (session) => {
      const phase = await loadPhase(ctx.data, scope, session);
      if (phase !== "open") fail("아직 살 수 없어요. 선생님이 시장을 시작하면 살 수 있어요.");
      const item = await ctx.items.findOne({ ...scope, _id }, { session });
      if (!item || item.status !== "selling" || stockOf(item) < 1) fail("이미 다 팔렸거나 내린 물건이에요.");
      if (item.sellerId === userId) fail("내 물건은 살 수 없어요.");
      const dup = await ctx.reqs.findOne({ ...scope, itemId: _id, buyerId: userId, status: "pending" }, { session, projection: { _id: 1 } });
      if (dup) fail("이미 신청했어요. 판 친구가 수락하기를 기다려요.");

      const me = await ctx.users.findOneAndUpdate(
        { ...scope, role: "student", userId, money: { $gte: item.price } },
        { $inc: { money: -item.price } },
        { session, returnDocument: "after", projection: { money: 1 } }
      );
      if (!me) fail("돈이 부족해요.");

      const r = await ctx.reqs.insertOne(
        {
          ...scope,
          itemId: _id,
          itemName: item.name,
          itemIcon: item.icon,
          sellerId: item.sellerId,
          buyerId: userId,
          price: item.price,
          escrow: true, // 신청할 때 돈을 맡겨 둠 (취소·거절되면 돌려줌)
          status: "pending",
          createdAt: now,
        },
        { session }
      );
      await ctx.history.insertOne(
        fleaHistory(scope, { userId, type: "출금", amount: item.price, balance: me.money, name: `알뜰시장 구매 신청: ${item.name}`, now }),
        { session }
      );
      return { requestId: String(r.insertedId), money: me.money };
    });
  } catch (e) {
    if (e?.code === 11000) fail("이미 신청했어요. 판 친구가 수락하기를 기다려요.");
    throw e;
  }
}

/** 내 신청 취소 → 환불 */
export async function cancelFleaRequestService({ teacher_id, classId, userId, requestId, now = new Date() }) {
  const scope = toScope({ teacher_id, classId });
  const _id = toOid(requestId, "신청");
  const ctx = await dbs();
  return withTx(ctx.client, async (session) => {
    const n = await refundPending(ctx, scope, { _id, buyerId: userId }, { status: "cancelled", reason: "buyer", now, session });
    if (n === 0) fail("이미 처리된 신청이에요.");
    return { ok: true };
  });
}

// ---------------------------------------------------------------- 계정·학급 정리에서 부름

/**
 * 학생 계정 하나를 지울 때 (트랜잭션 안에서, account.service가 부름)
 * - 그 학생이 판매 중인 물건은 내리고 들어온 신청은 환불
 * - 그 학생이 낸 대기 신청은 취소 (맡긴 돈은 계정과 함께 사라짐)
 */
export async function fleaOnStudentDeleted({ scope, userId, now = new Date(), session }) {
  const ctx = await dbs();
  const selling = await ctx.items.find({ ...scope, sellerId: userId, status: "selling" }, { session, projection: { _id: 1 } }).toArray();
  if (selling.length) {
    const ids = selling.map((i) => i._id);
    await ctx.items.updateMany({ _id: { $in: ids } }, { $set: { status: "removed", removedBy: "sellerGone", updatedAt: now } }, { session });
    await refundPending(ctx, scope, { itemId: { $in: ids } }, { status: "cancelled", reason: "sellerGone", now, session });
  }
  await ctx.reqs.updateMany({ ...scope, buyerId: userId, status: "pending" }, { $set: { status: "cancelled", reason: "buyerGone", decidedAt: now } }, { session });
}
