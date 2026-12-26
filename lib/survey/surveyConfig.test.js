import { describe, it, expect } from "vitest";
import { cleanAnswers } from "./surveyConfig";

describe("선생님 설문 답 정리", () => {
  it("아무것도 안 쓰면 안내", () => {
    expect(cleanAnswers({ wanted: "   " }).error).toBeTruthy();
  });
  it("앞뒤 공백 정리, 모르는 문항은 버림", () => {
    const { answers, error } = cleanAnswers({ wanted: "  경매  ", x: "해킹" });
    expect(error).toBeUndefined();
    expect(answers).toEqual({ wanted: "경매" });
  });
  it("글자 수 제한", () => {
    expect(cleanAnswers({ comment: "가".repeat(2000) }).answers.comment.length).toBe(1000);
  });
});
