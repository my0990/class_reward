import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { withApiHandler, requireMember, parseObjectId, requireActiveClass } from "@/lib/api/routeHelpers";

const DEFAULT_THERMOMETER = {
  manualDegree: 0,       // 선생님이 직접 올린 온도
  requireCurrency: 30,   // 1도 올리는 데 필요한 화폐 수
  reward: {
    10: "", 20: "", 30: "", 40: "", 50: "",
    60: "", 70: "", 80: "", 90: "", 100: "",
  },
  donators: {},
};

// 학급 온도계 (교사 + 그 반 학생)
export const GET = withApiHandler(async (req, { params }) => {
  const { id } = await params;
  const classObjectId = parseObjectId(id, "학급 id");
  const { teacherObjectId } = await requireMember({ classId: id, allowKiosk: true }); // 교사·그 반 학생·그 반 키오스크
  await requireActiveClass(teacherObjectId, classObjectId);

  const db = (await connectDB).db("data");
  const [thermometerData, classInfo] = await Promise.all([
    db.collection("thermometer").findOne({ classId: classObjectId, teacher_id: teacherObjectId }),
    // 화면의 단위를 '쿠키'로 고정하지 않고 그 반 화폐 이름으로
    db.collection("class_data").findOne({ classId: classObjectId, teacher_id: teacherObjectId }, { projection: { currencyName: 1, currencyEmoji: 1 } }),
  ]);
  const currency = { currencyName: classInfo?.currencyName || "화폐", currencyEmoji: classInfo?.currencyEmoji || "" };

  // DB에 데이터가 없으면 기본값 내려주기
  if (!thermometerData) {
    return NextResponse.json({
      ...DEFAULT_THERMOMETER,
      ...currency,
      classId: id,
      teacher_id: teacherObjectId.toHexString(),
      isDefault: true, // 프론트에서 신규 여부 확인용
    });
  }

  // 기부 순위에 아이디 대신 "3번 별명"을 보여 주려고 기부한 학생의 번호·별명을 같이 보낸다 (지금 이 반 학생만)
  const donators = { ...(thermometerData.donators || {}) };
  const donorIds = Object.keys(donators);
  const donorDocs = donorIds.length
    ? await db
        .collection("user_data")
        .find({ teacher_id: teacherObjectId, classId: classObjectId, role: "student", userId: { $in: donorIds } }, { projection: { _id: 0, userId: 1, classNumber: 1, profileNickname: 1 } })
        .toArray()
    : [];
  const donorNames = Object.fromEntries(
    donorDocs.map((d) => [d.userId, d.classNumber != null ? `${d.classNumber}번 ${d.profileNickname || ""}`.trim() : d.profileNickname || "학생"])
  );

  // 일부 필드만 없는 경우도 안전하게 병합
  return NextResponse.json({
    ...DEFAULT_THERMOMETER,
    ...thermometerData,
    reward: { ...DEFAULT_THERMOMETER.reward, ...(thermometerData.reward || {}) },
    donators,
    donorNames,
    ...currency,
  });
});
