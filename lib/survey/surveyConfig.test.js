import { describe, it, expect } from "vitest";
import { cleanAnswers } from "./surveyConfig";

describe("선생님 설문 답 정리", () => {
  it("꼭 답할 문항이 없으면 안내", () => {
    expect(cleanAnswers({ satisfaction: 5 }).error).toMatch("추천");
  });
  it("모르는 보기·범위 밖 점수는 버림", () => {
    const { answers, error } = cleanAnswers({ satisfaction: 4, recommend: 5, features: ["퀘스트", "해킹"], devices: [], comment: "  좋아요  ", x: 1 });
    expect(error).toBeUndefined();
    expect(answers).toEqual({ satisfaction: 4, recommend: 5, features: ["퀘스트"], comment: "좋아요" });
  });
  it("점수는 1~5 정수만", () => {
    expect(cleanAnswers({ satisfaction: 6, recommend: 5, features: ["퀘스트"] }).error).toBeTruthy();
  });
});
