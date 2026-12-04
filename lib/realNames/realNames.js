// 학생 실명(학생 관리 표의 '이름' 칸): 선생님 브라우저(localStorage)에만 저장하고 서버로는 절대 보내지 않는다
// - 학급마다 따로: { names: { [userId]: "김민준" }, show: true }
// - 화면에 보일 때만 별명 대신 실명으로 (서버로 가는 값·입력칸에는 쓰지 않음)
const KEY = (classId) => `kkyul:real-names:v1:${classId}`;
export const MAX_NAME = 20;

export const cleanName = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);

export function loadRealNames(classId) {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY(classId)) || "null");
    if (raw && typeof raw === "object" && raw.names && typeof raw.names === "object") {
      return { names: raw.names, show: raw.show !== false };
    }
  } catch {
    /* 저장이 막혔거나 깨진 값 */
  }
  return { names: {}, show: true };
}

export function saveRealNames(classId, data) {
  try {
    const names = Object.fromEntries(Object.entries(data.names ?? {}).map(([k, v]) => [k, cleanName(v)]).filter(([, v]) => v));
    if (!Object.keys(names).length) localStorage.removeItem(KEY(classId));
    else localStorage.setItem(KEY(classId), JSON.stringify({ names, show: data.show !== false }));
    return true;
  } catch {
    return false;
  }
}

export function clearRealNames(classId) {
  try {
    localStorage.removeItem(KEY(classId));
  } catch {
    /* 무시 */
  }
}

export const realNamesStorageKey = KEY;

/**
 * 붙여 넣은 글을 번호 → 이름으로: "3 김민준", "3번 김민준", "3\t김민준", "3. 김민준" (엑셀 두 칸 복사 포함)
 * 번호 없이 이름만 있는 줄은 순서대로 (몇 번째 줄 = 몇 번) — 단, 번호가 있는 줄이 하나라도 있으면 번호 없는 줄은 무시
 */
export function parseRealNames(text) {
  const lines = String(text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const withNum = [];
  const plain = [];
  for (const line of lines) {
    const m = line.match(/^(\d{1,3})\s*(?:번|\.|\)|,|\t|\s)\s*(.+)$/);
    if (m) withNum.push([Number(m[1]), cleanName(m[2].split("\t")[0])]);
    else plain.push(cleanName(line.split("\t")[0]));
  }
  const out = {};
  if (withNum.length) for (const [n, name] of withNum) name && (out[n] = name);
  else plain.forEach((name, i) => name && (out[i + 1] = name));
  return out; // { 번호: 이름 }
}

/** 파일로 내보내기용 CSV (번호,이름) — 학급 학생 순서대로 */
export function toCsv(students, names) {
  const esc = (v) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = students.filter((s) => names[s.userId]).map((s) => `${s.classNumber},${esc(names[s.userId])}`);
  return `﻿번호,이름\n${rows.join("\n")}\n`;
}

/** CSV(번호,이름) → { 번호: 이름 } */
export function fromCsv(text) {
  const out = {};
  for (const line of String(text ?? "").replace(/^﻿/, "").split(/\r?\n/)) {
    const m = line.match(/^\s*(\d{1,3})\s*,\s*"?(.*?)"?\s*$/);
    if (m && cleanName(m[2])) out[Number(m[1])] = cleanName(m[2].replace(/""/g, '"'));
  }
  return out;
}
