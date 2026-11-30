"use client";
// 튜토리얼: 4×4 판에서 학생이 직접 해 보며 규칙을 배운다 (이걸 마쳐야 단계를 시작할 수 있다)
// 가로줄 → 세로줄 → 굵은 네모 → 세 가지 함께 → 숫자 여러 개 쓰기·지우기 → 다 채우고 확인
import { useState } from "react";
import { LEVELS, boxEdges } from "@/util/sudoku/sudoku";

const level = LEVELS[0]; // 4×4
// 튜토리얼 판의 답
const S = [1, 2, 3, 4, 3, 4, 1, 2, 2, 1, 4, 3, 4, 3, 2, 1];
const ROW0 = [0, 1, 2, 3];
const COL1 = [1, 5, 9, 13];
const BOX3 = [10, 11, 14, 15];

// kind: intro(다음 버튼) / place(목표 칸에 맞는 숫자 하나) / multi(목표 칸에 숫자 여러 개) / erase(지우기) / finish(다 채우고 확인)
const STEPS = [
  { kind: "intro", title: "스도쿠가 뭐예요?", text: "빈칸에 숫자를 채우는 퍼즐이에요. 4×4 판에는 1, 2, 3, 4를 써요.", givens: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] },
  { kind: "place", title: "규칙 1 · 가로줄", text: "가로줄에는 1, 2, 3, 4가 한 번씩 들어가요. 빛나는 칸을 누르고, 들어갈 숫자를 눌러 보세요.", givens: [0, 1, 2], target: 3, glow: ROW0, why: "가로줄에 이미 있는 숫자예요. 이 줄에 없는 숫자는 뭘까요?" },
  { kind: "place", title: "규칙 2 · 세로줄", text: "세로줄에도 1, 2, 3, 4가 한 번씩 들어가요. 빈칸에 들어갈 숫자는?", givens: [1, 5, 9], target: 13, glow: COL1, why: "세로줄에 이미 있는 숫자예요. 위에서부터 차례로 살펴보세요." },
  { kind: "place", title: "규칙 3 · 굵은 네모", text: "굵은 선으로 묶인 네모 안에도 1, 2, 3, 4가 한 번씩 들어가요.", givens: [10, 11, 14], target: 15, glow: BOX3, why: "네모 안에 이미 있는 숫자예요. 없는 숫자를 찾아보세요." },
  { kind: "place", title: "세 규칙 함께", text: "이번엔 가로줄, 세로줄, 네모를 모두 살펴봐야 해요. 빛나는 칸에 들어갈 수 있는 숫자는 딱 하나!", givens: [0, 7, 13], target: 5, glow: [], why: "가로줄, 세로줄, 네모 중 한 곳에 이미 있는 숫자예요." },
  { kind: "multi", title: "헷갈릴 땐", text: "어떤 숫자인지 헷갈리면 한 칸에 숫자를 여러 개 써 둘 수 있어요. 빛나는 칸에 1과 3을 모두 넣어 보세요.", givens: [], target: 0, want: [1, 3], glow: [] },
  { kind: "erase", title: "지우기", text: "잘못 썼으면 지우면 돼요. 오른쪽 아래 '지우기'를 눌러 칸을 비워 보세요.", givens: [], target: 0, start: [1, 3], glow: [] },
  { kind: "finish", title: "마지막 연습", text: "빈칸을 모두 채우고, 오른쪽 위 '확인'을 눌러 보세요. 맞았는지는 확인을 눌러야 알 수 있어요.", givens: [0, 1, 3, 4, 5, 6, 8, 9, 10, 11, 12, 14, 15], glow: [] },
];

const bit = (d) => 1 << d;
const digits = (m) => [1, 2, 3, 4].filter((d) => m & bit(d));
const freshMarks = (step) => {
  const m = Array(16).fill(0);
  if (step.start) m[step.target] = step.start.reduce((a, d) => a | bit(d), 0);
  return m;
};

