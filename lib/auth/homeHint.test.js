import { describe, it, expect } from "vitest";
import { homePathFor, isSafeHomePath } from "./homeHint";

describe("첫 화면 '집 주소' 쿠키", () => {
  it("역할별 첫 화면", () => {
    expect(homePathFor({ role: "teacher" })).toBe("/teacher/classes");
    expect(homePathFor({ role: "student", classId: "abc123" })).toBe("/student/dashboard/abc123");
    expect(homePathFor({ role: "student" })).toBe(null);
    expect(homePathFor({ role: "admin" })).toBe("/admin");
    expect(homePathFor(null)).toBe(null);
  });
  it("사이트 안의 정해진 화면만 허용 (다른 사이트로 보내는 값은 거부)", () => {
    expect(isSafeHomePath("/teacher/classes")).toBe(true);
    expect(isSafeHomePath("/student/dashboard/65f0a1")).toBe(true);
    expect(isSafeHomePath("//evil.com")).toBe(false);
    expect(isSafeHomePath("https://evil.com")).toBe(false);
    expect(isSafeHomePath("/teacher/../x")).toBe(false);
    expect(isSafeHomePath("/auth/login")).toBe(false);
  });
});
