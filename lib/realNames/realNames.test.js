import { describe, it, expect } from "vitest";
import { parseRealNames, toCsv, fromCsv, cleanName } from "./realNames";

describe("학생 실명 (브라우저에만 저장)", () => {
  it("붙여 넣기: 번호와 이름 여러 형식", () => {
    expect(parseRealNames("1 김민준\n2번 이서연\n3\t박지호\n4. 최하늘\n")).toEqual({ 1: "김민준", 2: "이서연", 3: "박지호", 4: "최하늘" });
  });
  it("붙여 넣기: 이름만 있으면 줄 순서대로 번호", () => {
    expect(parseRealNames("김민준\n이서연\n\n박지호")).toEqual({ 1: "김민준", 2: "이서연", 3: "박지호" });
  });
  it("이름 정리: 공백 하나로, 20자까지", () => {
    expect(cleanName("  김  민준 ")).toBe("김 민준");
    expect(cleanName("가".repeat(30))).toHaveLength(20);
  });
  it("CSV 내보내기 → 가져오기", () => {
    const students = [{ userId: "a", classNumber: 1 }, { userId: "b", classNumber: 2 }, { userId: "c", classNumber: 3 }];
    const csv = toCsv(students, { a: "김민준", c: '박"지호' });
    expect(fromCsv(csv)).toEqual({ 1: "김민준", 3: '박"지호' });
  });
});