export default function SudokuTutorial({ onExit, onDone }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [marks, setMarks] = useState(() => freshMarks(STEPS[0]));
  const [selected, setSelected] = useState(null);
  const [feedback, setFeedback] = useState(null); // { ok, text }
  const [finished, setFinished] = useState(false);
  const step = STEPS[stepIdx];
  const isGiven = (i) => step.givens.includes(i);
  const cleared = feedback?.ok === true;

  const goNext = () => {
    if (stepIdx === STEPS.length - 1) return;
    const next = STEPS[stepIdx + 1];
    setStepIdx(stepIdx + 1);
    setMarks(freshMarks(next));
    setSelected(null); // 학생이 직접 칸을 눌러 보게
    setFeedback(null);
  };

  // 목표가 있는 단계는 목표 칸만, 마지막 연습은 빈칸 아무 데나 누를 수 있다
  const canPick = (i) => !cleared && !isGiven(i) && (step.kind === "finish" || i === step.target);

  // 지금 무엇을 하면 되는지 (칸 고르기 → 숫자/지우기 누르기)
  const guide = () => {
    if (step.kind === "intro" || cleared) return null;
    if (selected === null) return step.kind === "finish" ? "① 빈칸을 하나 눌러 골라요" : "① 점선으로 반짝이는 칸을 먼저 눌러요";
    if (step.kind === "erase") return "② 이제 '지우기'를 눌러요";
    if (step.kind === "multi") return "② 숫자 1과 3을 차례로 눌러요";
    return "② 이제 아래에서 숫자를 눌러요";
  };
  const needPick = () => setFeedback({ ok: false, text: step.kind === "finish" ? "먼저 빈칸을 눌러 골라 주세요." : "먼저 반짝이는 칸을 눌러 골라 주세요." });

  const pressDigit = (d) => {
    if (step.kind === "intro" || cleared) return;
    if (selected === null || !canPick(selected)) return needPick();
    if (step.kind === "place") {
      setMarks((m) => m.map((x, k) => (k === selected ? bit(d) : x)));
      if (d === S[selected]) setFeedback({ ok: true, text: "딩동댕! 맞았어요." });
      else setFeedback({ ok: false, text: step.why });
      return;
    }
    const nextMark = marks[selected] ^ bit(d);
    setMarks((m) => m.map((x, k) => (k === selected ? nextMark : x)));
    if (step.kind === "multi") {
      const want = step.want.reduce((a, x) => a | bit(x), 0);
      if (nextMark === want) setFeedback({ ok: true, text: "잘했어요! 숫자가 작게 두 개 보이죠?" });
      else setFeedback(null);
    }
    if (step.kind === "finish") setFeedback(null);
  };

  const erase = () => {
    if (step.kind === "intro" || cleared) return;
    if (selected === null || !canPick(selected)) return needPick();
    if (!marks[selected]) return;
    setMarks((m) => m.map((x, k) => (k === selected ? 0 : x)));
    if (step.kind === "erase") setFeedback({ ok: true, text: "깨끗해졌어요!" });
    else setFeedback(null);
  };

  const check = () => {
    const blanks = S.map((_, i) => i).filter((i) => !isGiven(i));
    const one = (i) => digits(marks[i]).length === 1 ? digits(marks[i])[0] : 0;
    if (blanks.some((i) => !one(i))) return setFeedback({ ok: false, text: "아직 다 채우지 않았어요." });
    if (blanks.some((i) => one(i) !== S[i])) return setFeedback({ ok: false, text: "틀린 곳이 있어요. 줄과 네모를 다시 살펴보세요." });
    setFinished(true);
  };

  if (finished) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
        <div className="rounded-[2.5rem] border-4 border-orange-200 bg-white px-8 py-10 shadow-xl">
          <div className="text-4xl font-black text-orange-500">튜토리얼 완료!</div>
          <p className="mt-3 text-lg text-slate-600">이제 1단계부터 도전해 볼까요?</p>
          <button
            type="button"
            onClick={onDone}
            className="mt-6 w-full rounded-full bg-orange-400 py-3 text-xl font-extrabold text-white shadow-[0_5px_0_#ea580c] transition hover:bg-orange-500 active:translate-y-[3px] active:shadow-[0_2px_0_#ea580c]"
          >
            시작하기
          </button>
        </div>
      </div>
    );
  }

  const BOARD_W = "min(100%, 400px, calc(100dvh - 330px))";
  return (
    <div className="mx-auto flex h-dvh max-w-xl flex-col overflow-hidden px-3 pb-4">
      <header className="grid grid-cols-3 items-center py-3">
        <button type="button" className="btn btn-ghost justify-self-start rounded-full px-3 text-base text-slate-600" onClick={onExit}>
          ← 나가기
        </button>
        <div className="flex justify-center gap-1.5" aria-label={`${stepIdx + 1} / ${STEPS.length}단계`}>
          {STEPS.map((_, k) => (
            <span key={k} className={`h-2.5 w-2.5 rounded-full ${k < stepIdx ? "bg-orange-400" : k === stepIdx ? "bg-orange-400 ring-4 ring-orange-200" : "bg-orange-100"}`} />
          ))}
        </div>
        {step.kind === "finish" ? (
          <button type="button" onClick={check} className="btn justify-self-end rounded-full border-none bg-orange-400 px-5 text-base text-white hover:bg-orange-500">
            확인
          </button>
        ) : (
          <span />
        )}
      </header>

      <div className="flex min-h-0 flex-1 flex-col justify-center">
        {/* 안내 말풍선 */}
        <div className="mx-auto mb-3 w-full rounded-3xl border-[3px] border-orange-200 bg-white px-5 py-3 text-center shadow-sm" style={{ maxWidth: 480 }}>
          <div className="text-lg font-extrabold text-orange-500">{step.title}</div>
          <p className="mt-1 text-base leading-snug text-slate-600">{step.text}</p>
          {feedback ? (
            <p className={`mt-1 min-h-6 text-base font-bold ${feedback.ok ? "text-green-600" : "text-rose-500"}`}>{feedback.text}</p>
          ) : (
            <p className="mt-1 min-h-6 text-base font-bold text-orange-500">{guide() ?? ""}</p>
          )}
        </div>

        <div className="mx-auto grid aspect-square select-none border-[3px] border-slate-700 bg-white" style={{ width: BOARD_W, gridTemplateColumns: "repeat(4, 1fr)" }}>
          {S.map((ans, i) => {
            const r = Math.floor(i / 4), c = i % 4;
            const edge = boxEdges(i, level);
            const given = isGiven(i);
            const ds = digits(marks[i]);
            const glow = step.glow?.includes(i);
            const target = !cleared && i === step.target && selected !== i;
            const pick = i === selected && !cleared ? "z-10 outline outline-[3px] -outline-offset-[3px] outline-orange-400" : "";
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  if (!canPick(i)) return;
                  setSelected(i);
                  if (feedback && !feedback.ok) setFeedback(null);
                }}
                className={`relative flex items-center justify-center border-slate-300 text-4xl ${c < 3 ? "border-r" : ""} ${r < 3 ? "border-b" : ""} ${edge.right ? "!border-r-[3px] !border-r-slate-700" : ""} ${edge.bottom ? "!border-b-[3px] !border-b-slate-700" : ""} ${glow ? "bg-orange-100" : ""} ${pick} ${
                  given ? "font-bold text-slate-800" : "font-semibold text-orange-600"
                }`}
                aria-label={`${r + 1}행 ${c + 1}열`}
              >
                {target && <span className="absolute inset-1 animate-pulse rounded-lg border-[3px] border-dashed border-orange-400" aria-hidden />}
                {target && (
                  <span className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 animate-bounce whitespace-nowrap rounded-full bg-orange-500 px-2 py-0.5 text-xs font-bold text-white shadow" aria-hidden>
                    여기!
                  </span>
                )}
                {given ? ans : ds.length === 1 ? ds[0] : ds.length > 1 ? (
                  <span className="grid grid-cols-2 place-items-center gap-x-2 text-2xl leading-none">{ds.map((d) => <span key={d}>{d}</span>)}</span>
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="mx-auto mt-3 grid grid-cols-5 gap-1.5" style={{ width: BOARD_W }}>
          {[1, 2, 3, 4].map((d) => (
            <button key={d} type="button" onClick={() => pressDigit(d)} className="aspect-square max-h-20 rounded-2xl bg-white text-3xl font-bold text-orange-600 shadow-sm transition hover:bg-orange-100">
              {d}
            </button>
          ))}
          <button type="button" onClick={erase} aria-label="지우기" className="flex aspect-square max-h-20 flex-col items-center justify-center rounded-2xl bg-white text-slate-600 shadow-sm transition hover:bg-orange-100">
            <span className="text-2xl leading-none">⌫</span>
            <span className="mt-0.5 text-xs">지우기</span>
          </button>
        </div>

        <div className="mx-auto mt-3 h-12" style={{ width: BOARD_W }}>
          {(step.kind === "intro" || cleared) && (
            <button
              type="button"
              onClick={goNext}
              className="h-12 w-full rounded-full bg-orange-400 text-lg font-extrabold text-white shadow-[0_4px_0_#ea580c] transition hover:bg-orange-500 active:translate-y-[2px] active:shadow-[0_2px_0_#ea580c]"
            >
              {step.kind === "intro" ? "해 볼게요" : "다음"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
