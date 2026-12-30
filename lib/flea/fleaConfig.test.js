import { describe, it, expect } from "vitest";
import { isFleaClass, cleanFleaItem } from "./fleaConfig";

describe("알뜰시장 설정", () => {
  it("학급 id나 아이디 앞부분으로만 켜짐", () => {
    expect(isFleaClass({ classId: "69a6d33cc7cea81ebba7295d" })).toBe(true);
    expect(isFleaClass({ uniqueNickname: "test" })).toBe(true);
    expect(isFleaClass({ classId: "000000000000000000000000", uniqueNickname: "abc" })).toBe(false);
    expect(isFleaClass()).toBe(false);
  });
  it("물건 검사", () => {
    expect(cleanFleaItem({ name: "연필", price: 3, icon: "없는그림" }).value).toMatchObject({ name: "연필", price: 3, icon: "🧸" });
    expect(cleanFleaItem({ name: "연필", price: 10001 }).error).toMatch("가격");
  });
});
