// 알뜰시장 테스트 기록 초기화 (알뜰시장 학급만: lib/flea/fleaConfig.js의 학급 id·아이디 앞부분)
//
//   npm run db:flea-reset                                   ← 연습 실행: 지울 개수만 보여줌
//   npm run db:flea-reset -- --apply                        ← 물건·신청·알뜰시장 거래 기록 지우기, 단계는 '닫힘'으로
//   npm run db:flea-reset -- --apply --restore-money        ← 위 + 알뜰시장으로 오간 돈을 학생별로 되돌리기
//
// --restore-money: 거래 기록(history, kind:"flea")의 입금·출금을 학생마다 더해 반대로 되돌린다.
//   (거래 기록은 30일 뒤 자동 삭제되므로 30일 안의 테스트만 정확히 되돌아간다)
// 개인정보는 출력하지 않는다 (개수만).
import { ObjectId } from "mongodb";
import { connect } from "./_common.mjs";
import { FLEA_CLASS_IDS, FLEA_CLASSES } from "../../lib/flea/fleaConfig.js";

const APPLY = process.argv.includes("--apply");
const RESTORE = process.argv.includes("--restore-money");
const client = await connect();
try {
  const data = client.db("data");
  const classes = await data
    .collection("class_data")
    .find(
      { $or: [{ classId: { $in: FLEA_CLASS_IDS.map((id) => new ObjectId(id)) } }, { uniqueNickname: { $in: FLEA_CLASSES } }] },
      { projection: { teacher_id: 1, classId: 1 } }
    )
    .toArray();
  if (classes.length === 0) {
    console.log("알뜰시장 학급을 찾지 못했어요.");
    process.exit(0);
  }

  const lines = [];
  for (const c of classes) {
    const scope = { teacher_id: c.teacher_id, classId: c.classId };
    const [items, reqs, hist] = await Promise.all([
      data.collection("flea_items").countDocuments(scope),
      data.collection("flea_requests").countDocuments(scope),
      data.collection("history").find({ ...scope, kind: "flea" }, { projection: { userId: 1, type: 1, amount: 1 } }).toArray(),
    ]);
    // 학생별 알뜰시장으로 늘어난 돈 (입금 - 출금)
    const net = new Map();
    for (const h of hist) {
      const d = (h.type === "입금" ? 1 : -1) * (Number(h.amount) || 0);
      net.set(h.userId, (net.get(h.userId) ?? 0) + d);
    }
    const changed = [...net.entries()].filter(([, v]) => v !== 0);
    lines.push(
      `- 학급 1개: 물건 ${items}개, 신청 ${reqs}개, 알뜰시장 거래 기록 ${hist.length}개, 돈이 달라진 학생 ${changed.length}명`
    );

    if (APPLY) {
      const session = client.startSession();
      try {
        await session.withTransaction(async () => {
          if (RESTORE) {
            for (const [userId, v] of changed) {
              await data.collection("user_data").updateOne({ ...scope, role: "student", userId }, { $inc: { money: -v } }, { session });
            }
          }
          await data.collection("flea_items").deleteMany(scope, { session });
          await data.collection("flea_requests").deleteMany(scope, { session });
          await data.collection("history").deleteMany({ ...scope, kind: "flea" }, { session });
          await data.collection("class_data").updateOne(scope, { $set: { fleaMarket: { phase: "off", updatedAt: new Date() } } }, { session });
        });
      } finally {
        await session.endSession();
      }
    }
  }

  console.log(
    `# 알뜰시장 기록 초기화 ${APPLY ? "적용 결과" : "연습 실행 — 아무것도 바뀌지 않았습니다"}\n` +
      lines.join("\n") +
      (APPLY
        ? `\n\n✅ 지웠어요. 단계는 '닫힘'으로 바꿨어요.${RESTORE ? " 알뜰시장으로 오간 돈도 되돌렸어요." : " (학생 돈은 그대로)"}`
        : "\n\n지우기: npm run db:flea-reset -- --apply\n돈까지 되돌리기: npm run db:flea-reset -- --apply --restore-money")
  );
} finally {
  await client.close();
}
