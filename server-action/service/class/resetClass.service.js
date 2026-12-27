// 학급 초기화: 고른 항목만 처음 상태로 (교사 비밀번호를 한 번 더 확인한다)
// 학급 자체·화폐 이름·학생 아이디 앞부분·온도계 목표/보상 같은 설정은 그대로 둔다
import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { verifyTeacherPassword } from "@/lib/auth/teacherPassword";
import { RESET_IDS } from "@/lib/class/resetTargets";

const FIRST_TITLE = "초보 오렌지"; // 학생 계정을 만들 때의 처음 칭호 (account.service)

/**
 * @param {{ teacher_id: string, classId: string, password: string, targets: string[], now?: Date }} p
 * @returns {Promise<{ done: string[], counts: Record<string, number> }>}
 */
export async function resetClassService({ teacher_id, classId, password, targets, now = new Date() }) {
  const chosen = [...new Set((Array.isArray(targets) ? targets : []).filter((t) => RESET_IDS.includes(t)))];
  if (chosen.length === 0) throw new Error("초기화할 항목을 골라 주세요.");

  let scope;
  try {
    scope = { teacher_id: ObjectId.createFromHexString(String(teacher_id)), classId: ObjectId.createFromHexString(String(classId)) };
  } catch {
    throw new Error("잘못된 학급 정보입니다.");
  }

  const client = await connectDB;
  const data = client.db("data");
  const userDb = client.db("user");

  // 교실에 켜 둔 키오스크(교사 로그인 기기)에서 학생이 하지 못하게 비밀번호 확인
  const pw = await verifyTeacherPassword(userDb, scope.teacher_id, password, now);
  if (!pw.ok) throw new Error(pw.message);

  const has = (id) => chosen.includes(id);
  const students = { ...scope, role: "student" };
  const counts = {};
  const session = client.startSession();
  try {
    await session.withTransaction(async () => {
      const opt = { session };
      if (has("students")) {
        // 학생 계정 전체 삭제: 계정·학생 정보와 그 학생들의 기록·신청·키오스크 기록까지
        const ids = (await data.collection("user_data").find(students, { session, projection: { userId: 1 } }).toArray()).map((s) => s.userId);
        counts.students = (await data.collection("user_data").deleteMany(students, opt)).deletedCount;
        await userDb.collection("users").deleteMany(students, opt);
        await userDb.collection("kiosk_pwd_attempts").deleteMany({ teacher_id: scope.teacher_id, userId: { $in: ids } }, opt);
        await data.collection("history").deleteMany(scope, opt);
        await data.collection("requests").deleteMany(scope, opt);
        await data.collection("thermometer").updateOne(scope, { $set: { donators: {}, updatedAt: now } }, opt);
        await data.collection("quest").updateMany(scope, { $set: { finished: [] } }, opt); // 퀘스트 완료한 학생 목록
        await data.collection("class_data").updateOne(scope, { $set: { studentAccounts: {} }, $unset: { seatPlan: "" } }, opt); // 번호 다시 만들 수 있게, 자리도 학생 기준이라 함께
      } else {
        const set = {};
        if (has("money")) set.money = 0;
        if (has("exp")) set.exp = 0;
        if (has("titles")) Object.assign(set, { titles: [], profileTitle: FIRST_TITLE });
        if (has("studentItems")) Object.assign(set, { itemList: [], inventory: [] });
        if (Object.keys(set).length) counts.studentsUpdated = (await data.collection("user_data").updateMany(students, { $set: set }, opt)).modifiedCount;
      }
      if (has("history")) counts.history = (await data.collection("history").deleteMany(scope, opt)).deletedCount;
      if (has("quests")) counts.quests = (await data.collection("quest").deleteMany(scope, opt)).deletedCount;
      if (has("thermometer")) await data.collection("thermometer").updateOne(scope, { $set: { manualDegree: 0, donators: {}, updatedAt: now } }, opt);
      if (has("market")) await data.collection("class_data").updateOne(scope, { $set: { itemList: [] } }, opt);
      if (has("requests")) counts.requests = (await data.collection("requests").deleteMany(scope, opt)).deletedCount;
      if (has("seat")) await data.collection("class_data").updateOne(scope, { $unset: { seatPlan: "" } }, opt);
    });
  } finally {
    await session.endSession();
  }
  return { done: chosen, counts };
}
