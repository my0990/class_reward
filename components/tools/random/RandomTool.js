"use client";
// 비회원 번호 뽑기 (/tools/random)
// - 학생: 1번~학생 수, 또는 설정에서 이름·번호를 직접 써서 (자리 바꾸기 명단 불러오기도 됨)
// - 한 번 나온 학생은 다시 안 나옴 (다 뽑으면 처음부터)
// - 숨은 설정: 설정 창 맨 아래 🍊 → 코드 → 먼저 나올 순서·안 나올 학생 (자리 바꾸기 '자리 고정'과 같은 코드)
// 모든 내용은 이 브라우저에만 저장한다.
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-hot-toast";
import { ArrowPathIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon, Cog6ToothIcon, MinusIcon, PlusIcon } from "@heroicons/react/24/outline";
import KkyulLogo from "@/components/tools/KkyulLogo";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { CodeModal, SEAT_SECRET_CODE } from "@/components/tools/seat/KkyulTab";
import { trackGuest } from "@/lib/stats/trackGuest";
import { useRandomStore, MAX_COUNT, parseList, listToText, readSeatRosterText } from "./useRandomStore";

const SETTINGS_ID = "RANDOM_SETTINGS";
const SCALE_KEY = "kkyul:guest-random-scale";
const SCALE_MIN = 0.6;
const SCALE_MAX = 2;

/** 카드 큰 글자 (번호, 번호가 없으면 이름) / 작은 글자 (이름) */
const bigText = (s) => (s ? (s.num != null ? String(s.num) : s.name) : "");
const smallText = (s) => (s && s.num != null ? s.name : "");
/** 짧은 이름표: 3번 김하늘 / 3번 / 김하늘 */
export const labelOf = (s) => (!s ? "" : s.num != null ? (s.name ? `${s.num}번 ${s.name}` : `${s.num}번`) : s.name);

