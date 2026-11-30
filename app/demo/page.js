// 체험하기: 로그인 없이 선생님 대시보드의 '화폐 주고받기'만 써 보기
// 서버·DB를 쓰지 않는다 (가짜 학생은 브라우저 안에서만, 새로고침하면 처음으로)
import DemoDashboard from "@/components/demo/DemoDashboard";

const description = "가입 없이 뀰 학급 화폐를 체험해 보세요. 학생 카드를 골라 화폐를 주고받을 수 있어요.";

export const metadata = {
  title: "체험하기",
  description,
  alternates: { canonical: "/demo" },
  openGraph: { title: "체험하기 | 뀰", description, url: "/demo" },
};

export default function DemoPage() {
  return <DemoDashboard />;
}
