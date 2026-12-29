import { describe, it, expect } from "vitest";
import { isFleaClass, cleanFleaItem } from "./fleaConfig";

describe("알뜰시장 설정", () => {
  it("학급 id로만 켜짐 (아이디 앞부분이 test여도 다른 반은 안 됨)", () => {
    expect(isFleaClass({ classId: "69a6d33cc7cea81ebba7295d" })).toBe(true);
    expect(isFleaClass({ classId: "000000000000000000000000", uniqueNickname: "test" })).toBe(false);
    expect(isFleaClass()).toBe(false);
  });
  it("물건 검사", () => {
    expect(cleanFleaItem({ name: "연필", price: 3, icon: "없는그림" }).value).toMatchObject({ name: "연필", price: 3, icon: "🧸" });
    expect(cleanFleaItem({ name: "연필", price: 10001 }).error).toMatch("가격");
  });
});
