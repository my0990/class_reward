import { describe, it, expect } from "vitest";
import { mapGuestPlan, hasGuestPlan } from "./importGuest.js";
import { makeLayout } from "./seatAlgorithm.js";

const layout = makeLayout(2, 3);
const guest = {
  roster: [1, 2, 3, 4].map((n) => ({ userId: `n${n}`, classNumber: n, profileNickname: `이름${n}` })),
  plan: {
    layout,
    rules: {
      fixed: { n1: "0-0", n4: "1-2" },
      groups: [{ id: "g", name: "앞", userIds: ["n2", "n4"], seats: ["0-1", "0-2"] }],
      apart: [["n1", "n2"], ["n3", "n4"]],
      avoidPrevPartner: true,
    },
    current: { assignment: { "0-0": "n1", "0-1": "n2", "1-0": "n3", "1-2": "n4" }, layout, confirmedAt: "2026-11-20T01:00:00.000Z" },
    history: [{ assignment: { "0-0": "n2", "0-1": "n1" }, layout, confirmedAt: "2026-11-13T01:00:00.000Z" }],
  },
};
const classStudents = [
  { userId: "kim01", classNumber: 1 },
  { userId: "kim02", classNumber: 2 },
  { userId: "kim03", classNumber: 3 },
];

describe("비회원 자리 바꾸기 가져오기 변환", () => {
  it("가져올 게 있는지", () => {
    expect(hasGuestPlan(guest)).toBe(true);
    expect(hasGuestPlan({ roster: [], plan: null })).toBe(false);
  });

  it("번호로 학급 학생과 짝짓고, 없는 번호는 빼고 알려 준다 (이름은 결과에 없음)", () => {
    const r = mapGuestPlan(guest, classStudents);
    expect(r.layout).toBe(layout);
    expect(r.rules.fixed).toEqual({ kim01: "0-0" });
    expect(r.rules.groups[0].userIds).toEqual(["kim02"]);
    expect(r.rules.apart).toEqual([["kim01", "kim02"]]);
    expect(r.current.assignment).toEqual({ "0-0": "kim01", "0-1": "kim02", "1-0": "kim03" });
    expect(r.history[0].assignment).toEqual({ "0-0": "kim02", "0-1": "kim01" });
    expect(r.missing).toEqual([4]);
    expect(r.matched).toBe(3);
    expect(JSON.stringify(r)).not.toContain("이름");
  });
});
