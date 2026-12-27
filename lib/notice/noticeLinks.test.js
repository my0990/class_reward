import { describe, it, expect } from "vitest";
import { splitNoticeContent, resolveNoticeHref } from "./noticeLinks";

const C = "abc123";

describe("공지 링크", () => {
  it("[글](주소)와 그냥 주소를 링크로", () => {
    const p = splitNoticeContent("게임: [피하기 게임](/tools/dodge) 또는 https://kkyul.kr/tools/dodge.", C);
    expect(p).toEqual([
      { type: "text", text: "게임: " },
      { type: "link", text: "피하기 게임", href: "/tools/dodge", external: false },
      { type: "text", text: " 또는 " },
      { type: "link", text: "https://kkyul.kr/tools/dodge", href: "https://kkyul.kr/tools/dodge", external: true },
      { type: "text", text: "." },
    ]);
  });

  it("~/는 보고 있는 학급 대시보드 기준", () => {
    expect(resolveNoticeHref("~/?survey=open", C)).toEqual({ href: `/teacher/dashboard/${C}?survey=open`, external: false, survey: true });
    expect(resolveNoticeHref("~/store", C).href).toBe(`/teacher/dashboard/${C}/store`);
    expect(resolveNoticeHref("~/", C).href).toBe(`/teacher/dashboard/${C}`);
  });

  it("위험한 주소는 링크로 만들지 않음", () => {
    expect(resolveNoticeHref("javascript:alert(1)", C)).toBeNull();
    expect(resolveNoticeHref("//evil.com", C)).toBeNull();
    const p = splitNoticeContent("[눌러](javascript:alert(1))", C);
    expect(p.every((x) => x.type === "text")).toBe(true);
  });

  it("링크가 없으면 글 그대로", () => {
    expect(splitNoticeContent("안녕하세요\n줄바꿈", C)).toEqual([{ type: "text", text: "안녕하세요\n줄바꿈" }]);
  });
});
