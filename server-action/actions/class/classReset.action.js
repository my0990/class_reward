"use server";

import { logError } from "@/lib/errorLog/errorLog";
import { authorizeTeacherClass } from "@/lib/auth/actionAuth";
import { resetClassService } from "@/server-action/service/class/resetClass.service";

/** 학급 초기화: targets = 고른 항목(lib/class/resetTargets), password = 교사 비밀번호 확인 */
export async function resetClass({ classId, password, targets }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };
    const res = await resetClassService({ teacher_id: auth.teacher_id, classId, password, targets });
    return { result: true, message: "선택한 항목을 초기화했어요.", data: res };
  } catch (error) {
    logError("resetClass error:", error);
    return { result: false, message: error.message || "초기화하지 못했어요." };
  }
}
