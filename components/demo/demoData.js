// 체험용 가짜 학급 (실제 학생 아님)
import { DEFAULT_PROFILE_URLS } from "@/config/defaultProfiles";

export const DEMO_CLASS = { className: "뀰 체험반", currencyName: "쿠키", currencyEmoji: "🍪", expTable: { startExp: 100, commonDifference: 10 } };

const NICKS = ["다람쥐", "고래", "펭귄", "부엉이", "수달", "판다", "여우", "코알라", "햄스터", "돌고래", "고양이", "강아지"];
const MONEY = [120, 85, 240, 60, 175, 30, 310, 95, 150, 45, 200, 130];
// 칭호 (한 명은 칭호 없음)
const TITLES = ["언어학자", "피타고라스", "꼬마 과학자", "", "독서왕", "천문학자", "발명가", "역사 탐험가", "시인", "수학 요정", "화가", "음악가"];
const EXP = [350, 120, 820, 60, 540, 10, 1300, 260, 450, 90, 700, 380];

export const makeDemoStudents = () =>
  NICKS.map((nick, k) => ({
    userId: `demo${k + 1}`,
    classNumber: k + 1,
    profileNickname: nick,
    profileTitle: TITLES[k],
    profileUrl: DEFAULT_PROFILE_URLS[k % DEFAULT_PROFILE_URLS.length], // 실제 학생처럼 뀰 기본 프로필 사진
    money: MONEY[k],
    exp: EXP[k],
  }));
