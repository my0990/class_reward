"use client";
// 선생님 화면(대시보드 아래)에서 학생 실명 보이기 — 실명은 이 브라우저에만 (lib/realNames)
// - nick(student): 화면에 보일 이름. 실명 보기가 켜져 있고 실명이 있으면 실명, 아니면 별명
// - 서버로 보내는 값이나 별명 고치는 입력칸에는 쓰지 말 것 (실명이 서버로 갈 수 있음)
// - 이 Provider 밖(키오스크·학생 화면·체험·비회원 도구)에서는 늘 별명
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { loadRealNames, saveRealNames, clearRealNames, realNamesStorageKey } from "@/lib/realNames/realNames";

const plainNick = (s) => s?.profileNickname || s?.userId || "";
const Ctx = createContext({ ready: false, names: {}, show: false, hasAny: false, nick: plainNick });

export function RealNamesProvider({ classId, children }) {
  const [data, setData] = useState({ names: {}, show: true });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setData(loadRealNames(classId));
    setReady(true);
    // 다른 탭에서 바꾸면 따라오기
    const onStorage = (e) => e.key === realNamesStorageKey(classId) && setData(loadRealNames(classId));
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [classId]);

  const update = useCallback(
    (next) => {
      saveRealNames(classId, next);
      setData(loadRealNames(classId));
    },
    [classId]
  );

  const value = useMemo(() => {
    const hasAny = Object.keys(data.names).length > 0;
    const on = hasAny && data.show;
    return {
      ready,
      classId,
      names: data.names,
      show: data.show,
      hasAny,
      nick: (s) => (on && s && data.names[s.userId]) || plainNick(s),
      setNames: (names) => update({ ...data, names }),
      setShow: (show) => update({ ...data, show }),
      clear: () => {
        clearRealNames(classId);
        setData({ names: {}, show: true });
      },
    };
  }, [data, ready, classId, update]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** 실명 상태 전체 (입력 창·전환 버튼용) */
export const useRealNames = () => useContext(Ctx);

/** 화면에 보일 학생 이름: nick(student) */
export const useStudentNick = () => useContext(Ctx).nick;
