// 선생님 설문 (서버·화면 공용). 새 설문을 하려면 SURVEY_ID를 바꾸면 모두에게 다시 뜬다
export const SURVEY_ID = "2026-winter";
export const SURVEY_TITLE = "뀰을 더 좋게 만들 1분 설문";
export const TEXT_MAX = 1000;

/**
 * type: scale(1~5) | multi(여러 개 고르기) | text(자유롭게)
 * required: 꼭 답해야 하는 문항
 */
export const SURVEY_QUESTIONS = [
  {
    id: "wanted",
    type: "text",
    required: false,
    label: "뀰에 있으면 좋겠는 기능이 있나요?",
    placeholder: "예: 학기말에 남은 화폐를 한 번에 정리하는 기능",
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
  if (Object.keys(answers).length === 0) return { error: "한 문항 이상 써 주세요." };
  return { answers };
}
