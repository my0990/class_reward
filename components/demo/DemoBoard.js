"use client";
// 체험용 대시보드 본체: 실제 대시보드와 같은 학생 카드·버튼·숫자판, 저장은 브라우저 안에서만
// - /demo(전체 체험)와 첫 화면 아래 체험(작게)에서 같이 쓴다
// - count: 학생 수, marquee: 빈 곳 끌어 여러 명 고르기 (휴대폰 스크롤과 부딪혀 첫 화면에서는 끔)
import { useCallback, useMemo, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import useStudentSelection from "@/hooks/dashboard/useStudentSelection";
import useMarqueeSelect from "@/hooks/dashboard/useMarqueeSelect";
import usePointInput from "@/hooks/dashboard/usePointInput";
import { calculateLevel } from "@/util/level/level.utils";
import StudentInfoCard from "@/app/teacher/dashboard/[id]/_dashboard/components/StudentInfoCard";
import PointModal from "@/app/teacher/dashboard/[id]/_dashboard/components/point-modal/PointModal";
import { trackGuest } from "@/lib/stats/trackGuest";
import { DEMO_CLASS, makeDemoStudents } from "./demoData";
import DemoCoach from "./DemoCoach";

const MAX_POINT = 100000;

// notify: 있으면 완료 알림을 화면 위 토스트 대신 이걸로 (첫 화면 작은 창 안에 띄우기)
// coach: 처음에 손가락 애니메이션으로 쓰는 법 보여 주기 (글자 안내 대신)
export default function DemoBoard({ count = 12, marquee: useMarquee = true, onUse, selectionKey = "demo", coach = true, gridClassName = "", notify }) {
  const rootRef = useRef(null);
  const sendRef = useRef(null);
  const [students, setStudents] = useState(() => makeDemoStudents().slice(0, count));
  const [modalId, setModalId] = useState(null);
  const [uses, setUses] = useState(0); // 주고받은 횟수 (단계별 안내가 다음 단계로 넘어가는 데 씀)
  const [coachOn, setCoachOn] = useState(coach);
  const [lastId, setLastId] = useState(null); // 방금 주고받은 학생 (안내 ④가 가리킴)
  const [lastSend, setLastSend] = useState(true);
  const finishCoach = useCallback(() => setCoachOn(false), []);
  const { currencyName, currencyEmoji, expTable } = DEMO_CLASS;

  const { activeIds, activeStudentLabels, activeMap, toggleStudent, selectAll, clearAll, setSelectedIds, onSend, onTake, isSend, isSelectedAll, hasSelectedStudent } =
    useStudentSelection({ studentArr: students, setModalId, classId: selectionKey });

  const handleConfirm = useCallback(
    async (value) => {
      const point = Number(value);
      if (!value || !Number.isInteger(point) || point <= 0) throw new Error("숫자를 입력해주세요");
      if (point > MAX_POINT) throw new Error(`${MAX_POINT.toLocaleString()} 이하로 입력해주세요`);
      if (!hasSelectedStudent) throw new Error("학생을 선택해주세요");
      const ids = new Set(activeIds);
      setStudents((list) => list.map((s) => (ids.has(String(s.userId)) ? { ...s, money: s.money + (isSend ? point : -point) } : s)));
      clearAll();
      setModalId(null);
      if (notify) notify("완료");
      else toast.success("완료");
      trackGuest(isSend ? "guest_demo_send" : "guest_demo_take");
      setLastId(activeIds[0] ?? null);
      setLastSend(Boolean(isSend));
      setUses((n) => n + 1);
      onUse?.();
    },
    [activeIds, hasSelectedStudent, isSend, clearAll, onUse, notify]
  );
  const { display, actions } = usePointInput({ onEnter: handleConfirm });

  const levelMap = useMemo(() => {
    const map = Object.create(null);
    for (const s of students) map[s.userId] = calculateLevel({ exp: s.exp, ...expTable });
    return map;
  }, [students, expTable]);

  const marquee = useMarqueeSelect({ getBase: () => new Set(activeIds), onChange: setSelectedIds, onEmptyClick: clearAll });
  const rootProps = useMarquee ? marquee.rootProps : {};

  return (
    <div ref={rootRef} className="relative" {...rootProps}>
      {coachOn && (
        <DemoCoach
          rootRef={rootRef}
          cardSelector='[data-select-id="demo1"]'
          doneSelector={lastId ? `[data-select-id="${lastId}"]` : null}
          buttonRef={sendRef}
          selected={hasSelectedStudent}
          modalOpen={modalId === "HANDLE_POINT"}
          uses={uses}
          currencyName={currencyName}
          isSend={lastSend}
          onFinish={finishCoach}
        />
      )}
      {useMarquee && marquee.boxElement}

      <div className="flex flex-wrap justify-between gap-2 py-[16px]">
        <div className="flex items-center gap-[12px]">
          <button className="btn bg-orange-500 text-white" onClick={() => (isSelectedAll ? clearAll() : selectAll())}>
            {isSelectedAll ? "모두 해제" : "모두 선택"}
          </button>
          {hasSelectedStudent && (
            <span className="rounded-full bg-orange-100 px-[12px] py-[4px] text-[0.95rem] font-semibold text-orange-800">
              {isSelectedAll ? `전체 ${activeIds.length}명` : `${activeIds.length}명`} 선택됨
            </span>
          )}
        </div>
        <div>
          <button ref={sendRef} className="btn btn-success mr-[8px] text-white" onClick={onSend} disabled={!hasSelectedStudent}>
            {currencyName} 보내기
          </button>
          <button className="btn bg-red-500 text-white" onClick={onTake} disabled={!hasSelectedStudent}>
            {currencyName} 빼앗기
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-[repeat(auto-fill,160px)] justify-between gap-4 max-[543px]:justify-center ${gridClassName}`}>
        {students.map((student) => (
          <StudentInfoCard
            key={student.userId}
            data={student}
            level={levelMap[student.userId] ?? 1}
            currencyemoji={currencyEmoji}
            isActive={activeMap.has(String(student.userId))}
            onClick={() => toggleStudent(student)}
            data-select-id={student.userId}
          />
        ))}
      </div>

      <PointModal
        isSend={isSend}
        currencyName={currencyName}
        activeStudentLabels={activeStudentLabels}
        modalId={modalId}
        setModalId={setModalId}
        display={display}
        actions={actions}
        coachText={coachOn && uses === 0 ? "③ 숫자를 누르고 확인을 눌러요" : null}
      />
    </div>
  );
}
