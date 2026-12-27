"use client";
// 선생님 대시보드 첫 화면 오른쪽 아래에 설문 참여 카드 (아직 안 답했고, 닫지 않았을 때만)
// - 참여하기 → 설문 창 / 나중에 → 3일 뒤 다시 / 다시 보지 않기 → 이 설문은 이 브라우저에서 더 안 뜸
// - 시험해 보기: 대시보드 주소 뒤에 ?survey=test → 이미 답했거나 닫았어도 바로 뜸 (몇 번이든 다시 낼 수 있음, 답은 덮어씀)
// - 바로 참여: ?survey=open → 설문 창이 바로 열림. 이미 답했으면 다시 내면 덮어씀
// - 공지 안의 설문 링크(~/?survey=open)는 페이지 이동 없이 OPEN_SURVEY_EVENT로 그 자리에서 연다 (대시보드 어느 화면이든)
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import KkyulHello from "@/components/common/KkyulHello";
import dynamic from "next/dynamic";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { OPEN_SURVEY_EVENT, SURVEY_ID, SURVEY_TITLE, SURVEY_SUBTITLE, SURVEY_QUESTIONS, TEXT_MAX, cleanAnswers } from "@/lib/survey/surveyConfig";

// 좋·아·바 카드 색 (tailwind가 찾을 수 있게 클래스 이름을 통째로)
const COLORS = {
  green: { card: "bg-green-50 ring-green-200", badge: "bg-green-500", focus: "focus:ring-green-300" },
  amber: { card: "bg-amber-50 ring-amber-200", badge: "bg-amber-500", focus: "focus:ring-amber-300" },
  sky: { card: "bg-sky-50 ring-sky-200", badge: "bg-sky-500", focus: "focus:ring-sky-300" },
};
import { getSurveyStatus, submitSurveyResponse } from "@/server-action/actions/survey/survey.action";

const LottieStill = dynamic(() => import("react-lottie-player"), { ssr: false });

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
    const q = new URLSearchParams(window.location.search).get("survey");
    // 공지 링크로 왔으면 설문 창을 바로 연다 (새로고침해도 다시 안 열리게 주소에서 뺀다)
    if (q === "open") {
      setModalId(MODAL_ID);
      window.history.replaceState(window.history.state, "", window.location.pathname);
      return undefined;
    }
    // 시험 모드: 바로 띄움
    if (q === "test") {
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

  // 대시보드 어느 화면에서든 신호가 오면 설문 창을 바로 연다
  useEffect(() => {
    const open = () => setModalId(MODAL_ID);
    window.addEventListener(OPEN_SURVEY_EVENT, open);
    return () => window.removeEventListener(OPEN_SURVEY_EVENT, open);
  }, []);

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
          className={`relative flex min-h-[560px] flex-col justify-center bg-white px-9 pb-9 pt-9 shadow-2xl ${twoPage ? "w-1/2 rounded-r-3xl" : "w-full rounded-3xl"}`}
        >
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
                <KkyulHello size={150} />
              </motion.div>
            )}
            <motion.div variants={OPEN_ITEM} className="mt-2 text-left text-[1.6rem] font-extrabold text-gray-800 sm:text-[1.9rem]">
              소중한 의견 감사합니다
            </motion.div>
            <motion.p variants={OPEN_ITEM} className="mt-3 break-keep text-left text-[1.05rem] leading-relaxed text-gray-600 sm:text-[1.12rem]">
              보내 주신 의견을 바탕으로
              <br />
              2027년에도 더 좋은 뀰로 <span className="whitespace-nowrap">업데이트해 나가겠습니다.</span>
              <br />
              새해 복 많이 받으세요 ^^
            </motion.p>
            <motion.button variants={OPEN_ITEM} type="button" onClick={close} autoFocus className="mt-8 w-full rounded-xl bg-orange-500 py-3 text-lg font-bold text-white hover:bg-orange-600">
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

/** 표지 바깥 (주황 바탕 + 점 무늬, 가운데 뀰 스티커) */
function CoverFront() {
  return (
    // 왼쪽(접히는 쪽)은 각지게: 아래 흰 쪽의 모서리가 비치지 않게, 책 표지처럼
    <div className="absolute inset-0 overflow-hidden rounded-r-3xl bg-gradient-to-br from-orange-400 to-orange-500 shadow-xl" style={{ backfaceVisibility: "hidden" }}>
      <div className="absolute inset-0 opacity-15" style={{ backgroundImage: "radial-gradient(#fff 1.5px, transparent 1.5px)", backgroundSize: "18px 18px" }} />
      {/* 가운데: 움직이지 않는 뀰 스티커 (> < 웃는 장면) */}
      <div className="absolute left-1/2 top-1/2 flex h-[210px] w-[210px] -translate-x-1/2 -translate-y-1/2 rotate-[-8deg] items-center justify-center rounded-full bg-[#fff7ed] shadow-lg ring-[6px] ring-white">
        <KkyulStill src="/kkyul-roll.json" frame={35} size={190} zoom={1.25} shiftY={-10} />
      </div>
    </div>
  );
}

/** 로티 그림의 한 장면만 (움직이지 않음) */
function KkyulStill({ src, frame, size, zoom = 1, shiftY = 0 }) {
  const [json, setJson] = useState(null);
  useEffect(() => {
    let alive = true;
    fetch(src)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => alive && j && setJson(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [src]);
  // 로티(500×500) 중 귤이 보이는 곳은 가운데 지름 300 → 틀 크기의 5/3로 그려 가운데만
  // zoom: 더 크게, shiftY: 위아래로 옮기기(%) — 장면마다 귤 위치가 조금씩 달라서 가운데 맞춤용
  const inner = Math.round(((size * 5) / 3) * zoom);
  return (
    <div className="relative overflow-hidden rounded-full" style={{ width: size, height: size }} aria-hidden="true">
      {json && (
        <div className="absolute left-1/2 top-1/2" style={{ width: inner, height: inner, transform: `translate(-50%, ${-50 + shiftY}%)` }}>
          <LottieStill play={false} goTo={frame} animationData={json} style={{ width: inner, height: inner }} />
        </div>
      )}
    </div>
  );
}

/** 표지 안쪽 = 펼친 뒤 왼쪽 쪽 (뀰 캐릭터·새해 그림) */
function CoverInside() {
  return (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-l-3xl bg-gradient-to-br from-orange-50 to-amber-100 shadow-2xl"
      style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
    >
      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: "radial-gradient(#fdba74 1.5px, transparent 1.5px)", backgroundSize: "22px 22px" }} />
      <div className="relative flex flex-col items-center">
        <KkyulHello size={190} />
        <div className="mt-2 text-[2.6rem] font-extrabold tracking-wider text-orange-500">2027</div>
        <div className="mt-1 text-[1rem] font-bold text-orange-700">🎍 HAPPY NEW YEAR</div>
      </div>
    </div>
  );
}
