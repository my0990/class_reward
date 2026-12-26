// 선생님 설문 (서버·화면 공용). 새 설문을 하려면 SURVEY_ID를 바꾸면 모두에게 다시 뜬다
export const SURVEY_ID = "2026-winter";
export const SURVEY_TITLE = "뀰을 더 좋게 만들 2분 설문";
export const TEXT_MAX = 1000;

/**
 * type: scale(1~5) | multi(여러 개 고르기) | text(자유롭게)
 * required: 꼭 답해야 하는 문항
 */
export const SURVEY_QUESTIONS = [
  {
    id: "satisfaction",
    type: "scale",
    required: true,
    label: "뀰에 전반적으로 얼마나 만족하세요?",
    low: "아쉬워요",
    high: "아주 좋아요",
  },
  {
    id: "recommend",
    type: "scale",
    required: true,
    label: "다른 선생님께 뀰을 추천하고 싶으세요?",
    low: "아니요",
    high: "꼭 추천해요",
  },
  {
    id: "features",
    type: "multi",
    required: true,
    label: "자주 쓰는 기능을 모두 골라 주세요.",
    options: ["화폐 지급·회수", "퀘스트", "상점·아이템", "키오스크", "승인 센터", "학급 온도계", "기록 보기", "자리 바꾸기", "번호 뽑기", "타이머"],
  },
  {
    id: "devices",
    type: "multi",
    required: false,
    label: "수업에서 뀰을 주로 어떤 기기로 쓰세요?",
    options: ["선생님 컴퓨터", "전자칠판·TV", "교실 태블릿(키오스크)", "학생 개인 기기", "휴대폰"],
  },
  {
    id: "wanted",
    type: "multi",
    required: false,
    label: "있으면 좋겠는 기능을 골라 주세요.",
    options: [
      "화폐로 하는 미니게임",
      "학기말 잔액 한 번에 정리",
      "학급 추억 앨범",
      "경매",
      "엑셀로 내려받기",
      "학생 이름 한 번에 붙여넣기",
      "학부모에게 알림",
    ],
  },
  {
    id: "inconvenient",
    type: "text",
    required: false,
    label: "쓰면서 불편했거나 헷갈렸던 점이 있나요?",
    placeholder: "예: 퀘스트 만들 때 ○○가 어려웠어요",
  },
  {
    id: "comment",
    type: "text",
    required: false,
    label: "뀰에게 하고 싶은 말을 자유롭게 써 주세요.",
    placeholder: "바라는 점, 좋았던 점 무엇이든 좋아요",
  },
];

/** 답 확인·정리: 문제가 있으면 { error }, 괜찮으면 { answers } (모르는 문항·보기는 버림) */
export function cleanAnswers(raw) {
  const answers = {};
  for (const q of SURVEY_QUESTIONS) {
    const v = raw?.[q.id];
    if (q.type === "scale") {
      const n = Number(v);
      if (Number.isInteger(n) && n >= 1 && n <= 5) answers[q.id] = n;
    } else if (q.type === "multi") {
      const list = Array.isArray(v) ? [...new Set(v.filter((x) => q.options.includes(x)))] : [];
      if (list.length) answers[q.id] = list;
    } else {
      const t = String(v ?? "").trim().slice(0, TEXT_MAX);
      if (t) answers[q.id] = t;
    }
    if (q.required && answers[q.id] === undefined) return { error: `"${q.label}"에 답해 주세요.` };
  }
  return { answers };
}
