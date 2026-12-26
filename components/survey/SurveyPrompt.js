"use client";
// 선생님 대시보드 첫 화면 오른쪽 아래에 설문 참여 카드 (아직 안 답했고, 닫지 않았을 때만)
// - 참여하기 → 설문 창 / 나중에 → 3일 뒤 다시 / 다시 보지 않기 → 이 설문은 이 브라우저에서 더 안 뜸
// - 시험해 보기: 대시보드 주소 뒤에 ?survey=test → 이미 답했거나 닫았어도 바로 뜸 (몇 번이든 다시 낼 수 있음, 답은 덮어씀)
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import KkyulSheep from "./KkyulSheep";
import { Nanum_Brush_Script } from "next/font/google";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { SURVEY_ID, SURVEY_TITLE, SURVEY_SUBTITLE, SURVEY_QUESTIONS, TEXT_MAX, cleanAnswers } from "@/lib/survey/surveyConfig";
import { getSurveyStatus, submitSurveyResponse } from "@/server-action/actions/survey/survey.action";

// 좋·아·바 카드 색 (tailwind가 찾을 수 있게 클래스 이름을 통째로)
const COLORS = {
  green: { card: "bg-green-50 ring-green-200", badge: "bg-green-500", focus: "focus:ring-green-300" },
  amber: { card: "bg-amber-50 ring-amber-200", badge: "bg-amber-500", focus: "focus:ring-amber-300" },
  sky: { card: "bg-sky-50 ring-sky-200", badge: "bg-sky-500", focus: "focus:ring-sky-300" },
};

// 붓글씨 (새해 카드 글씨)
const brush = Nanum_Brush_Script({ weight: "400", subsets: ["latin"], preload: false, display: "swap" });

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

const OPEN_ITEM = { hidden: { opacity: 0, y: 10, transition: { duration: 0.2 } }, show: { opacity: 1, y: 0, transition: { duration: 0.4 } } };
const COVER_DELAY = 0.6; // 표지가 열리기 시작할 때 (초)
const COVER_DURATION = 1.8; // 표지가 다 열릴 때까지 (초)
const CLOSE_DURATION = 1.1; // 닫을 때 표지가 다시 덮일 때까지 (초)

/**
 * 제출 뒤 가운데 감사 카드 (뒤는 어둡게, [확인]·바깥·Esc로 닫기)
 * - 넓은 화면: 닫혀 있던 카드의 표지가 왼쪽 끝을 축으로 책장처럼 천천히 넘어가
 *   왼쪽은 표지 안쪽(뀰·새해 그림, 살짝 들린 채), 오른쪽은 인사말인 두 쪽짜리 카드로 펼쳐진 채 남음
 * - 좁은 화면(휴대폰 등): 두 쪽을 나란히 둘 자리가 없어 표지가 넘어가며 사라지고 한 쪽 카드만
 */
