"use client";
// 비회원 번호 뽑기 (/tools/random)
// - 학생: 1번~학생 수, 또는 설정에서 이름·번호를 직접 써서 (자리 바꾸기 명단 불러오기도 됨)
// - 한 번 나온 학생은 다시 안 나옴 (다 뽑으면 안내만, 처음부터는 ↻ 버튼)
// - 숨은 설정: 설정 창 왼쪽 위 🍊 → 코드 → 가장 먼저/가장 나중에 나올 학생 (뽑기 버튼 오른쪽 클릭 때만) 
// 모든 내용은 이 브라우저에만 저장한다.
import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { toast } from "react-hot-toast";
import { ArrowPathIcon, ArrowsPointingInIcon, ArrowsPointingOutIcon, Cog6ToothIcon, MinusIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import KkyulLogo from "@/components/tools/KkyulLogo";
import ModalTemplate from "@/components/ui/common/ModalTemplate";
import { CodeModal } from "@/components/tools/seat/KkyulTab";
import { trackGuest } from "@/lib/stats/trackGuest";
import { useRandomStore, MAX_COUNT, MAX_LIST, MAX_NAME, newId, numberList, readSeatRoster, sortStudents } from "./useRandomStore";

const SETTINGS_ID = "RANDOM_SETTINGS";
// 뽑기 정하기(조작)를 여는 코드 (화면에는 안 보임, 입력할 때도 ●로 가려짐). 바꾸려면 여기만 고치면 된다
export const RANDOM_SECRET_CODE = "0506";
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
  const { ready, state, activeStudents, byId } = store;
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

  const leftCount = (state?.remaining ?? []).length;

  // rigged: 뽑기 버튼을 마우스 오른쪽으로 누르면 숨은 설정대로 (보통 클릭·스페이스바는 무작위)
  const onPick = useCallback((rigged = false) => {
    if (!state || rolling) return;
    if (activeStudents.length === 0) {
      toast("먼저 학생 명단을 만들어 주세요.", { icon: "📝", id: "random-no-students" });
      setModalId(SETTINGS_ID);
      return;
    }
    const selected = store.pick(state.perPick, rigged);
    if (!selected) {
      // 다 뽑았으면 그대로 두고 안내만 (다시 하려면 오른쪽 위 '처음부터 다시')
      toast("모두 뽑았어요! 다시 뽑으려면 오른쪽 위 ↻ 버튼을 눌러 주세요.", { icon: "🎉", id: "random-all-picked" });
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
  }, [state, rolling, store, activeStudents.length]);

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
  const randomStudent = () => activeStudents[Math.floor(Math.random() * activeStudents.length)];
  const iconBtn = "flex h-10 w-10 items-center justify-center rounded-xl bg-white text-gray-600 shadow-sm hover:bg-orange-50";

  return (
    <div ref={wrapRef} className="flex h-dvh w-full flex-col gap-4 bg-orange-50 p-4 sm:gap-5 sm:px-8 sm:py-5">
      {/* 위 한 줄: 뀰 로고 · 나온 번호 · 설정·처음부터·전체 화면 (위아래 여백을 아래 버튼 줄과 비슷하게) */}
      {/* 위 줄과 아래 줄은 같은 높이(64px), 가운데 화면과의 간격도 같게 (gap) */}
      <div className="flex min-h-16 shrink-0 items-center gap-3 sm:gap-5">
        <KkyulLogo size={52} href="/tools/random" label="번호 뽑기 첫 화면" title="뀰 번호 뽑기" />
        {/* 나온 학생: '나온 번호' 글자는 왼쪽에 고정, 번호는 그 오른쪽에서만 줄바꿈 (화면 너비의 절반까지, 많아지면 그 안에서 스크롤) */}
        <div className="flex min-w-0 flex-1 items-start gap-2 text-[1.05rem] sm:max-w-[50vw] sm:gap-3 sm:text-[1.2rem]">
          <span className="shrink-0 py-0.5 font-bold leading-7 text-gray-700">나온 번호</span>
          <div className="flex max-h-[4.25rem] min-w-0 flex-1 flex-wrap content-start gap-1 overflow-y-auto py-0.5">
            {pickedSorted.length === 0 ? (
              <span className="leading-7 text-gray-400">아직 없어요</span>
            ) : (
              pickedSorted.map((s) => (
                <span key={s.id} className={`inline-flex h-7 items-center justify-center rounded-full bg-white font-semibold tabular-nums text-orange-600 shadow-sm ${s.num != null ? "w-[2.6rem]" : "px-2"}`}>
                  {s.num != null ? s.num : s.name}
                </span>
              ))
            )}
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2">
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

      {/* 뽑힌 카드 */}
      <div className="relative flex min-h-0 flex-1 flex-wrap content-center items-center justify-center gap-4 overflow-y-auto rounded-3xl bg-orange-300 p-4">
        {activeStudents.length === 0 ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="text-[1.6rem] font-bold text-orange-900/70 sm:text-[2.2rem]">먼저 학생 명단을 만들어 주세요</div>
            <button type="button" onClick={() => setModalId(SETTINGS_ID)} className="rounded-full bg-white px-6 py-3 text-lg font-bold text-orange-600 shadow-sm hover:bg-orange-50">
              학생 명단 만들기
            </button>
          </div>
        ) : shownIds.length === 0 ? (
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
      <div className="grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-3">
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
            onClick={() => onPick(false)}
            onContextMenu={(e) => {
              e.preventDefault(); // 오른쪽 클릭 메뉴 대신 숨은 설정대로 뽑기
              onPick(true);
            }}
            disabled={Boolean(rolling)}
            className="h-14 min-w-[160px] rounded-full bg-orange-500 px-8 text-[1.4rem] font-extrabold text-white shadow-md transition hover:bg-orange-600 active:scale-95 disabled:opacity-70"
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

/** 설정: 학생 명단(번호/직접 쓰기) · (숨은) 가장 먼저/가장 나중에 나올 학생 */
function SettingsModal({ modalId, setModalId, store }) {
  const [unlocked, setUnlocked] = useState(false);
  const [asking, setAsking] = useState(false);
  const [code, setCode] = useState("");
  const reset = () => {
    setUnlocked(false);
    setAsking(false);
  };
  return (
    <ModalTemplate id={SETTINGS_ID} modalId={modalId} setModalId={setModalId} onClose={reset} className="w-[calc(100%-24px)] max-w-[620px]">
      {({ close }) => (
        <div className="relative max-h-[85dvh] overflow-y-auto p-5 sm:p-7">
          {/* 왼쪽 위: 장식처럼 보이는 🍊 (숨은 버튼) + 제목 */}
          <div className="mb-4 flex items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => {
                setAsking((v) => !v);
                setCode("");
              }}
              className="-ml-1 flex h-10 w-10 cursor-default select-none items-center justify-center text-[1.8rem]"
            >
              🍊
            </button>
            <h3 className="text-xl font-bold text-gray-800">{unlocked ? "뽑기 정하기" : "학생 명단"}</h3>
          </div>

          {unlocked ? <RigPanel store={store} onBack={() => setUnlocked(false)} onDone={close} /> : <BasicSettings store={store} onDone={close} />}

          {asking && (
            <CodeModal
              code={code}
              setCode={setCode}
              onClose={() => setAsking(false)}
              onSubmit={(e) => {
                e.preventDefault();
                if (code.trim() === RANDOM_SECRET_CODE) {
                  setUnlocked(true);
                  setAsking(false);
                }
                setCode(""); // 틀려도 아무 안내 없이
              }}
            />
          )}
        </div>
      )}
    </ModalTemplate>
  );
}

/**
 * 학생 명단: 번호·이름 칸에 써서 한 명씩 추가 → 아래 목록(번호순)에서 제외·삭제. [확인]을 눌러야 적용
 * - 번호 칸에서 스페이스바 → 이름 칸 / 이름 칸에서 Enter → 추가하고 다음 번호를 채운 채 이름 칸에 커서
 * - 오른쪽 위 '번호로 한번에 만들기': 1번~N번
 */
function BasicSettings({ store, onDone }) {
  const { state, setList } = store;
  const [draft, setDraft] = useState(() => state.list);
  const [num, setNum] = useState(() => String(nextNum(state.list)));
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [bulkN, setBulkN] = useState("25");
  const [seatRoster, setSeatRoster] = useState([]);
  useEffect(() => setSeatRoster(readSeatRoster()), []);
  const numRef = useRef(null);
  const nameRef = useRef(null);
  // 한글 입력 중 Enter: 글자가 다 들어간 뒤 한 번만 추가한다.
  // 브라우저에 따라(맥 크롬 등) 조합 중 Enter 다음에 Enter가 한 번 더 오므로, 그게 오면 그걸로 추가하고 예약은 취소
  const addAfterCompose = useRef(false);
  const pendingAdd = useRef(null);

  const [flash, setFlash] = useState(null);
  const listRef = useRef(null);
  // 추가(덮어쓰기)한 학생이 명단에서 안 보이면 거기로 스크롤
  useEffect(() => {
    if (!flash) return undefined;
    const row = listRef.current?.querySelector(`[data-sid="${flash}"]`);
    row?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    const t = setTimeout(() => setFlash(null), 1200);
    return () => clearTimeout(t);
  }, [flash, draft]);

  const sorted = sortStudents(draft);
  const activeCount = draft.filter((x) => !x.excluded).length;

  // 추가한 뒤에는 이름 칸에 커서 (다음 번호는 번호 칸에 미리 채워져 있음)
  const focusName = () => setTimeout(() => nameRef.current?.focus(), 0);

  const add = () => {
    const n = num.trim() === "" ? null : Number(num);
    const nm = name.trim().slice(0, MAX_NAME);
    if (n == null && !nm) return setError("번호나 이름을 써 주세요.");
    const same = n != null ? draft.find((x) => x.num === n) : null;
    if (!same && draft.length >= MAX_LIST) return setError(`${MAX_LIST}명까지 넣을 수 있어요.`);
    // 이미 있는 번호면 그 학생을 덮어쓴다 (id는 그대로 → 뽑기도 그대로 이어짐)
    const added = same ? same.id : newId();
    const next = same
      ? draft.map((x) => (x.id === same.id ? { ...x, name: nm } : x))
      : [...draft, { id: added, num: n, name: nm, excluded: false }];
    setFlash(added); // 명단에서 그 학생으로 스크롤 + 잠깐 표시
    setDraft(next);
    setName("");
    setError("");
    setNum(n != null ? String(nextNum(next)) : "");
    focusName();
  };

  const addRef = useRef(add);
  addRef.current = add;

  const onNumKey = (e) => {
    if (e.key === " ") {
      e.preventDefault();
      nameRef.current?.focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  };
  const onNameKey = (e) => {
    if (e.key === "Enter") { // Tab은 추가하지 않음 (평소처럼 다음 칸으로)
      e.preventDefault();
      if (e.nativeEvent.isComposing) {
        addAfterCompose.current = true;
        return;
      }
      if (pendingAdd.current) {
        clearTimeout(pendingAdd.current);
        pendingAdd.current = null;
      }
      add();
    }
  };

  const toggleExclude = (id) => setDraft((d) => d.map((x) => (x.id === id ? { ...x, excluded: !x.excluded } : x)));
  const remove = (id) => setDraft((d) => d.filter((x) => x.id !== id));
  const rename = (id, v) => setDraft((d) => d.map((x) => (x.id === id ? { ...x, name: v.slice(0, MAX_NAME) } : x)));
  const makeNumbers = () => {
    const n = Math.max(1, Math.min(MAX_COUNT, Math.round(Number(bulkN) || 0)));
    const next = numberList(n);
    setDraft(next);
    setBulkN(String(n));
    setNum(String(nextNum(next)));
    setError("");
  };

  const onConfirm = () => {
    if (activeCount === 0) return setError("뽑을 학생이 한 명 이상 있어야 해요.");
    setList(draft.map((x) => ({ ...x, name: x.name.trim() })));
    onDone();
  };

  return (
    <section className="flex flex-col gap-3">
      {/* 오른쪽 위: 번호로 한번에 만들기 (설정 창 제목 줄 오른쪽, 지금 명단 대신 1번~N번) */}
      <div className="-mt-1 mb-1 flex items-center justify-end gap-2 text-sm text-gray-600 sm:absolute sm:right-7 sm:top-[34px] sm:m-0">
        <span className="whitespace-pre">1  ~</span>
        <input
          type="number"
          min={1}
          max={MAX_COUNT}
          value={bulkN}
          onChange={(e) => setBulkN(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && makeNumbers()}
          className="w-[52px] rounded-lg border border-gray-300 px-1 py-1 text-center"
          aria-label="마지막 번호"
        />
        <span>번</span>
        <button type="button" onClick={makeNumbers} className="rounded-lg px-2.5 py-1 font-semibold text-orange-600 ring-1 ring-orange-200 hover:bg-orange-50">
          번호로 한번에 만들기
        </button>
      </div>

      {/* 입력: 번호 | 이름 | 추가 */}
      <div className="flex items-stretch gap-2">
        <input
          ref={numRef}
          value={num}
          onChange={(e) => {
            setNum(e.target.value.replace(/\D/g, "").slice(0, 3));
            setError("");
          }}
          onKeyDown={onNumKey}
          inputMode="numeric"
          placeholder="번호"
          aria-label="번호"
          className="w-[76px] rounded-xl border-2 border-gray-300 px-2 py-2 text-center text-lg outline-orange-400"
        />
        <input
          ref={nameRef}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
          onKeyDown={onNameKey}
          onCompositionEnd={() => {
            if (!addAfterCompose.current) return;
            addAfterCompose.current = false;
            // 두 번째 Enter가 안 오는 브라우저를 위해 예약 (오면 위에서 취소)
            pendingAdd.current = setTimeout(() => {
              pendingAdd.current = null;
              addRef.current();
            }, 80);
          }}
          maxLength={MAX_NAME}
          placeholder="이름 (안 써도 돼요)"
          aria-label="이름"
          className="min-w-0 flex-1 rounded-xl border-2 border-gray-300 px-3 py-2 text-lg outline-orange-400"
        />
        <button type="button" onClick={add} className="shrink-0 rounded-xl bg-orange-100 px-4 font-bold text-orange-700 hover:bg-orange-200">
          추가
        </button>
      </div>
      {error && <p className="-mt-1 text-sm font-semibold text-red-500">{error}</p>}

      {/* 명단 (번호순) */}
      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>
          전체 학생 {draft.length}명 (후보 {activeCount}명, 제외 {draft.length - activeCount}명)
        </span>
        {seatRoster.length > 0 && (
          <button type="button" onClick={() => setDraft(seatRoster.map((x) => ({ ...x, id: newId() })))} className="text-orange-600 hover:underline">
            자리 바꾸기 명단 불러오기
          </button>
        )}
      </div>
      <ul ref={listRef} className="max-h-[38dvh] divide-y divide-gray-100 overflow-y-auto rounded-xl border border-gray-200">
        {sorted.length === 0 ? (
          <li className="px-3 py-6 text-center text-gray-400">아직 학생이 없어요. 위에서 추가해 주세요.</li>
        ) : (
          sorted.map((x) => (
            <li key={x.id} data-sid={x.id} className={`flex items-center gap-3 px-3 py-2 transition-colors duration-500 ${flash === x.id ? "bg-orange-100" : x.excluded ? "bg-gray-50" : ""}`}>
              <span className={`w-[44px] text-right font-bold tabular-nums ${x.excluded ? "text-gray-300" : "text-orange-600"}`}>{x.num != null ? `${x.num}번` : "–"}</span>
              {/* 이름 바로 고치기 */}
              <input
                value={x.name}
                onChange={(e) => rename(x.id, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.nativeEvent.isComposing && e.currentTarget.blur()}
                maxLength={MAX_NAME}
                placeholder="이름 없음"
                aria-label={`${x.num != null ? `${x.num}번 ` : ""}이름`}
                className={`min-w-0 flex-1 rounded-md bg-transparent px-2 py-1 outline-none placeholder:text-gray-300 hover:bg-gray-100 focus:bg-white focus:ring-2 focus:ring-orange-300 ${x.excluded ? "text-gray-400 line-through" : "text-gray-800"}`}
              />
              <button type="button" onClick={() => toggleExclude(x.id)} className="w-[52px] rounded-lg py-1 text-sm text-gray-600 ring-1 ring-gray-200 hover:bg-gray-100">
                {x.excluded ? "복원" : "제외"}
              </button>
              <button type="button" onClick={() => remove(x.id)} aria-label={`${x.num != null ? `${x.num}번 ` : ""}${x.name} 삭제`} className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-500">
                <TrashIcon className="h-5 w-5" />
              </button>
            </li>
          ))
        )}
      </ul>

      <button type="button" onClick={onConfirm} className="mt-1 h-12 w-full rounded-xl bg-orange-500 text-lg font-bold text-white hover:bg-orange-600">
        확인
      </button>
    </section>
  );
}

/** 다음에 쓸 번호 (가장 큰 번호 + 1) */
function nextNum(list) {
  const nums = (list ?? []).map((x) => x.num).filter((n) => n != null);
  return nums.length ? Math.max(...nums) + 1 : 1;
}

/** 숨은 설정: 가장 먼저 / 가장 나중에 나올 학생 (뽑기 버튼을 오른쪽 클릭할 때만) */
function RigPanel({ store, onBack, onDone }) {
  const { state, activeStudents: students, save } = store;
  const [mode, setMode] = useState("first"); // 지금 누르면 어느 쪽에 넣을지
  const { first, last } = state.rig;
  const total = students.length;
  // 검은 숫자 = 몇 번째로 나오는지 (한 번 정하면 바뀌지 않음): 먼저는 1, 2, 3… / 나중은 맨 끝, 끝에서 2번째…
  const orderOf = (id) => {
    const f = first.indexOf(id);
    if (f >= 0) return f + 1;
    const l = last.indexOf(id);
    return l >= 0 ? total - l : null;
  };
  const toggle = (id) => {
    const list = mode === "first" ? first : last;
    if (list.includes(id)) {
      save({ rig: { ...state.rig, [mode]: list.filter((x) => x !== id) } });
    } else {
      // 다른 쪽에 있었으면 옮긴다
      save({ rig: { first: mode === "first" ? [...first, id] : first.filter((x) => x !== id), last: mode === "last" ? [...last, id] : last.filter((x) => x !== id) } });
    }
  };

  const modeBtn = (key, title, desc, count) => (
    <button
      type="button"
      onClick={() => setMode(key)}
      className={`flex-1 rounded-xl border-2 p-3 text-left transition ${mode === key ? "border-orange-500 bg-orange-50" : "border-gray-200 hover:bg-gray-50"}`}
    >
      <div className={`font-bold ${mode === key ? "text-orange-600" : "text-gray-700"}`}>
        {title}
        {count > 0 && <span className="ml-1 text-sm">({count})</span>}
      </div>
      <div className="mt-0.5 text-sm text-gray-500">{desc}</div>
    </button>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        {modeBtn("first", "가장 먼저 나오게 하기", "누른 순서대로 1번째, 2번째…", first.length)}
        {modeBtn("last", "가장 나중에 나오게 하기", `누른 순서대로 맨 끝(${total}번째), 그 앞…`, last.length)}
      </div>

      <div>
        <p className="text-sm text-gray-500">검은 숫자는 그 학생이 몇 번째로 나오는지예요. 다시 누르면 빠져요.</p>
        <StudentGrid
          students={students}
          isOn={(id) => first.includes(id) || last.includes(id)}
          onClassOf={(id) => (first.includes(id) ? "bg-orange-500 text-white" : "bg-gray-700 text-white")}
          badge={orderOf}
          onToggle={toggle}
        />
      </div>

      <p className="rounded-xl bg-gray-50 px-3 py-2 text-sm leading-relaxed text-gray-600">
        뽑기 버튼을 <b>마우스 오른쪽</b>으로 누를 때만 이대로 나와요. 왼쪽으로 누르거나 스페이스바를 누르면 평소처럼 무작위예요.
        중간부터 오른쪽으로 눌러도 그때 남아 있는 학생 중에서 이 순서대로 나와요.
      </p>

      <div className="flex items-center justify-between">
        <button type="button" className="text-sm text-gray-400 hover:text-gray-600" onClick={() => save({ rig: { first: [], last: [] } })}>
          모두 지우기
        </button>
        <button type="button" className="text-sm text-gray-400 hover:text-gray-600" onClick={onBack}>
          돌아가기
        </button>
      </div>
      <button type="button" onClick={onDone} className="h-12 w-full rounded-xl bg-orange-500 text-lg font-bold text-white hover:bg-orange-600">
        확인
      </button>
    </div>
  );
}

function StudentGrid({ students, isOn, onToggle, onClass, onClassOf, badge = () => null, disabled = () => false }) {
  return (
    <div className="mt-2 grid grid-cols-5 gap-2 pr-1 pt-2 sm:grid-cols-8">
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
            className={`relative h-11 min-w-0 rounded-lg px-1 text-sm font-semibold transition disabled:opacity-30 ${on ? (onClassOf ? onClassOf(s.id) : onClass) : "bg-orange-50 text-gray-700 hover:bg-orange-100"}`}
          >
            {/* 글자만 줄이고(…) 버튼은 잘라내지 않음 → 순위 숫자가 모서리 밖으로 나와도 보임 */}
            <span className="block truncate">{s.num != null ? s.num : s.name}</span>
            {b != null && (
              <span className="absolute -right-1.5 -top-2 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-gray-900 px-1 text-[0.7rem] text-white">{b}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
