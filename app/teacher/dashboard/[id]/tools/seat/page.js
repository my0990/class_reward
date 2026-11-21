"use client";
// 도구 > 자리 바꾸기 (선생님): 우리 반 학생, 서버에 저장. 화면은 비회원 도구(/tools/seat)와 같은 SeatTool
// 이 브라우저에 비회원으로 쓰던 자리 바꾸기가 있으면 가져올지 묻는다 (GuestImportDialog)
import { useState } from "react";
import { useParams } from "next/navigation";
import SeatTool from "@/components/tools/seat/SeatTool";
import GuestImportDialog from "@/components/tools/seat/GuestImportDialog";
import { useClassSeatStore } from "@/components/tools/seat/useClassSeatStore";

export default function SeatPage() {
  const { id } = useParams();
  const store = useClassSeatStore(id);
  const [version, setVersion] = useState(0); // 가져온 뒤 화면을 새 배치로 다시 그리기
  return (
    <>
      <SeatTool key={version} store={store} />
      <GuestImportDialog classId={id} store={store} onImported={() => setVersion((v) => v + 1)} />
    </>
  );
}
