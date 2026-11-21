"use client";
// 선생님 자리 바꾸기: 이 브라우저에 비회원으로 쓰던 자리 바꾸기가 있으면 "이 학급으로 가져올까요?"
// - 학생 이름은 가져오지 않는다. 비회원 명단 번호 = 학급 번호로 짝지어 배치·조건·지난 자리만 (util/seat/importGuest)
// - 가져오기 / 나중에(이 탭에서는 다시 안 물음) / 가져오지 않기(다시 안 물음)
// - 이미 이 학급에 배치·기록이 있으면 덮어쓴다고 한 번 더 확인
import { useEffect, useMemo, useState } from "react";
import { toast } from "react-hot-toast";
import { importGuestSeatPlan } from "@/server-action/actions/seat/seat.action";
import { hasGuestPlan, mapGuestPlan } from "@/util/seat/importGuest";
import { GUEST_SEAT_KEY } from "./useGuestSeatStore";

const DECIDED_KEY = "kkyul:guest-seat-import"; // "never" | "done" (이 브라우저)
const LATER_KEY = "kkyul:guest-seat-import-later"; // 이 탭에서만

function readGuest() {
  try {
    if (["never", "done"].includes(localStorage.getItem(DECIDED_KEY))) return null;
    if (sessionStorage.getItem(LATER_KEY)) return null;
    const g = JSON.parse(localStorage.getItem(GUEST_SEAT_KEY) || "null");
    return hasGuestPlan(g) ? g : null;
  } catch {
    return null;
  }
}
const remember = (store, key, value) => {
  try {
    store.setItem(key, value);
  } catch {
    /* 저장이 막혀도 이번에는 닫힌다 */
  }
};

export default function GuestImportDialog({ classId, store, onImported }) {
  const [guest, setGuest] = useState(null);
  const [open, setOpen] = useState(true);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => setGuest(readGuest()), []);

  const ready = guest && store.students && store.plan !== undefined;
  const mapped = useMemo(() => (ready ? mapGuestPlan(guest, store.students) : null), [ready, guest, store.students]);
  if (!open || !mapped) return null;

  const hasExisting = Boolean(store.plan?.layout || store.plan?.current);
  const { summary, missing, matched } = mapped;
  const close = () => setOpen(false);

  const later = () => {
    remember(sessionStorage, LATER_KEY, "1");
    close();
  };
  const never = () => {
    remember(localStorage, DECIDED_KEY, "never");
    close();
  };
  const doImport = async () => {
    if (hasExisting && !confirmOverwrite) return setConfirmOverwrite(true);
    setBusy(true);
    try {
      const { layout, rules, current, history } = mapped;
      const res = await importGuestSeatPlan({ classId, layout, rules, current, history });
      if (!res?.result) return void toast.error(res?.message || "가져오지 못했어요.");
      remember(localStorage, DECIDED_KEY, "done");
      await store.refresh();
      toast.success("비회원으로 쓰던 자리 바꾸기를 가져왔어요.");
      close();
      onImported?.();
    } finally {
      setBusy(false);
    }
  };

  const items = [
    `책상 배치 ${summary.rows}줄 × ${summary.cols}칸`,
    summary.apart ? `떨어뜨리기 ${summary.apart}개` : null,
    summary.groups ? `그룹 ${summary.groups}개` : null,
    summary.records ? `저장한 자리 기록 ${summary.records}개` : null,
  ].filter(Boolean);

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 print:hidden" role="dialog" aria-modal="true" aria-labelledby="guest-import-title">
      <div className="w-[min(440px,100%)] rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="guest-import-title" className="text-lg font-bold">
          🪑 비회원으로 쓰던 자리 바꾸기가 있어요
        </h2>
        <p className="mt-1 text-sm text-gray-500">이 브라우저에 저장된 것을 이 학급으로 가져올까요?</p>

        <ul className="mt-4 list-disc space-y-1 pl-5 text-[15px]">
          {items.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>

        <div className="mt-4 rounded-xl bg-orange-50 p-3 text-sm text-gray-600">
          학생 이름은 가져오지 않아요. 비회원 명단의 번호를 이 학급의 같은 번호 학생과 짝지어요. (짝지은 학생 {matched}명)
          {missing.length > 0 && (
            <p className="mt-1 font-semibold text-amber-700">
              {missing.slice(0, 8).join(", ")}
              {missing.length > 8 ? " …" : ""}번은 이 학급에 없어서 그 학생의 조건·자리는 빼요.
            </p>
          )}
        </div>

        {confirmOverwrite && (
          <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-600">
            이 학급에 이미 있는 책상 배치·조건·자리 기록이 가져온 것으로 바뀌어요. 계속할까요?
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-sm btn-ghost text-gray-500" onClick={never} disabled={busy}>
            가져오지 않기
          </button>
          <button type="button" className="btn btn-sm" onClick={later} disabled={busy}>
            나중에
          </button>
          <button
            type="button"
            className={`btn btn-sm border-0 text-white ${confirmOverwrite ? "bg-red-500 hover:bg-red-600" : "bg-orange-500 hover:bg-orange-600"}`}
            onClick={doImport}
            disabled={busy}
          >
            {busy ? "가져오는 중..." : confirmOverwrite ? "바꾸고 가져오기" : "가져오기"}
          </button>
        </div>
      </div>
    </div>
  );
}
