"use client";
// 스도쿠 푸는 화면: 칸 누르고 숫자 누르기(키보드도 됨), 메모, 지우기, 되돌리기, 힌트, 틀린 숫자 표시
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getPuzzle, peersOf, boxEdges, isSolved, formatTime } from "@/util/sudoku/sudoku";

const CELL_TEXT = { 4: "text-4xl sm:text-5xl", 6: "text-3xl sm:text-4xl", 9: "text-xl sm:text-3xl" };
const NOTE_TEXT = { 4: "text-xs sm:text-sm", 6: "text-[10px] sm:text-xs", 9: "text-[8px] sm:text-[11px]" };
const HISTORY_MAX = 200;

export default function SudokuPlay({ level, idx, saved, solvedBefore, showErrors, onToggleErrors, onSave, onSolved, onNext, hasNext, onExit }) {
  const { n } = level;
  const puzzle = useMemo(() => getPuzzle(level.key, idx), [level.key, idx]);
  const [values, setValues] = useState(() => (saved?.values?.length === n * n ? saved.values : puzzle.givens));
  const [notes, setNotes] = useState(() => (saved?.notes?.length === n * n ? saved.notes : Array(n * n).fill(0))); // 칸마다 비트(1<<숫자)
  const [hints, setHints] = useState(saved?.hints ?? 0);
  const [selected, setSelected] = useState(null);
  const [memo, setMemo] = useState(false);
  const [done, setDone] = useState(null); // { time, hints }
  const history = useRef([]);
  const elapsed = useRef(saved?.elapsed ?? 0);
  const [, tick] = useState(0);

  const given = (i) => puzzle.givens[i] !== 0;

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

  // 저장: 숫자·메모가 바뀔 때 + 10초마다(시간) + 나갈 때
  const latest = useRef({});
  latest.current = { values, notes, hints, done };
  const save = useCallback(() => {
    const s = latest.current;
    if (s.done) return;
    onSave({ idx, values: s.values, notes: s.notes, hints: s.hints, elapsed: elapsed.current });
  }, [idx, onSave]);
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    saveRef.current();
  }, [values, notes, hints]);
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

  const pushHistory = () => {
    history.current.push({ values, notes });
    if (history.current.length > HISTORY_MAX) history.current.shift();
  };

  const finishIfSolved = (nextValues, nextHints) => {
    if (!isSolved(nextValues, puzzle.solution)) return;
    const result = { time: elapsed.current, hints: nextHints };
    latest.current.done = result;
    setDone(result);
    setSelected(null);
    onSolved(result);
  };

  const input = (v) => {
    if (done || selected === null || given(selected)) return;
    const i = selected;
    if (memo) {
      if (values[i]) return;
      pushHistory();
      setNotes((prev) => prev.map((m, k) => (k === i ? m ^ (1 << v) : m)));
      return;
    }
    pushHistory();
    const nextValue = values[i] === v ? 0 : v;
    const nextValues = values.map((x, k) => (k === i ? nextValue : x));
    const peers = peersOf(i, level);
    setValues(nextValues);
    // 이 칸의 메모는 지우고, 같은 줄·칸·상자 메모에서 이 숫자를 뺀다
    setNotes((prev) => prev.map((m, k) => (k === i ? 0 : nextValue && peers.has(k) ? m & ~(1 << nextValue) : m)));
    if (nextValue) finishIfSolved(nextValues, hints);
  };

  const erase = () => {
    if (done || selected === null || given(selected)) return;
    if (!values[selected] && !notes[selected]) return;
    pushHistory();
    setValues((prev) => prev.map((x, k) => (k === selected ? 0 : x)));
    setNotes((prev) => prev.map((m, k) => (k === selected ? 0 : m)));
  };

  const undo = () => {
    if (done) return;
    const last = history.current.pop();
    if (!last) return;
    setValues(last.values);
    setNotes(last.notes);
  };

  const hint = () => {
    if (done) return;
    // 고른 칸이 비었거나 틀렸으면 그 칸, 아니면 비었거나 틀린 첫 칸
    const wrongOrEmpty = (k) => !given(k) && values[k] !== puzzle.solution[k];
    const i = selected !== null && wrongOrEmpty(selected) ? selected : values.findIndex((_, k) => wrongOrEmpty(k));
    if (i < 0) return;
    pushHistory();
    const v = puzzle.solution[i];
    const nextValues = values.map((x, k) => (k === i ? v : x));
    const peers = peersOf(i, level);
    const nextHints = hints + 1;
    setValues(nextValues);
    setNotes((prev) => prev.map((m, k) => (k === i ? 0 : peers.has(k) ? m & ~(1 << v) : m)));
    setHints(nextHints);
    setSelected(i);
    finishIfSolved(nextValues, nextHints);
  };

  // 키보드: 숫자, 지우기(Backspace·Delete·0), 화살표, M(메모), Ctrl+Z
  const handlers = useRef({});
  handlers.current = { input, erase, undo };
  useEffect(() => {
    const onKey = (e) => {
      if (e.target instanceof HTMLInputElement) return;
      const h = handlers.current;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        h.undo();
        return;
      }
      const d = Number(e.key);
      if (d >= 1 && d <= n) return h.input(d);
      if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") return h.erase();
      if (e.key.toLowerCase() === "m") return setMemo((m) => !m);
      const move = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (move) {
        e.preventDefault();
        setSelected((s) => {
          if (s === null) return 0;
          const next = s + move;
          if (move === -1 && s % n === 0) return s;
          if (move === 1 && s % n === n - 1) return s;
          return next >= 0 && next < n * n ? next : s;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [n]);

  const peers = selected !== null ? peersOf(selected, level) : null;
  const selValue = selected !== null ? values[selected] : 0;
  const placed = (v) => values.filter((x) => x === v).length;
  const [nr, nc] = level.box; // 메모 숫자 배치 = 상자 모양

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-3 pb-6">
      <header className="flex items-center justify-between py-3">
        <button type="button" className="btn btn-ghost rounded-full px-3 text-base text-slate-600" onClick={onExit}>
          ← 목록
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
        <label className="flex cursor-pointer items-center gap-1 text-xs text-slate-500">
          <input type="checkbox" className="toggle toggle-xs toggle-warning" checked={showErrors} onChange={onToggleErrors} />
          틀린 숫자
        </label>
      </header>

      <div className="relative mx-auto w-full max-w-[min(100%,560px)]">
        <div className="grid aspect-square select-none border-[3px] border-slate-700 bg-white" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} role="grid" aria-label="스도쿠 판">
          {values.map((v, i) => {
            const r = Math.floor(i / n), c = i % n;
            const edge = boxEdges(i, level);
            const isGiven = given(i);
            const wrong = showErrors && v && !isGiven && v !== puzzle.solution[i];
            const bg =
              i === selected ? "bg-orange-200" : wrong ? "bg-red-50" : selValue && v === selValue ? "bg-orange-100" : peers?.has(i) ? "bg-orange-50" : "";
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                onClick={() => !done && setSelected(i)}
                aria-label={`${r + 1}행 ${c + 1}열 ${v || "빈칸"}`}
                className={`relative flex items-center justify-center border-slate-300 ${c < n - 1 ? "border-r" : ""} ${r < n - 1 ? "border-b" : ""} ${edge.right ? "!border-r-[3px] !border-r-slate-700" : ""} ${edge.bottom ? "!border-b-[3px] !border-b-slate-700" : ""} ${bg} ${CELL_TEXT[n]} ${
                  isGiven ? "font-bold text-slate-800" : wrong ? "font-semibold text-red-500" : "font-semibold text-orange-600"
                }`}
              >
                {v ? (
                  v
                ) : notes[i] ? (
                  <span className="absolute inset-0.5 grid text-slate-500" style={{ gridTemplateColumns: `repeat(${nc}, 1fr)`, gridTemplateRows: `repeat(${nr}, 1fr)` }}>
                    {Array.from({ length: n }, (_, k) => (
                      <span key={k} className={`flex items-center justify-center leading-none ${NOTE_TEXT[n]}`}>
                        {notes[i] & (1 << (k + 1)) ? k + 1 : ""}
                      </span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {done && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 backdrop-blur-[1px]">
            <div className="rounded-3xl bg-white px-8 py-6 text-center shadow-xl">
              <div className="text-3xl font-extrabold text-orange-500">완성!</div>
              <div className="mt-2 text-slate-600">
                {formatTime(done.time)}
                {done.hints > 0 && <span className="ml-2 text-sm text-slate-400">힌트 {done.hints}번</span>}
              </div>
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

      <div className="mx-auto mt-4 grid w-full max-w-[560px] grid-cols-4 gap-2">
        <ToolButton onClick={undo} label="되돌리기" icon="↶" />
        <ToolButton onClick={erase} label="지우기" icon="⌫" />
        <ToolButton onClick={() => setMemo((m) => !m)} label={memo ? "메모 켬" : "메모"} icon="✎" active={memo} />
        <ToolButton onClick={hint} label="힌트" icon="?" />
      </div>

      <div className="mx-auto mt-3 grid w-full max-w-[560px] gap-1.5" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n }, (_, k) => k + 1).map((d) => {
          const full = placed(d) >= n;
          return (
            <button
              key={d}
              type="button"
              onClick={() => input(d)}
              className={`aspect-square max-h-20 rounded-2xl text-2xl font-bold shadow-sm transition sm:text-3xl ${
                memo ? "bg-white text-slate-500 ring-2 ring-orange-300" : "bg-white text-orange-600 hover:bg-orange-100"
              } ${full ? "opacity-30" : ""}`}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToolButton({ onClick, label, icon, active }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center rounded-2xl py-2 text-sm transition ${active ? "bg-orange-400 text-white" : "bg-white text-slate-600 hover:bg-orange-100"}`}
    >
      <span className="text-xl leading-none">{icon}</span>
      <span className="mt-1">{label}</span>
    </button>
  );
}
