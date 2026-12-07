'use server'
import { logError } from "@/lib/errorLog/errorLog";
import { connectDB } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { verifyTeacherPassword } from "@/lib/auth/teacherPassword";
import { authorizeTeacherClass, getTeacherId } from "@/lib/auth/actionAuth";
import { createStudentAccountService, deleteStudentAccountService, resetPwdService, checkUniqueNicknameService, isUniqueNicknameAvailableService } from "@/server-action/service/account/account.service";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
// updatedStudentArr, uniqueNickname은 더 이상 쓰지 않는다 (서버가 DB에서 읽고 계산한다).
export async function createStudentAccount({ accountArr, classId }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };

    const response = await createStudentAccountService({
      teacher_id: auth.teacher_id,
      classId,
      accountArr,
    });

    const { created, skipped } = response;
    if (created.length === 0) {
      return { result: false, message: `이미 있는 계정이에요. (${skipped.join(", ")}번)`, data: response };
    }

    return {
      result: true,
      message:
        `계정 ${created.length}개를 만들었어요.` +
        (skipped.length ? ` (이미 있어서 건너뛴 번호: ${skipped.join(", ")})` : ""),
      data: response,
    };
  } catch (error) {
    logError("createStudentAccountsAction error:", error);

    return {
      result: false,
      message: error.message || "계정 생성 실패",
    };
  }
}

export async function deleteStudentAccount({ student, classNumber, classId, password }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };
    const teacher_id = auth.teacher_id;

    // 되돌릴 수 없는 작업이라 선생님 비밀번호를 한 번 더 확인 (5번 틀리면 10분 잠금 — 학급 삭제와 같은 방식)
    const userDb = (await connectDB).db("user");
    const pw = await verifyTeacherPassword(userDb, ObjectId.createFromHexString(String(teacher_id)), password);
    if (!pw.ok) return { result: false, wrongPassword: true, message: pw.message === "비밀번호가 일치하지 않습니다." ? "비밀번호가 맞지 않아요." : pw.message };


    const response = await deleteStudentAccountService({
      teacher_id: teacher_id,
      classId,
      student,
    });

    //   revalidatePath(`/dashboard/teacher/${classId}`);

    return {
      result: true,
      message: "계정을 삭제했어요.",
      data: response,
    };
  } catch (error) {
    logError("deleteStudentAccount error:", error);

    return {
      result: false,
      message: error.message || "계정을 삭제하지 못했어요.",
    };
  }
}

export async function resetPwd({ student, classId }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };
    const teacher_id = auth.teacher_id;


    const response = await resetPwdService({
      teacher_id: teacher_id,
      classId,
      student,
    });

    //   revalidatePath(`/dashboard/teacher/${classId}`);

    return {
      result: true,
      message: "비밀번호를 초기화했어요.",
      data: response,
    };
  } catch (error) {
    logError("resetPwd error:", error);

    return {
      result: false,
      message: error.message || "비밀번호를 초기화하지 못했어요.",
    };
  }
}


export async function checkUniqueNickname({ uniqueNickname, classId }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };
    const teacher_id = auth.teacher_id;

    const response = await checkUniqueNicknameService({
      teacher_id,
      classId,
      uniqueNickname,
    });

    return response;
  } catch (error) {
    logError("checkUniqueNickname error:", error);

    return {
      result: false,
      message: error.message || "아이디 앞부분을 정하지 못했어요.",
    };
  }
}

// 아이디 앞부분 중복 확인 (저장하지 않음)
export async function checkUniqueNicknameAvailable({ uniqueNickname, classId }) {
  try {
    const auth = await authorizeTeacherClass(classId);
    if (!auth.ok) return { result: false, message: auth.message };
    return await isUniqueNicknameAvailableService({ uniqueNickname });
  } catch (error) {
    logError("checkUniqueNicknameAvailable error:", error);
    return { result: false, message: error.message || "중복 확인을 하지 못했어요." };
  }
}