export default function RandomTool() {
  const store = useRandomStore();
  const { ready, state, students, byId } = store;
  const wrapRef = useRef(null);
  const [modalId, setModalId] = useState(null);
  const [isFull, setIsFull] = useState(false);
  const [spin, setSpin] = useState(0); // 처음부터 다시 버튼 360도 회전
  const [scale, setScale] = useState(1);
  // 뽑는 중: 아직 안 열린 카드는 숫자가 빠르게 바뀐다 (revealed: 열린 카드 수)
  const [rolling, setRolling] = useState(null); // { ids, revealed } | null
  const [, setNoise] = useState(0);
  const timers = useRef([]);
  const audios = useRef([]);
  const audioIdx = useRef(0);

  useEffect(() => {
    trackGuest("guest_random_visit", { oncePerDay: true });
    trackGuest("guest_random_weekly", { oncePerWeek: true });
    audios.current = Array.from({ length: 5 }, () => new Audio("/pop.mp3"));
    try {
      const v = Number(localStorage.getItem(SCALE_KEY));
      if (v >= SCALE_MIN && v <= SCALE_MAX) setScale(v);
    } catch {}
    const onFull = () => setIsFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      document.removeEventListener("fullscreenchange", onFull);
      timers.current.forEach(clearTimeout);
    };
  }, []);

  const changeScale = (delta) =>
    setScale((p) => {
      const next = Math.round(Math.min(SCALE_MAX, Math.max(SCALE_MIN, p + delta)) * 10) / 10;
      try {
        localStorage.setItem(SCALE_KEY, String(next));
      } catch {}
      return next;
    });

  const pop = () => {
    const a = audios.current[audioIdx.current];
    if (!a) return;
    a.currentTime = 0;
    a.play().catch(() => {});
    audioIdx.current = (audioIdx.current + 1) % audios.current.length;
  };

  const stopRolling = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setRolling(null);
  };

  const neverSet = new Set(state?.rig.never ?? []);
  const leftCount = (state?.remaining ?? []).filter((id) => !neverSet.has(id)).length;

  const onPick = useCallback(() => {
    if (!state || rolling) return;
    const selected = store.pick(state.perPick);
    if (!selected) {
      toast.success("모두 뽑았어요! 처음부터 다시 시작할게요.");
      store.reset();
      return;
    }
    trackGuest("guest_random_pick");
    // 숫자가 빠르게 바뀌다가 한 장씩 열림
    setRolling({ ids: selected, revealed: 0 });
    const tick = setInterval(() => setNoise((n) => n + 1), 70);
    timers.current.push(tick);
    selected.forEach((_, i) => {
      timers.current.push(
        setTimeout(() => {
          pop();
          setRolling((r) => (r ? { ...r, revealed: i + 1 } : r));
          if (i === selected.length - 1) {
            clearInterval(tick);
            timers.current.push(setTimeout(() => setRolling(null), 50));
          }
        }, 650 + i * 330)
      );
    });
  }, [state, rolling, store]);

  // 스페이스바·Enter로 뽑기 (창이 열려 있거나 입력 중이면 아님)
  useEffect(() => {
    const onKey = (e) => {
      if (modalId || e.repeat) return;
      if (e.target.closest?.("input, textarea, select, button, [contenteditable]")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onPick();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalId, onPick]);

  const onReset = () => {
    setSpin((r) => r + 360);
    stopRolling();
    store.reset();
  };

  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else wrapRef.current?.requestFullscreen?.().catch(() => toast.error("이 브라우저에서는 전체 화면을 쓸 수 없어요."));
  };

  const setPerPick = (n) => store.save({ perPick: Math.max(1, Math.min(10, n)) });

  if (!ready) return <div className="min-h-dvh bg-orange-50" />;

  const shownIds = rolling ? rolling.ids : state.shown;
  const pickedSorted = state.picked
    .map((id) => byId.get(id))
    .filter(Boolean)
    .sort((a, b) => (a.num ?? Infinity) - (b.num ?? Infinity) || a.name.localeCompare(b.name, "ko"));
  const randomStudent = () => students[Math.floor(Math.random() * students.length)];
  const iconBtn = "flex h-10 w-10 items-center justify-center rounded-xl bg-white text-gray-600 shadow-sm hover:bg-orange-50";

  return (
    <div ref={wrapRef} className="flex h-dvh w-full flex-col bg-orange-50 px-4 py-4 sm:px-8 sm:py-6">
      {/* 위: 뀰 로고 · 설정·처음부터·전체 화면 */}
      <div className="flex items-center justify-between gap-3">
        <KkyulLogo size={isFull ? 56 : 64} />
        <div className="flex items-center gap-2">
          <button type="button" title="설정" aria-label="설정" className={iconBtn} onClick={() => setModalId(SETTINGS_ID)}>
            <Cog6ToothIcon className="h-6 w-6" />
          </button>
          <button type="button" title="처음부터 다시" aria-label="처음부터 다시" className={iconBtn} onClick={onReset}>
            <ArrowPathIcon className="h-6 w-6" style={{ transform: `rotate(${spin}deg)`, transition: "transform 0.5s ease-in-out" }} />
          </button>
          <button type="button" title={isFull ? "전체 화면 끝내기" : "전체 화면"} aria-label={isFull ? "전체 화면 끝내기" : "전체 화면"} className={`${iconBtn} max-sm:hidden`} onClick={toggleFull}>
            {isFull ? <ArrowsPointingInIcon className="h-6 w-6" /> : <ArrowsPointingOutIcon className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* 나온 학생 */}
      <div className="mt-3 flex min-h-[40px] flex-wrap items-center gap-x-2 gap-y-1 text-[1.1rem] sm:text-[1.3rem]">
        <span className="font-bold text-gray-700">나온 번호</span>
        {pickedSorted.length === 0 ? (
          <span className="text-gray-400">아직 없어요</span>
        ) : (
          pickedSorted.map((s) => (
            <span key={s.id} className="rounded-full bg-white px-3 py-0.5 font-semibold text-orange-600 shadow-sm">
              {s.num != null ? s.num : s.name}
            </span>
          ))
        )}
      </div>

      {/* 뽑힌 카드 */}
      <div className="relative mt-3 flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-4 overflow-y-auto rounded-3xl bg-orange-300 p-4">
        {shownIds.length === 0 ? (
          <div className="text-center text-[1.6rem] font-bold text-orange-900/70 sm:text-[2.2rem]">
            아래 버튼(또는 스페이스바)을 눌러 뽑아요
          </div>
        ) : (
          shownIds.map((id, i) => {
            const open = !rolling || i < rolling.revealed;
            const s = open ? byId.get(id) : randomStudent();
            return (
              <motion.div
                key={`${id}-${state.picked.length}`}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: open && rolling ? [1.15, 1] : 1 }}
                transition={{ duration: 0.3 }}
                style={{ zoom: scale }}
                className={`flex h-[190px] w-[170px] flex-col items-center justify-center rounded-3xl bg-white shadow-[4px_6px_0_0_#9a3412] ${open ? "" : "opacity-80"}`}
              >
                <div className={`max-w-full truncate px-2 font-extrabold leading-none ${s?.num != null ? "text-[5rem] text-orange-500" : "text-[2.2rem] text-gray-800"}`}>
                  {bigText(s)}
                </div>
                {smallText(s) && <div className="mt-3 max-w-full truncate px-3 text-[1.3rem] font-bold text-gray-700">{smallText(s)}</div>}
              </motion.div>
            );
          })
        )}
      </div>

      {/* 아래: 카드 크기 · 뽑기 · 남은 학생 */}
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center gap-1 justify-self-start rounded-full bg-white px-1 py-0.5 shadow-sm max-sm:hidden">
          <button type="button" aria-label="카드 작게" disabled={scale <= SCALE_MIN} onClick={() => changeScale(-0.1)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-orange-100 disabled:opacity-30">
            <MinusIcon className="h-4 w-4" />
          </button>
          <button type="button" title="카드 크기 (누르면 원래대로)" onClick={() => changeScale(1 - scale)} className="w-12 text-center text-sm tabular-nums hover:underline">
            {Math.round(scale * 100)}%
          </button>
          <button type="button" aria-label="카드 크게" disabled={scale >= SCALE_MAX} onClick={() => changeScale(0.1)} className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-orange-100 disabled:opacity-30">
            <PlusIcon className="h-4 w-4" />
          </button>
        </div>

        <div className="col-start-2 flex items-center gap-3">
          <button type="button" aria-label="한 명 덜" disabled={state.perPick <= 1} onClick={() => setPerPick(state.perPick - 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-700 shadow-sm hover:bg-orange-100 disabled:opacity-30">
            <MinusIcon className="h-6 w-6" />
          </button>
          <button
            type="button"
            onClick={onPick}
            disabled={Boolean(rolling)}
            className="min-w-[160px] rounded-full bg-orange-500 px-8 py-4 text-[1.4rem] font-extrabold text-white shadow-md transition hover:bg-orange-600 active:scale-95 disabled:opacity-70"
          >
            {state.perPick}명 뽑기
          </button>
          <button type="button" aria-label="한 명 더" disabled={state.perPick >= 10} onClick={() => setPerPick(state.perPick + 1)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-gray-700 shadow-sm hover:bg-orange-100 disabled:opacity-30">
            <PlusIcon className="h-6 w-6" />
          </button>
        </div>

        <div className={`justify-self-end text-right text-[1.05rem] font-bold sm:text-[1.25rem] ${leftCount === 0 ? "text-red-500" : "text-gray-700"}`}>
          남은 학생 {leftCount}명
        </div>
      </div>

      <SettingsModal modalId={modalId} setModalId={setModalId} store={store} />
    </div>
  );
}

/** 설정: 학생(번호/직접 쓰기) · (숨은) 먼저 나올 순서·안 나올 학생 */
function SettingsModal({ modalId, setModalId, store }) {
  const [unlocked, setUnlocked] = useState(false);
  const [asking, setAsking] = useState(false);
  const [code, setCode] = useState("");
  const close = () => {
    setUnlocked(false);
    setAsking(false);
  };
  return (
    <ModalTemplate id={SETTINGS_ID} modalId={modalId} setModalId={setModalId} onClose={close} className="w-[calc(100%-24px)] max-w-[620px]">
      {() => (
        <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-7">
          {unlocked ? (
            <RigPanel store={store} onBack={() => setUnlocked(false)} />
          ) : (
            <>
              <BasicSettings store={store} />
              {/* 숨은 버튼: 장식처럼 보이는 🍊 → 코드 (자리 바꾸기와 같은 코드) */}
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  onClick={() => {
                    setAsking((v) => !v);
                    setCode("");
                  }}
                  className="flex h-14 w-14 cursor-default select-none items-center justify-center text-4xl"
                >
                  🍊
                </button>
              </div>
              {asking && (
                <CodeModal
                  code={code}
                  setCode={setCode}
                  onClose={() => setAsking(false)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (code.trim() === SEAT_SECRET_CODE) {
                      setUnlocked(true);
                      setAsking(false);
                    }
                    setCode(""); // 틀려도 아무 안내 없이
                  }}
                />
              )}
            </>
          )}
        </div>
      )}
    </ModalTemplate>
  );
}

function BasicSettings({ store }) {
  const { state, changeStudents } = store;
  const [mode, setMode] = useState(state.mode);
  const [countInput, setCountInput] = useState(String(state.count));
  const [text, setText] = useState(() => listToText(state.list));
  const [seatText, setSeatText] = useState("");
  useEffect(() => setSeatText(readSeatRosterText()), []);
  const parsed = parseList(text);

  const applyCount = (n) => {
    const v = Math.max(1, Math.min(MAX_COUNT, Math.round(Number(n) || 0)));
    setCountInput(String(v));
    if (state.mode !== "count" || v !== state.count) changeStudents({ mode: "count", count: v });
  };
  const applyList = () => {
    if (parsed.length === 0) return toast.error("이름이나 번호를 한 명 이상 써 주세요.");
    changeStudents({ mode: "list", list: parsed });
    toast.success(`${parsed.length}명으로 바꿨어요.`);
  };
  const listChanged = state.mode !== "list" || listToText(parsed) !== listToText(state.list);
  const tabBtn = (key, label) => (
    <button
      type="button"
      onClick={() => {
        setMode(key);
        if (key === "count") applyCount(countInput);
      }}
      className={`flex-1 rounded-lg py-2 font-bold ${mode === key ? "bg-white text-orange-600 shadow-sm" : "text-gray-500"}`}
    >
      {label}
    </button>
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg font-bold text-gray-800">학생</h3>
      <div className="flex rounded-xl bg-gray-100 p-1">
        {tabBtn("count", "번호로")}
        {tabBtn("list", "이름·번호 직접 쓰기")}
      </div>

      {mode === "count" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>1번부터</span>
          <button type="button" aria-label="한 명 줄이기" onClick={() => applyCount(Number(countInput) - 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
            <MinusIcon className="h-4 w-4" />
          </button>
          <input
            type="number"
            min={1}
            max={MAX_COUNT}
            value={countInput}
            onChange={(e) => setCountInput(e.target.value)}
            onBlur={() => applyCount(countInput)}
            onKeyDown={(e) => e.key === "Enter" && applyCount(countInput)}
            className="w-[70px] rounded-lg border border-gray-300 px-2 py-1 text-center text-lg"
            aria-label="학생 수"
          />
          <button type="button" aria-label="한 명 늘리기" onClick={() => applyCount(Number(countInput) + 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 hover:bg-gray-200">
            <PlusIcon className="h-4 w-4" />
          </button>
          <span>번까지</span>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-gray-500">
            한 줄에 한 명씩 써요. 번호만(<b>3</b>), 이름만(<b>김하늘</b>), 둘 다(<b>3 김하늘</b>) 모두 돼요.
          </p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={"1 김하늘\n2 이도윤\n3 박서준"}
            className="w-full rounded-xl border border-gray-300 p-3 text-[1rem] leading-relaxed outline-orange-400"
            aria-label="학생 이름·번호"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-sm text-gray-500">
              <span>{parsed.length}명</span>
              {seatText && (
                <button type="button" onClick={() => setText(seatText)} className="text-orange-600 underline-offset-2 hover:underline">
                  자리 바꾸기 명단 불러오기
                </button>
              )}
            </div>
            <button type="button" disabled={!listChanged || parsed.length === 0} onClick={applyList} className="rounded-lg bg-orange-500 px-4 py-2 font-bold text-white hover:bg-orange-600 disabled:opacity-40">
              이 명단으로 뽑기
            </button>
          </div>
        </div>
      )}
      <p className="text-sm text-gray-500">학생을 바꾸면 뽑기를 처음부터 다시 해요.</p>
    </section>
  );
}

/** 숨은 설정: 먼저 나올 순서 / 안 나올 학생 */
function RigPanel({ store, onBack }) {
  const { state, students, save } = store;
  const [tab, setTab] = useState("queue");
  const queue = state.rig.queue;
  const never = new Set(state.rig.never);
  const done = new Set(state.picked);
  const setRig = (rig) => save({ rig: { ...state.rig, ...rig } });

  const toggleQueue = (id) => setRig({ queue: queue.includes(id) ? queue.filter((x) => x !== id) : [...queue, id], never: state.rig.never.filter((x) => x !== id) });
  const toggleNever = (id) => setRig({ never: never.has(id) ? state.rig.never.filter((x) => x !== id) : [...state.rig.never, id], queue: queue.filter((x) => x !== id) });

  const tabBtn = (key, text) => (
    <button type="button" onClick={() => setTab(key)} className={`flex-1 rounded-lg py-2 font-bold ${tab === key ? "bg-white text-orange-600 shadow-sm" : "text-gray-500"}`}>
      {text}
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex rounded-xl bg-gray-100 p-1">
        {tabBtn("queue", `먼저 나올 순서${queue.length ? ` ${queue.length}` : ""}`)}
        {tabBtn("never", `안 나올 학생${never.size ? ` ${never.size}` : ""}`)}
      </div>

      {tab === "queue" ? (
        <>
          <p className="text-sm text-gray-500">누른 순서대로 먼저 나와요. 다 나오면 다시 아무나 나와요.</p>
          <StudentGrid
            students={students}
            isOn={(id) => queue.includes(id)}
            badge={(id) => (queue.includes(id) ? queue.indexOf(id) + 1 : null)}
            disabled={(id) => done.has(id)}
            onToggle={toggleQueue}
            onClass="bg-orange-500 text-white"
          />
        </>
      ) : (
        <>
          <p className="text-sm text-gray-500">누른 학생은 뽑기에서 나오지 않아요. 남은 학생 수에도 들어가지 않아요.</p>
          <StudentGrid
            students={students}
            isOn={(id) => never.has(id)}
            disabled={(id) => done.has(id)}
            onToggle={toggleNever}
            onClass="bg-gray-700 text-white"
          />
        </>
      )}

      <div className="flex items-center justify-between">
        <button type="button" className="text-sm text-gray-400 hover:text-gray-600" onClick={() => setRig(tab === "queue" ? { queue: [] } : { never: [] })}>
          모두 지우기
        </button>
        <button type="button" className="text-sm text-gray-400 hover:text-gray-600" onClick={onBack}>
          돌아가기
        </button>
      </div>
    </div>
  );
}

function StudentGrid({ students, isOn, onToggle, onClass, badge = () => null, disabled = () => false }) {
  return (
    <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-8">
      {students.map((s) => {
        const on = isOn(s.id);
        const b = badge(s.id);
        return (
          <button
            key={s.id}
            type="button"
            disabled={disabled(s.id)}
            onClick={() => onToggle(s.id)}
            title={labelOf(s)}
            className={`relative h-11 truncate rounded-lg px-1 text-sm font-semibold transition disabled:opacity-30 ${on ? onClass : "bg-orange-50 text-gray-700 hover:bg-orange-100"}`}
          >
            {s.num != null ? s.num : s.name}
            {b != null && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-900 px-1 text-[0.7rem] text-white">{b}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
