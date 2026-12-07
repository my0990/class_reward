// 학생에게 나눠 줄 로그인 안내 쪽지 인쇄 (새 창에서 인쇄)
// 이름(실명)은 이 브라우저에 저장된 것만 쓰고 서버로 보내지 않는다.
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/studentPassword";
import { LOGIN_SITE } from "./AccountInfo";

const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function printLoginSlips({ students, names }) {
    const list = [...(students ?? [])].sort((a, b) => (a.classNumber ?? 0) - (b.classNumber ?? 0));
    if (list.length === 0) return;

    const cards = list
        .map((s) => {
            const name = names?.[s.userId];
            // needsNewPassword: true = 처음 비밀번호 그대로, false = 학생이 바꿈, 없음 = 예전 계정이라 모름
            const pwd =
                s.needsNewPassword === false
                    ? `<span class="muted">내가 정한 비밀번호</span>`
                    : `<b>${DEFAULT_STUDENT_PASSWORD}</b>${s.needsNewPassword === true ? "" : `<div class="tiny">(바꿨다면 내가 정한 비밀번호)</div>`}`;
            return `<div class="slip">
  <div class="who">${esc(s.classNumber)}번${name ? ` ${esc(name)}` : ""}</div>
  <table>
    <tr><th>주소</th><td><b>${esc(LOGIN_SITE)}</b></td></tr>
    <tr><th>아이디</th><td><b class="id">${esc(s.userId)}</b></td></tr>
    <tr><th>비밀번호</th><td>${pwd}</td></tr>
  </table>
  <div class="note">처음 로그인하면 나만의 새 비밀번호를 정해요. 비밀번호는 친구에게 알려 주지 않아요.</div>
</div>`;
        })
        .join("");

    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>로그인 안내 쪽지</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 12mm; font-family: "Apple SD Gothic Neo", "Malgun Gothic", sans-serif; color: #222; }
  .bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; }
  .bar button { padding: 8px 16px; border: 0; border-radius: 8px; background: #fb923c; color: #fff; font-weight: 700; font-size: 15px; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; }
  .slip { border: 1px dashed #999; padding: 10px 12px; break-inside: avoid; page-break-inside: avoid; }
  .who { font-weight: 800; font-size: 16px; margin-bottom: 6px; }
  table { border-collapse: collapse; width: 100%; font-size: 14px; }
  th { text-align: left; font-weight: 400; color: #666; width: 64px; padding: 2px 0; vertical-align: top; }
  td { padding: 2px 0; }
  .id { font-size: 16px; }
  .muted { color: #666; }
  .tiny { font-size: 11px; color: #888; }
  .note { margin-top: 6px; font-size: 11px; color: #666; line-height: 1.4; }
  @media print { body { padding: 8mm; } .bar { display: none; } }
</style></head><body>
<div class="bar"><span>점선을 따라 잘라서 나눠 주세요. (${list.length}명)</span><button onclick="window.print()">인쇄하기</button></div>
<div class="grid">${cards}</div>
<script>window.addEventListener("load", function () { setTimeout(function () { window.print(); }, 200); });</script>
</body></html>`;

    const w = window.open("", "_blank");
    if (!w) {
        alert("팝업이 막혀 있어요. 주소창 오른쪽에서 팝업을 허용해 주세요.");
        return;
    }
    w.document.open();
    w.document.write(html);
    w.document.close();
}
