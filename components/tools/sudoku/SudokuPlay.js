"use client";
// 스도쿠 푸는 화면: 칸 누르고 숫자 누르기(키보드도 됨). 한 칸에 숫자를 여러 개 쓸 수 있다
// - 숫자를 누르면 그 칸에 넣고, 같은 숫자를 다시 누르면 뺀다
// - 숫자가 하나면 크게, 여러 개면 작게 보인다
// - 맞았는지는 자동으로 알려 주지 않고, 오른쪽 위 '확인'을 눌렀을 때만 (틀렸으면 안내, 맞으면 완성 + 다음 문제)
import { ArrowUturnLeftIcon, BackspaceIcon, ChevronLeftIcon, TrashIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getPuzzle, isSolved, formatTime, PUZZLE_COUNT } from "@/util/sudoku/sudoku";
import BoardFrame from "./BoardFrame";

const CELL_TEXT = { 4: "text-4xl sm:text-5xl", 6: "text-3xl sm:text-4xl", 9: "text-xl sm:text-3xl" };
// 숫자가 여러 개인 칸: 쓴 숫자만 모아서, 개수가 적을수록 크게
const MANY_TEXT = {
  4: ["text-2xl sm:text-4xl", "text-xl sm:text-3xl"],
  6: ["text-xl sm:text-3xl", "text-lg sm:text-2xl", "text-sm sm:text-xl"],
  9: ["text-base sm:text-2xl", "text-sm sm:text-lg", "text-[11px] sm:text-base"],
};
const manyText = (n, count) => {
  const sizes = MANY_TEXT[n];
  return sizes[Math.min(sizes.length - 1, count <= 2 ? 0 : count <= 4 ? 1 : 2)];
};
const manyCols = (count) => (count <= 2 ? count : count <= 4 ? 2 : 3);

// 위 제목(약 72px) + 간격 + 숫자 버튼(최대 80px) + 아래 여백 ≈ 190px를 뺀 높이까지만
const BOARD_W = "min(100%, 560px, calc(100dvh - 265px))"; // + 단계 진행 줄 + 되돌리기·전체 지우기 줄
const HISTORY_MAX = 200;

const bitCount = (m) => {
  let c = 0;
  for (let x = m; x; x &= x - 1) c++;
  return c;
};
/** 숫자가 딱 하나면 그 숫자, 아니면 0 */
const single = (m) => (m && bitCount(m) === 1 ? Math.log2(m) : 0);

/** 저장된 칸 상태 불러오기 (예전 저장 형식 values/notes도 받아 준다) */
function initialMarks(saved, givens) {
  const n2 = givens.length;
  if (saved?.marks?.length === n2) return saved.marks;
  if (saved?.values?.length === n2) return givens.map((g, i) => (g ? 0 : saved.values[i] ? 1 << saved.values[i] : saved.notes?.[i] ?? 0));
  return Array(n2).fill(0);
}

