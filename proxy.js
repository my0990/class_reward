import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { isKioskUser, isKioskAllowedPath, kioskHomePath } from "@/lib/auth/kioskSession";
import { HOME_HINT_COOKIE, HOME_HINT_MAX_AGE, homePathFor } from "@/lib/auth/homeHint";

export async function proxy(req) {
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET,
  });
  return withHomeHint(req, token, decide(req, token));
}

// 첫 화면(정적)이 로그인한 사람을 자기 화면으로 보낼 수 있게 '집 주소' 쿠키를 적거나 지운다 (lib/auth/homeHint)
function withHomeHint(req, token, res) {
  const home = token && !token.invalidUser ? homePathFor(token.user) : null;
  const current = req.cookies.get(HOME_HINT_COOKIE)?.value;
  if (home && current !== home) {
    res.cookies.set(HOME_HINT_COOKIE, home, {
      path: "/",
      maxAge: HOME_HINT_MAX_AGE,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      httpOnly: false, // 첫 화면 브라우저가 읽어야 한다 (어디로 갈지만 담김, 권한 아님)
    });
  } else if (!home && current) {
    res.cookies.delete(HOME_HINT_COOKIE);
  }
  return res;
}

function decide(req, token) {

  const { pathname } = req.nextUrl;
  const role = token?.user?.role;

  // 키오스크 기기: 자기 반 키오스크 화면만 (선생님·학생·관리자 화면으로 가면 키오스크로 되돌림)
  if (role === "kiosk") {
    const ok = isKioskUser(token.user) && !token.invalidUser; // invalidUser: 연결이 끊긴 기기
    if (ok && isKioskAllowedPath(token.user, pathname)) return NextResponse.next();
    return NextResponse.redirect(new URL(ok ? kioskHomePath(token.user) : "/", req.url));
  }

  // 관리자 페이지: 로그인 화면 말고는 관리자만
  // (최종 확인은 페이지/액션에서 ADMIN_EMAILS까지 다시 본다)
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login") return NextResponse.next();
    // 관리자 모드인 선생님도 통과 (ADMIN_EMAILS 확인은 페이지에서)
    const adminMode = role === "teacher" && typeof token?.user?.adminUntil === "number" && Date.now() < token.user.adminUntil;
    if (role !== "admin" && !adminMode) {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
    return NextResponse.next();
  }

  // 학생: 기본 비밀번호 그대로면 새 비밀번호를 정할 때까지 다른 화면에 못 간다
  if (pathname.startsWith("/student")) {
    if (role === "student" && token?.user?.mustChangePassword && pathname !== "/student/change-password") {
      return NextResponse.redirect(new URL("/student/change-password", req.url));
    }
    return NextResponse.next();
  }

  // teacher 전용 페이지: 교사만 (학생·관리자는 차단)
  if (pathname.startsWith("/teacher")) {
    if (!token) {
      return NextResponse.redirect(new URL("/", req.url));
    }
    if (role !== "teacher") {
      return NextResponse.redirect(new URL(role === "admin" ? "/admin" : "/", req.url));
    }
    // 관리자가 임시 비밀번호를 발급한 계정: 새 비밀번호를 정할 때까지 다른 화면에 못 간다
    if (token.user?.mustChangePassword && pathname !== "/teacher/change-password") {
      return NextResponse.redirect(new URL("/teacher/change-password", req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/teacher/:path*", "/admin/:path*", "/student/:path*"],
};
