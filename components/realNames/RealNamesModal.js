"use client";
// 학생 실명 넣기 창 (학생 관리 화면) — 이 브라우저에만 저장, 서버로 보내지 않음
// 번호마다 칸에 쓰거나, 엑셀에서 '번호·이름' 두 칸을 복사해 붙여 넣기. 파일로 내보내기·가져오기(다른 컴퓨터로 옮길 때)
import { useEffect, useRef, useState } from "react";
import { toast } from "react-hot-toast";
import { useRealNames } from "./RealNamesProvider";
import { cleanName, parseRealNames, toCsv, fromCsv, MAX_NAME } from "@/lib/realNames/realNames";

export default function RealNamesModal({ open, onClose, students }) {
  const { names, show, setNames, setShow, clear } = useRealNames();
  const list = [...(students ?? [])].filter((s) => s.role !== "teacher").sort((a, b) => a.classNumber - b.classNumber);
  const [draft, setDraft] = useState({});
  const [paste, setPaste] = useState("");
  const [askClear, setAskClear] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open) {
      setDraft({ ...names });
      setPaste("");
      setAskClear(false);
    }
  }, [open, names]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  // { 번호: 이름 } → 이 반 학생 userId에 맞춰 넣기
  const applyByNumber = (byNum) => {
    const next = { ...draft };
    let n = 0;
    for (const s of list) {
      if (byNum[s.classNumber]) {
        next[s.userId] = byNum[s.classNumber];
        n++;
      }
    }
    setDraft(next);
    return n;
  };

  const onPaste = () => {
    const n = applyByNumber(parseRealNames(paste));
    if (!n) return toast.error("번호와 이름을 찾지 못했어요. '3 김민준'처럼 한 줄에 한 명씩 넣어 주세요.");
    toast.success(`${n}명을 채웠어요. 저장을 눌러 주세요.`);
    setPaste("");
  };

  const onSave = () => {
    const clean = Object.fromEntries(Object.entries(draft).map(([k, v]) => [k, cleanName(v)]).filter(([k, v]) => v && list.some((s) => s.userId === k)));
    setNames(clean);
    toast.success("이 컴퓨터에 저장했어요.");
    onClose();
  };

  const onExport = () => {
    const blob = new Blob([toCsv(list, draft)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "학생실명.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const onImport = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 200_000) return toast.error("파일이 너무 커요.");
    const n = applyByNumber(fromCsv(await file.text()));
    if (!n) return toast.error("가져올 이름이 없어요. 뀰에서 내보낸 파일인지 확인해 주세요.");
    toast.success(`${n}명을 가져왔어요. 저장을 눌러 주세요.`);
  };

  const filled = list.filter((s) => cleanName(draft[s.userId])).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="학생 실명">
        <div className="border-b px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">학생 실명</h2>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
              실명 보기
              <input type="checkbox" className="toggle toggle-sm toggle-warning" checked={show} onChange={(e) => setShow(e.target.checked)} />
            </label>
          </div>
          <p className="mt-2 rounded-lg bg-orange-50 px-3 py-2 text-[0.85rem] leading-relaxed text-orange-900">
            실명은 <b>이 컴퓨터의 브라우저에만</b> 저장되고 서버로 보내지 않아요. 선생님 화면에서만 보이고, 키오스크·학생 화면에는 보이지 않아요.
            다른 컴퓨터에서는 다시 넣거나 파일로 옮겨 주세요. 같이 쓰는 컴퓨터라면 다른 사람도 볼 수 있어요.
          </p>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-white text-left text-gray-500">
              <tr>
                <th className="w-12 py-1">번호</th>
                <th className="py-1">별명</th>
                <th className="py-1">실명</th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.userId} className="border-t border-gray-100">
                  <td className="py-1.5 tabular-nums">{s.classNumber}</td>
                  <td className="max-w-[120px] truncate py-1.5 text-gray-500">{s.profileNickname || s.userId}</td>
                  <td className="py-1">
                    <input
                      value={draft[s.userId] ?? ""}
                      maxLength={MAX_NAME}
                      onChange={(e) => setDraft((d) => ({ ...d, [s.userId]: e.target.value }))}
                      className="input input-bordered input-sm w-full"
                      aria-label={`${s.classNumber}번 실명`}
                      autoComplete="off"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <details className="mt-3 rounded-lg border border-gray-200 px-3 py-2">
            <summary className="cursor-pointer text-sm font-semibold text-gray-700">엑셀에서 한꺼번에 붙여 넣기</summary>
            <p className="mt-2 text-xs text-gray-500">번호와 이름 두 칸을 복사해 붙여 넣거나, 한 줄에 &quot;3 김민준&quot;처럼 적어요.</p>
            <textarea value={paste} onChange={(e) => setPaste(e.target.value)} rows={4} className="textarea textarea-bordered mt-2 w-full text-sm" placeholder={"1 김민준\n2 이서연"} />
            <button type="button" onClick={onPaste} disabled={!paste.trim()} className="btn btn-sm mt-1 w-full">
              칸에 채우기
            </button>
          </details>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t px-5 py-3">
          <button type="button" className="btn btn-sm btn-ghost" onClick={onExport} disabled={!filled}>
            파일로 내보내기
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => fileRef.current?.click()}>
            파일 가져오기
          </button>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onImport} />
          {askClear ? (
            <span className="flex items-center gap-1 text-sm">
              정말 지울까요?
              <button
                type="button"
                className="btn btn-xs border-none bg-red-500 text-white"
                onClick={() => {
                  clear();
                  toast.success("이 컴퓨터에서 실명을 지웠어요.");
                  onClose();
                }}
              >
                지우기
              </button>
              <button type="button" className="btn btn-xs btn-ghost" onClick={() => setAskClear(false)}>
                취소
              </button>
            </span>
          ) : (
            <button type="button" className="btn btn-sm btn-ghost text-red-500" onClick={() => setAskClear(true)} disabled={!Object.keys(names).length}>
              이 컴퓨터에서 지우기
            </button>
          )}
          <span className="ml-auto text-xs text-gray-500">{filled}/{list.length}명</span>
          <button type="button" className="btn btn-sm border-none bg-orange-500 text-white hover:bg-orange-600" onClick={onSave}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}
