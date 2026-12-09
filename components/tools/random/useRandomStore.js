"use client";
// 비회원 번호 뽑기 저장소: 이 브라우저(localStorage)에만 저장 (서버로 안 보냄)
// - 학생: '자리 바꾸기'에 넣어 둔 명단이 있으면 그 명단, 없으면 1번~학생 수
// - 뽑기 상태(남은·나온·지금 보이는 학생)와 숨은 설정(먼저 나올 번호·안 나올 번호)도 같이
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GUEST_SEAT_KEY } from "@/components/tools/seat/useGuestSeatStore";

const KEY = "kkyul:guest-random:v1";
export const MAX_COUNT = 60;

const DEFAULT = {
  count: 25,
  useRoster: true, // 자리 바꾸기 명단이 있으면 그걸 쓴다
  absent: [], // 이번에 빠지는 학생 (결석 등, 화면에 보이는 설정)
  perPick: 1,
  remaining: null, // null이면 아직 안 섞음 → 전체로 시작
  picked: [],
  shown: [],
  rig: { queue: [], never: [] }, // 숨은 설정: 먼저 나올 순서 / 안 나올 학생
};

function readSeatRoster() {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_SEAT_KEY) || "null");
    return Array.isArray(v?.roster) ? v.roster : [];
  } catch {
    return [];
  }
}

function readState() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v || typeof v !== "object") return DEFAULT;
    return { ...DEFAULT, ...v, rig: { ...DEFAULT.rig, ...(v.rig ?? {}) } };
  } catch {
    return DEFAULT;
  }
}

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function useRandomStore() {
  const [state, setState] = useState(null); // null: 아직 못 읽음 (서버 렌더와 맞추려고 마운트 후에 읽는다)
  const [seatRoster, setSeatRoster] = useState([]);
  const latest = useRef(DEFAULT);

  useEffect(() => {
    latest.current = readState();
    setState(latest.current);
    setSeatRoster(readSeatRoster());
  }, []);

  const save = useCallback((patch) => {
    const next = { ...latest.current, ...(typeof patch === "function" ? patch(latest.current) : patch) };
    latest.current = next;
    setState(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* 사생활 보호 창 등: 화면에서는 그대로 쓴다 */
    }
    return next;
  }, []);

  // 학생 목록: { id, num, name }
  const usingRoster = Boolean(state?.useRoster && seatRoster.length > 0);
  const count = state?.count;
  const students = useMemo(() => {
    if (count == null) return [];
    if (usingRoster) {
      return seatRoster.map((s) => ({
        id: String(s.userId),
        num: s.hideNumber ? null : s.classNumber,
        name: s.profileNickname || "",
      }));
    }
    return Array.from({ length: count }, (_, i) => ({ id: String(i + 1), num: i + 1, name: "" }));
  }, [count, usingRoster, seatRoster]);
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  // 처음부터 다시: 빠지는 학생 빼고 전부 남은 학생으로
  const reset = useCallback(() => {
    const absent = new Set(latest.current.absent);
    return save({ remaining: students.map((x) => x.id).filter((id) => !absent.has(id)), picked: [], shown: [] });
  }, [save, students]);

  // 학생 수·명단 바꾸기: 뽑기를 처음부터 (remaining: null → 아래 effect가 새 명단으로 다시 채움)
  const changeStudents = useCallback((patch) => save({ ...patch, remaining: null, picked: [], shown: [], absent: [], rig: { queue: [], never: [] } }), [save]);

  // 빠지는 학생 켜고 끄기: 빠지면 남은 학생에서 빼고, 다시 넣으면 (아직 안 뽑혔으면) 남은 학생에
  const toggleAbsent = useCallback(
    (id) => {
      const s = latest.current;
      const on = s.absent.includes(id);
      const absent = on ? s.absent.filter((x) => x !== id) : [...s.absent, id];
      let remaining = s.remaining ?? [];
      if (!on) remaining = remaining.filter((x) => x !== id);
      else if (!s.picked.includes(id) && !remaining.includes(id)) remaining = [...remaining, id];
      save({ absent, remaining });
    },
    [save]
  );

  // 명단이 바뀌었으면(학생 수·자리 바꾸기 명단) 뽑기 상태를 맞춘다: 없어진 학생은 빼고, 새 학생은 남은 학생에
  useEffect(() => {
    if (!state || students.length === 0) return;
    const ids = new Set(students.map((s) => s.id));
    if (state.remaining === null) return; // 아래 effect가 채운다
    const known = new Set([...state.remaining, ...state.picked]);
    const absent = new Set(state.absent);
    const remaining = state.remaining.filter((id) => ids.has(id) && !absent.has(id));
    const newcomers = students.map((s) => s.id).filter((id) => !known.has(id) && !absent.has(id));
    const picked = state.picked.filter((id) => ids.has(id));
    const shown = state.shown.filter((id) => ids.has(id));
    const rig = { queue: state.rig.queue.filter((id) => ids.has(id)), never: state.rig.never.filter((id) => ids.has(id)) };
    const changed =
      newcomers.length > 0 ||
      remaining.length !== state.remaining.length ||
      picked.length !== state.picked.length ||
      shown.length !== state.shown.length ||
      rig.queue.length !== state.rig.queue.length ||
      rig.never.length !== state.rig.never.length;
    if (changed) save({ remaining: [...remaining, ...newcomers], picked, shown, rig });
  }, [students]); // eslint-disable-line react-hooks/exhaustive-deps

  // 아직 안 섞었거나 학생 수를 바꿨으면 새 명단으로 시작
  useEffect(() => {
    if (state && state.remaining === null && students.length > 0) reset();
  }, [state, students, reset]);

  /**
   * k명 뽑기. 숨은 설정: 먼저 나올 순서(queue)에 있는 학생을 먼저, 안 나올 학생(never)은 빼고.
   * @returns {string[] | null} 뽑힌 id (더 뽑을 학생이 없으면 null)
   */
  const pick = useCallback(
    (k) => {
      const s = latest.current;
      const never = new Set(s.rig.never);
      const pool = s.remaining.filter((id) => !never.has(id));
      if (pool.length === 0) return null;
      const n = Math.min(Math.max(1, k), pool.length);
      const inPool = new Set(pool);
      const forced = s.rig.queue.filter((id) => inPool.has(id)).slice(0, n);
      const forcedSet = new Set(forced);
      const rest = shuffle(pool.filter((id) => !forcedSet.has(id))).slice(0, n - forced.length);
      const selected = shuffle([...forced, ...rest]); // 정해 둔 학생도 자리는 섞어서 (티 나지 않게)
      const sel = new Set(selected);
      save({
        remaining: s.remaining.filter((id) => !sel.has(id)),
        picked: [...s.picked, ...selected],
        shown: selected,
        rig: { ...s.rig, queue: s.rig.queue.filter((id) => !sel.has(id)) },
      });
      return selected;
    },
    [save]
  );

  return { ready: state !== null, state, save, reset, pick, changeStudents, toggleAbsent, students, byId, usingRoster, seatRosterCount: seatRoster.length };
}
