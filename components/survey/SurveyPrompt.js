"use client";
// 선생님 대시보드 첫 화면 오른쪽 아래에 설문 참여 카드 (아직 안 답했고, 닫지 않았을 때만)
// - 참여하기 → 설문 창 / 나중에 → 3일 뒤 다시 / 다시 보지 않기 → 이 설문은 이 브라우저에서 더 안 뜸
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { SURVEY_ID, SURVEY_TITLE, SURVEY_QUESTIONS, TEXT_MAX, cleanAnswers } from "@/lib/survey/surveyConfig";
import { getSurveyStatus, submitSurveyResponse } from "@/server-action/actions/survey/survey.action";

const KEY = `kkyul:survey:${SURVEY_ID}`; // { until: 시각(ms) } 또는 { never: true }
const MODAL_ID = "TEACHER_SURVEY";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

const readHide = () => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return Boolean(v && (v.never || (v.until && v.until > Date.now())));
  } catch {
    return false;
  }
};
const writeHide = (v) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(v));
  } catch {}
};

export default function SurveyPrompt({ classId }) {
  const pathname = usePathname();
  const onHome = pathname === `/teacher/dashboard/${classId}`;
  const [show, setShow] = useState(false);
  const [modalId, setModalId] = useState(null);

  useEffect(() => {
    if (!onHome || readHide()) return undefined;
    let alive = true;
    // 화면이 다 뜬 뒤 조금 있다가 (바로 가리지 않게)
    const t = setTimeout(async () => {
      const s = await getSurveyStatus().catch(() => null);
      if (alive && s?.result && !s.answered && !readHide()) setShow(true);
    }, 2500);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [onHome]);

  const later = () => {
    writeHide({ until: Date.now() + SNOOZE_MS });
    setShow(false);
  };
  const never = () => {
    writeHide({ never: true });
    setShow(false);
  };
  const done = () => {
    writeHide({ never: true });
    setShow(false);
    setModalId(null); // 창이 부드럽게 사라짐 (ModalTemplate 애니메이션)
  };

  return (
    <>
      {show && onHome && !modalId && (
        <div className="fixed bottom-4 right-4 z-40 w-[min(320px,calc(100vw-32px))] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-orange-200 print:hidden">
          <div className="flex items-start gap-2">
            <span className="text-2xl" aria-hidden="true">🍊</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-gray-800">{SURVEY_TITLE}</div>
              <p className="mt-0.5 text-sm text-gray-500">선생님 의견으로 다음 기능을 정해요.</p>
            </div>
            <button type="button" onClick={later} aria-label="닫기" className="-mr-1 -mt-1 rounded-full px-2 text-lg text-gray-400 hover:bg-gray-100">
              ×
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={() => setModalId(MODAL_ID)} className="flex-1 rounded-xl bg-orange-500 py-2 font-bold text-white hover:bg-orange-600">
              참여하기
            </button>
            <button type="button" onClick={later} className="rounded-xl px-3 py-2 text-sm text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50">
              나중에
            </button>
          </div>
          <button type="button" onClick={never} className="mt-2 w-full text-center text-xs text-gray-400 hover:text-gray-600">
            다시 보지 않기
          </button>
        </div>
      )}
      <ModalTemplate id={MODAL_ID} modalId={modalId} setModalId={setModalId} className="w-[calc(100%-24px)] max-w-[600px]">
        {({ close }) => <SurveyForm onDone={done} onCancel={close} />}
      </ModalTemplate>
    </>
  );
}

function SurveyForm({ onDone, onCancel }) {
  const [answers, setAnswers] = useState({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [thanks, setThanks] = useState(false);
  const set = (id, v) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    setError("");
  };
  const toggle = (id, option) => {
    const list = answers[id] ?? [];
    set(id, list.includes(option) ? list.filter((x) => x !== option) : [...list, option]);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (sending) return;
    const check = cleanAnswers(answers);
    if (check.error) return setError(check.error);
    setSending(true);
    const r = await submitSurveyResponse(check.answers).catch(() => null);
    setSending(false);
    if (!r?.result) return setError(r?.message || "설문을 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.");
    // 고맙다는 인사를 잠깐 보여 준 뒤 창을 닫는다
    setThanks(true);
    setTimeout(onDone, 1800);
  };

  if (thanks) {
    return (
      <div className="flex flex-col items-center gap-3 px-10 py-16 text-center" role="status">
        <div className="animate-bounce text-6xl" aria-hidden="true">🍊</div>
        <div className="text-[1.5rem] font-extrabold text-gray-800">소중한 의견 고마워요!</div>
        <p className="text-gray-500">보내 주신 의견으로 뀰을 더 좋게 만들게요.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex max-h-[88dvh] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6 pt-8 sm:px-10 sm:pt-10">
        <h2 className="text-[1.3rem] font-extrabold text-gray-800 sm:text-[1.5rem]">🍊 {SURVEY_TITLE}</h2>
        <p className="mt-1 text-sm text-gray-500">
          쓰고 싶은 문항만 써도 돼요. 응답은 뀰을 고치는 데만 쓰고, 다른 곳에 공개하지 않아요.
        </p>

        <ol className="mt-7 flex flex-col gap-7">
          {SURVEY_QUESTIONS.map((q, i) => (
            <li key={q.id}>
              <div className="font-bold text-gray-800">
                {i + 1}. {q.label}
                {q.required && <span className="ml-1 text-red-500">*</span>}
                {q.type === "multi" && <span className="ml-1 text-sm font-normal text-gray-400">(여러 개)</span>}
              </div>

              {q.type === "scale" && (
                <div className="mt-2">
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => set(q.id, n)}
                        aria-pressed={answers[q.id] === n}
                        className={`h-11 flex-1 rounded-xl text-lg font-bold transition ${answers[q.id] === n ? "bg-orange-500 text-white" : "bg-orange-50 text-gray-700 hover:bg-orange-100"}`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-gray-400">
                    <span>{q.low}</span>
                    <span>{q.high}</span>
                  </div>
                </div>
              )}

              {q.type === "multi" && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {q.options.map((o) => {
                    const on = (answers[q.id] ?? []).includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        onClick={() => toggle(q.id, o)}
                        aria-pressed={on}
                        className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${on ? "bg-orange-500 text-white" : "bg-orange-50 text-gray-700 hover:bg-orange-100"}`}
                      >
                        {on ? "✓ " : ""}
                        {o}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === "text" && (
                <textarea
                  value={answers[q.id] ?? ""}
                  onChange={(e) => set(q.id, e.target.value)}
                  maxLength={TEXT_MAX}
                  rows={4}
                  placeholder={q.placeholder}
                  className="mt-3 w-full rounded-xl border border-gray-300 p-4 leading-relaxed outline-orange-400"
                />
              )}
            </li>
          ))}
        </ol>
      </div>

      {/* 아래 버튼 줄 (스크롤되지 않음) */}
      <div className="shrink-0 rounded-b-2xl border-t border-gray-100 bg-white px-7 pb-7 pt-4 sm:px-10 sm:pb-8">
        {error && <p className="mb-2 text-sm font-semibold text-red-500">{error}</p>}
        <div className="flex gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl px-4 py-3 text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50">
            나중에
          </button>
          <button type="submit" disabled={sending} className="flex-1 rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600 disabled:opacity-60">
            {sending ? "보내는 중..." : "보내기"}
          </button>
        </div>
      </div>
    </form>
  );
}
