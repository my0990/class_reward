"use client";
// 체험용 선생님 대시보드: 실제 대시보드와 같은 카드·버튼·숫자판을 쓰고, 저장만 브라우저 안에서
// - 화폐 보내기/빼앗기만 동작, 나머지 메뉴는 흐리게 → 누르면 가입 안내
// - 위쪽 띠와 몇 번 써 본 뒤 안내로 가입 유도
import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";
import { toast } from "react-hot-toast";
import useStudentSelection from "@/hooks/dashboard/useStudentSelection";
import useMarqueeSelect from "@/hooks/dashboard/useMarqueeSelect";
import usePointInput from "@/hooks/dashboard/usePointInput";
import { calculateLevel } from "@/util/level/level.utils";
import StudentInfoCard from "@/app/teacher/dashboard/[id]/_dashboard/components/StudentInfoCard";
import PointModal from "@/app/teacher/dashboard/[id]/_dashboard/components/point-modal/PointModal";
import { teacherNav } from "@/config/navConfig";
import { trackGuest } from "@/lib/stats/trackGuest";
import { DEMO_CLASS, makeDemoStudents } from "./demoData";

const NUDGE_AFTER = 3; // 이만큼 주고받으면 가입 안내 한 번
const MAX_POINT = 100000;

export default function DemoDashboard() {
  const [students, setStudents] = useState(makeDemoStudents);
  const [modalId, setModalId] = useState(null);
  const [locked, setLocked] = useState(null); // 흐린 메뉴를 눌렀을 때 그 메뉴 이름
  const uses = useRef(0); // 주고받은 횟수
  const [nudge, setNudge] = useState(false);
  const { currencyName, currencyEmoji, className, expTable } = DEMO_CLASS;

  useEffect(() => {
    trackGuest("guest_demo_visit", { oncePerDay: true });
    trackGuest("guest_demo_weekly", { oncePerWeek: true });
  }, []);

  const selection = useStudentSelection({ studentArr: students, setModalId, classId: "demo" });
  const { activeIds, activeStudentLabels, activeMap, toggleStudent, selectAll, clearAll, setSelectedIds, onSend, onTake, isSend, isSelectedAll, hasSelectedStudent } = selection;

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
      toast.success("완료");
      trackGuest(isSend ? "guest_demo_send" : "guest_demo_take");
      uses.current += 1;
      if (uses.current === NUDGE_AFTER) setTimeout(() => setNudge(true), 600);
    },
    [activeIds, hasSelectedStudent, isSend, clearAll]
  );
  const { display, actions } = usePointInput({ onEnter: handleConfirm });

  const levelMap = useMemo(() => {
    const map = Object.create(null);
    for (const s of students) map[s.userId] = calculateLevel({ exp: s.exp, ...expTable });
    return map;
  }, [students, expTable]);

  const marquee = useMarqueeSelect({ getBase: () => new Set(activeIds), onChange: setSelectedIds, onEmptyClick: clearAll });
  const lockedClick = (label) => () => setLocked(label);

  return (
    <div className="flex min-h-dvh flex-col">
      {/* 체험 안내 띠 */}
      <div className="sticky top-0 z-30 bg-orange-500 text-white">
        <div className="page-width flex flex-wrap items-center justify-between gap-2 py-2 text-sm sm:text-base">
          <span className="font-semibold">체험 중이에요 · 새로고침하면 처음으로 돌아가요</span>
          <SignupLink className="rounded-full bg-white px-4 py-1.5 font-bold text-orange-600 hover:bg-orange-50">무료로 시작하기</SignupLink>
        </div>
      </div>

      {/* 실제 화면과 같은 머리말: 학급 이름만 또렷하게, 메뉴·프로필은 흐리게 */}
      <div className="border-b-2">
        <div className="page-width flex items-center justify-between py-[16px] text-[1.2rem] font-semibold text-gray-500">
          <span className="text-gray-700">{className}</span>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="메뉴 (가입하면 쓸 수 있어요)">
            {teacherNav.map((item) => (
              <button key={item.key ?? item.label} type="button" onClick={lockedClick(item.label)} className="select-none opacity-40 blur-[1.5px] transition hover:opacity-60">
                {item.label}
              </button>
            ))}
          </nav>
          <button type="button" onClick={lockedClick("프로필·설정")} className="h-10 w-10 rounded-full bg-orange-200 opacity-40 blur-[1.5px]" aria-label="프로필 (가입하면 쓸 수 있어요)" />
        </div>
      </div>

      <div className="mb-[24px] flex flex-1 flex-col" {...marquee.rootProps}>
        {marquee.boxElement}
        <div className="page-width flex-1">
          {/* 처음 쓰는 사람을 위한 짧은 안내 */}
          <div data-no-marquee className="mt-4 rounded-2xl bg-orange-50 px-4 py-3 text-[0.95rem] text-orange-900">
            <b>① 학생 카드를 눌러 고르고</b> → <b>② {currencyName} 보내기</b>를 눌러 보세요. 여러 명을 한 번에 고를 수도 있어요.
          </div>

          <div className="flex flex-wrap justify-between gap-2 py-[16px]">
            <div className="flex items-center gap-[12px]">
              <button className="btn bg-orange-500 text-white" onClick={() => (isSelectedAll ? clearAll() : selectAll())}>
                {isSelectedAll ? "모두 해제" : "모두 선택"}
              </button>
              {hasSelectedStudent && (
                <span className="rounded-full bg-orange-100 px-[12px] py-[4px] text-[0.95rem] font-semibold text-orange-800">
                  {isSelectedAll ? `전체 ${activeIds.length}명 선택됨` : `${activeIds.length}명 선택됨`}
                </span>
              )}
            </div>
            <div>
              <button className="btn btn-success mr-[8px] text-white" onClick={onSend} disabled={!hasSelectedStudent}>
                {currencyName} 보내기
              </button>
              <button className="btn bg-red-500 text-white" onClick={onTake} disabled={!hasSelectedStudent}>
                {currencyName} 빼앗기
              </button>
            </div>
          </div>

          <div className="my-[24px] grid grid-cols-[repeat(auto-fill,160px)] justify-between gap-4 max-[543px]:justify-center">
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
        </div>

        {/* 오른쪽 아래 보기 전환도 흐리게 */}
        <div data-no-marquee className="page-width mt-[8px] flex flex-row-reverse">
          <button type="button" onClick={lockedClick("자리 배치 보기")} className="rounded-full bg-white px-[14px] py-[6px] text-[0.9rem] font-semibold text-gray-600 opacity-40 shadow-md ring-1 ring-black/10 blur-[1px]">
            번호순 · 자리 배치
          </button>
        </div>
      </div>

      {/* 아래쪽 가입 안내 */}
      <section className="border-t bg-orange-50">
        <div className="page-width py-10 text-center">
          <h2 className="text-2xl font-extrabold text-slate-800">우리 반으로 바로 시작해 보세요</h2>
          <p className="mt-2 text-slate-600">퀘스트, 상점·키오스크, 학급 온도계, 자리 바꾸기까지 무료로 쓸 수 있어요.</p>
          <SignupLink className="btn mt-5 rounded-full border-none bg-orange-500 px-8 text-lg text-white hover:bg-orange-600">무료로 가입하기</SignupLink>
          <div className="mt-3 text-sm text-slate-500">
            이미 가입했나요?{" "}
            <Link href="/auth/login/teacher" className="text-orange-600 hover:underline">
              로그인
            </Link>
          </div>
        </div>
      </section>

      <PointModal
        isSend={isSend}
        currencyName={currencyName}
        activeStudentLabels={activeStudentLabels}
        modalId={modalId}
        setModalId={setModalId}
        display={display}
        actions={actions}
      />

      {(locked || nudge) && (
        <SignupDialog
          title={locked ? `'${locked}'은(는) 가입하면 쓸 수 있어요` : "어때요, 간단하죠?"}
          text={locked ? "체험에서는 화폐 주고받기만 해 볼 수 있어요." : "가입하면 우리 반 학생으로 바로 시작할 수 있어요."}
          onClose={() => {
            setLocked(null);
            setNudge(false);
          }}
        />
      )}
    </div>
  );
}

function SignupLink({ className, children }) {
  return (
    <Link href="/auth/signup" className={className} onClick={() => trackGuest("guest_demo_signup")}>
      {children}
    </Link>
  );
}

function SignupDialog({ title, text, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4" onClick={onClose}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <h3 className="text-xl font-extrabold text-slate-800">{title}</h3>
        <p className="mt-2 text-slate-600">{text}</p>
        <ul className="mx-auto mt-4 space-y-1 text-left text-[0.95rem] text-slate-600">
          <li>· 학생 관리, 아이템·퀘스트</li>
          <li>· 학생 태블릿용 키오스크, 학급 온도계</li>
          <li>· 자리 바꾸기, 타이머, 번호 뽑기</li>
        </ul>
        <SignupLink className="btn mt-5 w-full rounded-full border-none bg-orange-500 text-lg text-white hover:bg-orange-600">무료로 가입하기</SignupLink>
        <button type="button" className="btn btn-ghost mt-1 w-full" onClick={onClose}>
          계속 체험하기
        </button>
      </div>
    </div>
  );
}
