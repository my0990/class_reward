// 공지 본문 링크: [보일 글](주소) 또는 그냥 https://… 주소
// - 주소는 https:// · http:// · / (사이트 안) · ~/ (보고 있는 학급 대시보드 기준, 예: ~/?survey=open) 만 링크로
// - 그 밖(javascript: 등)은 링크로 만들지 않고 글자 그대로 둔다
const TOKEN = /\[([^\]\n]{1,100})\]\(([^)\s]{1,500})\)|(https?:\/\/[^\s<>()]+[^\s<>().,!?'"])/g;

/** href 정리: 쓸 수 있으면 { href, external }, 아니면 null */
export function resolveNoticeHref(raw, classId) {
  const h = String(raw ?? "").trim();
  if (/^https?:\/\//i.test(h)) return { href: h, external: true };
  // 설문 바로 열기 링크: 공지 화면에서는 페이지 이동 없이 그 자리에서 설문 창을 연다
  if (h === "~/?survey=open") return classId ? { href: `/teacher/dashboard/${classId}?survey=open`, external: false, survey: true } : null;
  if (h.startsWith("~/")) return classId ? { href: `/teacher/dashboard/${classId}${h.slice(1) === "/" ? "" : h.slice(1)}`.replace(/\/\?/, "?"), external: false } : null;
  if (h.startsWith("/") && !h.startsWith("//")) return { href: h, external: false };
  return null;
}

/** 본문을 [글, 링크, 글, …] 조각으로 */
export function splitNoticeContent(content, classId) {
  const text = String(content ?? "");
  const parts = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const [whole, label, href, bare] = m;
    const target = resolveNoticeHref(bare ?? href, classId);
    if (!target) continue;
    if (m.index > last) parts.push({ type: "text", text: text.slice(last, m.index) });
    parts.push({ type: "link", text: bare ?? label, ...target });
    last = m.index + whole.length;
  }
  if (last < text.length) parts.push({ type: "text", text: text.slice(last) });
  return parts;
}
