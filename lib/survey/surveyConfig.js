// 선생님 설문 (서버·화면 공용). 새 설문을 하려면 SURVEY_ID를 바꾸면 모두에게 다시 뜬다
export const SURVEY_ID = "2026-winter-joabar";
export const SURVEY_TITLE = "뀰 좋아바 회의";
export const SURVEY_SUBTITLE = "좋았던 점 · 아쉬웠던 점 · 바라는 점을 들려주세요";
export const TEXT_MAX = 1000;

/**
 * type: scale(1~5) | multi(여러 개 고르기) | text(자유롭게)
 * required: 꼭 답해야 하는 문항
 */
// 좋아바 회의: 좋았던 점 · 아쉬웠던 점 · 바라는 점
// badge: 카드 앞 큰 글자, color: 카드 색 (화면에서 씀)
export const SURVEY_QUESTIONS = [
  {
    id: "good",
    type: "text",
    required: false,
    badge: "좋",
    color: "green",
    label: "좋았던 점",
    hint: "뀰을 쓰면서 좋았던 점, 학생들이 좋아한 기능",
    placeholder: "예: 칭찬할 때 바로 화폐를 줄 수 있어서 좋았어요",
  },
  {
    id: "bad",
    type: "text",
    required: false,
    badge: "아",
    color: "amber",
    label: "아쉬웠던 점",
    hint: "불편했거나 헷갈렸던 점",
    placeholder: "예: 퀘스트 만들 때 ○○가 어려웠어요",
  },
  {
    id: "wish",
    type: "text",
    required: false,
    badge: "바",
    color: "sky",
    label: "바라는 점",
    hint: "있으면 좋겠는 기능이나 바뀌었으면 하는 점",
    placeholder: "예: 학기말에 남은 화폐를 한 번에 정리하고 싶어요",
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
  if (Object.keys(answers).length === 0) return { error: "한 칸 이상 써 주세요." };
  return { answers };
}
