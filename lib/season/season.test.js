import { describe, it, expect } from "vitest";
import { seasonOf } from "./season";

describe("seasonOf (한국 시간 기준)", () => {
  it("12월 24·25일은 크리스마스", () => {
    expect(seasonOf(new Date("2026-12-24T00:00:00+09:00"))).toBe("christmas");
    expect(seasonOf(new Date("2026-12-25T23:59:00+09:00"))).toBe("christmas");
  });
  it("그 밖의 날은 없음", () => {
    expect(seasonOf(new Date("2026-12-23T23:59:00+09:00"))).toBe(null);
    expect(seasonOf(new Date("2026-12-26T00:00:00+09:00"))).toBe(null);
  });
  it("UTC로는 23일이어도 한국이 24일이면 크리스마스", () => {
    expect(seasonOf(new Date("2026-12-23T16:00:00Z"))).toBe("christmas");
  });
});
