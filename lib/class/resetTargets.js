// 학급 초기화: 고를 수 있는 항목 (서버·화면 공용)
export const RESET_TARGETS = [
  { id: "students", label: "학생 계정", desc: "학생 계정과 화폐·거래 기록·신청·앉은 자리를 모두 지움 (같은 번호로 다시 만들 수 있음)" },
  { id: "quests", label: "퀘스트", desc: "만든 퀘스트와 퀘스트 승인 신청을 모두 지움" },
  { id: "thermometer", label: "학급 온도계", desc: "온도와 기부 기록을 0으로 (목표·보상 설정은 그대로)" },
  { id: "profileImages", label: "프로필 이미지", desc: "등록한 프로필 이미지와 학생들이 산 이미지를 지우고 기본 귤 그림으로" },
];
export const RESET_IDS = RESET_TARGETS.map((t) => t.id);
