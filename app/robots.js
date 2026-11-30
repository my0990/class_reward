// 검색 엔진 안내: 첫 화면·가입 없이 쓰는 도구·개인정보처리방침만 보여 주고, 로그인 뒤 화면과 API는 빼기
// /tools/sudoku(학생용 스도쿠)도 뺀다: 사이트가 '게임' 분류로 학교 유해 사이트 차단에 걸리지 않게
import { SITE } from "@/config/siteInfo";

export default function robots() {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/teacher/", "/student/", "/admin/", "/api/", "/tools/sudoku"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
