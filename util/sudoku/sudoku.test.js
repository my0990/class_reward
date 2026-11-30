import { describe, it, expect } from "vitest";
import PUZZLES from "./puzzles.json";
import { LEVELS, getPuzzle, peersOf, isSolved, hasConflict, nextIndex, formatTime, PUZZLE_COUNT } from "./sudoku";

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

describe("스도쿠 문제", () => {
  for (const level of LEVELS) {
    it(`${level.key}단계 ${level.name} ${level.n}×${level.n}: ${PUZZLE_COUNT}문제, 답이 규칙에 맞고 주어진 숫자가 답과 같다`, () => {
      expect(PUZZLES[level.key]).toHaveLength(PUZZLE_COUNT);
      for (let idx = 0; idx < PUZZLE_COUNT; idx++) {
        const { givens, solution } = getPuzzle(level.key, idx);
        expect(solution).toHaveLength(level.n * level.n);
        for (let i = 0; i < solution.length; i++) {
          expect(hasConflict(solution, i, level)).toBe(false);
          if (givens[i]) expect(givens[i]).toBe(solution[i]);
        }
        expect([...new Set(solution)].sort()).toEqual(range(level.n));
      }
    });
  }
});

describe("스도쿠 계산", () => {
  const four = LEVELS[0];
  it("이웃 칸: 4×4에서 한 칸의 이웃은 7칸", () => {
    expect(peersOf(0, four).size).toBe(7);
    expect([...peersOf(0, four)].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 8, 12]);
  });
  it("같은 줄에 같은 숫자면 충돌", () => {
    const v = Array(16).fill(0);
    v[0] = 1;
    v[3] = 1;
    expect(hasConflict(v, 0, four)).toBe(true);
    v[3] = 2;
    expect(hasConflict(v, 0, four)).toBe(false);
  });
  it("완성 확인", () => {
    const { solution } = getPuzzle("1", 0);
    expect(isSolved(solution, solution)).toBe(true);
    expect(isSolved([...solution.slice(1), 0], solution)).toBe(false);
  });
  it("이어하기: 풀던 문제 → 없으면 안 푼 첫 문제", () => {
    expect(nextIndex({ solved: {}, current: null })).toBe(0);
    expect(nextIndex({ solved: { 0: {}, 1: {} }, current: null })).toBe(2);
    expect(nextIndex({ solved: { 0: {} }, current: { idx: 7 } })).toBe(7);
  });
  it("시간 표시", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(75)).toBe("1:15");
  });
});
