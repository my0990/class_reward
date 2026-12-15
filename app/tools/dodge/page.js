// 미니게임 데모: 귤 피하기 (닷지). 아직 링크·사이트맵에 넣지 않은 시험판
import DodgeGame from "@/components/tools/dodge/DodgeGame";

export const metadata = {
  title: "귤 피하기",
  description: "날아오는 공을 피해 오래 버티는 미니게임 (데모)",
  robots: { index: false, follow: false },
};

export default function DodgePage() {
  return <DodgeGame />;
}