export default function SudokuPlay({ level, idx, saved, solvedBefore, solvedMap = {}, onSave, onSolved, onNext, hasNext, onExit }) {
  const { n } = level;
  const puzzle = useMemo(() => getPuzzle(level.key, idx), [level.key, idx]);
  const [marks, setMarks] = useState(() => initialMarks(saved, puzzle.givens)); // 칸마다 비트(1<<숫자), 주어진 칸은 0
  const [selected, setSelected] = useState(null);
  const [done, setDone] = useState(null); // { time }
  const [notice, setNotice] = useState(null); // '확인'을 눌렀는데 아직 아닐 때 안내 문구
  const elapsed = useRef(saved?.elapsed ?? 0);
  const [, tick] = useState(0);

  const given = (i) => puzzle.givens[i] !== 0;
  const values = puzzle.givens.map((g, i) => g || single(marks[i]));

  // 시간: 화면을 보고 있을 때만 흐른다
  useEffect(() => {
    if (done) return undefined;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") {
        elapsed.current += 1;
        tick((x) => x + 1);
      }
    }, 1000);
    return () => clearInterval(t);
  }, [done]);

  // 저장: 칸이 바뀔 때 + 10초마다(시간) + 나갈 때
  const latest = useRef({});
  latest.current = { marks, done };
  const save = useCallback(() => {
    const s = latest.current;
    if (s.done) return;
    onSave({ idx, marks: s.marks, elapsed: elapsed.current });
  }, [idx, onSave]);
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    saveRef.current();
  }, [marks]);
  useEffect(() => {
    const t = setInterval(() => saveRef.current(), 10_000);
    const onHide = () => document.visibilityState === "hidden" && saveRef.current();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onHide);
      saveRef.current();
    };
  }, []);

  // '확인': 다 채웠고 맞으면 완성, 아니면 안내만 (어느 칸이 틀렸는지는 알려 주지 않음)
  const check = () => {
    if (done) return;
    if (values.some((v) => v === 0)) return setNotice("아직 다 채우지 않았어요");
    if (!isSolved(values, puzzle.solution)) return setNotice("틀린 곳이 있어요");
    const result = { time: elapsed.current };
    latest.current.done = result;
    setDone(result);
    setSelected(null);
    onSolved(result);
  };

  // 되돌리기: 바꾸기 전 판을 쌓아 둔다 (전체 지우기도 되돌릴 수 있음)
  const history = useRef([]);
  const [canUndo, setCanUndo] = useState(false);
  const [askClear, setAskClear] = useState(false);
  const change = (next) => {
    history.current.push(marks);
    if (history.current.length > HISTORY_MAX) history.current.shift();
    setCanUndo(true);
    setMarks(next);
  };

  const input = (v) => {
    if (done || selected === null || given(selected)) return;
    change(marks.map((m, k) => (k === selected ? m ^ (1 << v) : m)));
  };

  const erase = () => {
    if (done || selected === null || given(selected) || !marks[selected]) return;
    change(marks.map((m, k) => (k === selected ? 0 : m)));
  };

  const undo = () => {
    if (done) return;
    const prev = history.current.pop();
    if (!prev) return;
    setMarks(prev);
    setCanUndo(history.current.length > 0);
  };

  const hasAny = marks.some((m) => m);
  const clearAll = () => {
    setAskClear(false);
    if (done || !hasAny) return;
    change(marks.map(() => 0));
    setSelected(null);
  };

  // 키보드: 숫자, 지우기(Backspace·Delete·0), 화살표, Enter(확인), Ctrl/⌘+Z(되돌리기)
  const handlers = useRef({});
  handlers.current = { input, erase, check, undo };
  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement) return;
      const h = handlers.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        return h.undo();
      }
      const d = Number(e.key);
      if (d >= 1 && d <= n) return h.input(d);
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") return h.erase();
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement)) return h.check();
      const move = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) {
        e.preventDefault();
        setSelected((s) => {
          if (s === null) return 0;
          if (move === -1 && s % n === 0) return s;
          if (move === 1 && s % n === n - 1) return s;
          const next = s + move;
          return next >= 0 && next < n * n ? next : s;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n]);


  return (
    // 스크롤 없이 한 화면에: 판 크기 = 화면 너비와 (화면 높이 - 위 제목·아래 숫자 버튼) 중 작은 쪽
    <div className="mx-auto flex h-dvh max-w-xl flex-col overflow-hidden px-3 pb-4">
      {/* 위쪽 줄도 판과 같은 너비로 (버튼이 판 양 끝에 맞춰짐) */}
      <header className="mx-auto grid grid-cols-3 items-center py-3" style={{ width: BOARD_W }}>
        <button type="button" className="btn justify-self-start rounded-full border-none bg-white px-4 text-base text-slate-600 shadow-sm hover:bg-orange-100" onClick={onExit}>
          <ChevronLeftIcon className="h-5 w-5" aria-hidden />
          목록
        </button>
        <div className="text-center">
          <div className="text-lg font-bold text-slate-800">
            {level.name} {idx + 1}번
          </div>
          <div className="text-sm tabular-nums text-slate-500">
            {formatTime(done ? done.time : elapsed.current)}
            {solvedBefore && !done && <span className="ml-2">최고 {formatTime(solvedBefore.time)}</span>}
          </div>
        </div>
        <button
          type="button"
          onClick={check}
          disabled={Boolean(done)}
          className="btn justify-self-end rounded-full border-none bg-orange-400 px-5 text-base text-white hover:bg-orange-500"
        >
          확인
        </button>
      </header>
      {/* 판과 숫자 버튼은 남는 세로 공간 가운데에 (휴대폰 세로 화면에서 위로 붙지 않게) */}
      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {/* 단계 진행: 이 단계 10문제 중 푼 문제(색칠)와 지금 푸는 문제(테두리) */}
        <div className="mx-auto mb-2 flex items-center gap-2" style={{ width: BOARD_W }} aria-label={`${level.name} ${PUZZLE_COUNT}문제 중 ${Object.keys(solvedMap).length + (done && !solvedMap[idx] ? 1 : 0)}문제 완료`}>
          <div className="flex flex-1 justify-between gap-1">
            {Array.from({ length: PUZZLE_COUNT }, (_, k) => {
              const isDone = Boolean(solvedMap[k]) || (k === idx && done);
              return (
                <span
                  key={k}
                  className={`h-2.5 flex-1 rounded-full ${isDone ? "bg-orange-400" : "bg-orange-100"} ${k === idx ? "ring-2 ring-orange-500 ring-offset-1 ring-offset-orange-50" : ""}`}
                />
              );
            })}
          </div>
          <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-500">
            {idx + 1}/{PUZZLE_COUNT}
          </span>
        </div>

      <div className="relative mx-auto" style={{ width: BOARD_W }}>
        <BoardFrame n={n} box={level.box} role="grid" aria-label="스도쿠 판">
          {values.map((v, i) => {
            const r = Math.floor(i / n), c = i % n;
            const isGiven = given(i);
            const many = !isGiven && bitCount(marks[i]) > 1;
            // 종이처럼: 줄·같은 숫자 칠하기 없음. 지금 고른 칸만 테두리로 (숫자를 어디에 넣을지 보이게)
            const pick = i === selected ? "z-10 outline outline-[3px] -outline-offset-[3px] outline-orange-400" : "";
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                onClick={() => !done && setSelected(i)}
                aria-label={`${r + 1}행 ${c + 1}열 ${v || (many ? "숫자 여러 개" : "빈칸")}`}
                className={`relative flex min-h-0 min-w-0 items-center justify-center overflow-hidden bg-white ${pick} ${CELL_TEXT[n]} ${
                  isGiven ? "font-bold text-slate-800" : "font-semibold text-orange-600"
                }`}
              >
                {v ? (
                  v
                ) : many ? (
                  <span
                    className={`absolute inset-0 grid place-items-center font-semibold leading-none text-orange-600 ${manyText(n, bitCount(marks[i]))}`}
                    style={{ gridTemplateColumns: `repeat(${manyCols(bitCount(marks[i]))}, 1fr)` }}
                  >
                    {Array.from({ length: n }, (_, k) => k + 1)
                      .filter((d) => marks[i] & (1 << d))
                      .map((d) => (
                        <span key={d}>{d}</span>
                      ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </BoardFrame>

        {askClear && !done && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/60" onClick={() => setAskClear(false)}>
            <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-xl" role="alertdialog" aria-label="모두 지울까요?" onClick={(e) => e.stopPropagation()}>
              <div className="text-2xl font-extrabold text-slate-800">모두 지울까요?</div>
              <p className="mt-1 text-sm text-slate-500">지운 뒤에도 되돌리기로 살릴 수 있어요</p>
              <div className="mt-5 flex gap-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={() => setAskClear(false)}>
                  취소
                </button>
                <button type="button" autoFocus className="btn flex-1 border-none bg-orange-400 text-white hover:bg-orange-500" onClick={clearAll}>
                  지우기
                </button>
              </div>
            </div>
          </div>
        )}

        {notice && !done && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/60" onClick={() => setNotice(null)}>
            <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-xl" role="alertdialog" aria-label={notice}>
              <div className="text-2xl font-extrabold text-slate-800">{notice}</div>
              <button type="button" autoFocus className="btn mt-5 w-full border-none bg-orange-400 text-white hover:bg-orange-500" onClick={() => setNotice(null)}>
                확인
              </button>
            </div>
          </div>
        )}

        {done && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
            <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-xl">
              <div className="text-3xl font-extrabold text-orange-500">완성!</div>
              <div className="mt-2 text-slate-600">{formatTime(done.time)}</div>
              <div className="mt-5 flex gap-2">
                <button type="button" className="btn btn-ghost flex-1" onClick={onExit}>
                  목록
                </button>
                {hasNext && (
                  <button type="button" className="btn flex-1 border-none bg-orange-400 text-white hover:bg-orange-500" onClick={onNext}>
                    다음 문제
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mx-auto mt-3 grid gap-1.5" style={{ width: BOARD_W, gridTemplateColumns: `repeat(${n + 1}, 1fr)` }}>
        {Array.from({ length: n }, (_, k) => k + 1).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => input(d)}
            className="aspect-square max-h-20 rounded-2xl bg-white text-2xl font-bold text-orange-600 shadow-sm transition hover:bg-orange-100 sm:text-3xl"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={erase}
          aria-label="지우기"
          className="flex aspect-square max-h-20 flex-col items-center justify-center rounded-2xl bg-white text-slate-600 shadow-sm transition hover:bg-orange-100"
        >
          <BackspaceIcon className="h-7 w-7 sm:h-8 sm:w-8" aria-hidden />
        </button>
      </div>

      {/* 되돌리기 · 전체 지우기 */}
      <div className="mx-auto mt-2 flex justify-center gap-2" style={{ width: BOARD_W }}>
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo || Boolean(done)}
          className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-white text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-orange-100 disabled:opacity-40 sm:text-base"
        >
          <ArrowUturnLeftIcon className="h-5 w-5" aria-hidden /> 되돌리기
        </button>
        <button
          type="button"
          onClick={() => setAskClear(true)}
          disabled={!hasAny || Boolean(done)}
          className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-white text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-orange-100 disabled:opacity-40 sm:text-base"
        >
          <TrashIcon className="h-5 w-5" aria-hidden /> 전체 지우기
        </button>
      </div>
      </div>
    </div>
  );
}
