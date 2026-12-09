"use client";
// 비회원 번호 뽑기 저장소: 이 브라우저(localStorage)에만 저장 (서버로 안 보냄)
// - 학생 명단: [{ id, num, name, excluded }] (excluded: 뽑기에서 제외)
// - 뽑기 상태(남은·나온·지금 보이는 학생)와 숨은 설정(가장 먼저/가장 나중에 나올 학생)도 같이
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GUEST_SEAT_KEY } from "@/components/tools/seat/useGuestSeatStore";

const KEY = "kkyul:guest-random:v1";
export const MAX_COUNT = 60; // 번호로 한번에 만들기
export const MAX_LIST = 100;
export const MAX_NAME = 20;

export const newId = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/** 1번~n번 명단 */
export const numberList = (n) => Array.from({ length: n }, (_, i) => ({ id: newId(), num: i + 1, name: "", excluded: false }));

/** 번호순(번호 없는 학생은 뒤), 같으면 이름순 */
export const sortStudents = (list) =>
  [...list].sort((a, b) => (a.num ?? Infinity) - (b.num ?? Infinity) || (a.name || "").localeCompare(b.name || "", "ko"));

const DEFAULT = {
  list: null, // 처음엔 1~25번 (마운트 후 만든다)
  perPick: 1,
  remaining: null, // null이면 아직 안 섞음 → 전체로 시작
  picked: [],
  shown: [],
  rig: { first: [], last: [] }, // 숨은 설정(오른쪽 클릭 뽑기에만): first 누른 순서대로 맨 앞 1·2·3번째, last 누른 순서대로 맨 끝·끝에서 2번째…
};

function readState() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v || typeof v !== "object") return { ...DEFAULT, list: numberList(25) };
    const rig = v.rig ?? {};
    let list;
    if (Array.isArray(v.list) && v.list.length > 0 && v.mode !== "count") {
      list = v.list.map((s) => ({ id: s.id || newId(), num: s.num ?? null, name: s.name ?? "", excluded: Boolean(s.excluded) }));
    } else {
      list = numberList(Math.max(1, Math.min(MAX_COUNT, Number(v.count) || 25))); // 예전 '번호로' 설정
    }
    // 예전 형식이면 뽑기 상태의 id가 맞지 않으므로 처음부터
    const sameIds = Array.isArray(v.list) && v.mode !== "count";
    return {
      ...DEFAULT,
      perPick: v.perPick ?? 1,
      list,
      remaining: sameIds ? v.remaining ?? null : null,
      picked: sameIds ? v.picked ?? [] : [],
      shown: sameIds ? v.shown ?? [] : [],
      rig: sameIds ? { first: Array.isArray(rig.first) ? rig.first : [], last: Array.isArray(rig.last) ? rig.last : [] } : DEFAULT.rig,
    };
  } catch {
    return { ...DEFAULT, list: numberList(25) };
  }
}

/** 비회원 자리 바꾸기에 넣어 둔 명단 (있으면 불러오기) */
export function readSeatRoster() {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_SEAT_KEY) || "null");
    const roster = Array.isArray(v?.roster) ? v.roster : [];
    return roster.map((s) => ({ id: newId(), num: s.hideNumber ? null : s.classNumber ?? null, name: s.profileNickname || "", excluded: false }));
  } catch {
    return [];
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
  const latest = useRef(DEFAULT);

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

  useEffect(() => {
    latest.current = readState();
    save({});
  }, [save]);

  const list = state?.list;
  const students = useMemo(() => sortStudents(list ?? []), [list]); // 전체 (제외 포함)
  const activeStudents = useMemo(() => students.filter((s) => !s.excluded), [students]); // 뽑기에 들어가는 학생
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  // 처음부터 다시: 제외 안 된 학생 전부 남은 학생으로
  const reset = useCallback(() => save({ remaining: activeStudents.map((x) => x.id), picked: [], shown: [] }), [save, activeStudents]);

  // 아직 안 섞었으면 명단으로 시작
  useEffect(() => {
    if (state && state.remaining === null) reset();
  }, [state, reset]);

  /**
   * 명단 바꾸기 (설정 창 [확인]). 뽑기는 이어서 한다:
   * 지운 학생은 빠지고, 새 학생과 제외를 푼 학생(아직 안 나온)은 남은 학생에, 제외한 학생은 남은 학생에서 빠진다.
   */
  const setList = useCallback(
    (nextList) => {
      const s = latest.current;
      const all = new Set(nextList.map((x) => x.id));
      const active = nextList.filter((x) => !x.excluded).map((x) => x.id);
      const activeSet = new Set(active);
      const picked = s.picked.filter((id) => all.has(id));
      const pickedSet = new Set(picked);
      const remainingOld = (s.remaining ?? []).filter((id) => activeSet.has(id));
      const remainingSet = new Set(remainingOld);
      const added = active.filter((id) => !remainingSet.has(id) && !pickedSet.has(id));
      save({
        list: nextList,
        remaining: [...remainingOld, ...added],
        picked,
        shown: s.shown.filter((id) => all.has(id)),
        rig: { first: s.rig.first.filter((id) => activeSet.has(id)), last: s.rig.last.filter((id) => activeSet.has(id)) },
      });
    },
    [save]
  );

  /**
   * k명 뽑기.
   * - rigged=false (보통 클릭): 남은 학생 중 무작위
   * - rigged=true (오른쪽 클릭): 숨은 설정대로. 그 시점에 남아 있는 학생 기준으로
   *   [먼저 학생(누른 순서)] → [나머지 무작위] → [나중 학생(나중에 누른 학생부터, 처음 누른 학생이 맨 끝)]
   * @returns {string[] | null} 뽑힌 id, 나오는 순서대로 (더 뽑을 학생이 없으면 null)
   */
  const pick = useCallback(
    (k, rigged = false) => {
      const s = latest.current;
      const remaining = s.remaining ?? [];
      if (remaining.length === 0) return null;
      const n = Math.min(Math.max(1, k), remaining.length);
      let selected;
      if (!rigged) {
        selected = shuffle(remaining).slice(0, n);
      } else {
        const inRemaining = new Set(remaining);
        const first = s.rig.first.filter((id) => inRemaining.has(id));
        const last = s.rig.last.filter((id) => inRemaining.has(id) && !first.includes(id)).reverse();
        const fixed = new Set([...first, ...last]);
        const others = shuffle(remaining.filter((id) => !fixed.has(id)));
        selected = [...first, ...others, ...last].slice(0, n);
      }
      const sel = new Set(selected);
      save({
        remaining: remaining.filter((id) => !sel.has(id)),
        picked: [...s.picked, ...selected],
        shown: selected,
      });
      return selected;
    },
    [save]
  );

  return { ready: state !== null && Array.isArray(state.list), state, save, reset, pick, setList, students, activeStudents, byId };
}
