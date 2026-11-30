// 초등 스도쿠 공용 계산 (화면 없이 테스트할 수 있게 분리)
// 판은 길이 n*n 배열, 빈칸은 0. 문제는 util/sudoku/puzzles.json (scripts/sudoku/gen_puzzles.py로 만듦)
import PUZZLES from "./puzzles.json";

// 6단계, 단계마다 10문제 (뒤로 갈수록 어려움). 6단계는 어른도 고민할 만큼
export const LEVELS = [
  { key: "1", n: 4, name: "입문", box: [2, 2] },
  { key: "2", n: 6, name: "초급", box: [2, 3] },
  { key: "3", n: 6, name: "중급", box: [2, 3] },
  { key: "4", n: 9, name: "고급", box: [3, 3] },
  { key: "5", n: 9, name: "심화", box: [3, 3] },
  { key: "6", n: 9, name: "최고", box: [3, 3] },
];
export const levelOf = (key) => LEVELS.find((l) => l.key === key) ?? LEVELS[0];
export const PUZZLE_COUNT = 10;

/** idx(0부터) 번째 문제 → { givens:[..], solution:[..] } */
export function getPuzzle(levelKey, idx) {
  const item = PUZZLES[levelKey]?.[idx];
  if (!item) return null;
  return { givens: [...item.p].map(Number), solution: [...item.s].map(Number) };
}

/** 같은 줄·같은 칸·같은 상자에 있는 칸 번호들 (자기 자신 제외) */
export function peersOf(i, level) {
  const { n, box: [br, bc] } = level;
  const r = Math.floor(i / n), c = i % n;
  const r0 = r - (r % br), c0 = c - (c % bc);
  const set = new Set();
  for (let k = 0; k < n; k++) {
    set.add(r * n + k);
    set.add(k * n + c);
  }
  for (let a = 0; a < br; a++) for (let b = 0; b < bc; b++) set.add((r0 + a) * n + c0 + b);
  set.delete(i);
  return set;
}

/** 칸이 상자 경계 오른쪽/아래인지 (굵은 선 그리기용) */
export function boxEdges(i, level) {
  const { n, box: [br, bc] } = level;
  const r = Math.floor(i / n), c = i % n;
  return { right: c < n - 1 && (c + 1) % bc === 0, bottom: r < n - 1 && (r + 1) % br === 0 };
}

export const isSolved = (values, solution) => values.length === solution.length && values.every((v, i) => v === solution[i]);

/** 같은 줄·칸·상자에 같은 숫자가 있으면 충돌 */
export function hasConflict(values, i, level) {
  const v = values[i];
  if (!v) return false;
  for (const p of peersOf(i, level)) if (values[p] === v) return true;
  return false;
}

export const formatTime = (sec = 0) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
};

// ── 진행 상황: 이 브라우저(localStorage)에만 저장 ──
const STORE_KEY = "kkyul:sudoku:v2"; // v2: 6단계 × 10문제
const empty = () => ({ levels: {} });

export function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (raw && typeof raw === "object" && raw.levels) return { ...empty(), ...raw };
  } catch {
    /* 저장이 막혔거나 깨진 값이면 새로 시작 */
  }
  return empty();
}

export function saveProgress(progress) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(progress));
  } catch {
    /* 저장이 막힌 브라우저: 이번 방문 동안만 유지 */
  }
}

/** 레벨 진행: { solved: {idx: {time}}, current: {idx, marks, elapsed} } (marks: 칸마다 쓴 숫자들 비트) */
export const levelProgress = (progress, key) => progress.levels[key] ?? { solved: {}, current: null };

/** 이어할 문제: 풀던 문제가 있으면 그것, 없으면 아직 안 푼 첫 문제 */
export function nextIndex(lp) {
  if (lp.current && !lp.solved[lp.current.idx]) return lp.current.idx;
  for (let i = 0; i < PUZZLE_COUNT; i++) if (!lp.solved[i]) return i;
  return 0;
}
