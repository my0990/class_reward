// 학급 초기화: 고른 항목만 처음 상태로 (교사 비밀번호를 한 번 더 확인한다)
// 학급 자체·화폐 이름·학생 아이디 앞부분·온도계 목표/보상 같은 설정은 그대로 둔다
import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { verifyTeacherPassword } from "@/lib/auth/teacherPassword";
import { RESET_IDS } from "@/lib/class/resetTargets";
import { DEFAULT_PROFILE_URLS } from "@/config/defaultProfiles";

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
        // 거래 기록: 예전 기록은 교사·학급 id가 문자열이거나 없어서 학생 아이디로도 지운다 (deleteStudentAccountService와 같게)
        await data.collection("history").deleteMany(
          {
            $or: [
              scope,
              { userId: { $in: ids }, $or: [{ teacher_id: scope.teacher_id }, { teacher_id: String(teacher_id) }, { teacher_id: { $exists: false } }] },
            ],
          },
          opt
        );
        await data.collection("requests").deleteMany(scope, opt);
        await data.collection("flea_items").deleteMany(scope, opt); // 알뜰시장 (학생이 모두 없어지므로 환불할 사람도 없음)
        await data.collection("flea_requests").deleteMany(scope, opt);
        await data.collection("thermometer").updateOne(scope, { $set: { donators: {}, updatedAt: now } }, opt);
        await data.collection("quest").updateMany(scope, { $set: { finished: [], pending: [] } }, opt); // 퀘스트 완료·대기 학생 목록
        // 번호를 다시 만들 수 있게. 자리 배치는 책상 배치(layout)만 남기고 학생이 들어간 자리·기록·조건은 지운다
        // (같은 아이디로 다시 만들면 예전 학생의 자리·조건이 새 학생에게 붙지 않게)
        await data.collection("class_data").updateOne(
          scope,
          { $set: { studentAccounts: {} }, $unset: { "seatPlan.current": "", "seatPlan.history": "", "seatPlan.rules": "" } },
          opt
        );
      }
      if (has("quests")) {
        counts.quests = (await data.collection("quest").deleteMany(scope, opt)).deletedCount;
        await data.collection("requests").deleteMany({ ...scope, type: "quest" }, opt); // 지운 퀘스트의 승인 신청
      }
      if (has("thermometer")) await data.collection("thermometer").updateOne(scope, { $set: { manualDegree: 0, donators: {}, updatedAt: now } }, opt);
      if (has("profileImages")) {
        // 학급에 등록한 이미지(상점)와 학생이 산 이미지를 지우고, 산 이미지를 쓰던 학생은 기본 귤 그림으로
        await data.collection("class_data").updateOne(scope, { $set: { profileImgStorage: {}, profileImgOrder: [] } }, opt);
        await data.collection("user_data").updateMany(students, { $set: { profileImgStorage: {} } }, opt);
        const custom = await data
          .collection("user_data")
          .find({ ...students, profileUrl: { $nin: DEFAULT_PROFILE_URLS } }, { session, projection: { _id: 1 } })
          .toArray();
        if (custom.length) {
          await data.collection("user_data").bulkWrite(
            custom.map((s) => ({
              updateOne: { filter: { _id: s._id }, update: { $set: { profileUrl: DEFAULT_PROFILE_URLS[Math.floor(Math.random() * DEFAULT_PROFILE_URLS.length)] } } },
            })),
            opt
          );
        }
        counts.profileImages = custom.length;
      }
    });
  } finally {
    await session.endSession();
  }
  return { done: chosen, counts };
}
