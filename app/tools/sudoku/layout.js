// 스도쿠(/tools/sudoku): 로그인 없이, 처음 한 번 입장 코드만 (proxy.js 검사 대상이 아님)
// 검색 엔진에는 올리지 않는다 → 사이트가 '게임 사이트'로 분류돼 학교 유해 사이트 차단에 걸리지 않게
// 외부 주소(CDN·광고·외부 글꼴)는 쓰지 않고 kkyul.kr 안의 파일만 쓴다
import EntryGate from "@/components/tools/sudoku/EntryGate";

export const metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function SudokuLayout({ children }) {
  return (
    // 다크 모드 기기에서도 밝게: 밝은 테마·밝은 색 체계를 이 화면에 한 번 더 못 박는다
    <div data-theme="light" className="min-h-dvh bg-orange-50 text-slate-800" style={{ colorScheme: "only light" }}>
      <EntryGate>{children}</EntryGate>
    </div>
  );
}
