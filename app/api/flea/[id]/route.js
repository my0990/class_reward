import { NextResponse } from "next/server";
import { withApiHandler, requireMember, parseObjectId, requireActiveClass, ApiError } from "@/lib/api/routeHelpers";
import { getFleaViewService, FleaError } from "@/server-action/service/flea/flea.service";

// 알뜰시장 목록 (교사·그 반 학생). 학생에게는 신청자 이름을 자기 물건 것만 준다 (서비스에서)
export const GET = withApiHandler(async (req, { params }) => {
  const { id } = await params;
  const classObjectId = parseObjectId(id, "학급 id");
  const { session, role, teacherObjectId } = await requireMember({ classId: id });
  await requireActiveClass(teacherObjectId, classObjectId);
  const viewer = role === "teacher" ? { role } : { role: "student", userId: session.user.userId };
  try {
    const view = await getFleaViewService({ teacher_id: teacherObjectId.toHexString(), classId: id, viewer });
    return NextResponse.json(view);
  } catch (e) {
    if (e instanceof FleaError) throw new ApiError(403, e.message);
    throw e;
  }
});
