"use client";
// 선생님 대시보드 첫 화면 오른쪽 아래에 설문 참여 카드 (아직 안 답했고, 닫지 않았을 때만)
// - 참여하기 → 설문 창 / 나중에 → 3일 뒤 다시 / 다시 보지 않기 → 이 설문은 이 브라우저에서 더 안 뜸
// - 시험해 보기: 대시보드 주소 뒤에 ?survey=test → 이미 답했거나 닫았어도 바로 뜸 (몇 번이든 다시 낼 수 있음, 답은 덮어씀)
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import KkyulHello from "@/components/common/KkyulHello";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { SURVEY_ID, SURVEY_TITLE, SURVEY_SUBTITLE, SURVEY_QUESTIONS, TEXT_MAX, cleanAnswers } from "@/lib/survey/surveyConfig";

// 좋·아·바 카드 색 (tailwind가 찾을 수 있게 클래스 이름을 통째로)
const COLORS = {
  green: { card: "bg-green-50 ring-green-200", badge: "bg-green-500", focus: "focus:ring-green-300" },
  amber: { card: "bg-amber-50 ring-amber-200", badge: "bg-amber-500", focus: "focus:ring-amber-300" },
  sky: { card: "bg-sky-50 ring-sky-200", badge: "bg-sky-500", focus: "focus:ring-sky-300" },
};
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
    if (!onHome) return undefined;
    // 시험 모드: 바로 띄움
    if (new URLSearchParams(window.location.search).get("survey") === "test") {
      setShow(true);
      return undefined;
    }
    if (readHide()) return undefined;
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
  const [thanks, setThanks] = useState(false);
  const done = () => {
    writeHide({ never: true });
    setShow(false);
    setModalId(null); // 설문 창이 부드럽게 사라지고
    setTimeout(() => setThanks(true), 250); // 이어서 감사 인사가 나타남
  };
  // 감사 인사는 저절로 사라지지 않고, [확인]이나 바깥을 눌러야 닫힘

  return (
    <>
      {show && onHome && !modalId && (
        <div className="fixed bottom-4 right-4 z-40 w-[min(320px,calc(100vw-32px))] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-orange-200 print:hidden">
          <div className="flex items-start gap-2">
            <span className="text-2xl" aria-hidden="true">🍊</span>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-gray-800">{SURVEY_TITLE}</div>
              <p className="mt-0.5 text-sm text-gray-500">좋았던 점·아쉬웠던 점·바라는 점을 들려주세요. 1분이면 돼요.</p>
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
      <AnimatePresence>
        {thanks && <ThanksOverlay onClose={() => setThanks(false)} />}
      </AnimatePresence>
    </>
  );
}

function SurveyForm({ onDone, onCancel }) {
  const [answers, setAnswers] = useState({});
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const set = (id, v) => {
    setAnswers((a) => ({ ...a, [id]: v }));
    setError("");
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
    onDone(); // 설문 창을 닫고 가운데에 감사 인사
  };

  return (
    <form onSubmit={submit} className="flex max-h-[88dvh] flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-7 pb-6 pt-8 sm:px-10 sm:pt-10">
        <h2 className="text-[1.4rem] font-extrabold text-gray-800 sm:text-[1.7rem]">🍊 {SURVEY_TITLE}</h2>
        <p className="mt-1 text-gray-600">{SURVEY_SUBTITLE}</p>
        <p className="mt-1 text-sm text-gray-400">쓰고 싶은 칸만 써도 돼요. 의견은 뀰을 고치는 데만 쓰고, 다른 곳에 공개하지 않아요.</p>

        {/* 좋 · 아 · 바 카드 */}
        <ol className="mt-7 flex flex-col gap-5">
          {SURVEY_QUESTIONS.map((q) => {
            const c = COLORS[q.color] ?? COLORS.green;
            return (
              <li key={q.id} className={`rounded-2xl p-5 ring-1 ${c.card}`}>
                <label htmlFor={`survey-${q.id}`} className="flex items-center gap-3">
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[1.4rem] font-extrabold text-white shadow-sm ${c.badge}`} aria-hidden="true">
                    {q.badge}
                  </span>
                  <span>
                    <span className="block text-[1.1rem] font-bold text-gray-800">{q.label}</span>
                    <span className="block text-sm text-gray-500">{q.hint}</span>
                  </span>
                </label>
                <textarea
                  id={`survey-${q.id}`}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => set(q.id, e.target.value)}
                  maxLength={TEXT_MAX}
                  rows={3}
                  placeholder={q.placeholder}
                  className={`mt-3 w-full rounded-xl border-0 bg-white p-4 leading-relaxed shadow-sm outline-none ring-1 ring-black/5 focus:ring-2 ${c.focus}`}
                />
              </li>
            );
          })}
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

const OPEN_ITEM = { hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0, transition: { duration: 0.35 } } };

/** 제출 뒤 가운데 감사 인사 + 새해 인사 (뒤는 어둡게, 부드럽게 나타남, [확인]·바깥·Esc로 닫기) */
function ThanksOverlay({ onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-6 backdrop-blur-[2px]"
      onClick={onClose}
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* 가운데 카드 (바깥은 어둡게): 두 쪽으로 닫혀 있던 카드 표지가 양옆으로 펼쳐지고, 안의 흰 카드 글이 차례로 나타남 */}
      <motion.div
        style={{ perspective: 1400 }}
        className="relative w-full max-w-[440px]"
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.94, opacity: 0 }}
        transition={{ duration: 0.35 }}
      >
        {/* 안쪽: 흰 카드 */}
        <div className="flex w-full flex-col items-center rounded-3xl bg-white px-8 pb-9 pt-6 text-center shadow-2xl">
          <motion.div
            className="flex w-full flex-col items-center"
            initial="hidden"
            animate="show"
            variants={{ show: { transition: { delayChildren: 0.9, staggerChildren: 0.12 } } }}
          >
            <motion.div variants={OPEN_ITEM}>
              <KkyulHello size={170} />
            </motion.div>
            <motion.div variants={OPEN_ITEM} className="mt-3 w-full text-left text-[1.6rem] font-extrabold text-gray-800 sm:text-[1.9rem]">
              소중한 의견 감사합니다
            </motion.div>
            <motion.p variants={OPEN_ITEM} className="mt-3 w-full break-keep text-left text-[1.05rem] leading-relaxed text-gray-600 sm:text-[1.12rem]">
              보내 주신 의견을 바탕으로
              <br />
              2027년에도 더 좋은 뀰로 <span className="whitespace-nowrap">업데이트해 나가겠습니다.</span>
              <br />
              새해 복 많이 받으세요 ^^
            </motion.p>
            <motion.button variants={OPEN_ITEM} type="button" onClick={onClose} autoFocus className="mt-7 w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600">
              확인
            </motion.button>
          </motion.div>
        </div>

        {/* 표지 두 쪽: 가운데에서 맞닿아 있다가 왼쪽·오른쪽으로 펼쳐짐 */}
        <CardDoor side="left" />
        <CardDoor side="right" />
      </motion.div>
    </motion.div>
  );
}

/** 감사 카드 표지 한 쪽 (왼쪽 문은 왼쪽 끝, 오른쪽 문은 오른쪽 끝을 축으로 열림) */
function CardDoor({ side }) {
  const left = side === "left";
  return (
    <motion.div
      aria-hidden="true"
      className={`pointer-events-none absolute top-0 h-full w-1/2 overflow-hidden bg-gradient-to-br from-orange-400 to-orange-500 shadow-lg ${
        left ? "left-0 rounded-l-3xl" : "right-0 rounded-r-3xl"
      }`}
      style={{ transformOrigin: left ? "0% 50%" : "100% 50%", backfaceVisibility: "hidden" }}
      initial={{ rotateY: 0, opacity: 1 }}
      animate={{ rotateY: left ? -105 : 105, opacity: [1, 1, 0] }}
      transition={{ delay: 0.35, duration: 0.95, ease: [0.4, 0, 0.2, 1], opacity: { delay: 0.35, duration: 0.95, times: [0, 0.75, 1] } }}
    >
      {/* 무늬 */}
      <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(#fff 1.5px, transparent 1.5px)", backgroundSize: "18px 18px" }} />
      {/* 가운데 맞닿는 곳의 금색 리본 */}
      <div className={`absolute top-0 h-full w-[10px] bg-amber-300 ${left ? "right-0" : "left-0"}`} />
      {/* 가운데 귤 도장 (두 쪽에 반씩) */}
      <div
        className={`absolute top-1/2 flex h-[72px] w-[72px] -translate-y-1/2 items-center justify-center rounded-full bg-white text-[2.2rem] shadow-md ring-4 ring-amber-300 ${
          left ? "right-0 translate-x-1/2" : "left-0 -translate-x-1/2"
        }`}
      >
        🍊
      </div>
    </motion.div>
  );
}
