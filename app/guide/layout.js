// 사용법 페이지 (/guide): 로그인 없이 누구나 (proxy.js 검사 대상 아님)
import Footer from "@/components/ui/common/Footer";
import { GuideHeader } from "@/components/guide/GuideParts";

export default function GuideLayout({ children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-orange-50/40">
      <GuideHeader />
      <div className="flex-1">{children}</div>
      <Footer />
    </div>
  );
}
