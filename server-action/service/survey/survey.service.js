// 선생님 설문: 응답 저장(선생님마다 한 번, 다시 내면 고쳐짐)·결과 모으기 (관리자)
import { ObjectId } from "mongodb";
import { connectDB } from "@/lib/mongodb";
import { SURVEY_ID, SURVEY_QUESTIONS, cleanAnswers } from "@/lib/survey/surveyConfig";

const col = async () => (await connectDB).db("admins").collection("survey_responses");

/** 이 선생님이 이번 설문에 답했는지 */
export async function hasAnsweredService(teacher_id) {
  const doc = await (await col()).findOne(
    { surveyId: SURVEY_ID, teacher_id: ObjectId.createFromHexString(String(teacher_id)) },
    { projection: { _id: 1 } }
  );
  return Boolean(doc);
}

/** 응답 저장 */
export async function submitSurveyService(teacher_id, raw) {
  const { error, answers } = cleanAnswers(raw);
  if (error) return { ok: false, message: error };
  const now = new Date();
  await (await col()).updateOne(
    { surveyId: SURVEY_ID, teacher_id: ObjectId.createFromHexString(String(teacher_id)) },
    { $set: { answers, updatedAt: now }, $setOnInsert: { createdAt: now } },
    { upsert: true }
  );
  return { ok: true };
}

/** 관리자: 문항별로 모은 결과 (누가 답했는지는 보여 주지 않음) */
export async function getSurveyResultsService() {
  const docs = await (await col())
    .find({ surveyId: SURVEY_ID }, { projection: { _id: 0, answers: 1, updatedAt: 1 } })
    .sort({ updatedAt: -1 })
    .limit(2000)
    .toArray();
  const questions = SURVEY_QUESTIONS.map((q) => {
    const values = docs.map((d) => d.answers?.[q.id]).filter((v) => v !== undefined);
    if (q.type === "scale") {
      const counts = [1, 2, 3, 4, 5].map((n) => values.filter((v) => v === n).length);
      const avg = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
      return { ...q, answered: values.length, counts, avg };
    }
    if (q.type === "multi") {
      const counts = q.options.map((o) => ({ option: o, count: values.filter((v) => v.includes(o)).length })).sort((a, b) => b.count - a.count);
      return { ...q, answered: values.length, counts };
    }
    const texts = docs
      .filter((d) => d.answers?.[q.id])
      .map((d) => ({ text: d.answers[q.id], at: d.updatedAt?.toISOString?.() ?? null }));
    return { ...q, answered: texts.length, texts };
  });
  return { surveyId: SURVEY_ID, total: docs.length, questions };
}