function ThanksOverlay({ onClose }) {
  const [twoPage, setTwoPage] = useState(true);
  // 닫기: 글이 먼저 사라지고 → 표지가 다시 덮이며 카드가 닫히고 → 전체가 사라짐
  const [closing, setClosing] = useState(false);
  const closingRef = useRef(false);
  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setTimeout(onClose, (CLOSE_DURATION + 0.25) * 1000);
  }, [onClose]);
  useEffect(() => {
    setTwoPage(window.innerWidth >= 960);
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);
  const ease = [0.45, 0, 0.2, 1];
  const coverOpen = twoPage ? { rotateY: -165, opacity: 1 } : { rotateY: -115, opacity: [1, 1, 0] };

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-6 backdrop-blur-[2px]"
      onClick={close}
      role="status"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45 }}
    >
      {/* 펼친 카드 전체 (두 쪽이면 폭 2배, 인사말은 오른쪽 반). 처음엔 인사말 쪽이 가운데 오게 옮겨 두었다가, 펼치면서 가운데로 */}
      <motion.div
        onClick={(e) => e.stopPropagation()}
        className={`relative flex ${twoPage ? "w-[880px] justify-end" : "w-full max-w-[440px]"}`}
        initial={{ scale: 0.9, opacity: 0, x: twoPage ? "-25%" : 0 }}
        animate={
          closing
            ? { scale: 1, opacity: 1, x: twoPage ? "-25%" : 0, transition: { x: { delay: 0.25, duration: CLOSE_DURATION, ease } } }
            : { scale: 1, opacity: 1, x: 0, transition: { opacity: { duration: 0.35 }, scale: { duration: 0.35 }, x: { delay: COVER_DELAY, duration: COVER_DURATION, ease } } }
        }
        exit={{ scale: 0.94, opacity: 0, transition: { duration: 0.3 } }}
      >
        {/* 인사말 쪽 (두 쪽이면 오른쪽) */}
        {/* perspective는 표지의 바로 위(이 칸)에 있어야 표지가 입체로 넘어감 */}
        <div
          style={{ perspective: 1800 }}
          className={`relative flex min-h-[560px] flex-col justify-center bg-[#fffaf0] px-11 pb-10 pt-10 shadow-2xl ${twoPage ? "h-[560px] w-1/2 rounded-r-3xl" : "w-full rounded-3xl"}`}
        >
          {/* 전통 카드처럼 두 줄 테두리 + 붉은 도장 */}
          <div aria-hidden="true" className={`pointer-events-none absolute inset-[14px] border-[3px] border-[#e8c98f] ${twoPage ? "rounded-r-[18px]" : "rounded-[18px]"}`} />
          <div aria-hidden="true" className={`pointer-events-none absolute inset-[24px] border border-[#e8c98f] ${twoPage ? "rounded-r-[12px]" : "rounded-[12px]"}`} />
          <motion.div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-[38px] right-[40px] flex h-[46px] w-[46px] rotate-[-6deg] items-center justify-center rounded-md border-2 border-[#c8372d] text-[1.4rem] text-[#c8372d] ${brush.className}`}
            initial={{ opacity: 0, scale: 1.6 }}
            animate={closing ? { opacity: 0 } : { opacity: 0.9, scale: 1 }}
            transition={closing ? { duration: 0.2 } : { delay: COVER_DELAY + COVER_DURATION + 0.6, duration: 0.35 }}
          >
            뀰
          </motion.div>
          <motion.div
            className="flex w-full flex-col"
            initial="hidden"
            animate={closing ? "hidden" : "show"}
            variants={{
              show: { transition: { delayChildren: COVER_DELAY + COVER_DURATION * 0.8, staggerChildren: 0.18 } },
              hidden: { transition: { staggerChildren: 0.04, staggerDirection: -1 } },
            }}
          >
            {!twoPage && (
              <motion.div variants={OPEN_ITEM} className="self-center">
                <KkyulSheep size={150} />
              </motion.div>
            )}
            <motion.div variants={OPEN_ITEM} className="mt-2 text-left text-[1.6rem] font-extrabold text-[#2b2522] sm:text-[1.9rem]">
              소중한 의견 감사합니다
            </motion.div>
            <motion.p variants={OPEN_ITEM} className="mt-3 break-keep text-left text-[1.05rem] leading-relaxed text-gray-600 sm:text-[1.12rem]">
              보내 주신 의견을 바탕으로
              <br />
              2027년에도 더 좋은 뀰로 <span className="whitespace-nowrap">업데이트해 나가겠습니다.</span>
              <br />
              새해 복 많이 받으세요 ^^
            </motion.p>
            <motion.button variants={OPEN_ITEM} type="button" onClick={close} autoFocus className="relative mt-8 w-full rounded-xl bg-[#c8372d] py-3 text-lg font-bold text-white hover:bg-[#ad2e25]">
              확인
            </motion.button>
          </motion.div>

          {/* 표지: 처음엔 인사말 쪽을 덮고 있다가, 왼쪽 끝을 축으로 왼쪽으로 넘어감.
              다 넘기지 않고(165도) 살짝 들린 채 멈춰서 자연스럽게 펼친 카드처럼 보이게 */}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{ transformOrigin: "0% 50%", transformStyle: "preserve-3d" }}
            initial={{ rotateY: 0 }}
            animate={closing ? { rotateY: 0, opacity: 1 } : coverOpen}
            transition={closing ? { delay: 0.25, duration: CLOSE_DURATION, ease } : { delay: COVER_DELAY, duration: COVER_DURATION, ease }}
          >
            <CoverFront />
            {twoPage && <CoverInside />}
          </motion.div>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** 표지 바깥 (전통 새해 카드: 붉은 바탕, 금색 테두리, 가운데 福) */
