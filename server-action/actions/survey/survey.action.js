'use server'
import { logError } from "@/lib/errorLog/errorLog";
import { getTeacherId, NOT_TEACHER_MESSAGE } from "@/lib/auth/actionAuth";
import { hasAnsweredService, submitSurveyService } from "@/server-action/service/survey/survey.service";

/** 설문 창을 띄울지: 선생님이고 아직 안 답했으면 true */
export async function getSurveyStatus() {
  try {
    const teacher_id = await getTeacherId();
    if (!teacher_id) return { result: false };
    return { result: true, answered: await hasAnsweredService(teacher_id) };
  } catch (error) {
    logError("getSurveyStatus error:", error);
    return { result: false };
  }
}

export async function submitSurveyResponse(answers) {
  try {
    const teacher_id = await getTeacherId();
    if (!teacher_id) return { result: false, message: NOT_TEACHER_MESSAGE };
    const res = await submitSurveyService(teacher_id, answers);
    return res.ok ? { result: true } : { result: false, message: res.message };
  } catch (error) {
    logError("submitSurveyResponse error:", error);
    return { result: false, message: "설문을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요." };
  }
}
