// 체험용 가짜 학급 (실제 학생 아님)
export const DEMO_CLASS = { className: "뀰 체험반", currencyName: "쿠키", currencyEmoji: "🍪", expTable: { startExp: 100, commonDifference: 10 } };

const NICKS = ["다람쥐", "고래", "펭귄", "부엉이", "수달", "판다", "여우", "코알라", "햄스터", "돌고래", "고양이", "강아지"];
const MONEY = [120, 85, 240, 60, 175, 30, 310, 95, 150, 45, 200, 130];
const EXP = [350, 120, 820, 60, 540, 10, 1300, 260, 450, 90, 700, 380];

export const makeDemoStudents = () =>
  NICKS.map((nick, k) => ({
    userId: `demo${k + 1}`,
    classNumber: k + 1,
    profileNickname: nick,
    profileTitle: k % 4 === 0 ? "성실왕" : "",
    money: MONEY[k],
    exp: EXP[k],
  }));