function CoverFront() {
  return (
    // 왼쪽(접히는 쪽)은 각지게: 아래 쪽의 모서리가 비치지 않게, 책 표지처럼
    <div className="absolute inset-0 overflow-hidden rounded-r-3xl bg-gradient-to-br from-[#d2412f] to-[#a82a22] shadow-xl" style={{ backfaceVisibility: "hidden" }}>
      <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(#fde68a 1.5px, transparent 1.5px)", backgroundSize: "20px 20px" }} />
      <div className="absolute inset-[14px] rounded-r-[18px] border-[3px] border-[#f2c66d]" />
      <div className="absolute inset-[24px] rounded-r-[12px] border border-[#f2c66d]" />
      <div className="absolute left-1/2 top-1/2 flex h-[120px] w-[120px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#fbf3e1] shadow-lg ring-4 ring-[#f2c66d]">
        <span className={`text-[4.2rem] leading-none text-[#c8372d] ${brush.className}`}>福</span>
      </div>
      <div className="absolute bottom-[44px] left-0 right-0 text-center text-[0.95rem] font-semibold tracking-[0.3em] text-[#f9dfa3]">2027</div>
    </div>
  );
}

/** 표지 안쪽 = 펼친 뒤 왼쪽 쪽 (전통 새해 카드: 노리개·붉은 해·구름·산, 양으로 꾸민 뀰) */
function CoverInside() {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-l-3xl bg-[#fbf3e1] shadow-2xl"
      style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
    >
      {/* 뒤 그림: 테두리·문양·노리개·붉은 해 */}
      <svg viewBox="0 0 440 560" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id="kkyul-sun" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="100%" stopColor="#dc2626" />
          </radialGradient>
        </defs>
        <g fill="none" stroke="#ecd9b0" strokeWidth="6">
          <circle cx="0" cy="250" r="62" />
          <circle cx="0" cy="250" r="44" />
          <circle cx="0" cy="250" r="26" />
          <circle cx="440" cy="250" r="62" />
          <circle cx="440" cy="250" r="44" />
          <circle cx="440" cy="250" r="26" />
        </g>
        <rect x="14" y="14" width="440" height="532" rx="18" fill="none" stroke="#e8c98f" strokeWidth="3" />
        <rect x="24" y="24" width="430" height="512" rx="12" fill="none" stroke="#e8c98f" strokeWidth="1.5" />
        {/* 노리개 */}
        <g transform="translate(46 0)">
          <line x1="0" y1="0" x2="0" y2="38" stroke="#e8553a" strokeWidth="2" />
          <g fill="none" stroke="#e8553a" strokeWidth="3">
            <circle cx="-7" cy="46" r="6" />
            <circle cx="7" cy="46" r="6" />
            <circle cx="-7" cy="58" r="6" />
            <circle cx="7" cy="58" r="6" />
          </g>
          <circle cx="0" cy="74" r="5" fill="#f59e0b" />
          <rect x="-6" y="80" width="12" height="6" rx="2" fill="#e8553a" />
          <path d="M-7 86 L7 86 L10 128 L-10 128 Z" fill="#f97316" />
          <g stroke="#ea580c" strokeWidth="1">
            <line x1="-5" y1="90" x2="-6" y2="126" />
            <line x1="0" y1="90" x2="0" y2="126" />
            <line x1="5" y1="90" x2="6" y2="126" />
          </g>
        </g>
        <circle cx="220" cy="385" r="100" fill="url(#kkyul-sun)" opacity="0.92" />
      </svg>

      {/* 글 */}
      <div className="absolute inset-x-0 top-[22%] text-center">
        <div className="text-[1.15rem] font-semibold tracking-[0.25em] text-[#6b5a48]">2027 HAPPY NEW YEAR</div>
        <div className={`mt-1 text-[3.1rem] leading-[1.05] text-[#2b2522] ${brush.className}`}>
          새해 <span className="text-[3.7rem] text-[#dc2626]">福</span>
          <br />
          많이 받으세요
        </div>
      </div>

      {/* 양으로 꾸민 뀰 */}
      <div className="absolute left-1/2 top-[50%] -translate-x-1/2">
        <KkyulSheep size={190} />
      </div>

      {/* 앞 그림: 구름·산 (뀰 아래쪽을 살짝 가림) */}
      <svg viewBox="0 0 440 560" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 h-full w-full">
        <g fill="#ffffff" stroke="#3f3a36" strokeWidth="2.2">
          <g transform="translate(86 410)">
            <path d="M0 18 a14 14 0 0 1 14 -14 a18 18 0 0 1 34 4 a12 12 0 0 1 14 14 z" />
            <path d="M18 10 a6 6 0 1 1 6 6" fill="none" />
          </g>
          <g transform="translate(300 330)">
            <path d="M0 16 a12 12 0 0 1 12 -12 a16 16 0 0 1 30 4 a10 10 0 0 1 12 12 z" />
            <path d="M16 9 a5 5 0 1 1 5 5" fill="none" />
          </g>
        </g>
        <g stroke="#3f3a36" strokeWidth="2.2" strokeLinejoin="round">
          <path d="M24 536 L24 476 Q70 420 120 462 Q150 430 190 478 L190 536 Z" fill="#f3e2bd" />
          <path d="M250 536 L250 478 Q300 418 350 458 Q385 430 440 470 L440 536 Z" fill="#f3e2bd" />
          <path d="M120 536 Q170 470 220 490 Q270 465 320 536 Z" fill="#ead3a1" />
        </g>
        <g fill="none" stroke="#3f3a36" strokeWidth="1.6" strokeLinecap="round">
          <path d="M70 478 q8 18 0 34" />
          <path d="M350 470 q-8 18 0 34" />
          <path d="M220 500 q-6 14 0 26" />
        </g>
      </svg>
    </div>
  );
}
