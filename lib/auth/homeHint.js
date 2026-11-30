// 첫 화면(/)을 정적 페이지로 두면서도 로그인한 사람은 자기 화면으로 보내기 위한 '집 주소' 표시 쿠키
// - proxy.js가 로그인한 사람이 보호된 화면에 올 때마다 적어 두고, 로그인이 없으면 지운다
// - 첫 화면은 이 쿠키만 보고 바로 이동한다 (서버를 부르지 않음 → Vercel 함수 호출 아끼기)
// - 쿠키는 '어디로 갈지'만 담는다. 실제 권한은 이동한 화면에서 proxy·페이지가 다시 확인한다
import { kioskHomePath } from "./kioskSession";

export const HOME_HINT_COOKIE = "kkyul_home";
export const HOME_HINT_MAX_AGE = 30 * 24 * 60 * 60; // 30일

/** 로그인한 사람의 첫 화면 (없으면 null) */
export function homePathFor(user) {
  switch (user?.role) {
    case "teacher":
      return "/teacher/classes";
    case "student":
      return user.classId ? `/student/dashboard/${user.classId}` : null;
    case "admin":
      return "/admin";
    case "kiosk":
      return kioskHomePath(user);
    default:
      return null;
  }
}

/** 쿠키 값이 우리 사이트 안의 정해진 화면인지 (다른 사이트로 보내는 데 쓰이지 않게) */
export const isSafeHomePath = (p) => typeof p === "string" && p.length <= 120 && /^\/(teacher|student|admin)(\/[A-Za-z0-9_-]+)*$/.test(p);
