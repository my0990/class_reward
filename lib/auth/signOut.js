"use client";
// 로그아웃: 첫 화면 '집 주소' 쿠키(lib/auth/homeHint)를 먼저 지우고 next-auth 로그아웃
// (안 지우면 첫 화면이 예전 화면으로 한 번 보냈다가 되돌아온다)
import { signOut as nextAuthSignOut } from "next-auth/react";
import { HOME_HINT_COOKIE } from "./homeHint";

export function forgetHome() {
  try {
    document.cookie = `${HOME_HINT_COOKIE}=; path=/; max-age=0; samesite=lax`;
  } catch {
    /* 쿠키를 못 지워도 로그아웃은 된다 */
  }
}

export function signOut(options) {
  forgetHome();
  return nextAuthSignOut(options);
}
