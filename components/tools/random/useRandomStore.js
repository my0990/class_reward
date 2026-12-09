"use client";
// 비회원 번호 뽑기 저장소: 이 브라우저(localStorage)에만 저장 (서버로 안 보냄)
// - 학생: 1번~학생 수, 또는 직접 입력한 이름·번호 목록
// - 뽑기 상태(남은·나온·지금 보이는 학생)와 숨은 설정(정한 학생을 가장 먼저/가장 나중에)도 같이
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GUEST_SEAT_KEY } from "@/components/tools/seat/useGuestSeatStore";

const KEY = "kkyul:guest-random:v1";
export const MAX_COUNT = 60;
export const MAX_LIST = 100;

const DEFAULT = {
  mode: "count", // "count": 1번~학생 수 / "list": 직접 입력
  count: 25,
  list: [], // [{ id, num, name }]
  perPick: 1,
  remaining: null, // null이면 아직 안 섞음 → 전체로 시작
  picked: [],
  shown: [],
  rig: { mode: "first", list: [] }, // 숨은 설정: 정한 학생(list, 순위 순)이 가장 먼저(first)/가장 나중(last)에. 오른쪽 클릭 뽑기에만 적용
};

function readState() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!v || typeof v !== "object") return DEFAULT;
    const rig = v.rig ?? {};
    return {
      ...DEFAULT,
      ...v,
      list: Array.isArray(v.list) ? v.list : [],
      rig: { mode: rig.mode === "last" ? "last" : "first", list: Array.isArray(rig.list) ? rig.list : [] },
    };
  } catch {
    return DEFAULT;
  }
}

/**
 * 직접 입력한 글 → 학생 목록. 한 줄(또는 쉼표)에 한 명.
 * "3" → 3번 / "김하늘" → 이름만 / "3 김하늘", "3. 김하늘", "3번 김하늘" → 3번 김하늘
 */
export function parseList(text) {
  const items = String(text ?? "")
    .split(/[\n,]/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, MAX_LIST);
  return items.map((t, i) => {
    const m = t.match(/^(\d{1,3})\s*(?:번|\.|\))?\s*(.*)$/);
    const num = m ? Number(m[1]) : null;
    const name = (m ? m[2] : t).trim().slice(0, 20);
    return { id: `L${i + 1}`, num, name };
  });
}

/** 학생 목록 → 입력칸 글 (다시 고칠 때) */
export const listToText = (list) => list.map((s) => [s.num != null ? s.num : "", s.name].filter((x) => x !== "").join(" ")).join("\n");

/** 비회원 자리 바꾸기에 넣어 둔 명단 (있으면 불러오기 버튼) */
export function readSeatRosterText() {
  try {
    const v = JSON.parse(localStorage.getItem(GUEST_SEAT_KEY) || "null");
    const roster = Array.isArray(v?.roster) ? v.roster : [];
    return roster.map((s) => [s.hideNumber ? "" : s.classNumber, s.profileNickname || ""].filter((x) => x !== "" && x != null).join(" ")).join("\n");
  } catch {
    return "";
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

  useEffect(() => {
    latest.current = readState();
    setState(latest.current);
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
  const mode = state?.mode;
  const count = state?.count;
  const list = state?.list;
  const students = useMemo(() => {
    if (!mode) return [];
    if (mode === "list") return list ?? [];
    return Array.from({ length: count }, (_, i) => ({ id: String(i + 1), num: i + 1, name: "" }));
  }, [mode, count, list]);
  const byId = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  // 처음부터 다시: 전부 남은 학생으로
  const reset = useCallback(() => save({ remaining: students.map((x) => x.id), picked: [], shown: [] }), [save, students]);

  // 학생 바꾸기(학생 수·직접 입력): 뽑기와 숨은 설정을 처음부터 (remaining: null → 아래 effect가 새 명단으로 채움)
  const changeStudents = useCallback((patch) => save({ ...patch, remaining: null, picked: [], shown: [], rig: { ...latest.current.rig, list: [] } }), [save]);

  // 아직 안 섞었거나 학생을 바꿨으면 새 명단으로 시작
  useEffect(() => {
    if (state && state.remaining === null) reset();
  }, [state, reset]);

  /**
   * k명 뽑기.
   * - rigged=false (보통 클릭): 남은 학생 중 무작위
   * - rigged=true (오른쪽 클릭): 숨은 설정대로. 그 시점에 남아 있는 정한 학생을 순위대로
   *   first: 정한 학생을 순위대로 먼저 → 다 나오면 무작위
   *   last: 다른 학생을 무작위로 먼저 → 다른 학생이 모자랄 때만 정한 학생을 순위대로
   * @returns {string[] | null} 뽑힌 id, 나오는 순서대로 (더 뽑을 학생이 없으면 null)
   */
  const pick = useCallback(
    (k, rigged = false) => {
      const s = latest.current;
      const remaining = s.remaining ?? [];
      if (remaining.length === 0) return null;
      const n = Math.min(Math.max(1, k), remaining.length);
      let selected;
      const inRemaining = new Set(remaining);
      const ranked = rigged ? s.rig.list.filter((id) => inRemaining.has(id)) : [];
      if (ranked.length === 0) {
        selected = shuffle(remaining).slice(0, n);
      } else {
        const rankedSet = new Set(ranked);
        const others = shuffle(remaining.filter((id) => !rankedSet.has(id)));
        if (s.rig.mode === "last") {
          const fromOthers = others.slice(0, n);
          selected = [...fromOthers, ...ranked.slice(0, n - fromOthers.length)];
        } else {
          const fromRanked = ranked.slice(0, n);
          selected = [...fromRanked, ...others.slice(0, n - fromRanked.length)];
        }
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

  return { ready: state !== null, state, save, reset, pick, changeStudents, students, byId };
}
