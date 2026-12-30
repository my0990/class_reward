"use server";
// 알뜰시장 액션 (service: server-action/service/flea/flea.service.js)
// - 학생 액션: 학생 본인 로그인 세션만 (키오스크·교사 대신 하기 없음)
// - 교사 액션: 그 학급 담임만
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { logError } from "@/lib/errorLog/errorLog";
import { authorizeTeacherClass } from "@/lib/auth/actionAuth";
import * as svc from "@/server-action/service/flea/flea.service";

async function studentScope() {
  const user = (await getServerSession(authOptions))?.user;
  if (user?.role !== "student" || !user.userId || !user.classId || !user.teacher_id) return { error: "학생 계정으로 로그인해야 해요." };
  if (user.mustChangePassword) return { error: "먼저 비밀번호를 바꿔 주세요." };
  return { scope: { teacher_id: String(user.teacher_id), classId: String(user.classId), userId: user.userId } };
}

async function run(name, fn) {
  try {
    return { result: true, ...(await fn()) };
  } catch (error) {
    if (error instanceof svc.FleaError) return { result: false, message: error.message };
    logError(`flea ${name} error:`, error);
    return { result: false, message: "처리하지 못했어요. 잠시 뒤 다시 해 주세요." };
  }
}

const asStudent = (name, fn) =>
  run(name, async () => {
    const { scope, error } = await studentScope();
    if (error) throw new svc.FleaError(error);
    return fn(scope);
  });

const asTeacher = (name, classId, fn) =>
  run(name, async () => {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) throw new svc.FleaError(auth.message);
    return fn({ teacher_id: auth.teacher_id, classId });
  });

// ---- 학생
export const createFleaItem = async (input) => asStudent("create", (s) => svc.createFleaItemService({ ...s, input }));
export const updateFleaPrice = async ({ itemId, price }) => asStudent("price", (s) => svc.updateFleaPriceService({ ...s, itemId, price }));
export const updateFleaStock = async ({ itemId, stock }) => asStudent("stock", (s) => svc.updateFleaStockService({ ...s, itemId, stock }));
export const removeFleaItem = async ({ itemId }) => asStudent("remove", (s) => svc.removeFleaItemService({ ...s, itemId }));
export const requestFleaBuy = async ({ itemId }) => asStudent("request", (s) => svc.requestFleaBuyService({ ...s, itemId }));
export const cancelFleaRequest = async ({ requestId }) => asStudent("cancel", (s) => svc.cancelFleaRequestService({ ...s, requestId }));
export const acceptFleaRequest = async ({ requestId }) => asStudent("accept", (s) => svc.acceptFleaRequestService({ ...s, requestId }));
export const rejectFleaRequest = async ({ requestId }) => asStudent("reject", (s) => svc.rejectFleaRequestService({ ...s, requestId }));

// ---- 교사
export const setFleaPhase = async ({ classId, phase }) => asTeacher("phase", classId, (s) => svc.setFleaPhaseService({ ...s, phase }));
export const teacherRemoveFleaItem = async ({ classId, itemId }) =>
  asTeacher("teacherRemove", classId, (s) => svc.teacherRemoveFleaItemService({ ...s, itemId }));
export const clearFleaMarket = async ({ classId }) => asTeacher("clear", classId, (s) => svc.clearFleaMarketService(s));
