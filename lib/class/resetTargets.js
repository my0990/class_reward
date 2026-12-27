// 학급 초기화: 고를 수 있는 항목 (서버·화면 공용)
// danger: 학생 계정처럼 되돌리기 어려운 큰 항목 (화면에서 빨갛게)
export const RESET_TARGETS = [
  { id: "money", group: "학생", label: "학생 화폐", desc: "모든 학생의 잔액을 0으로" },
  { id: "exp", group: "학생", label: "경험치·레벨", desc: "모든 학생의 경험치를 0으로 (레벨 1)" },
  { id: "titles", group: "학생", label: "칭호", desc: "받은 칭호를 모두 지우고 처음 칭호로" },
  { id: "studentItems", group: "학생", label: "학생이 가진 아이템", desc: "학생들이 산 아이템을 모두 지움" },
  { id: "students", group: "학생", label: "학생 계정 전체 삭제", desc: "학생 계정과 그 학생들의 기록·신청을 모두 지움 (아이디 앞부분은 그대로)", danger: true },
  { id: "history", group: "학급", label: "거래 기록", desc: "화폐·아이템 기록을 모두 지움" },
  { id: "quests", group: "학급", label: "퀘스트", desc: "만든 퀘스트를 모두 지움" },
  { id: "thermometer", group: "학급", label: "학급 온도계", desc: "온도와 기부 기록을 0으로 (목표·보상 설정은 그대로)" },
  { id: "market", group: "학급", label: "상점 아이템", desc: "상점에 올린 아이템을 모두 지움" },
  { id: "requests", group: "학급", label: "승인 센터 신청", desc: "대기 중·처리한 신청을 모두 지움" },
  { id: "seat", group: "학급", label: "자리 배치", desc: "저장한 자리와 자리 기록을 지움" },
];
export const RESET_IDS = RESET_TARGETS.map((t) => t.id);
