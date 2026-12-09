// 비회원 번호 뽑기: 로그인 없이 바로 (학생 수·이름·뽑은 기록은 이 브라우저에만)
import RandomTool from "@/components/tools/random/RandomTool";

const description = "가입 없이 바로 쓰는 번호 뽑기. 이름·번호 직접 입력, 한 번에 여러 명, 나온 번호 다시 안 나오게, 전체 화면까지.";

export const metadata = {
  title: "번호 뽑기",
  description,
  alternates: { canonical: "/tools/random" },
  openGraph: { title: "번호 뽑기 | 뀰", description, url: "/tools/random" },
};

export default function GuestRandomPage() {
  return <RandomTool />;
}
