"use client";
// 스도쿠 첫 화면: 6단계(입문~최고) 고르기 + 이어하기 + 문제 번호 고르기 + 튜토리얼
// 튜토리얼을 한 번 마쳐야 단계를 시작할 수 있다 (마친 것도 이 브라우저에 저장)
import { useEffect, useState } from "react";
import KkyulLogo from "@/components/tools/KkyulLogo";
import { trackGuest } from "@/lib/stats/trackGuest";
import { LEVELS, PUZZLE_COUNT, levelOf, loadProgress, saveProgress, levelProgress, nextIndex } from "@/util/sudoku/sudoku";
import SudokuPlay from "./SudokuPlay";
import SudokuTutorial from "./SudokuTutorial";

export default function SudokuGame() {
  const [progress, setProgress] = useState(null);
  const [play, setPlay] = useState(null); // { key, idx }
  const [picker, setPicker] = useState(null); // 문제 번호를 펼친 단계
  const [tutorial, setTutorial] = useState(false);

  useEffect(() => {
    setProgress(loadProgress());
    trackGuest("guest_sudoku_visit", { oncePerDay: true });
    trackGuest("guest_sudoku_weekly", { oncePerWeek: true });
  }, []);

  const update = (fn) =>
    setProgress((prev) => {
      const next = fn(prev);
      saveProgress(next);
      return next;
    });

  const setLevel = (key, fn) => update((p) => ({ ...p, levels: { ...p.levels, [key]: fn(levelProgress(p, key)) } }));

  if (!progress) return null;
  const ready = Boolean(progress.tutorialDone);

  if (tutorial) {
    return (
      <SudokuTutorial
        onExit={() => setTutorial(false)}
        onDone={() => {
          update((p) => ({ ...p, tutorialDone: true }));
          setTutorial(false);
          if (!ready) setPlay({ key: "1", idx: 0 });
        }}
      />
    );
  }

  if (play) {
    const level = levelOf(play.key);
    const lp = levelProgress(progress, play.key);
    const saved = lp.current?.idx === play.idx && !lp.solved[play.idx] ? lp.current : null;
    return (
      <SudokuPlay
        key={`${play.key}-${play.idx}`}
        level={level}
        idx={play.idx}
        saved={saved}
        solvedBefore={lp.solved[play.idx]}
        onSave={(current) => setLevel(play.key, (l) => ({ ...l, current }))}
        onSolved={(result) => {
          trackGuest("guest_sudoku_clear");
          setLevel(play.key, (l) => {
            const before = l.solved[play.idx];
            const best = before && before.time <= result.time ? before : result;
            return { ...l, current: null, solved: { ...l.solved, [play.idx]: best } };
          });
        }}
        onNext={() => setPlay({ key: play.key, idx: Math.min(play.idx + 1, PUZZLE_COUNT - 1) })}
        hasNext={play.idx < PUZZLE_COUNT - 1}
        onExit={() => setPlay(null)}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-6">
      <header className="flex items-center justify-between py-3">
        <KkyulLogo />
        {ready && (
          <button type="button" className="btn btn-ghost rounded-full text-base text-slate-600" onClick={() => setTutorial(true)}>
            튜토리얼
          </button>
        )}
      </header>
      {/* 제목과 단계 카드는 세로 가운데에 */}
      <div className="flex flex-1 flex-col justify-center pb-16">
      <h1 className="mb-5 text-center text-4xl font-extrabold text-slate-800">스도쿠</h1>

      {!ready && (
        <button
          type="button"
          onClick={() => setTutorial(true)}
          className="mx-auto mb-5 w-full max-w-sm rounded-full bg-orange-400 py-4 text-xl font-extrabold text-white shadow-[0_5px_0_#ea580c] transition hover:bg-orange-500 active:translate-y-[3px] active:shadow-[0_2px_0_#ea580c]"
        >
          튜토리얼 시작
        </button>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        {LEVELS.map((level) => {
          const lp = levelProgress(progress, level.key);
          const solved = Object.keys(lp.solved).length;
          const started = solved > 0 || lp.current;
          return (
            <section key={level.key} className={`flex flex-col rounded-3xl bg-white p-4 shadow sm:p-5 ${ready ? "" : "opacity-50"}`} aria-disabled={!ready}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-xl font-bold text-slate-800 sm:text-2xl">
                  <span className="mr-1 text-sm font-semibold text-slate-400">{level.key}단계</span>
                  {level.name}
                </h2>
                <span className="text-base font-semibold text-orange-500 sm:text-lg">
                  {level.n}×{level.n}
                </span>
              </div>
              <MiniGrid level={level} />
              <div className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-orange-100">
                  <div className="h-full rounded-full bg-orange-400" style={{ width: `${(solved / PUZZLE_COUNT) * 100}%` }} />
                </div>
                <span className="tabular-nums">
                  {solved}/{PUZZLE_COUNT}
                </span>
              </div>
              <button
                type="button"
                className="btn mt-3 border-none bg-orange-400 text-base text-white hover:bg-orange-500 disabled:bg-slate-200 disabled:text-slate-400 sm:text-lg"
                disabled={!ready}
                onClick={() => setPlay({ key: level.key, idx: nextIndex(lp) })}
              >
                {!ready ? "튜토리얼 먼저" : started ? `이어하기 · ${nextIndex(lp) + 1}번` : "시작하기"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm mt-1 text-slate-500"
                disabled={!ready}
                onClick={() => setPicker(level.key)}
              >
                문제 고르기
              </button>
            </section>
          );
        })}
      </div>
      </div>

      {picker && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 px-4" onClick={() => setPicker(null)}>
        <section className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="문제 고르기">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-700">{levelOf(picker).name} 문제</h3>
            <button type="button" className="btn btn-ghost btn-sm btn-circle text-lg text-slate-500" onClick={() => setPicker(null)} aria-label="닫기">
              ✕
            </button>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {Array.from({ length: PUZZLE_COUNT }, (_, idx) => {
              const lp = levelProgress(progress, picker);
              const done = Boolean(lp.solved[idx]);
              const doing = lp.current?.idx === idx && !done;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPlay({ key: picker, idx })}
                  className={`aspect-square rounded-xl text-base font-semibold tabular-nums transition ${
                    done ? "bg-orange-400 text-white" : "bg-orange-50 text-slate-600 hover:bg-orange-100"
                  } ${doing ? "ring-2 ring-orange-400" : ""}`}
                  aria-label={`${idx + 1}번${done ? " (완료)" : doing ? " (푸는 중)" : ""}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </section>
        </div>
      )}

    </div>
  );
}

/** 단계 카드의 작은 판 그림 */
function MiniGrid({ level }) {
  const { n } = level;
  const [br, bc] = level.box;
  return (
    <div className="mx-auto mt-3 hidden w-20 border-2 border-slate-600 sm:grid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} aria-hidden>
      {Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n), c = i % n;
        const right = c < n - 1 && (c + 1) % bc === 0;
        const bottom = r < n - 1 && (r + 1) % br === 0;
        return (
          <div
            key={i}
            className={`aspect-square border-slate-200 ${c < n - 1 ? "border-r" : ""} ${r < n - 1 ? "border-b" : ""} ${right ? "!border-r-2 !border-r-slate-600" : ""} ${bottom ? "!border-b-2 !border-b-slate-600" : ""} ${(r + c) % 3 === 0 ? "bg-orange-100" : ""}`}
          />
        );
      })}
    </div>
  );
}
